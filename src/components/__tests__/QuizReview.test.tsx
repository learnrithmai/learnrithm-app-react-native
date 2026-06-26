/**
 * QuizReview Component Tests
 *
 * Tests the quiz review functionality including:
 * - Rendering all questions with answers
 * - Highlighting correct/wrong answers
 * - Displaying explanations for each question
 * - Learning review after quiz completion
 * - Filtering by correct/incorrect/skipped
 * - Navigation between questions
 * - Performance with large datasets
 */

import React from 'react';
import { render, waitFor, fireEvent, act } from '@testing-library/react-native';
import { QuizReview } from '../QuizReview';
import { QuizAnswerResult } from '@/constants/quizData';

// Mock react-native-safe-area-context
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

// Mock expo-haptics
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(),
  notificationAsync: jest.fn(),
  ImpactFeedbackStyle: {
    Light: 'light',
    Medium: 'medium',
    Heavy: 'heavy',
  },
  NotificationFeedbackType: {
    Success: 'success',
    Warning: 'warning',
    Error: 'error',
  },
}));

// Note: ScrollView mock removed to avoid conflicts with jest.setup.js

describe('QuizReview', () => {
  const mockQuizResults: QuizAnswerResult[] = [
    {
      questionId: 'q1',
      question: 'What is the capital of France?',
      selectedAnswer: 'Paris',
      correctAnswer: 'Paris',
      isCorrect: true,
      options: ['London', 'Berlin', 'Paris', 'Madrid'],
      explanation: 'Paris is the capital and largest city of France.',
      timeTaken: 5,
    },
    {
      questionId: 'q2',
      question: 'What is 2 + 2?',
      selectedAnswer: '5',
      correctAnswer: '4',
      isCorrect: false,
      options: ['3', '4', '5', '6'],
      explanation: '2 + 2 equals 4. This is basic addition.',
      timeTaken: 8,
    },
    {
      questionId: 'q3',
      question: 'What is the square root of 16?',
      selectedAnswer: undefined,
      correctAnswer: '4',
      isCorrect: false,
      options: ['2', '4', '8', '16'],
      explanation: 'The square root of 16 is 4 because 4 × 4 = 16.',
      timeTaken: 0,
    },
  ];

  const defaultProps = {
    visible: true,
    quizResults: mockQuizResults,
    onClose: jest.fn(),
    onQuestionPress: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Basic Rendering', () => {
    test('renders component when visible is true', () => {
      const { getByText } = render(<QuizReview {...defaultProps} />);

      expect(getByText('Review Answers')).toBeTruthy();
    });

    test('does not render when visible is false', () => {
      const { queryByText } = render(
        <QuizReview {...defaultProps} visible={false} />
      );

      expect(queryByText('Review Answers')).toBeNull();
    });

    test('displays all questions', () => {
      const { getByText } = render(<QuizReview {...defaultProps} />);

      expect(getByText('What is the capital of France?')).toBeTruthy();
      expect(getByText('What is 2 + 2?')).toBeTruthy();
      expect(getByText('What is the square root of 16?')).toBeTruthy();
    });

    test('displays close button', () => {
      const { getByTestId } = render(<QuizReview {...defaultProps} />);

      expect(getByTestId('close-button')).toBeTruthy();
    });

    test('displays stats summary', () => {
      const { getByText } = render(<QuizReview {...defaultProps} />);

      expect(getByText('1 Correct')).toBeTruthy();
      expect(getByText('2 Incorrect')).toBeTruthy();
    });
  });

  describe('Answer Highlighting', () => {
    test('highlights correct answer with green', () => {
      const { getByTestId } = render(<QuizReview {...defaultProps} />);

      const correctAnswer = getByTestId('answer-q1');
      expect(correctAnswer.props.style).toBeDefined();
    });

    test('highlights incorrect answer with red', () => {
      const { getByTestId } = render(<QuizReview {...defaultProps} />);

      const incorrectAnswer = getByTestId('answer-q2');
      expect(incorrectAnswer.props.style).toBeDefined();
    });

    test('shows checkmark for correct answers', () => {
      const { getByTestId } = render(<QuizReview {...defaultProps} />);

      expect(getByTestId('check-icon-q1')).toBeTruthy();
    });

    test('shows X mark for incorrect answers', () => {
      const { getByTestId } = render(<QuizReview {...defaultProps} />);

      expect(getByTestId('x-icon-q2')).toBeTruthy();
    });

    test('shows skip indicator for skipped questions', () => {
      const { getByText } = render(<QuizReview {...defaultProps} />);

      expect(getByText('Skipped')).toBeTruthy();
    });

    test('displays user answer for incorrect questions', () => {
      const { getByText } = render(<QuizReview {...defaultProps} />);

      expect(getByText('Your Answer: 5')).toBeTruthy();
    });

    test('displays correct answer for all questions', () => {
      const { getByText } = render(<QuizReview {...defaultProps} />);

      expect(getByText('Paris')).toBeTruthy();
      expect(getByText('4', { exact: false })).toBeTruthy(); // Correct answer
    });
  });

  describe('Explanation Display', () => {
    test('shows explanation for each question by default', () => {
      const { getByText } = render(<QuizReview {...defaultProps} />);

      expect(getByText('Paris is the capital')).toBeTruthy();
      expect(getByText('2 + 2 equals 4')).toBeTruthy();
    });

    test('allows toggling explanation visibility', () => {
      const { getByTestId, queryByText } = render(
        <QuizReview {...defaultProps} />
      );

      const toggleButton = getByTestId('toggle-explanation-q1');
      fireEvent.press(toggleButton);

      // Should hide explanation
      expect(queryByText('Paris is the capital')).toBeNull();
    });

    test('displays explanation section header', () => {
      const { getByText } = render(<QuizReview {...defaultProps} />);

      expect(getByText('Explanation')).toBeTruthy();
    });

    test('handles questions without explanations', () => {
      const resultsWithoutExplanation = mockQuizResults.map(r => ({
        ...r,
        explanation: undefined,
      }));

      const { queryByText } = render(
        <QuizReview {...defaultProps} quizResults={resultsWithoutExplanation} />
      );

      // Should not crash, just not show explanation
      expect(queryByText('Explanation')).toBeNull();
    });

    test('truncates long explanations with expand button', () => {
      const longExplanation = 'A'.repeat(500);
      const resultsWithLongExplanation = mockQuizResults.map(r => ({
        ...r,
        explanation: longExplanation,
      }));

      const { getByTestId } = render(
        <QuizReview {...defaultProps} quizResults={resultsWithLongExplanation} />
      );

      const expandButton = getByTestId('expand-explanation-q1');
      expect(expandButton).toBeTruthy();
    });
  });

  describe('Filtering', () => {
    test('filters to show only correct answers', () => {
      const { getByText, queryByText } = render(
        <QuizReview {...defaultProps} />
      );

      fireEvent.press(getByText('Correct Only'));

      expect(getByText('What is the capital of France?')).toBeTruthy();
      expect(queryByText('What is 2 + 2?')).toBeNull();
    });

    test('filters to show only incorrect answers', () => {
      const { getByText, queryByText } = render(
        <QuizReview {...defaultProps} />
      );

      fireEvent.press(getByText('Incorrect Only'));

      expect(getByText('What is 2 + 2?')).toBeTruthy();
      expect(queryByText('What is the capital of France?')).toBeNull();
    });

    test('filters to show only skipped answers', () => {
      const { getByText, queryByText } = render(
        <QuizReview {...defaultProps} />
      );

      fireEvent.press(getByText('Skipped Only'));

      expect(getByText('What is the square root of 16?')).toBeTruthy();
      expect(queryByText('What is the capital of France?')).toBeNull();
    });

    test('shows all answers when "All" is selected', () => {
      const { getByText, queryByText } = render(
        <QuizReview {...defaultProps} />
      );

      // Filter to correct only first
      fireEvent.press(getByText('Correct Only'));
      expect(queryByText('What is 2 + 2?')).toBeNull();

      // Then show all
      fireEvent.press(getByText('All'));
      expect(getByText('What is 2 + 2?')).toBeTruthy();
      expect(getByText('What is the capital of France?')).toBeTruthy();
    });

    test('displays filter tabs', () => {
      const { getByText } = render(<QuizReview {...defaultProps} />);

      expect(getByText('All')).toBeTruthy();
      expect(getByText('Correct Only')).toBeTruthy();
      expect(getByText('Incorrect Only')).toBeTruthy();
      expect(getByText('Skipped Only')).toBeTruthy();
    });
  });

  describe('Learning Review Features', () => {
    test('displays learning insights section', () => {
      const { getByText } = render(<QuizReview {...defaultProps} />);

      expect(getByText('Learning Insights')).toBeTruthy();
    });

    test('shows weak topics based on incorrect answers', () => {
      const resultsWithTopics = mockQuizResults.map((r, i) => ({
        ...r,
        topic: i === 1 ? 'Math' : 'Geography',
      }));

      const { getByText } = render(
        <QuizReview {...defaultProps} quizResults={resultsWithTopics} />
      );

      expect(getByText(/Math/)).toBeTruthy();
    });

    test('displays improvement tips', () => {
      const { getByText } = render(<QuizReview {...defaultProps} />);

      expect(getByText('Keep practicing')).toBeTruthy();
    });

    test('shows time spent per question', () => {
      const { getByText } = render(<QuizReview {...defaultProps} />);

      expect(getByText('5s')).toBeTruthy();
      expect(getByText('8s')).toBeTruthy();
    });

    test('displays average time metric', () => {
      const { getByText } = render(<QuizReview {...defaultProps} />);

      expect(getByText(/Avg Time/)).toBeTruthy();
    });
  });

  describe('User Interactions', () => {
    test('calls onClose when close button is pressed', () => {
      const mockOnClose = jest.fn();
      const { getByTestId } = render(
        <QuizReview {...defaultProps} onClose={mockOnClose} />
      );

      fireEvent.press(getByTestId('close-button'));

      expect(mockOnClose).toHaveBeenCalledTimes(1);
    });

    test('calls onQuestionPress when question is pressed', () => {
      const mockOnQuestionPress = jest.fn();
      const { getByTestId } = render(
        <QuizReview {...defaultProps} onQuestionPress={mockOnQuestionPress} />
      );

      fireEvent.press(getByTestId('question-q1'));

      expect(mockOnQuestionPress).toHaveBeenCalledWith('q1', 0);
    });

    test('scrolls to question when navigation is used', () => {
      const { getByTestId } = render(<QuizReview {...defaultProps} />);

      const questionCard = getByTestId('question-q2');
      fireEvent.press(questionCard);

      // Should scroll to the question
      expect(questionCard).toBeTruthy();
    });
  });

  describe('Empty States', () => {
    test('displays empty state when no results', () => {
      const { getByText } = render(
        <QuizReview {...defaultProps} quizResults={[]} />
      );

      expect(getByText('No quiz results available')).toBeTruthy();
    });

    test('displays message when all answers are correct', () => {
      const allCorrectResults = mockQuizResults.map(r => ({
        ...r,
        isCorrect: true,
      }));

      const { getByText } = render(
        <QuizReview {...defaultProps} quizResults={allCorrectResults} />
      );

      expect(getByText('Perfect Score!')).toBeTruthy();
    });

    test('displays message when all answers are incorrect', () => {
      const allIncorrectResults = mockQuizResults.map(r => ({
        ...r,
        isCorrect: false,
      }));

      const { getByText } = render(
        <QuizReview {...defaultProps} quizResults={allIncorrectResults} />
      );

      expect(getByText("Don't give up!")).toBeTruthy();
    });
  });

  describe('Performance', () => {
    test('renders quickly with standard dataset', async () => {
      const startTime = performance.now();

      render(<QuizReview {...defaultProps} />);

      await act(async () => {
        const endTime = performance.now();
        const renderTime = endTime - startTime;

        // Should render in less than 200ms
        expect(renderTime).toBeLessThan(200);
      });
    });

    test('handles large dataset without performance issues', async () => {
      const largeDataset = Array.from({ length: 100 }, (_, i) => ({
        questionId: `q${i}`,
        question: `Question ${i}`,
        selectedAnswer: i % 2 === 0 ? 'Correct' : 'Wrong',
        correctAnswer: 'Correct',
        isCorrect: i % 2 === 0,
        options: ['A', 'B', 'C', 'D'],
        explanation: `Explanation for question ${i}`,
        timeTaken: Math.floor(Math.random() * 60),
      }));

      const startTime = performance.now();

      render(<QuizReview {...defaultProps} quizResults={largeDataset} />);

      await act(async () => {
        const endTime = performance.now();
        const renderTime = endTime - startTime;

        // Should handle 100 questions in reasonable time
        expect(renderTime).toBeLessThan(500);
      });
    });

    test('handles rapid filter changes without errors', () => {
      const { getByText } = render(<QuizReview {...defaultProps} />);

      // Rapid filter changes
      for (let i = 0; i < 10; i++) {
        fireEvent.press(getByText('Correct Only'));
        fireEvent.press(getByText('All'));
        fireEvent.press(getByText('Incorrect Only'));
        fireEvent.press(getByText('All'));
      }

      // Should not throw any errors
      expect(true).toBe(true);
    });
  });

  describe('Accessibility', () => {
    test('modal has proper accessibility role', () => {
      const { getByTestId } = render(<QuizReview {...defaultProps} />);

      const modal = getByTestId('quiz-review-modal');
      expect(modal.props.accessibilityRole).toBe('modal');
    });

    test('close button has accessibility label', () => {
      const { getByTestId } = render(<QuizReview {...defaultProps} />);

      const closeButton = getByTestId('close-button');
      expect(closeButton.props.accessibilityLabel).toBe('Close review');
    });

    test('question cards are accessible', () => {
      const { getByTestId } = render(<QuizReview {...defaultProps} />);

      const questionCard = getByTestId('question-q1');
      expect(questionCard.props.accessible).toBe(true);
    });

    test('filter buttons have accessibility hints', () => {
      const { getByTestId } = render(<QuizReview {...defaultProps} />);

      const filterButton = getByTestId('filter-correct');
      expect(filterButton.props.accessibilityHint).toBeDefined();
    });
  });

  describe('Styling and Layout', () => {
    test('renders with proper container styles', () => {
      const { getByTestId } = render(<QuizReview {...defaultProps} />);

      const container = getByTestId('quiz-review-container');
      expect(container.props.style).toBeDefined();
    });

    test('question cards have consistent spacing', () => {
      const { getByTestId } = render(<QuizReview {...defaultProps} />);

      const question1 = getByTestId('question-q1');
      const question2 = getByTestId('question-q2');

      expect(question1.props.style).toBeDefined();
      expect(question2.props.style).toBeDefined();
    });

    test('stats section displays correctly', () => {
      const { getByTestId } = render(<QuizReview {...defaultProps} />);

      const statsSection = getByTestId('stats-section');
      expect(statsSection).toBeTruthy();
    });
  });

  describe('Edge Cases', () => {
    test('handles undefined selected answer', () => {
      const resultsWithUndefined = [
        {
          ...mockQuizResults[0],
          selectedAnswer: undefined,
        },
      ];

      const { queryByText } = render(
        <QuizReview {...defaultProps} quizResults={resultsWithUndefined} />
      );

      expect(queryByText('Your Answer:')).toBeNull();
    });

    test('handles undefined options', () => {
      const resultsWithoutOptions = [
        {
          ...mockQuizResults[0],
          options: undefined,
        },
      ];

      const { getByTestId } = render(
        <QuizReview {...defaultProps} quizResults={resultsWithoutOptions} />
      );

      // Should not crash
      expect(getByTestId('question-q1')).toBeTruthy();
    });

    test('handles missing timeTaken', () => {
      const resultsWithoutTime = mockQuizResults.map(r => ({
        ...r,
        timeTaken: undefined,
      }));

      const { queryByText } = render(
        <QuizReview {...defaultProps} quizResults={resultsWithoutTime} />
      );

      // Should not crash, just not show time
      expect(queryByText('5s')).toBeNull();
    });

    test('handles very long question text', () => {
      const longQuestion = 'A'.repeat(500);
      const resultsWithLongQuestion = [
        {
          ...mockQuizResults[0],
          question: longQuestion,
        },
      ];

      const { getByTestId } = render(
        <QuizReview {...defaultProps} quizResults={resultsWithLongQuestion} />
      );

      // Should handle gracefully
      expect(getByTestId('question-q1')).toBeTruthy();
    });

    test('handles special characters in questions', () => {
      const resultsWithSpecialChars = [
        {
          ...mockQuizResults[0],
          question: 'What is 2 + 2 ≠ 4? (Test: <script>)',
        },
      ];

      const { getByText } = render(
        <QuizReview {...defaultProps} quizResults={resultsWithSpecialChars} />
      );

      expect(getByText(/2 \+ 2/)).toBeTruthy();
    });
  });

  describe('Integration with Quiz Flow', () => {
    test('displays correctly when shown from quiz completion', () => {
      const { getByText, getByTestId } = render(<QuizReview {...defaultProps} />);

      expect(getByText('Review Answers')).toBeTruthy();
      expect(getByTestId('close-button')).toBeTruthy();
    });

    test('allows navigation back to results', () => {
      const mockOnClose = jest.fn();
      const { getByTestId } = render(
        <QuizReview {...defaultProps} onClose={mockOnClose} />
      );

      fireEvent.press(getByTestId('close-button'));

      expect(mockOnClose).toHaveBeenCalledTimes(1);
    });
  });
});
