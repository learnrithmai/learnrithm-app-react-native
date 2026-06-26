/**
 * Accessible Quiz Components Tests
 *
 * Comprehensive test suite for accessible quiz components including:
 * - Accessibility labels and hints
 * - Screen reader announcements
 * - Focus management
 * - State announcements
 * - WCAG compliance
 */

import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import {
  AccessibleQuizButton,
  AccessibleQuizOption,
  AccessibleQuizProgress,
  AccessibleQuizTimer,
  AccessibleQuizQuestion,
  AccessibleQuizFeedback,
  AccessibilityWrapper,
} from '../AccessibleQuizComponents';
import { QuizScreenReaderAnnouncer } from '@/utils/accessibility/quizAccessibility';
import { AccessibilityInfo } from 'react-native';

// Mock AccessibilityInfo
jest.mock('react-native', () => ({
  ...jest.requireActual('react-native'),
  AccessibilityInfo: {
    isScreenReaderEnabled: jest.fn(),
    isReduceTransparencyEnabled: jest.fn(),
    isReduceMotionEnabled: jest.fn(),
    announceForAccessibility: jest.fn(),
    addEventListener: jest.fn(),
  },
}));

// Mock screen announcer
jest.mock('@/utils/accessibility/quizAccessibility', () => ({
  ...jest.requireActual('@/utils/accessibility/quizAccessibility'),
  QuizScreenReaderAnnouncer: {
    announce: jest.fn(),
    announceAnswerSubmission: jest.fn(),
    announceTimerWarning: jest.fn(),
    clearQueue: jest.fn(),
  },
}));

describe('AccessibleQuizButton', () => {
  const mockOnPress = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should render with proper accessibility role', () => {
    const { getByRole } = render(
      <AccessibleQuizButton title="Submit" onPress={mockOnPress} />
    );

    const button = getByRole('button');
    expect(button.props.accessibilityRole).toBe('button');
  });

  it('should have proper accessibility label', () => {
    const { getByRole } = render(
      <AccessibleQuizButton title="Submit answer" onPress={mockOnPress} />
    );

    const button = getByRole('button');
    expect(button.props.accessibilityLabel).toBe('Submit answer');
  });

  it('should have accessibility hint when provided', () => {
    const { getByRole } = render(
      <AccessibleQuizButton
        title="Submit"
        onPress={mockOnPress}
        accessibilityHint="Submit your answer for grading"
      />
    );

    const button = getByRole('button');
    expect(button.props.accessibilityHint).toBe('Submit your answer for grading');
  });

  it('should indicate disabled state', () => {
    const { getByRole } = render(
      <AccessibleQuizButton title="Submit" onPress={mockOnPress} disabled={true} />
    );

    const button = getByRole('button');
    expect(button.props.accessibilityState.disabled).toBe(true);
  });

  it('should announce when pressed', () => {
    const { getByRole } = render(
      <AccessibleQuizButton
        title="Submit"
        onPress={mockOnPress}
        announcement="Answer submitted"
      />
    );

    const button = getByRole('button');
    fireEvent.press(button);

    expect(QuizScreenReaderAnnouncer.announce).toHaveBeenCalledWith({
      message: 'Answer submitted',
      timing: 'immediate',
      priority: 'medium',
    });
  });

  it('should not announce when disabled', () => {
    const { getByRole } = render(
      <AccessibleQuizButton
        title="Submit"
        onPress={mockOnPress}
        disabled={true}
        announcement="Answer submitted"
      />
    );

    const button = getByRole('button');
    fireEvent.press(button);

    expect(QuizScreenReaderAnnouncer.announce).not.toHaveBeenCalled();
    expect(mockOnPress).not.toHaveBeenCalled();
  });

  it('should render correct variant', () => {
    const { getByRole, rerender } = render(
      <AccessibleQuizButton title="Submit" onPress={mockOnPress} variant="correct" />
    );

    const button = getByRole('button');
    expect(button).toBeTruthy();

    rerender(
      <AccessibleQuizButton title="Submit" onPress={mockOnPress} variant="incorrect" />
    );
    expect(getByRole('button')).toBeTruthy();
  });

  it('should render different sizes', () => {
    const sizes: Array<'small' | 'medium' | 'large'> = ['small', 'medium', 'large'];

    sizes.forEach((size) => {
      const { getByRole } = render(
        <AccessibleQuizButton title="Submit" onPress={mockOnPress} size={size} />
      );
      expect(getByRole('button')).toBeTruthy();
    });
  });
});

describe('AccessibleQuizOption', () => {
  const mockOnPress = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should render with proper accessibility role', () => {
    const { getByRole } = render(
      <AccessibleQuizOption
        text="Option 1"
        index={0}
        isSelected={false}
        onPress={mockOnPress}
      />
    );

    const option = getByRole('radio');
    expect(option.props.accessibilityRole).toBe('radio');
  });

  it('should have descriptive accessibility label', () => {
    const { getByRole } = render(
      <AccessibleQuizOption
        text="Paris is the capital"
        index={0}
        isSelected={false}
        onPress={mockOnPress}
      />
    );

    const option = getByRole('radio');
    expect(option.props.accessibilityLabel).toBe('First option. Paris is the capital');
  });

  it('should include selection state in label when selected', () => {
    const { getByRole } = render(
      <AccessibleQuizOption
        text="Paris is the capital"
        index={0}
        isSelected={true}
        onPress={mockOnPress}
      />
    );

    const option = getByRole('radio');
    expect(option.props.accessibilityLabel).toContain('selected');
  });

  it('should indicate selected state', () => {
    const { getByRole } = render(
      <AccessibleQuizOption
        text="Option 1"
        index={0}
        isSelected={true}
        onPress={mockOnPress}
      />
    );

    const option = getByRole('radio');
    expect(option.props.accessibilityState.selected).toBe(true);
  });

  it('should show correct state when revealed', () => {
    const { getByRole } = render(
      <AccessibleQuizOption
        text="Paris is the capital"
        index={0}
        isSelected={false}
        isCorrect={true}
        showCorrect={true}
        onPress={mockOnPress}
      />
    );

    const option = getByRole('radio');
    expect(option.props.accessibilityLabel).toContain('correct answer');
  });

  it('should announce when pressed', () => {
    const { getByRole } = render(
      <AccessibleQuizOption
        text="Option 1"
        index={0}
        isSelected={false}
        onPress={mockOnPress}
      />
    );

    const option = getByRole('radio');
    fireEvent.press(option);

    expect(QuizScreenReaderAnnouncer.announce).toHaveBeenCalledWith(
      expect.objectContaining({
        message: expect.stringContaining('Selected'),
      })
    );
  });

  it('should announce deselection', () => {
    const { getByRole } = render(
      <AccessibleQuizOption
        text="Option 1"
        index={0}
        isSelected={true}
        onPress={mockOnPress}
      />
    );

    const option = getByRole('radio');
    fireEvent.press(option);

    expect(QuizScreenReaderAnnouncer.announce).toHaveBeenCalledWith(
      expect.objectContaining({
        message: expect.stringContaining('Deselected'),
      })
    );
  });

  it('should be disabled when appropriate', () => {
    const { getByRole } = render(
      <AccessibleQuizOption
        text="Option 1"
        index={0}
        isSelected={false}
        onPress={mockOnPress}
        disabled={true}
      />
    );

    const option = getByRole('radio');
    expect(option.props.accessibilityState.disabled).toBe(true);
  });

  it('should not respond to press when disabled', () => {
    const { getByRole } = render(
      <AccessibleQuizOption
        text="Option 1"
        index={0}
        isSelected={false}
        onPress={mockOnPress}
        disabled={true}
      />
    );

    const option = getByRole('radio');
    fireEvent.press(option);

    expect(mockOnPress).not.toHaveBeenCalled();
  });
});

describe('AccessibleQuizProgress', () => {
  it('should render with progressbar role', () => {
    const { getByRole } = render(
      <AccessibleQuizProgress current={5} total={10} />
    );

    const progress = getByRole('progressbar');
    expect(progress.props.accessibilityRole).toBe('progressbar');
  });

  it('should have descriptive accessibility label', () => {
    const { getByRole } = render(
      <AccessibleQuizProgress current={5} total={10} />
    );

    const progress = getByRole('progressbar');
    expect(progress.props.accessibilityLabel).toBe(
      'Progress: 5 of 10 questions answered, 50 percent complete'
    );
  });

  it('should handle 0 progress', () => {
    const { getByRole } = render(
      <AccessibleQuizProgress current={0} total={10} />
    );

    const progress = getByRole('progressbar');
    expect(progress.props.accessibilityLabel).toContain('0 of 10');
  });

  it('should handle complete progress', () => {
    const { getByRole } = render(
      <AccessibleQuizProgress current={10} total={10} />
    );

    const progress = getByRole('progressbar');
    expect(progress.props.accessibilityLabel).toContain('10 of 10');
    expect(progress.props.accessibilityLabel).toContain('100 percent');
  });

  it('should display progress visually', () => {
    const { getByTestId } = render(
      <AccessibleQuizProgress current={7} total={10} />
    );

    const progressContainer = getByTestId('quiz-progress');
    expect(progressContainer).toBeTruthy();
  });
});

describe('AccessibleQuizTimer', () => {
  it('should render with timer role', () => {
    const { getByRole } = render(
      <AccessibleQuizTimer timeRemaining={60} totalTime={300} />
    );

    const timer = getByRole('timer');
    expect(timer.props.accessibilityRole).toBe('timer');
  });

  it('should have descriptive accessibility label', () => {
    const { getByRole } = render(
      <AccessibleQuizTimer timeRemaining={90} totalTime={300} />
    );

    const timer = getByRole('timer');
    expect(timer.props.accessibilityLabel).toBe('Time remaining: 1 minutes 30 seconds');
  });

  it('should announce timer warnings', async () => {
    const mockOnWarning = jest.fn();

    const { getByRole, rerender } = render(
      <AccessibleQuizTimer timeRemaining={60} totalTime={300} onWarning={mockOnWarning} />
    );

    rerender(
      <AccessibleQuizTimer timeRemaining={30} totalTime={300} onWarning={mockOnWarning} />
    );

    await waitFor(() => {
      expect(QuizScreenReaderAnnouncer.announceTimerWarning).toHaveBeenCalledWith(30);
    });
  });

  it('should announce critical warnings', async () => {
    const { getByRole, rerender } = render(
      <AccessibleQuizTimer timeRemaining={10} totalTime={300} />
    );

    rerender(
      <AccessibleQuizTimer timeRemaining={5} totalTime={300} />
    );

    await waitFor(() => {
      expect(QuizScreenReaderAnnouncer.announceTimerWarning).toHaveBeenCalledWith(5);
    });
  });

  it('should call warning callback', async () => {
    const mockOnWarning = jest.fn();

    const { rerender } = render(
      <AccessibleQuizTimer timeRemaining={30} totalTime={300} onWarning={mockOnWarning} />
    );

    rerender(
      <AccessibleQuizTimer timeRemaining={10} totalTime={300} onWarning={mockOnWarning} />
    );

    await waitFor(() => {
      expect(mockOnWarning).toHaveBeenCalledWith(10);
    });
  });

  it('should display timer text visually', () => {
    const { getByTestId } = render(
      <AccessibleQuizTimer timeRemaining={90} totalTime={300} />
    );

    const timer = getByTestId('quiz-timer');
    expect(timer).toBeTruthy();
  });
});

describe('AccessibleQuizQuestion', () => {
  it('should render with header role', () => {
    const { getByRole } = render(
      <AccessibleQuizQuestion
        questionText="What is the capital of France?"
        questionNumber={1}
        totalQuestions={10}
      />
    );

    const question = getByRole('header');
    expect(question.props.accessibilityRole).toBe('header');
  });

  it('should have comprehensive accessibility label', () => {
    const { getByRole } = render(
      <AccessibleQuizQuestion
        questionText="What is the capital of France?"
        questionNumber={1}
        totalQuestions={10}
        difficulty="medium"
      />
    );

    const question = getByRole('header');
    expect(question.props.accessibilityLabel).toBe(
      'Question 1 of 10, medium difficulty. What is the capital of France?'
    );
  });

  it('should include question text in label', () => {
    const { getByRole } = render(
      <AccessibleQuizQuestion
        questionText="What is 2 + 2?"
        questionNumber={3}
        totalQuestions={20}
      />
    );

    const question = getByRole('header');
    expect(question.props.accessibilityLabel).toContain('What is 2 + 2?');
  });

  it('should display question number', () => {
    const { getByTestId } = render(
      <AccessibleQuizQuestion
        questionText="What is 2 + 2?"
        questionNumber={5}
        totalQuestions={10}
      />
    );

    const question = getByTestId('quiz-question');
    expect(question).toBeTruthy();
  });

  it('should display difficulty badge when provided', () => {
    const { getByText } = render(
      <AccessibleQuizQuestion
        questionText="What is 2 + 2?"
        questionNumber={1}
        totalQuestions={10}
        difficulty="hard"
      />
    );

    const badge = getByText('hard');
    expect(badge).toBeTruthy();
  });
});

describe('AccessibleQuizFeedback', () => {
  const mockOnClose = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should render with alert role', () => {
    const { getByRole } = render(
      <AccessibleQuizFeedback
        isCorrect={true}
        score={10}
        onClose={mockOnClose}
      />
    );

    const feedback = getByRole('alert');
    expect(feedback.props.accessibilityRole).toBe('alert');
  });

  it('should announce on mount', () => {
    render(
      <AccessibleQuizFeedback
        isCorrect={true}
        score={10}
        streak={3}
      />
    );

    expect(QuizScreenReaderAnnouncer.announceAnswerSubmission).toHaveBeenCalledWith(true, 3);
  });

  it('should have descriptive accessibility label', () => {
    const { getByRole } = render(
      <AccessibleQuizFeedback
        isCorrect={true}
        score={10}
        explanation="Paris is the capital of France"
      />
    );

    const feedback = getByRole('alert');
    expect(feedback.props.accessibilityLabel).toContain('Correct!');
    expect(feedback.props.accessibilityLabel).toContain('10 points');
    expect(feedback.props.accessibilityLabel).toContain('Paris is the capital of France');
  });

  it('should show correct feedback', () => {
    const { getByText } = render(
      <AccessibleQuizFeedback
        isCorrect={true}
        score={10}
      />
    );

    expect(getByText('Correct!')).toBeTruthy();
  });

  it('should show incorrect feedback', () => {
    const { getByText } = render(
      <AccessibleQuizFeedback
        isCorrect={false}
        score={0}
      />
    );

    expect(getByText('Incorrect')).toBeTruthy();
  });

  it('should display explanation when provided', () => {
    const { getByText } = render(
      <AccessibleQuizFeedback
        isCorrect={true}
        score={10}
        explanation="This is the correct answer"
      />
    );

    expect(getByText('This is the correct answer')).toBeTruthy();
  });

  it('should display streak when greater than 1', () => {
    const { getByText } = render(
      <AccessibleQuizFeedback
        isCorrect={true}
        score={10}
        streak={5}
      />
    );

    expect(getByText('5 in a row!')).toBeTruthy();
  });

  it('should not display streak when 1 or less', () => {
    const { queryByText } = render(
      <AccessibleQuizFeedback
        isCorrect={true}
        score={10}
        streak={1}
      />
    );

    expect(queryByText('1 in a row!')).toBeNull();
  });

  it('should provide dismiss hint', () => {
    const { getByRole } = render(
      <AccessibleQuizFeedback
        isCorrect={true}
        score={10}
        onClose={mockOnClose}
      />
    );

    const feedback = getByRole('alert');
    expect(feedback.props.accessibilityHint).toBe('Swipe down to dismiss');
  });

  it('should be live region for screen readers', () => {
    const { getByRole } = render(
      <AccessibleQuizFeedback
        isCorrect={true}
        score={10}
      />
    );

    const feedback = getByRole('alert');
    expect(feedback.props.accessibilityLiveRegion).toBe('assertive');
  });
});

describe('AccessibilityWrapper', () => {
  const mockOnChange = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should initialize accessibility settings', async () => {
    (AccessibilityInfo.isScreenReaderEnabled as jest.Mock).mockResolvedValue(true);
    (AccessibilityInfo.isReduceMotionEnabled as jest.Mock).mockResolvedValue(false);
    (AccessibilityInfo.isReduceTransparencyEnabled as jest.Mock).mockResolvedValue(false);

    render(
      <AccessibilityWrapper onAccessibilityChange={mockOnChange}>
        <View testID="child" />
      </AccessibilityWrapper>
    );

    await waitFor(() => {
      expect(mockOnChange).toHaveBeenCalledWith({
        screenReaderEnabled: true,
        highContrastMode: false,
        reduceMotionEnabled: false,
      });
    });
  });

  it('should render children', () => {
    const { getByTestId } = render(
      <AccessibilityWrapper>
        <View testID="child" />
      </AccessibilityWrapper>
    );

    expect(getByTestId('child')).toBeTruthy();
  });

  it('should apply summary role', () => {
    const { getByRole } = render(
      <AccessibilityWrapper>
        <View testID="child" />
      </AccessibilityWrapper>
    );

    const wrapper = getByRole('summary');
    expect(wrapper.props.accessibilityRole).toBe('summary');
    expect(wrapper.props.accessibilityLabel).toBe('Quiz interface');
  });

  it('should respond to accessibility changes', async () => {
    let accessibilityCallback: ((settings: any) => void) | undefined;

    (AccessibilityInfo.addEventListener as jest.Mock).mockImplementation(
      (event: string, callback: (settings: any) => void) => {
        if (event === 'screenReaderChanged') {
          accessibilityCallback = callback;
        }
        return { remove: jest.fn() };
      }
    );

    render(
      <AccessibilityWrapper onAccessibilityChange={mockOnChange}>
        <View testID="child" />
      </AccessibilityWrapper>
    );

    await waitFor(() => {
      expect(AccessibilityInfo.addEventListener).toHaveBeenCalled();
    });

    // Simulate accessibility change
    accessibilityCallback?.({
      screenReaderEnabled: true,
      highContrastMode: false,
      reduceMotionEnabled: false,
    });

    await waitFor(() => {
      expect(mockOnChange).toHaveBeenCalled();
    });
  });

  it('should apply high contrast styles when enabled', async () => {
    (AccessibilityInfo.isReduceTransparencyEnabled as jest.Mock).mockResolvedValue(true);

    const { getByTestId } = render(
      <AccessibilityWrapper>
        <View testID="child" />
      </AccessibilityWrapper>
    );

    const wrapper = getByTestId('accessibility-wrapper');
    expect(wrapper).toBeTruthy();
  });
});
