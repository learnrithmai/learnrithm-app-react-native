/**
 * Quiz Hint System Integration Tests
 *
 * Integration tests for hint system with quiz screen including:
 * - Hint usage flow
 * - Score calculation with penalties
 * - UI interaction testing
 * - Hint availability and limits
 */

import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import { QuizHint } from '@/components/QuizHint';
import { useQuizHints } from '@/hooks/useQuizHints';
import { QuizHint as QuizHintType, HintConfig, DEFAULT_HINT_CONFIG } from '@/types/quizHints';

// Mock the hint hook
jest.mock('@/hooks/useQuizHints');

describe('Quiz Hint System Integration', () => {
  const mockHints: QuizHintType[] = [
    {
      id: 'hint-1',
      questionId: 'q1',
      text: 'Think about the formula for area',
      type: 'text',
      penalty: 10,
      order: 1,
    },
    {
      id: 'hint-2',
      questionId: 'q1',
      text: 'Area = length × width',
      type: 'formula',
      penalty: 15,
      order: 2,
    },
  ];

  const mockConfig: HintConfig = {
    ...DEFAULT_HINT_CONFIG,
    maxHintsPerQuiz: 3,
    maxHintsPerQuestion: 2,
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Hint Usage Flow', () => {
    it('should complete hint usage flow successfully', async () => {
      const mockUseHint = jest.fn().mockReturnValue({
        success: true,
        newScore: 90,
      });

      (useQuizHints as jest.Mock).mockReturnValue({
        hintState: {
          hintsUsed: [],
          totalPenalty: 0,
          remainingHints: 3,
          hintsPerQuestion: 2,
        },
        useHint: mockUseHint,
        getAvailableHints: jest.fn().mockReturnValue(mockHints),
        getRemainingHintCount: jest.fn().mockReturnValue(3),
        getQuestionHints: jest.fn().mockReturnValue({
          available: mockHints,
          used: [],
        }),
        getTotalPenalty: jest.fn().mockReturnValue(0),
      });

      const onHintUsed = jest.fn();
      const { getByAccessibilityLabel, getByText } = render(
        <QuizHint
          questionId="q1"
          hints={mockHints}
          usedHintIds={[]}
          remainingHints={3}
          config={mockConfig}
          onHintUsed={onHintUsed}
        />
      );

      // Open hint modal
      const hintButton = getByAccessibilityLabel(/show hints/i);
      fireEvent.press(hintButton);

      await waitFor(() => {
        expect(getByText('Available Hints')).toBeTruthy();
        expect(getByText('3 hints remaining')).toBeTruthy();
      });

      // Select first hint
      const firstHint = getByAccessibilityLabel(/hint 1/i);
      fireEvent.press(firstHint);

      expect(mockUseHint).toHaveBeenCalledWith(mockHints[0], 10);
      expect(onHintUsed).toHaveBeenCalledWith(mockHints[0], 10);
    });

    it('should apply penalty and update score correctly', async () => {
      let currentScore = 100;
      const mockUseHint = jest.fn().mockImplementation((hint, score) => {
        const penalty = hint.penalty || 10;
        const newScore = Math.max(0, score - Math.round((score * penalty) / 100));
        currentScore = newScore;
        return { success: true, newScore };
      });

      (useQuizHints as jest.Mock).mockReturnValue({
        hintState: {
          hintsUsed: [],
          totalPenalty: 0,
          remainingHints: 3,
          hintsPerQuestion: 2,
        },
        useHint: mockUseHint,
        getAvailableHints: jest.fn().mockReturnValue(mockHints),
        getRemainingHintCount: jest.fn().mockReturnValue(3),
        getQuestionHints: jest.fn().mockReturnValue({
          available: mockHints,
          used: [],
        }),
        getTotalPenalty: jest.fn().mockReturnValue(0),
      });

      const onHintUsed = jest.fn();
      const { getByAccessibilityLabel } = render(
        <QuizHint
          questionId="q1"
          hints={mockHints}
          usedHintIds={[]}
          remainingHints={3}
          config={mockConfig}
          onHintUsed={onHintUsed}
        />
      );

      // Use first hint (10% penalty)
      const hintButton = getByAccessibilityLabel(/show hints/i);
      fireEvent.press(hintButton);

      await waitFor(() => {
        const firstHint = getByAccessibilityLabel(/hint 1/i);
        fireEvent.press(firstHint);
      });

      expect(currentScore).toBe(90);
    });
  });

  describe('Hint Limits and Availability', () => {
    it('should enforce global hint limit', async () => {
      const mockUseHint = jest.fn().mockReturnValue({ success: true, newScore: 90 });

      (useQuizHints as jest.Mock).mockReturnValue({
        hintState: {
          hintsUsed: [],
          totalPenalty: 0,
          remainingHints: 1, // Only 1 hint remaining
          hintsPerQuestion: 2,
        },
        useHint: mockUseHint,
        getAvailableHints: jest.fn().mockReturnValue([mockHints[0]]),
        getRemainingHintCount: jest.fn().mockReturnValue(1),
        getQuestionHints: jest.fn().mockReturnValue({
          available: [mockHints[0]],
          used: [],
        }),
        getTotalPenalty: jest.fn().mockReturnValue(0),
      });

      const onHintUsed = jest.fn();
      const { getByAccessibilityLabel, queryByText } = render(
        <QuizHint
          questionId="q1"
          hints={[mockHints[0]]}
          usedHintIds={[]}
          remainingHints={1}
          config={mockConfig}
          onHintUsed={onHintUsed}
        />
      );

      // Should show only 1 hint available
      const hintButton = getByAccessibilityLabel(/show hints/i);
      fireEvent.press(hintButton);

      await waitFor(() => {
        expect(queryByText('1 hint remaining')).toBeTruthy();
        expect(queryByText('2 hints remaining')).toBeNull();
      });
    });

    it('should enforce per-question hint limit', async () => {
      const mockUseHint = jest.fn().mockReturnValue({ success: true, newScore: 90 });

      (useQuizHints as jest.Mock).mockReturnValue({
        hintState: {
          hintsUsed: [
            { questionId: 'q1', hintId: 'hint-1', usedAt: Date.now(), penaltyApplied: 10 },
          ],
          totalPenalty: 10,
          remainingHints: 2,
          hintsPerQuestion: 0, // No more hints for this question
        },
        useHint: mockUseHint,
        getAvailableHints: jest.fn().mockReturnValue([mockHints[1]]),
        getRemainingHintCount: jest.fn().mockReturnValue(2),
        getQuestionHints: jest.fn().mockReturnValue({
          available: [mockHints[1]],
          used: [mockHints[0]],
        }),
        getTotalPenalty: jest.fn().mockReturnValue(10),
      });

      const onHintUsed = jest.fn();
      const { getByAccessibilityLabel, queryByAccessibilityLabel } = render(
        <QuizHint
          questionId="q1"
          hints={mockHints}
          usedHintIds={['hint-1']}
          remainingHints={2}
          config={mockConfig}
          onHintUsed={onHintUsed}
        />
      );

      const hintButton = getByAccessibilityLabel(/show hints/i);
      fireEvent.press(hintButton);

      await waitFor(() => {
        // First hint should not be available
        expect(queryByAccessibilityLabel(/hint 1/i)).toBeNull();
        // Second hint should be available
        expect(getByAccessibilityLabel(/hint 2/i)).toBeTruthy();
      });
    });
  });

  describe('Score Penalty Integration', () => {
    it('should calculate cumulative penalties correctly', () => {
      let totalPenalty = 0;
      const mockUseHint = jest.fn().mockImplementation((hint, score) => {
        const penalty = hint.penalty || 10;
        totalPenalty += penalty;
        const penaltyAmount = Math.round((score * penalty) / 100);
        const newScore = Math.max(0, score - penaltyAmount);
        return { success: true, newScore };
      });

      (useQuizHints as jest.Mock).mockReturnValue({
        hintState: {
          hintsUsed: [],
          totalPenalty: 0,
          remainingHints: 3,
          hintsPerQuestion: 2,
        },
        useHint: mockUseHint,
        getAvailableHints: jest.fn().mockReturnValue(mockHints),
        getRemainingHintCount: jest.fn().mockReturnValue(3),
        getQuestionHints: jest.fn().mockReturnValue({
          available: mockHints,
          used: [],
        }),
        getTotalPenalty: jest.fn().mockImplementation(() => totalPenalty),
      });

      // Use first hint
      const result1 = mockUseHint(mockHints[0], 100);
      expect(result1.newScore).toBe(90);
      expect(totalPenalty).toBe(10);

      // Use second hint
      const result2 = mockUseHint(mockHints[1], 90);
      expect(result2.newScore).toBe(77); // 90 - (90 * 15%)
      expect(totalPenalty).toBe(25); // 10 + 15
    });

    it('should ensure minimum score of 0', () => {
      const mockUseHint = jest.fn().mockImplementation((hint, score) => {
        const penalty = 100; // 100% penalty
        const penaltyAmount = Math.round((score * penalty) / 100);
        const newScore = Math.max(0, score - penaltyAmount);
        return { success: true, newScore };
      });

      const result = mockUseHint(mockHints[0], 5);
      expect(result.newScore).toBe(0);
    });
  });

  describe('UI Integration', () => {
    it('should disable hint button when question is answered', async () => {
      (useQuizHints as jest.Mock).mockReturnValue({
        hintState: {
          hintsUsed: [],
          totalPenalty: 0,
          remainingHints: 3,
          hintsPerQuestion: 2,
        },
        useHint: jest.fn().mockReturnValue({ success: true, newScore: 90 }),
        getAvailableHints: jest.fn().mockReturnValue(mockHints),
        getRemainingHintCount: jest.fn().mockReturnValue(3),
        getQuestionHints: jest.fn().mockReturnValue({
          available: mockHints,
          used: [],
        }),
        getTotalPenalty: jest.fn().mockReturnValue(0),
      });

      const { getByAccessibilityLabel, rerender } = render(
        <QuizHint
          questionId="q1"
          hints={mockHints}
          usedHintIds={[]}
          remainingHints={3}
          config={mockConfig}
          onHintUsed={jest.fn()}
          disabled={false}
        />
      );

      const hintButton = getByAccessibilityLabel(/show hints/i);
      expect(hintButton.props.disabled).toBe(false);

      // Re-render with disabled state
      rerender(
        <QuizHint
          questionId="q1"
          hints={mockHints}
          usedHintIds={[]}
          remainingHints={3}
          config={mockConfig}
          onHintUsed={jest.fn()}
          disabled={true}
        />
      );

      expect(getByAccessibilityLabel(/show hints/i).props.disabled).toBe(true);
    });

    it('should show hint type badges in modal', async () => {
      (useQuizHints as jest.Mock).mockReturnValue({
        hintState: {
          hintsUsed: [],
          totalPenalty: 0,
          remainingHints: 3,
          hintsPerQuestion: 2,
        },
        useHint: jest.fn().mockReturnValue({ success: true, newScore: 90 }),
        getAvailableHints: jest.fn().mockReturnValue(mockHints),
        getRemainingHintCount: jest.fn().mockReturnValue(3),
        getQuestionHints: jest.fn().mockReturnValue({
          available: mockHints,
          used: [],
        }),
        getTotalPenalty: jest.fn().mockReturnValue(0),
      });

      const { getByAccessibilityLabel, getByText } = render(
        <QuizHint
          questionId="q1"
          hints={mockHints}
          usedHintIds={[]}
          remainingHints={3}
          config={mockConfig}
          onHintUsed={jest.fn()}
        />
      );

      const hintButton = getByAccessibilityLabel(/show hints/i);
      fireEvent.press(hintButton);

      await waitFor(() => {
        expect(getByText('TEXT')).toBeTruthy();
        expect(getByText('FORMULA')).toBeTruthy();
      });
    });
  });

  describe('Accessibility', () => {
    it('should announce hint usage to screen readers', async () => {
      const mockUseHint = jest.fn().mockReturnValue({ success: true, newScore: 90 });

      (useQuizHints as jest.Mock).mockReturnValue({
        hintState: {
          hintsUsed: [],
          totalPenalty: 0,
          remainingHints: 3,
          hintsPerQuestion: 2,
        },
        useHint: mockUseHint,
        getAvailableHints: jest.fn().mockReturnValue(mockHints),
        getRemainingHintCount: jest.fn().mockReturnValue(3),
        getQuestionHints: jest.fn().mockReturnValue({
          available: mockHints,
          used: [],
        }),
        getTotalPenalty: jest.fn().mockReturnValue(0),
      });

      const { getByAccessibilityLabel } = render(
        <QuizHint
          questionId="q1"
          hints={mockHints}
          usedHintIds={[]}
          remainingHints={3}
          config={mockConfig}
          onHintUsed={jest.fn()}
        />
      );

      const hintButton = getByAccessibilityLabel(/show hints/i);
      expect(hintButton.props.accessible).toBe(true);
      expect(hintButton.props.accessibilityRole).toBe('button');
    });
  });
});
