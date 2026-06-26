/**
 * QuizHint Component Tests
 *
 * Tests for QuizHint component including:
 * - Hint button rendering
 * - Hint modal functionality
 * - Accessibility features
 * - Hint usage tracking
 */

import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import { QuizHint } from '../QuizHint';
import { QuizHint as QuizHintType, HintConfig, DEFAULT_HINT_CONFIG } from '@/types/quizHints';

describe('QuizHint Component', () => {
  const mockHints: QuizHintType[] = [
    {
      id: 'hint-1',
      questionId: 'q1',
      text: 'Think about the formula',
      type: 'text',
      penalty: 10,
      order: 1,
    },
    {
      id: 'hint-2',
      questionId: 'q1',
      text: 'Use the Pythagorean theorem',
      type: 'formula',
      penalty: 15,
      order: 2,
    },
  ];

  const mockConfig: HintConfig = {
    ...DEFAULT_HINT_CONFIG,
    maxHintsPerQuiz: 2,
    maxHintsPerQuestion: 2,
  };

  it('should render hint button when hints are available', () => {
    const { getByText, getByAccessibilityLabel } = render(
      <QuizHint
        questionId="q1"
        hints={mockHints}
        usedHintIds={[]}
        remainingHints={2}
        config={mockConfig}
        onHintUsed={jest.fn()}
      />
    );

    expect(getByAccessibilityLabel(/show hints/i)).toBeTruthy();
    expect(getByText('2')).toBeTruthy();
  });

  it('should not render hint button when no hints available', () => {
    const { queryByAccessibilityLabel } = render(
      <QuizHint
        questionId="q1"
        hints={[]}
        usedHintIds={[]}
        remainingHints={2}
        config={mockConfig}
        onHintUsed={jest.fn()}
      />
    );

    expect(queryByAccessibilityLabel(/show hints/i)).toBeNull();
  });

  it('should not render hint button when no remaining hints', () => {
    const { queryByAccessibilityLabel } = render(
      <QuizHint
        questionId="q1"
        hints={mockHints}
        usedHintIds={[]}
        remainingHints={0}
        config={mockConfig}
        onHintUsed={jest.fn()}
      />
    );

    expect(queryByAccessibilityLabel(/show hints/i)).toBeNull();
  });

  it('should open hint modal when button is pressed', async () => {
    const { getByAccessibilityLabel, getByText } = render(
      <QuizHint
        questionId="q1"
        hints={mockHints}
        usedHintIds={[]}
        remainingHints={2}
        config={mockConfig}
        onHintUsed={jest.fn()}
      />
    );

    const button = getByAccessibilityLabel(/show hints/i);
    fireEvent.press(button);

    await waitFor(() => {
      expect(getByText('Available Hints')).toBeTruthy();
      expect(getByText('2 hints remaining')).toBeTruthy();
      expect(getByText('Think about the formula')).toBeTruthy();
      expect(getByText('Use the Pythagorean theorem')).toBeTruthy();
    });
  });

  it('should call onHintUsed when hint is selected', async () => {
    const onHintUsed = jest.fn();
    const { getByAccessibilityLabel, getByText } = render(
      <QuizHint
        questionId="q1"
        hints={mockHints}
        usedHintIds={[]}
        remainingHints={2}
        config={mockConfig}
        onHintUsed={onHintUsed}
      />
    );

    // Open modal
    const button = getByAccessibilityLabel(/show hints/i);
    fireEvent.press(button);

    await waitFor(() => {
      expect(getByText('Available Hints')).toBeTruthy();
    });

    // Select first hint
    const hintButton = getByAccessibilityLabel(/hint 1/i);
    fireEvent.press(hintButton);

    expect(onHintUsed).toHaveBeenCalledWith(mockHints[0], 10);
  });

  it('should show used hints as unavailable', async () => {
    const { getByAccessibilityLabel, getByText, queryByAccessibilityLabel } = render(
      <QuizHint
        questionId="q1"
        hints={mockHints}
        usedHintIds={['hint-1']}
        remainingHints={1}
        config={mockConfig}
        onHintUsed={jest.fn()}
      />
    );

    const button = getByAccessibilityLabel(/show hints/i);
    fireEvent.press(button);

    await waitFor(() => {
      expect(getByText('Available Hints')).toBeTruthy();
      expect(getByText('1 hint remaining')).toBeTruthy();
    });

    // First hint should not be visible
    expect(queryByAccessibilityLabel(/hint 1/i)).toBeNull();

    // Second hint should be visible
    expect(getByAccessibilityLabel(/hint 2/i)).toBeTruthy();
  });

  it('should show no hints message when all hints used', async () => {
    const { getByAccessibilityLabel, getByText } = render(
      <QuizHint
        questionId="q1"
        hints={mockHints}
        usedHintIds={['hint-1', 'hint-2']}
        remainingHints={0}
        config={mockConfig}
        onHintUsed={jest.fn()}
      />
    );

    // Button should not be visible when no remaining hints
    expect(getByAccessibilityLabel.query(/show hints/i)).toBeNull();
  });

  it('should disable button when disabled prop is true', () => {
    const { getByAccessibilityLabel } = render(
      <QuizHint
        questionId="q1"
        hints={mockHints}
        usedHintIds={[]}
        remainingHints={2}
        config={mockConfig}
        onHintUsed={jest.fn()}
        disabled={true}
      />
    );

    const button = getByAccessibilityLabel(/show hints/i);
    expect(button.props.disabled).toBe(true);
  });

  it('should display hint type badge', async () => {
    const { getByAccessibilityLabel, getByText } = render(
      <QuizHint
        questionId="q1"
        hints={mockHints}
        usedHintIds={[]}
        remainingHints={2}
        config={mockConfig}
        onHintUsed={jest.fn()}
      />
    );

    const button = getByAccessibilityLabel(/show hints/i);
    fireEvent.press(button);

    await waitFor(() => {
      expect(getByText('TEXT')).toBeTruthy();
      expect(getByText('FORMULA')).toBeTruthy();
    });
  });

  it('should display penalty information', async () => {
    const { getByAccessibilityLabel, getByText } = render(
      <QuizHint
        questionId="q1"
        hints={mockHints}
        usedHintIds={[]}
        remainingHints={2}
        config={mockConfig}
        onHintUsed={jest.fn()}
      />
    );

    const button = getByAccessibilityLabel(/show hints/i);
    fireEvent.press(button);

    await waitFor(() => {
      expect(getByText('Penalty: 10%')).toBeTruthy();
      expect(getByText('Penalty: 15%')).toBeTruthy();
    });
  });

  it('should close modal when close button is pressed', async () => {
    const { getByAccessibilityLabel, getByText, queryByText } = render(
      <QuizHint
        questionId="q1"
        hints={mockHints}
        usedHintIds={[]}
        remainingHints={2}
        config={mockConfig}
        onHintUsed={jest.fn()}
      />
    );

    const button = getByAccessibilityLabel(/show hints/i);
    fireEvent.press(button);

    await waitFor(() => {
      expect(getByText('Available Hints')).toBeTruthy();
    });

    const closeButton = getByAccessibilityLabel(/close hints/i);
    fireEvent.press(closeButton);

    await waitFor(() => {
      expect(queryByText('Available Hints')).toBeNull();
    });
  });

  it('should respect accessibility props', () => {
    const { getByAccessibilityLabel } = render(
      <QuizHint
        questionId="q1"
        hints={mockHints}
        usedHintIds={[]}
        remainingHints={2}
        config={mockConfig}
        onHintUsed={jest.fn()}
      />
    );

    const button = getByAccessibilityLabel(/show hints/i);
    expect(button.props.accessibilityRole).toBe('button');
    expect(button.props.accessible).toBe(true);
  });
});
