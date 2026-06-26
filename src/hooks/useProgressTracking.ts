/**
 * useProgressTracking Hook
 *
 * Custom React hook for managing course progress tracking.
 * Provides easy access to progress data and update functions.
 */

import { useState, useEffect, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  progressTracking,
  TopicProgress,
  CourseProgress,
  ProgressUpdate,
} from '@/services/progressTracking';

interface UseProgressTrackingOptions {
  autoLoad?: boolean;
  courseId?: string;
}

interface UseProgressTrackingReturn {
  // State
  topics: TopicProgress[];
  courseProgress: CourseProgress | null;
  currentTopic: TopicProgress | null;
  nextTopic: TopicProgress | null;
  loading: boolean;
  error: string | null;

  // Computed
  overallProgress: number;
  completedCount: number;
  totalCount: number;
  quizPassedCount: number;

  // Actions
  loadProgress: (courseId: string) => Promise<void>;
  updateTopic: (update: ProgressUpdate) => Promise<void>;
  completeLesson: (topicId: string, courseId: string) => Promise<void>;
  completeQuiz: (topicId: string, courseId: string, score: number, passed: boolean) => Promise<void>;
  refreshProgress: () => Promise<void>;
  isTopicAccessible: (topicId: string) => Promise<boolean>;
}

export const useProgressTracking = ({
  autoLoad = false,
  courseId: initialCourseId,
}: UseProgressTrackingOptions = {}): UseProgressTrackingReturn => {
  const [courseId, setCourseId] = useState<string | undefined>(initialCourseId);
  const [topics, setTopics] = useState<TopicProgress[]>([]);
  const [courseProgress, setCourseProgress] = useState<CourseProgress | null>(null);
  const [currentTopic, setCurrentTopic] = useState<TopicProgress | null>(null);
  const [nextTopic, setNextTopic] = useState<TopicProgress | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Load progress data
  const loadProgress = useCallback(async (id: string) => {
    if (!id) {
      setError('Course ID is required');
      return;
    }

    try {
      setLoading(true);
      setError(null);
      setCourseId(id);

      // Load topics
      const loadedTopics = await progressTracking.getCourseTopics(id);
      setTopics(loadedTopics);

      // Load overall progress
      const progress = await progressTracking.getOverallProgress(id);
      setCourseProgress(progress);

      // Load current topic
      const current = await progressTracking.getCurrentTopic(id);
      setCurrentTopic(current);

      // Load next topic if current exists
      if (current) {
        const next = await progressTracking.getNextTopic(id, current.id);
        setNextTopic(next);
      } else {
        setNextTopic(null);
      }
    } catch (err) {
      console.error('Error loading progress:', err);
      setError(err instanceof Error ? err.message : 'Failed to load progress');
    } finally {
      setLoading(false);
    }
  }, []);

  // Update topic progress
  const updateTopic = useCallback(async (update: ProgressUpdate) => {
    try {
      setError(null);

      const updatedTopic = await progressTracking.updateTopicProgress(update);

      if (updatedTopic && courseId) {
        // Refresh all progress data
        await loadProgress(courseId);
      }
    } catch (err) {
      console.error('Error updating topic:', err);
      setError(err instanceof Error ? err.message : 'Failed to update topic');
    }
  }, [courseId, loadProgress]);

  // Complete lesson
  const completeLesson = useCallback(async (topicId: string, id: string) => {
    try {
      setError(null);
      await progressTracking.completeLesson(topicId, id);

      if (courseId) {
        await loadProgress(courseId);
      }
    } catch (err) {
      console.error('Error completing lesson:', err);
      setError(err instanceof Error ? err.message : 'Failed to complete lesson');
    }
  }, [courseId, loadProgress]);

  // Complete quiz
  const completeQuiz = useCallback(async (
    topicId: string,
    id: string,
    score: number,
    passed: boolean
  ) => {
    try {
      setError(null);
      await progressTracking.completeQuiz(topicId, id, score, passed);

      if (courseId) {
        await loadProgress(courseId);
      }
    } catch (err) {
      console.error('Error completing quiz:', err);
      setError(err instanceof Error ? err.message : 'Failed to complete quiz');
    }
  }, [courseId, loadProgress]);

  // Refresh progress
  const refreshProgress = useCallback(async () => {
    if (courseId) {
      await loadProgress(courseId);
    }
  }, [courseId, loadProgress]);

  // Check if topic is accessible
  const isTopicAccessible = useCallback(async (topicId: string) => {
    if (!courseId) {
      return false;
    }

    try {
      return await progressTracking.isTopicAccessible(courseId, topicId);
    } catch (err) {
      console.error('Error checking topic accessibility:', err);
      return false;
    }
  }, [courseId]);

  // Auto-load on mount if courseId is provided
  useEffect(() => {
    if (autoLoad && initialCourseId) {
      loadProgress(initialCourseId);
    }
  }, [autoLoad, initialCourseId, loadProgress]);

  // Computed values
  const overallProgress = courseProgress?.overallProgress || 0;
  const completedCount = courseProgress?.completedTopics || 0;
  const totalCount = courseProgress?.totalTopics || 0;
  const quizPassedCount = courseProgress?.completedQuizzes || 0;

  return {
    // State
    topics,
    courseProgress,
    currentTopic,
    nextTopic,
    loading,
    error,

    // Computed
    overallProgress,
    completedCount,
    totalCount,
    quizPassedCount,

    // Actions
    loadProgress,
    updateTopic,
    completeLesson,
    completeQuiz,
    refreshProgress,
    isTopicAccessible,
  };
};

export default useProgressTracking;
