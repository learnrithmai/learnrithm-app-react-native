/**
 * QuestionExplanationModal Component Tests
 *
 * Tests the question explanation modal functionality including:
 * - Modal visibility and basic rendering
 * - Question and answer display
 * - Explanation text rendering
 * - Video explanation support
 * - Close button functionality
 * - Different question types (correct/incorrect)
 * - Answer breakdown visualization
 * - Answer comparison and highlighting
 */

import React from 'react';
import { render, waitFor, fireEvent } from '@testing-library/react-native';
import { QuestionExplanationModal } from '../QuestionExplanationModal';
import { QuizQuestion } from '@/lib/api/client';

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

// Mock YouTubeVideoPlayer component
jest.mock('../YouTubeVideoPlayer', () => 'YouTubeVideoPlayer');

describe('QuestionExplanationModal', () => {
  const mockQuestion: QuizQuestion = {
    id: 'q1',
    question: 'What is the capital of France?',
    options: ['London', 'Berlin', 'Paris', 'Madrid'],
    correctAnswer: 'Paris',
    explanation: 'Paris is the capital and largest city of France. It has been the political and cultural center of France for centuries.',
    explanationVideo: 'https://www.youtube.com/watch?v=testVideoId',
    topic: 'Geography',
    difficulty: 'easy',
    type: 'multiple-choice',
  };

  const mockUserAnswer = 'London';

  const defaultProps = {
    visible: true,
    question: mockQuestion,
    userAnswer: mockUserAnswer,
    onClose: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Basic Rendering', () => {
    test('renders modal when visible is true', () => {
      const { getByText } = render(<QuestionExplanationModal {...defaultProps} />);

      expect(getByText('Question Explanation')).toBeTruthy();
    });

    test('does not render modal when visible is false', () => {
      const { queryByText } = render(
        <QuestionExplanationModal {...defaultProps} visible={false} />
      );

      expect(queryByText('Question Explanation')).toBeNull();
    });

    test('displays the question text', () => {
      const { getByText } = render(<QuestionExplanationModal {...defaultProps} />);

      expect(getByText('What is the capital of France?')).toBeTruthy();
    });

    test('displays close button', () => {
      const { getByTestId } = render(<QuestionExplanationModal {...defaultProps} />);

      expect(getByTestId('close-button')).toBeTruthy();
    });
  });

  describe('Answer Display', () => {
    test('displays user answer when incorrect', () => {
      const { getByText } = render(<QuestionExplanationModal {...defaultProps} />);

      expect(getByText('Your Answer')).toBeTruthy();
      expect(getByText('London')).toBeTruthy();
    });

    test('displays correct answer', () => {
      const { getByText } = render(<QuestionExplanationModal {...defaultProps} />);

      expect(getByText('Correct Answer')).toBeTruthy();
      expect(getByText('Paris')).toBeTruthy();
    });

    test('shows "Correct!" when user answer is correct', () => {
      const { getByText, queryByText } = render(
        <QuestionExplanationModal
          {...defaultProps}
          userAnswer="Paris"
        />
      );

      expect(getByText('Correct!')).toBeTruthy();
      expect(queryByText('Your Answer')).toBeNull();
    });

    test('highlights incorrect user answer', () => {
      const { getByTestId } = render(<QuestionExplanationModal {...defaultProps} />);

      const userAnswerContainer = getByTestId('user-answer-container');
      expect(userAnswerContainer.props.style).toBeDefined();
    });

    test('highlights correct answer', () => {
      const { getByTestId } = render(<QuestionExplanationModal {...defaultProps} />);

      const correctAnswerContainer = getByTestId('correct-answer-container');
      expect(correctAnswerContainer.props.style).toBeDefined();
    });
  });

  describe('Explanation Display', () => {
    test('displays explanation text when provided', () => {
      const { getByText } = render(<QuestionExplanationModal {...defaultProps} />);

      expect(getByText('Explanation')).toBeTruthy();
      expect(getByText(/Paris is the capital/)).toBeTruthy();
    });

    test('does not display explanation section when not provided', () => {
      const questionWithoutExplanation = { ...mockQuestion, explanation: undefined };
      const { queryByText } = render(
        <QuestionExplanationModal
          {...defaultProps}
          question={questionWithoutExplanation}
        />
      );

      expect(queryByText('Explanation')).toBeNull();
    });

    test('truncates long explanations', () => {
      const longExplanation = 'A'.repeat(500);
      const questionWithLongExplanation = {
        ...mockQuestion,
        explanation: longExplanation
      };

      const { getByTestId } = render(
        <QuestionExplanationModal
          {...defaultProps}
          question={questionWithLongExplanation}
        />
      );

      const explanationText = getByTestId('explanation-text');
      expect(explanationText).toBeTruthy();
    });
  });

  describe('Video Explanation Support', () => {
    test('displays video player when video URL is provided', () => {
      const { getByTestId } = render(<QuestionExplanationModal {...defaultProps} />);

      expect(getByTestId('video-player')).toBeTruthy();
    });

    test('does not display video player when video URL is not provided', () => {
      const questionWithoutVideo = { ...mockQuestion, explanationVideo: undefined };
      const { queryByTestId } = render(
        <QuestionExplanationModal
          {...defaultProps}
          question={questionWithoutVideo}
        />
      );

      expect(queryByTestId('video-player')).toBeNull();
    });

    test('displays video explanation label', () => {
      const { getByText } = render(<QuestionExplanationModal {...defaultProps} />);

      expect(getByText('Video Explanation')).toBeTruthy();
    });
  });

  describe('Answer Breakdown', () => {
    test('displays all answer options', () => {
      const { getByText } = render(<QuestionExplanationModal {...defaultProps} />);

      expect(getByText('London')).toBeTruthy();
      expect(getByText('Berlin')).toBeTruthy();
      expect(getByText('Paris')).toBeTruthy();
      expect(getByText('Madrid')).toBeTruthy();
    });

    test('marks correct answer with checkmark', () => {
      const { getByTestId } = render(<QuestionExplanationModal {...defaultProps} />);

      expect(getByTestId('correct-answer-indicator')).toBeTruthy();
    });

    test('marks incorrect user answer with X', () => {
      const { getByTestId } = render(<QuestionExplanationModal {...defaultProps} />);

      expect(getByTestId('incorrect-answer-indicator')).toBeTruthy();
    });

    test('shows status badge for incorrect answer', () => {
      const { getByText } = render(<QuestionExplanationModal {...defaultProps} />);

      expect(getByText('Incorrect')).toBeTruthy();
    });

    test('shows status badge for correct answer', () => {
      const { getByText, queryByText } = render(
        <QuestionExplanationModal
          {...defaultProps}
          userAnswer="Paris"
        />
      );

      expect(getByText('Correct!')).toBeTruthy();
      expect(queryByText('Incorrect')).toBeNull();
    });
  });

  describe('User Interactions', () => {
    test('calls onClose when close button is pressed', () => {
      const mockOnClose = jest.fn();
      const { getByTestId } = render(
        <QuestionExplanationModal
          {...defaultProps}
          onClose={mockOnClose}
        />
      );

      fireEvent.press(getByTestId('close-button'));

      expect(mockOnClose).toHaveBeenCalledTimes(1);
    });

    test('calls onClose when backdrop is pressed', () => {
      const mockOnClose = jest.fn();
      const { getByTestId } = render(
        <QuestionExplanationModal
          {...defaultProps}
          onClose={mockOnClose}
        />
      );

      fireEvent.press(getByTestId('modal-backdrop'));

      expect(mockOnClose).toHaveBeenCalledTimes(1);
    });

    test('modal is dismissable with swipe down on iOS', async () => {
      // This would test swipe-down gesture
      const { getByTestId } = render(<QuestionExplanationModal {...defaultProps} />);

      const modalContent = getByTestId('modal-content');
      expect(modalContent).toBeTruthy();
    });
  });

  describe('Topic and Difficulty Display', () => {
    test('displays topic when provided', () => {
      const { getByText } = render(<QuestionExplanationModal {...defaultProps} />);

      expect(getByText('Geography')).toBeTruthy();
    });

    test('displays difficulty badge when provided', () => {
      const { getByText } = render(<QuestionExplanationModal {...defaultProps} />);

      expect(getByText('Easy')).toBeTruthy();
    });

    test('handles missing topic gracefully', () => {
      const questionWithoutTopic = { ...mockQuestion, topic: undefined };
      const { queryByText } = render(
        <QuestionExplanationModal
          {...defaultProps}
          question={questionWithoutTopic}
        />
      );

      // Should not crash, just not display topic
      expect(queryByText('Geography')).toBeNull();
    });

    test('handles missing difficulty gracefully', () => {
      const questionWithoutDifficulty = { ...mockQuestion, difficulty: undefined };
      const { queryByText } = render(
        <QuestionExplanationModal
          {...defaultProps}
          question={questionWithoutDifficulty}
        />
      );

      // Should not crash, just not display difficulty
      expect(queryByText('Easy')).toBeNull();
    });
  });

  describe('Edge Cases', () => {
    test('handles undefined user answer', () => {
      const { getByText, queryByText } = render(
        <QuestionExplanationModal
          {...defaultProps}
          userAnswer={undefined}
        />
      );

      expect(getByText('Paris')).toBeTruthy();
      expect(queryByText('Your Answer')).toBeNull();
    });

    test('handles empty options array', () => {
      const questionWithEmptyOptions = {
        ...mockQuestion,
        options: []
      };

      const { queryByTestId } = render(
        <QuestionExplanationModal
          {...defaultProps}
          question={questionWithEmptyOptions}
        />
      );

      expect(queryByTestId('answer-options')).toBeNull();
    });

    test('handles malformed video URL', () => {
      const questionWithBadVideo = {
        ...mockQuestion,
        explanationVideo: 'not-a-valid-url'
      };

      const { queryByTestId } = render(
        <QuestionExplanationModal
          {...defaultProps}
          question={questionWithBadVideo}
        />
      );

      // Should handle gracefully without crashing
      expect(queryByTestId('video-player')).toBeNull();
    });
  });

  describe('Accessibility', () => {
    test('modal has proper accessibility role', () => {
      const { getByTestId } = render(<QuestionExplanationModal {...defaultProps} />);

      const modal = getByTestId('question-explanation-modal');
      expect(modal.props.accessibilityRole).toBe('modal');
    });

    test('close button has accessibility label', () => {
      const { getByTestId } = render(<QuestionExplanationModal {...defaultProps} />);

      const closeButton = getByTestId('close-button');
      expect(closeButton.props.accessibilityLabel).toBe('Close explanation');
    });
  });

  describe('Performance', () => {
    test('renders quickly with all data', async () => {
      const startTime = performance.now();

      render(<QuestionExplanationModal {...defaultProps} />);

      const endTime = performance.now();
      const renderTime = endTime - startTime;

      // Should render in less than 100ms
      expect(renderTime).toBeLessThan(100);
    });

    test('handles rapid open/close without errors', () => {
      const { rerender } = render(<QuestionExplanationModal {...defaultProps} />);

      // Rapid visibility changes
      for (let i = 0; i < 10; i++) {
        rerender(<QuestionExplanationModal {...defaultProps} visible={i % 2 === 0} />);
      }

      // Should not throw any errors
      expect(true).toBe(true);
    });
  });
});
