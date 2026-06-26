/**
 * PracticeFeedback Component Tests
 *
 * TDD tests for practice feedback component
 */

import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import { PracticeFeedback } from '../PracticeFeedback';
import { PracticeFeedback as PracticeFeedbackType } from '@/types/quizPractice';

describe('PracticeFeedback', () => {
  const mockFeedback: PracticeFeedbackType = {
    questionId: 'q1',
    isCorrect: true,
    userAnswer: 0,
    correctAnswer: 0,
    explanation: 'This is the explanation for the correct answer.',
    explanationVideo: 'https://example.com/video.mp4',
    suggestions: ['Great job!', 'Keep up the good work.'],
    relatedTopics: ['Algebra'],
    showEncouragement: false,
  };

  const mockIncorrectFeedback: PracticeFeedbackType = {
    questionId: 'q1',
    isCorrect: false,
    userAnswer: 1,
    correctAnswer: 0,
    explanation: 'This is why the correct answer is 0.',
    suggestions: ['Review the basics', 'Practice more problems'],
    relatedTopics: ['Algebra'],
    showEncouragement: true,
    encouragementMessage: 'You\'re doing great! Every question helps you learn.',
  };

  describe('rendering correct answer', () => {
    it('should render correct feedback', () => {
      const { getByText, queryByText } = render(
        <PracticeFeedback feedback={mockFeedback} />
      );

      expect(getByText('Correct!')).toBeTruthy();
      expect(getByText('Your Answer')).toBeTruthy();
      expect(queryByText('Correct Answer')).toBeNull(); // Not shown for correct answers
    });

    it('should show user answer for correct response', () => {
      const { getByText } = render(
        <PracticeFeedback feedback={mockFeedback} />
      );

      expect(getByText('1')).toBeTruthy(); // Answer + 1 for display
    });

    it('should show explanation', () => {
      const { getByText } = render(
        <PracticeFeedback feedback={mockFeedback} />
      );

      expect(getByText('This is the explanation for the correct answer.')).toBeTruthy();
    });

    it('should show suggestions', () => {
      const { getByText } = render(
        <PracticeFeedback feedback={mockFeedback} />
      );

      expect(getByText('Great job!')).toBeTruthy();
      expect(getByText('Keep up the good work.')).toBeTruthy();
    });

    it('should show related topics', () => {
      const { getByText } = render(
        <PracticeFeedback feedback={mockFeedback} />
      );

      expect(getByText('Algebra')).toBeTruthy();
    });

    it('should show video when available', () => {
      const { getByText } = render(
        <PracticeFeedback feedback={mockFeedback} showVideo={true} />
      );

      expect(getByText('Video Explanation')).toBeTruthy();
    });

    it('should not show video when disabled', () => {
      const { queryByText } = render(
        <PracticeFeedback feedback={mockFeedback} showVideo={false} />
      );

      expect(queryByText('Video Explanation')).toBeNull();
    });
  });

  describe('rendering incorrect answer', () => {
    it('should render incorrect feedback', () => {
      const { getByText } = render(
        <PracticeFeedback feedback={mockIncorrectFeedback} />
      );

      expect(getByText('Not quite...')).toBeTruthy();
    });

    it('should show both user and correct answers', () => {
      const { getByText } = render(
        <PracticeFeedback feedback={mockIncorrectFeedback} />
      );

      expect(getByText('Your Answer')).toBeTruthy();
      expect(getByText('Correct Answer')).toBeTruthy();
      expect(getByText('2')).toBeTruthy(); // userAnswer + 1
      expect(getByText('1')).toBeTruthy(); // correctAnswer + 1
    });

    it('should show suggestions for incorrect answers', () => {
      const { getByText } = render(
        <PracticeFeedback feedback={mockIncorrectFeedback} />
      );

      expect(getByText('Review the basics')).toBeTruthy();
      expect(getByText('Practice more problems')).toBeTruthy();
    });

    it('should show encouragement when enabled', () => {
      const { getByText } = render(
        <PracticeFeedback feedback={mockIncorrectFeedback} />
      );

      expect(getByText('You\'re doing great! Every question helps you learn.')).toBeTruthy();
    });
  });

  describe('dismiss functionality', () => {
    it('should show dismiss button when onDismiss is provided', () => {
      const mockOnDismiss = jest.fn();
      const { getByRole } = render(
        <PracticeFeedback
          feedback={mockFeedback}
          onDismiss={mockOnDismiss}
        />
      );

      expect(getByRole('button')).toBeTruthy();
    });

    it('should not show dismiss button when onDismiss is not provided', () => {
      const { queryByRole } = render(
        <PracticeFeedback feedback={mockFeedback} />
      );

      expect(queryByRole('button')).toBeNull();
    });

    it('should call onDismiss when button is pressed', () => {
      const mockOnDismiss = jest.fn();
      const { getByRole } = render(
        <PracticeFeedback
          feedback={mockFeedback}
          onDismiss={mockOnDismiss}
        />
      );

      fireEvent.press(getByRole('button'));

      expect(mockOnDismiss).toHaveBeenCalledTimes(1);
    });
  });

  describe('accessibility', () => {
    it('should have dismiss button accessibility label', () => {
      const mockOnDismiss = jest.fn();
      const { getByRole } = render(
        <PracticeFeedback
          feedback={mockFeedback}
          onDismiss={mockOnDismiss}
        />
      );

      expect(getByRole('button').props.accessibilityLabel).toBe('Dismiss feedback');
    });
  });

  describe('conditional rendering', () => {
    it('should not show related topics section when empty', () => {
      const feedbackWithoutTopics: PracticeFeedbackType = {
        ...mockFeedback,
        relatedTopics: [],
      };

      const { queryByText } = render(
        <PracticeFeedback feedback={feedbackWithoutTopics} />
      );

      expect(queryByText('Related Topics')).toBeNull();
    });

    it('should not show suggestions section when empty', () => {
      const feedbackWithoutSuggestions: PracticeFeedbackType = {
        ...mockFeedback,
        suggestions: [],
      };

      const { queryByText } = render(
        <PracticeFeedback feedback={feedbackWithoutSuggestions} />
      );

      expect(queryByText('Suggestions')).toBeNull();
    });

    it('should not show encouragement when disabled', () => {
      const feedbackWithoutEncouragement: PracticeFeedbackType = {
        ...mockIncorrectFeedback,
        showEncouragement: false,
        encouragementMessage: undefined,
      };

      const { queryByText } = render(
        <PracticeFeedback feedback={feedbackWithoutEncouragement} />
      );

      expect(queryByText('You\'re doing great!')).toBeNull();
    });

    it('should not show video when no video URL', () => {
      const feedbackWithoutVideo: PracticeFeedbackType = {
        ...mockFeedback,
        explanationVideo: undefined,
      };

      const { queryByText } = render(
        <PracticeFeedback feedback={feedbackWithoutVideo} showVideo={true} />
      );

      expect(queryByText('Video Explanation')).toBeNull();
    });
  });

  describe('styling', () => {
    it('should apply custom container style', () => {
      const customStyle = { marginTop: 20 };
      const { getByTestId } = render(
        <PracticeFeedback
          feedback={mockFeedback}
          containerStyle={customStyle}
          testID="practice-feedback"
        />
      );

      const container = getByTestId('practice-feedback');
      expect(container.props.style).toContain(customStyle);
    });

    it('should apply custom title style', () => {
      const customStyle = { color: 'purple' };
      const { getByText } = render(
        <PracticeFeedback
          feedback={mockFeedback}
          titleStyle={customStyle}
        />
      );

      const title = getByText('Correct!');
      expect(title.props.style).toContain(customStyle);
    });
  });

  describe('multiple suggestions', () => {
    it('should render all suggestions', () => {
      const feedbackWithManySuggestions: PracticeFeedbackType = {
        ...mockFeedback,
        suggestions: ['Tip 1', 'Tip 2', 'Tip 3', 'Tip 4'],
      };

      const { getByText } = render(
        <PracticeFeedback feedback={feedbackWithManySuggestions} />
      );

      expect(getByText('Tip 1')).toBeTruthy();
      expect(getByText('Tip 2')).toBeTruthy();
      expect(getByText('Tip 3')).toBeTruthy();
      expect(getByText('Tip 4')).toBeTruthy();
    });
  });

  describe('multiple related topics', () => {
    it('should render all topics', () => {
      const feedbackWithManyTopics: PracticeFeedbackType = {
        ...mockFeedback,
        relatedTopics: ['Algebra', 'Geometry', 'Calculus'],
      };

      const { getByText } = render(
        <PracticeFeedback feedback={feedbackWithManyTopics} />
      );

      expect(getByText('Algebra')).toBeTruthy();
      expect(getByText('Geometry')).toBeTruthy();
      expect(getByText('Calculus')).toBeTruthy();
    });
  });
});
