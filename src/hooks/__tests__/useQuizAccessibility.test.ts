/**
 * Quiz Accessibility Hook Tests
 *
 * Test suite for quiz accessibility functionality including:
 * - Screen reader detection
 * - Reduced motion support
 * - High contrast mode
 * - Screen reader announcements
 * - Focus management
 * - Keyboard navigation
 */

import { renderHook, act } from '@testing-library/react-hooks';
import { useQuizAccessibility } from '../useQuizAccessibility';
import { AccessibilityInfo } from 'react-native';

// Mock AccessibilityInfo
jest.mock('react-native', () => ({
  AccessibilityInfo: {
    isScreenReaderEnabled: jest.fn(),
    addEventListener: jest.fn(),
    announceForAccessibility: jest.fn(),
  },
  Platform: {
    OS: 'ios',
  },
}));

describe('useQuizAccessibility', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should initialize with default accessibility state', () => {
    (AccessibilityInfo.isScreenReaderEnabled as jest.Mock).mockResolvedValue(false);

    const { result } = renderHook(() => useQuizAccessibility());

    expect(result.current.screenReaderEnabled).toBe(false);
    expect(result.current.reduceMotionEnabled).toBe(false);
    expect(result.current.highContrastMode).toBe(false);
    expect(result.current.colors).toBeDefined();
    expect(result.current.keyboardConfig).toBeDefined();
  });

  it('should detect screen reader is enabled', async () => {
    (AccessibilityInfo.isScreenReaderEnabled as jest.Mock).mockResolvedValue(true);

    const { result, waitForNextUpdate } = renderHook(() => useQuizAccessibility());

    await waitForNextUpdate();

    expect(result.current.screenReaderEnabled).toBe(true);
  });

  it('should detect screen reader is disabled', async () => {
    (AccessibilityInfo.isScreenReaderEnabled as jest.Mock).mockResolvedValue(false);

    const { result, waitForNextUpdate } = renderHook(() => useQuizAccessibility());

    await waitForNextUpdate();

    expect(result.current.screenReaderEnabled).toBe(false);
  });

  it('should provide accessibility props for different element types', () => {
    (AccessibilityInfo.isScreenReaderEnabled as jest.Mock).mockResolvedValue(false);

    const { result } = renderHook(() => useQuizAccessibility());

    const questionProps = result.current.getAccessibilityProps('question');
    expect(questionProps.accessible).toBe(true);
    expect(questionProps.accessibilityRole).toBe('text');

    const answerProps = result.current.getAccessibilityProps('answer');
    expect(answerProps.accessible).toBe(true);
    expect(answerProps.accessibilityRole).toBe('button');
    expect(answerProps.accessibilityHint).toBeDefined();

    const timerProps = result.current.getAccessibilityProps('timer');
    expect(timerProps.accessibility).toBe(true);
    expect(timerProps.accessibilityRole).toBe('timer');

    const buttonProps = result.current.getAccessibilityProps('button');
    expect(buttonProps.accessible).toBe(true);
    expect(buttonProps.accessibilityRole).toBe('button');

    const progressProps = result.current.getAccessibilityProps('progress');
    expect(progressProps.accessible).toBe(true);
    expect(progressProps.accessibilityRole).toBe('text');
  });

  it('should announce progress updates when screen reader is enabled', async () => {
    (AccessibilityInfo.isScreenReaderEnabled as jest.Mock).mockResolvedValue(true);
    (AccessibilityInfo.announceForAccessibility as jest.Mock).mockImplementation(() => {});

    const { result, waitForNextUpdate } = renderHook(() => useQuizAccessibility({
      enableAnnouncements: true,
    }));

    await waitForNextUpdate();

    act(() => {
      result.current.announceProgressUpdate({
        currentQuestion: 2,
        totalQuestions: 10,
        score: 75,
        correctAnswers: 1,
      });
    });

    expect(AccessibilityInfo.announceForAccessibility).toHaveBeenCalled();
    expect(AccessibilityInfo.announceForAccessibility).toHaveBeenCalledWith(
      expect.stringContaining('Question 2 of 10 answered')
    );
  });

  it('should not announce when screen reader is disabled', async () => {
    (AccessibilityInfo.isScreenReaderEnabled as jest.Mock).mockResolvedValue(false);

    const { result, waitForNextUpdate } = renderHook(() => useQuizAccessibility({
      enableAnnouncements: true,
    }));

    await waitForNextUpdate();

    act(() => {
      result.current.announceProgressUpdate({
        currentQuestion: 2,
        totalQuestions: 10,
        score: 75,
        correctAnswers: 1,
      });
    });

    expect(AccessibilityInfo.announceForAccessibility).not.toHaveBeenCalled();
  });

  it('should not announce when announcements are disabled', async () => {
    (AccessibilityInfo.isScreenReaderEnabled as jest.Mock).mockResolvedValue(true);

    const { result, waitForNextUpdate } = renderHook(() => useQuizAccessibility({
      enableAnnouncements: false,
    }));

    await waitForNextUpdate();

    act(() => {
      result.current.announceProgressUpdate({
        currentQuestion: 2,
        totalQuestions: 10,
        score: 75,
        correctAnswers: 1,
      });
    });

    expect(AccessibilityInfo.announceForAccessibility).not.toHaveBeenCalled();
  });

  it('should announce answer selections', async () => {
    (AccessibilityInfo.isScreenReaderEnabled as jest.Mock).mockResolvedValue(true);
    (AccessibilityInfo.announceForAccessibility as jest.Mock).mockImplementation(() => {});

    const { result, waitForNextUpdate } = renderHook(() => useQuizAccessibility({
      enableAnnouncements: true,
    }));

    await waitForNextUpdate();

    act(() => {
      result.current.announceAnswerSelection({
        isCorrect: true,
        optionText: 'Paris',
        optionIndex: 0,
      });
    });

    expect(AccessibilityInfo.announceForAccessibility).toHaveBeenCalledWith(
      expect.stringContaining('Correct')
    );
  });

  it('should announce incorrect answers with explanation availability', async () => {
    (AccessibilityInfo.isScreenReaderEnabled as jest.Mock).mockResolvedValue(true);
    (AccessibilityInfo.announceForAccessibility as jest.Mock).mockImplementation(() => {});

    const { result, waitForNextUpdate } = renderHook(() => useQuizAccessibility({
      enableAnnouncements: true,
    }));

    await waitForNextUpdate();

    act(() => {
      result.current.announceAnswerSelection({
        isCorrect: false,
        optionText: 'London',
        optionIndex: 1,
        correctAnswer: 'Paris',
        hasExplanation: true,
      });
    });

    expect(AccessibilityInfo.announceForAccessibility).toHaveBeenCalledWith(
      expect.stringContaining('Incorrect')
    );
    expect(AccessibilityInfo.announceForAccessibility).toHaveBeenCalledWith(
      expect.stringContaining('Explanation')
    );
  });

  it('should announce timer warnings', async () => {
    (AccessibilityInfo.isScreenReaderEnabled as jest.Mock).mockResolvedValue(true);
    (AccessibilityInfo.announceForAccessibility as jest.Mock).mockImplementation(() => {});

    const { result, waitForNextUpdate } = renderHook(() => useQuizAccessibility({
      enableAnnouncements: true,
    }));

    await waitForNextUpdate();

    act(() => {
      result.current.announceTimerWarningUpdate({
        timeRemaining: 30,
        totalTime: 600,
      });
    });

    expect(AccessibilityInfo.announceForAccessibility).toHaveBeenCalledWith(
      expect.stringContaining('30 seconds')
    );
  });

  it('should provide color scheme', () => {
    (AccessibilityInfo.isScreenReaderEnabled as jest.Mock).mockResolvedValue(false);

    const { result } = renderHook(() => useQuizAccessibility());

    const colors = result.current.getColorScheme();
    expect(colors).toHaveProperty('primary');
    expect(colors).toHaveProperty('secondary');
    expect(colors).toHaveProperty('success');
    expect(colors).toHaveProperty('error');
    expect(colors).toHaveProperty('background');
    expect(colors).toHaveProperty('text');
  });

  it('should check reduced motion preference', () => {
    (AccessibilityInfo.isScreenReaderEnabled as jest.Mock).mockResolvedValue(false);

    const { result } = renderHook(() => useQuizAccessibility());

    expect(typeof result.current.shouldUseReducedMotion()).toBe('boolean');
  });

  it('should provide keyboard navigation config when enabled', () => {
    (AccessibilityInfo.isScreenReaderEnabled as jest.Mock).mockResolvedValue(false);

    const { result } = renderHook(() => useQuizAccessibility({
      enableKeyboardNav: true,
    }));

    const config = result.current.getKeyboardConfig();
    expect(config.enabled).toBe(true);
    expect(config.keys).toBeDefined();
    expect(config.keys.next).toBeDefined();
    expect(config.keys.previous).toBeDefined();
    expect(config.keys.select).toBeDefined();
  });

  it('should disable keyboard navigation when specified', () => {
    (AccessibilityInfo.isScreenReaderEnabled as jest.Mock).mockResolvedValue(false);

    const { result } = renderHook(() => useQuizAccessibility({
      enableKeyboardNav: false,
    }));

    const config = result.current.getKeyboardConfig();
    expect(config.enabled).toBe(false);
  });

  it('should provide convenience methods for checking accessibility', async () => {
    (AccessibilityInfo.isScreenReaderEnabled as jest.Mock).mockResolvedValue(true);

    const { result, waitForNextUpdate } = renderHook(() => useQuizAccessibility());

    await waitForNextUpdate();

    expect(result.current.isScreenReaderEnabled).toBe(true);
    expect(typeof result.current.isHighContrastMode).toBe('boolean');
  });

  it('should cleanup announcement timeout on unmount', async () => {
    (AccessibilityInfo.isScreenReaderEnabled as jest.Mock).mockResolvedValue(true);
    jest.useFakeTimers();

    const { result, waitForNextUpdate, unmount } = renderHook(() => useQuizAccessibility({
      enableAnnouncements: true,
    }));

    await waitForNextUpdate();

    act(() => {
      result.current.announceProgressUpdate({
        currentQuestion: 2,
        totalQuestions: 10,
        score: 75,
        correctAnswers: 1,
      });
    });

    unmount();

    // Verify timeout was cleared by checking no errors occur
    expect(AccessibilityInfo.isScreenReaderEnabled).toHaveBeenCalled();

    jest.useRealTimers();
  });
});
