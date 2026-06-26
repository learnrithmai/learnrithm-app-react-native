/**
 * Quiz Resume Modal Component Tests
 *
 * TDD tests for the QuizResumeModal component
 */

import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import { QuizResumeModal } from '../QuizResumeModal';

// Mock dependencies
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(),
}));

jest.mock('@/services/analytics', () => ({
  logQuizEvent: jest.fn(),
}));

describe('QuizResumeModal', () => {
  const mockOnResume = jest.fn();
  const mockOnRestart = jest.fn();
  const mockOnDismiss = jest.fn();

  const defaultProps = {
    visible: true,
    onResume: mockOnResume,
    onRestart: mockOnRestart,
    onDismiss: mockOnDismiss,
    progressSummary: {
      currentQuestion: 3,
      answeredQuestions: 2,
      score: 150,
      timeElapsed: 120000, // 2 minutes
      completionPercentage: 20,
    },
    quizTitle: 'Math Quiz - Algebra',
    timeLimit: 600000, // 10 minutes
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('rendering', () => {
    it('should render modal when visible', () => {
      const { getByText } = render(<QuizResumeModal {...defaultProps} />);

      expect(getByText('Resume Quiz')).toBeTruthy();
      expect(getByText('Math Quiz - Algebra')).toBeTruthy();
    });

    it('should not render modal when not visible', () => {
      const { queryByText } = render(<QuizResumeModal {...defaultProps} visible={false} />);

      expect(queryByText('Resume Quiz')).toBeNull();
    });

    it('should display progress information', () => {
      const { getByText } = render(<QuizResumeModal {...defaultProps} />);

      expect(getByText('Question 3')).toBeTruthy();
      expect(getByText('2 answered')).toBeTruthy();
      expect(getByText('150 pts')).toBeTruthy();
    });

    it('should display time information', () => {
      const { getByText } = render(<QuizResumeModal {...defaultProps} />);

      expect(getByText(/2:00/)).toBeTruthy(); // 2 minutes formatted
      expect(getByText(/10:00/)).toBeTruthy(); // 10 minutes formatted
    });

    it('should display completion percentage', () => {
      const { getByText } = render(<QuizResumeModal {...defaultProps} />);

      expect(getByText('20%')).toBeTruthy();
    });
  });

  describe('user interactions', () => {
    it('should call onResume when resume button is pressed', async () => {
      const { getByText } = render(<QuizResumeModal {...defaultProps} />);

      const resumeButton = getByText('Resume');
      fireEvent.press(resumeButton);

      expect(mockOnResume).toHaveBeenCalled();
    });

    it('should call onRestart when restart button is pressed', async () => {
      const { getByText } = render(<QuizResumeModal {...defaultProps} />);

      const restartButton = getByText('Start Fresh');
      fireEvent.press(restartButton);

      expect(mockOnRestart).toHaveBeenCalled();
    });

    it('should call onDismiss when dismiss button is pressed', async () => {
      const { getByText } = render(<QuizResumeModal {...defaultProps} />);

      const dismissButton = getByText('Cancel');
      fireEvent.press(dismissButton);

      expect(mockOnDismiss).toHaveBeenCalled();
    });
  });

  describe('time formatting', () => {
    it('should format time correctly for minutes and seconds', () => {
      const props = {
        ...defaultProps,
        progressSummary: {
          ...defaultProps.progressSummary,
          timeElapsed: 3665000, // 61 minutes and 5 seconds
        },
      };

      const { getByText } = render(<QuizResumeModal {...props} />);

      expect(getByText(/61:05/)).toBeTruthy();
    });

    it('should show 0:00 for no time elapsed', () => {
      const props = {
        ...defaultProps,
        progressSummary: {
          ...defaultProps.progressSummary,
          timeElapsed: 0,
        },
      };

      const { getByText } = render(<QuizResumeModal {...props} />);

      expect(getByText('0:00')).toBeTruthy();
    });
  });

  describe('edge cases', () => {
    it('should handle missing progress summary gracefully', () => {
      const { getByText } = render(
        <QuizResumeModal
          {...defaultProps}
          progressSummary={undefined as any}
        />
      );

      expect(getByText('Resume Quiz')).toBeTruthy();
    });

    it('should handle missing quiz title', () => {
      const { queryByText } = render(
        <QuizResumeModal
          {...defaultProps}
          quizTitle={undefined as any}
        />
      );

      expect(queryByText('Math Quiz - Algebra')).toBeNull();
    });

    it('should handle 100% completion', () => {
      const props = {
        ...defaultProps,
        progressSummary: {
          ...defaultProps.progressSummary,
          completionPercentage: 100,
        },
      };

      const { getByText } = render(<QuizResumeModal {...props} />);

      expect(getByText('100%')).toBeTruthy();
    });

    it('should handle 0% completion', () => {
      const props = {
        ...defaultProps,
        progressSummary: {
          ...defaultProps.progressSummary,
          completionPercentage: 0,
        },
      };

      const { getByText } = render(<QuizResumeModal {...props} />);

      expect(getByText('0%')).toBeTruthy();
    });
  });

  describe('accessibility', () => {
    it('should have accessible buttons', () => {
      const { getByRole } = render(<QuizResumeModal {...defaultProps} />);

      const resumeButton = getByRole('button');
      expect(resumeButton).toBeTruthy();
    });
  });
});