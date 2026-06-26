/**
 * Bookmarked Questions Screen Component Tests
 *
 * Comprehensive test suite for the bookmarked questions screen.
 */

import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import { BookmarkedQuestionsScreen } from '../BookmarkedQuestionsScreen';
import { QuizQuestionBookmark } from '@/types/quizBookmarks';

const mockBookmarks: QuizQuestionBookmark[] = [
  {
    id: 'b1',
    questionId: 'q1',
    quizId: 'quiz1',
    question: 'What is 2 + 2?',
    options: ['3', '4', '5', '6'],
    correctAnswer: '4',
    difficulty: 'easy',
    topic: 'Mathematics',
    subject: 'Math',
    points: 10,
    bookmarkedAt: '2024-01-01T00:00:00.000Z',
    reviewCount: 0,
  },
  {
    id: 'b2',
    questionId: 'q2',
    quizId: 'quiz1',
    question: 'Solve for x: 2x = 10',
    options: ['3', '4', '5', '6'],
    correctAnswer: '5',
    difficulty: 'medium',
    topic: 'Mathematics',
    subject: 'Math',
    points: 20,
    bookmarkedAt: '2024-01-02T00:00:00.000Z',
    reviewCount: 1,
    lastReviewedAt: '2024-01-03T00:00:00.000Z',
  },
  {
    id: 'b3',
    questionId: 'q3',
    quizId: 'quiz2',
    question: 'What is the capital of France?',
    options: ['London', 'Paris', 'Berlin', 'Madrid'],
    correctAnswer: 'Paris',
    difficulty: 'easy',
    topic: 'Geography',
    subject: 'Social Studies',
    points: 15,
    bookmarkedAt: '2024-01-03T00:00:00.000Z',
    reviewCount: 0,
  },
];

describe('BookmarkedQuestionsScreen', () => {
  const mockOnBookmarkRemove = jest.fn();
  const mockOnBookmarkPress = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Rendering', () => {
    it('should render loading state', () => {
      const { getByTestId } = render(
        <BookmarkedQuestionsScreen
          bookmarks={[]}
          isLoading={true}
        />
      );

      const screen = getByTestId('bookmarked-questions-screen');
      expect(screen).toBeTruthy();
    });

    it('should render empty state when no bookmarks', () => {
      const { getByTestId, getByText } = render(
        <BookmarkedQuestionsScreen
          bookmarks={[]}
          isLoading={false}
        />
      );

      const screen = getByTestId('bookmarked-questions-screen');
      expect(screen).toBeTruthy();

      expect(getByText('No Bookmarks Yet')).toBeTruthy();
    });

    it('should render bookmarks list', () => {
      const { getByTestId, getByText } = render(
        <BookmarkedQuestionsScreen
          bookmarks={mockBookmarks}
          isLoading={false}
        />
      );

      const screen = getByTestId('bookmarked-questions-screen');
      expect(screen).toBeTruthy();

      expect(getByText('What is 2 + 2?')).toBeTruthy();
      expect(getByText('Solve for x: 2x = 10')).toBeTruthy();
    });

    it('should group bookmarks by topic', () => {
      const { getByText } = render(
        <BookmarkedQuestionsScreen
          bookmarks={mockBookmarks}
          isLoading={false}
        />
      );

      expect(getByText('Mathematics')).toBeTruthy();
      expect(getByText('Geography')).toBeTruthy();
    });

    it('should render search bar', () => {
      const { getByTestId } = render(
        <BookmarkedQuestionsScreen
          bookmarks={mockBookmarks}
          isLoading={false}
        />
      );

      const searchInput = getByTestId('search-input');
      expect(searchInput).toBeTruthy();
    });

    it('should render filter chips', () => {
      const { getByTestId } = render(
        <BookmarkedQuestionsScreen
          bookmarks={mockBookmarks}
          isLoading={false}
        />
      );

      expect(getByTestId('filter-all-topics')).toBeTruthy();
      expect(getByTestId('filter-topic-Mathematics')).toBeTruthy();
      expect(getByTestId('filter-topic-Geography')).toBeTruthy();
    });

    it('should render sort button', () => {
      const { getByTestId } = render(
        <BookmarkedQuestionsScreen
          bookmarks={mockBookmarks}
          isLoading={false}
        />
      );

      expect(getByTestId('sort-button')).toBeTruthy();
    });
  });

  describe('Search Functionality', () => {
    it('should filter bookmarks by search query', () => {
      const { getByTestId, queryByText } = render(
        <BookmarkedQuestionsScreen
          bookmarks={mockBookmarks}
          isLoading={false}
        />
      );

      const searchInput = getByTestId('search-input');
      fireEvent.changeText(searchInput, 'math');

      expect(queryByText('What is the capital of France?')).toBeNull();
    });

    it('should clear search when clear button pressed', () => {
      const { getByTestId, getByText } = render(
        <BookmarkedQuestionsScreen
          bookmarks={mockBookmarks}
          isLoading={false}
        />
      );

      const searchInput = getByTestId('search-input');
      fireEvent.changeText(searchInput, 'math');

      const clearButton = getByTestId('clear-search');
      fireEvent.press(clearButton);

      expect(getByText('What is the capital of France?')).toBeTruthy();
    });
  });

  describe('Filter Functionality', () => {
    it('should filter bookmarks by topic', () => {
      const { getByTestId, queryByText } = render(
        <BookmarkedQuestionsScreen
          bookmarks={mockBookmarks}
          isLoading={false}
        />
      );

      const mathFilter = getByTestId('filter-topic-Mathematics');
      fireEvent.press(mathFilter);

      expect(queryByText('What is the capital of France?')).toBeNull();
      expect(queryByText('What is 2 + 2?')).toBeTruthy();
    });

    it('should show all bookmarks when all topics selected', () => {
      const { getByTestId, getByText } = render(
        <BookmarkedQuestionsScreen
          bookmarks={mockBookmarks}
          isLoading={false}
        />
      );

      const mathFilter = getByTestId('filter-topic-Mathematics');
      fireEvent.press(mathFilter);

      const allFilter = getByTestId('filter-all-topics');
      fireEvent.press(allFilter);

      expect(getByText('What is the capital of France?')).toBeTruthy();
    });
  });

  describe('Sort Functionality', () => {
    it('should cycle through sort options', () => {
      const { getByTestId, getByText } = render(
        <BookmarkedQuestionsScreen
          bookmarks={mockBookmarks}
          isLoading={false}
        />
      );

      const sortButton = getByTestId('sort-button');

      // Initial state: Most Recent
      expect(getByText('Most Recent')).toBeTruthy();

      fireEvent.press(sortButton);
      expect(getByText('Difficulty')).toBeTruthy();

      fireEvent.press(sortButton);
      expect(getByText('Points')).toBeTruthy();

      fireEvent.press(sortButton);
      expect(getByText('Topic')).toBeTruthy();

      fireEvent.press(sortButton);
      expect(getByText('Most Reviewed')).toBeTruthy();

      fireEvent.press(sortButton);
      expect(getByText('Most Recent')).toBeTruthy();
    });
  });

  describe('Bookmark Interactions', () => {
    it('should call onBookmarkPress when bookmark pressed', () => {
      const { getByTestId } = render(
        <BookmarkedQuestionsScreen
          bookmarks={mockBookmarks}
          isLoading={false}
          onBookmarkPress={mockOnBookmarkPress}
        />
      );

      const bookmarkItem = getByTestId('bookmark-item-b1');
      fireEvent.press(bookmarkItem);

      expect(mockOnBookmarkPress).toHaveBeenCalledWith(mockBookmarks[0]);
    });

    it('should call onBookmarkRemove when remove button pressed', async () => {
      jest.spyOn(Alert, 'alert').mockImplementation((title, message, buttons) => {
        const destructiveButton = buttons?.find((btn) => btn.style === 'destructive');
        if (destructiveButton && destructiveButton.onPress) {
          destructiveButton.onPress();
        }
      });

      const { getByTestId } = render(
        <BookmarkedQuestionsScreen
          bookmarks={mockBookmarks}
          isLoading={false}
          onBookmarkRemove={mockOnBookmarkRemove}
        />
      );

      const removeButton = getByTestId('remove-bookmark-b1');
      fireEvent.press(removeButton);

      await waitFor(() => {
        expect(mockOnBookmarkRemove).toHaveBeenCalledWith('b1');
      });
    });
  });

  describe('Empty States', () => {
    it('should show no results when filter matches nothing', () => {
      const { getByTestId, getByText, queryByText } = render(
        <BookmarkedQuestionsScreen
          bookmarks={mockBookmarks}
          isLoading={false}
        />
      );

      const searchInput = getByTestId('search-input');
      fireEvent.changeText(searchInput, 'nonexistent');

      expect(getByText('No Results Found')).toBeTruthy();
      expect(queryByText('What is 2 + 2?')).toBeNull();
    });

    it('should show clear filters button in empty state', () => {
      const { getByTestId, getByText } = render(
        <BookmarkedQuestionsScreen
          bookmarks={mockBookmarks}
          isLoading={false}
        />
      );

      const searchInput = getByTestId('search-input');
      fireEvent.changeText(searchInput, 'nonexistent');

      expect(getByText('Clear Filters')).toBeTruthy();
    });
  });

  describe('Metadata Display', () => {
    it('should display bookmark metadata', () => {
      const { getByText } = render(
        <BookmarkedQuestionsScreen
          bookmarks={mockBookmarks}
          isLoading={false}
        />
      );

      expect(getByText('Mathematics')).toBeTruthy();
      expect(getByText('easy')).toBeTruthy();
      expect(getByText('10 pts')).toBeTruthy();
      expect(getByText('Reviewed 0x')).toBeTruthy();
    });

    it('should display review count for reviewed bookmarks', () => {
      const { getByText } = render(
        <BookmarkedQuestionsScreen
          bookmarks={mockBookmarks}
          isLoading={false}
        />
      );

      expect(getByText('Reviewed 1x')).toBeTruthy();
    });
  });
});
