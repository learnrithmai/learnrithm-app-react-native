/**
 * Quiz Bookmarks Hook
 *
 * Custom hook for managing quiz question bookmarks.
 * Integrates with bookmark storage and provides helper functions.
 */

import { useState, useEffect, useCallback } from 'react';
import {
  addBookmark as addBookmarkToStorage,
  removeBookmark as removeBookmarkFromStorage,
  getBookmarksByQuestionId,
  getAllBookmarks,
  getBookmarkById,
} from '@/services/quizBookmarkStorage';
import { QuizQuestionBookmark } from '@/types/quizBookmarks';

export interface UseQuizBookmarksReturn {
  isBookmarked: boolean;
  bookmark: QuizQuestionBookmark | null;
  isLoading: boolean;
  error: string | null;
  toggleBookmark: () => Promise<void>;
  addBookmark: (bookmark: Omit<QuizQuestionBookmark, 'id' | 'bookmarkedAt' | 'reviewCount'>) => Promise<void>;
  removeBookmark: (bookmarkId: string) => Promise<void>;
  refreshBookmark: () => Promise<void>;
}

export const useQuizBookmarks = (
  questionId: string | number,
  quizId: string
): UseQuizBookmarksReturn => {
  const [isBookmarked, setIsBookmarked] = useState(false);
  const [bookmark, setBookmark] = useState<QuizQuestionBookmark | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Check if question is bookmarked on mount and when questionId/quizId changes
  useEffect(() => {
    const checkBookmarkStatus = async () => {
      setIsLoading(true);
      setError(null);

      try {
        const bookmarks = await getBookmarksByQuestionId(questionId);
        const bookmarkForQuiz = bookmarks.find((b) => b.quizId === quizId);

        if (bookmarkForQuiz) {
          setIsBookmarked(true);
          setBookmark(bookmarkForQuiz);
        } else {
          setIsBookmarked(false);
          setBookmark(null);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to check bookmark status');
      } finally {
        setIsLoading(false);
      }
    };

    checkBookmarkStatus();
  }, [questionId, quizId]);

  // Toggle bookmark status
  const toggleBookmark = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      if (isBookmarked && bookmark) {
        // Remove bookmark
        await removeBookmarkFromStorage(bookmark.id);
        setIsBookmarked(false);
        setBookmark(null);
      } else {
        // Add bookmark
        const newBookmark = await addBookmarkToStorage({
          questionId: String(questionId),
          quizId,
          question: 'Question will be updated by parent component',
          options: [],
          correctAnswer: '',
          difficulty: 'medium',
        });
        setIsBookmarked(true);
        setBookmark(newBookmark);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to toggle bookmark');
    } finally {
      setIsLoading(false);
    }
  }, [isBookmarked, bookmark, questionId, quizId]);

  // Add a new bookmark
  const addBookmark = useCallback(
    async (bookmarkData: Omit<QuizQuestionBookmark, 'id' | 'bookmarkedAt' | 'reviewCount'>) => {
      setIsLoading(true);
      setError(null);

      try {
        const newBookmark = await addBookmarkToStorage(bookmarkData);
        setIsBookmarked(true);
        setBookmark(newBookmark);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to add bookmark');
      } finally {
        setIsLoading(false);
      }
    },
    []
  );

  // Remove a bookmark
  const removeBookmark = useCallback(async (bookmarkId: string) => {
    setIsLoading(true);
    setError(null);

    try {
      await removeBookmarkFromStorage(bookmarkId);
      setIsBookmarked(false);
      setBookmark(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to remove bookmark');
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Refresh bookmark status
  const refreshBookmark = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const bookmarks = await getBookmarksByQuestionId(questionId);
      const bookmarkForQuiz = bookmarks.find((b) => b.quizId === quizId);

      if (bookmarkForQuiz) {
        setIsBookmarked(true);
        setBookmark(bookmarkForQuiz);
      } else {
        setIsBookmarked(false);
        setBookmark(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to refresh bookmark');
    } finally {
      setIsLoading(false);
    }
  }, [questionId, quizId]);

  return {
    isBookmarked,
    bookmark,
    isLoading,
    error,
    toggleBookmark,
    addBookmark,
    removeBookmark,
    refreshBookmark,
  };
};

/**
 * Hook for managing all bookmarks
 */
export const useAllBookmarks = () => {
  const [bookmarks, setBookmarks] = useState<QuizQuestionBookmark[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadBookmarks = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const allBookmarks = await getAllBookmarks();
      setBookmarks(allBookmarks);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load bookmarks');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBookmarks();
  }, [loadBookmarks]);

  return {
    bookmarks,
    isLoading,
    error,
    refresh: loadBookmarks,
  };
};
