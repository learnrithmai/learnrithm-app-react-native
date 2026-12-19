/**
 * QuizShareButton Component Tests
 *
 * TDD tests for QuizShareButton component including:
 * - Component rendering
 * - Platform selection
 * - Share functionality
 * - Loading states
 * - Error handling
 * - Clipboard integration
 */

import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import { QuizShareButton } from '../QuizShareButton';
import * as Sharing from 'expo-sharing';
import * as Clipboard from 'expo-clipboard';
import { Share } from 'react-native';
import { logQuizEvent } from '@/services/analytics';

// Mock dependencies
jest.mock('expo-sharing', () => ({
  isAvailableAsync: jest.fn(() => Promise.resolve(true)),
  shareAsync: jest.fn(() => Promise.resolve()),
}));

jest.mock('expo-clipboard', () => ({
  setStringAsync: jest.fn(() => Promise.resolve()),
}));

jest.mock('react-native/Libraries/Share/Share', () => ({
  share: jest.fn(() => Promise.resolve({ action: Share.sharedAction })),
}));

jest.mock('@/lib/haptics', () => ({
  haptic: { tap: jest.fn(), select: jest.fn(), success: jest.fn(), error: jest.fn() },
}));
import { haptic } from '@/lib/haptics';

jest.mock('@/utils/quizSharingUtils', () => ({
  shareQuizResult: jest.fn(() => Promise.resolve({ success: true, completed: true })),
  generateShareText: jest.fn(() => 'Mock share text'),
  formatForTwitter: jest.fn(() => 'Mock Twitter text'),
  formatForFacebook: jest.fn(() => 'Mock Facebook text'),
  formatForLinkedIn: jest.fn(() => 'Mock LinkedIn text'),
  formatForWhatsApp: jest.fn(() => 'Mock WhatsApp text'),
}));

jest.mock('@/services/analytics', () => ({
  logQuizEvent: jest.fn(() => Promise.resolve()),
  ANALYTICS_PARAMS: {
    SHARE_PLATFORM: 'share_platform',
    SHARE_FORMAT: 'share_format',
    SCORE: 'score',
    TOTAL_QUESTIONS: 'total_questions',
  },
}));

// Mock test data
const mockShareData = {
  quizTitle: 'Mathematics Quiz',
  score: 8,
  totalQuestions: 10,
  percentage: 80,
  timeTaken: 300,
  completedAt: '2025-06-25T10:30:00Z',
  topics: ['Algebra', 'Geometry'],
  analysis: {
    strengths: ['Problem solving', 'Critical thinking'],
    improvements: ['Speed', 'Accuracy'],
  },
  resultUrl: 'https://learnrithm.com/quiz/results/test-123',
};

describe('QuizShareButton Component', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Rendering', () => {
    it('should render share button', () => {
      const { getByTestId } = render(
        <QuizShareButton shareData={mockShareData} />
      );

      expect(getByTestId('quiz-share-button')).toBeTruthy();
    });

    it('should render with custom title', () => {
      const { getByText } = render(
        <QuizShareButton shareData={mockShareData} title="Share Results" />
      );

      expect(getByText('Share Results')).toBeTruthy();
    });

    it('should render with icon', () => {
      const { getByTestId } = render(
        <QuizShareButton shareData={mockShareData} showIcon={true} />
      );

      expect(getByTestId('quiz-share-icon')).toBeTruthy();
    });

    it('should render in disabled state', () => {
      const { getByTestId } = render(
        <QuizShareButton shareData={mockShareData} disabled={true} />
      );

      const button = getByTestId('quiz-share-button');
      expect(button.props.accessibilityState.disabled).toBe(true);
    });

    it('should render with compact variant', () => {
      const { getByTestId } = render(
        <QuizShareButton shareData={mockShareData} variant="compact" />
      );

      expect(getByTestId('quiz-share-button')).toBeTruthy();
    });
  });

  describe('Platform Selection', () => {
    it('should show platform options when pressed', async () => {
      const { getByTestId, getByText } = render(
        <QuizShareButton shareData={mockShareData} />
      );

      const button = getByTestId('quiz-share-button');
      fireEvent.press(button);

      await waitFor(() => {
        expect(getByText('Share Results')).toBeTruthy();
      });
    });

    it('should show all available platforms', async () => {
      const { getByTestId, getByText } = render(
        <QuizShareButton shareData={mockShareData} />
      );

      fireEvent.press(getByTestId('quiz-share-button'));

      await waitFor(() => {
        expect(getByText('Twitter')).toBeTruthy();
        expect(getByText('Facebook')).toBeTruthy();
        expect(getByText('LinkedIn')).toBeTruthy();
        expect(getByText('WhatsApp')).toBeTruthy();
        expect(getByText('Copy')).toBeTruthy();
      });
    });

    it('should filter platforms when platforms prop is provided', async () => {
      const { getByTestId, getByText, queryByText } = render(
        <QuizShareButton
          shareData={mockShareData}
          platforms={['twitter', 'linkedin']}
        />
      );

      fireEvent.press(getByTestId('quiz-share-button'));

      await waitFor(() => {
        expect(getByText('Twitter')).toBeTruthy();
        expect(getByText('LinkedIn')).toBeTruthy();
        expect(queryByText('Facebook')).toBeNull();
      });
    });
  });

  describe('Share Functionality', () => {
    it('should trigger native share for Twitter platform', async () => {
      const { getByTestId, getByText } = render(
        <QuizShareButton shareData={mockShareData} />
      );

      fireEvent.press(getByTestId('quiz-share-button'));

      await waitFor(() => {
        fireEvent.press(getByText('Twitter'));
      });

      await waitFor(() => {
        expect(Share.share).toHaveBeenCalled();
        expect(logQuizEvent).toHaveBeenCalledWith(
          'QUIZ_RESULT_SHARED',
          expect.objectContaining({
            share_platform: 'twitter',
            share_format: 'text',
          })
        );
      });
    });

    it('should trigger native share for Facebook platform', async () => {
      const { getByTestId, getByText } = render(
        <QuizShareButton shareData={mockShareData} />
      );

      fireEvent.press(getByTestId('quiz-share-button'));
      await waitFor(() => {
        fireEvent.press(getByText('Facebook'));
      });

      await waitFor(() => {
        expect(Share.share).toHaveBeenCalled();
        expect(logQuizEvent).toHaveBeenCalledWith(
          'QUIZ_RESULT_SHARED',
          expect.objectContaining({
            share_platform: 'facebook',
            share_format: 'text',
          })
        );
      });
    });

    it('should copy to clipboard for Copy platform', async () => {
      const { getByTestId, getByText } = render(
        <QuizShareButton shareData={mockShareData} />
      );

      fireEvent.press(getByTestId('quiz-share-button'));
      await waitFor(() => {
        fireEvent.press(getByText('Copy'));
      });

      await waitFor(() => {
        expect(Clipboard.setStringAsync).toHaveBeenCalled();
        expect(logQuizEvent).toHaveBeenCalledWith(
          'QUIZ_RESULT_SHARED',
          expect.objectContaining({
            share_platform: 'copy',
            share_format: 'text',
          })
        );
      });
    });

    it('should show success message after copying', async () => {
      const { getByTestId, getByText } = render(
        <QuizShareButton shareData={mockShareData} />
      );

      fireEvent.press(getByTestId('quiz-share-button'));
      await waitFor(() => {
        fireEvent.press(getByText('Copy'));
      });

      await waitFor(() => {
        expect(getByText('Copied!')).toBeTruthy();
      });
    });

    it('should call onShare callback with platform', async () => {
      const onShareMock = jest.fn();
      const { getByTestId, getByText } = render(
        <QuizShareButton
          shareData={mockShareData}
          onShare={onShareMock}
        />
      );

      fireEvent.press(getByTestId('quiz-share-button'));
      await waitFor(() => {
        fireEvent.press(getByText('Twitter'));
      });

      await waitFor(() => {
        expect(onShareMock).toHaveBeenCalledWith('twitter');
      });
    });

    it('should call onShareComplete callback', async () => {
      const onShareCompleteMock = jest.fn();
      const { getByTestId, getByText } = render(
        <QuizShareButton
          shareData={mockShareData}
          onShareComplete={onShareCompleteMock}
        />
      );

      fireEvent.press(getByTestId('quiz-share-button'));
      await waitFor(() => {
        fireEvent.press(getByText('Copy'));
      });

      await waitFor(() => {
        expect(onShareCompleteMock).toHaveBeenCalled();
      });
    });

    it('should log analytics event with score data', async () => {
      const { getByTestId, getByText } = render(
        <QuizShareButton shareData={mockShareData} />
      );

      fireEvent.press(getByTestId('quiz-share-button'));
      await waitFor(() => {
        fireEvent.press(getByText('LinkedIn'));
      });

      await waitFor(() => {
        expect(logQuizEvent).toHaveBeenCalledWith(
          'QUIZ_RESULT_SHARED',
          expect.objectContaining({
            score: 8,
            total_questions: 10,
          })
        );
      });
    });
  });

  describe('Loading States', () => {
    it('should show loading indicator during share operation', async () => {
      const { getByTestId, getByText, queryByTestId } = render(
        <QuizShareButton shareData={mockShareData} />
      );

      fireEvent.press(getByTestId('quiz-share-button'));

      // Platform selection should not show loading
      expect(queryByTestId('loading-indicator')).toBeNull();

      await waitFor(() => {
        fireEvent.press(getByText('Twitter'));
      });

      // Loading should appear during share
      await waitFor(() => {
        expect(getByTestId('loading-indicator')).toBeTruthy();
      });
    });

    it('should disable button during loading', async () => {
      const { getByTestId } = render(
        <QuizShareButton shareData={mockShareData} />
      );

      fireEvent.press(getByTestId('quiz-share-button'));

      await waitFor(() => {
        expect(getByTestId('quiz-share-button').props.accessibilityState.disabled).toBe(true);
      });
    });
  });

  describe('Error Handling', () => {
    it('should handle share errors gracefully', async () => {
      const mockError = new Error('Share failed');
      (Share.share as jest.Mock).mockRejectedValueOnce(mockError);

      const onErrorMock = jest.fn();
      const { getByTestId, getByText } = render(
        <QuizShareButton
          shareData={mockShareData}
          onError={onErrorMock}
        />
      );

      fireEvent.press(getByTestId('quiz-share-button'));
      await waitFor(() => {
        fireEvent.press(getByText('Twitter'));
      });

      await waitFor(() => {
        expect(onErrorMock).toHaveBeenCalledWith(mockError);
      });
    });

    it('should show error message', async () => {
      const mockError = new Error('Share failed');
      (Share.share as jest.Mock).mockRejectedValueOnce(mockError);

      const { getByTestId, getByText } = render(
        <QuizShareButton shareData={mockShareData} />
      );

      fireEvent.press(getByTestId('quiz-share-button'));
      await waitFor(() => {
        fireEvent.press(getByText('Twitter'));
      });

      await waitFor(() => {
        expect(getByText(/failed|error/i)).toBeTruthy();
      });
    });
  });

  describe('Variants and Styling', () => {
    it('should render with primary variant styling', () => {
      const { getByTestId } = render(
        <QuizShareButton shareData={mockShareData} variant="primary" />
      );

      const button = getByTestId('quiz-share-button');
      expect(button).toBeTruthy();
    });

    it('should render with minimal variant styling', () => {
      const { getByTestId } = render(
        <QuizShareButton shareData={mockShareData} variant="minimal" />
      );

      const button = getByTestId('quiz-share-button');
      expect(button).toBeTruthy();
    });

    it('should apply custom styles', () => {
      const customStyle = { backgroundColor: 'red' };
      const { getByTestId } = render(
        <QuizShareButton
          shareData={mockShareData}
          style={customStyle}
        />
      );

      const button = getByTestId('quiz-share-button');
      expect(button).toBeTruthy();
    });
  });

  describe('Accessibility', () => {
    it('should have proper accessibility label', () => {
      const { getByLabelText } = render(
        <QuizShareButton shareData={mockShareData} />
      );

      expect(getByLabelText('Share quiz results')).toBeTruthy();
    });

    it('should have accessibility hint', () => {
      const { getByRole } = render(
        <QuizShareButton shareData={mockShareData} />
      );

      const button = getByRole('button');
      expect(button.props.accessibilityHint).toBeDefined();
    });
  });
});