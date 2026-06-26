/**
 * Quiz Hint System Tests
 *
 * Test coverage for:
 * - Hint availability checking
 * - Hint usage tracking
 * - Score penalty calculation
 * - Hint limit enforcement
 */

import {
  calculateHintPenalty,
  canUseHint,
  trackHintUsage,
  getHintsForQuestion,
  getRemainingHints,
  shouldShowHintButton,
} from '../quizHints';
import { QuizHint, HintState, HintConfig, DEFAULT_HINT_CONFIG } from '@/types/quizHints';

describe('QuizHint Utilities', () => {
  const mockHints: QuizHint[] = [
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
    {
      id: 'hint-3',
      questionId: 'q2',
      text: 'Consider the example from the lesson',
      type: 'example',
      penalty: 10,
      order: 1,
    },
  ];

  const mockConfig: HintConfig = {
    ...DEFAULT_HINT_CONFIG,
    maxHintsPerQuiz: 3,
    maxHintsPerQuestion: 2,
  };

  describe('calculateHintPenalty', () => {
    it('should calculate penalty percentage correctly', () => {
      const result = calculateHintPenalty(100, 10);
      expect(result.finalPoints).toBe(90);
      expect(result.penalty).toBe(10);
      expect(result.penaltyPercentage).toBe(10);
    });

    it('should calculate penalty with hint-specific penalty', () => {
      const hint: QuizHint = {
        id: 'hint-1',
        questionId: 'q1',
        text: 'Test hint',
        penalty: 15,
      };
      const result = calculateHintPenalty(100, 0, hint);
      expect(result.finalPoints).toBe(85);
      expect(result.penalty).toBe(15);
      expect(result.penaltyPercentage).toBe(15);
    });

    it('should ensure minimum score of 0', () => {
      const result = calculateHintPenalty(5, 100);
      expect(result.finalPoints).toBe(0);
      expect(result.penalty).toBe(5);
    });

    it('should handle multiple hints cumulatively', () => {
      const firstPenalty = calculateHintPenalty(100, 10);
      expect(firstPenalty.finalPoints).toBe(90);

      const secondPenalty = calculateHintPenalty(90, 10);
      expect(secondPenalty.finalPoints).toBe(81);
    });
  });

  describe('canUseHint', () => {
    it('should allow hint when limits not reached', () => {
      const hintState: HintState = {
        hintsUsed: [],
        totalPenalty: 0,
        remainingHints: 3,
        hintsPerQuestion: 2,
      };

      const hint = mockHints[0];
      const canUse = canUseHint(hint, hintState, mockConfig);
      expect(canUse.allowed).toBe(true);
      expect(canUse.reason).toBeUndefined();
    });

    it('should deny hint when global limit reached', () => {
      const hintState: HintState = {
        hintsUsed: [],
        totalPenalty: 0,
        remainingHints: 0,
        hintsPerQuestion: 2,
      };

      const hint = mockHints[0];
      const canUse = canUseHint(hint, hintState, mockConfig);
      expect(canUse.allowed).toBe(false);
      expect(canUse.reason).toContain('No hints remaining');
    });

    it('should deny hint when per-question limit reached', () => {
      const hintState: HintState = {
        hintsUsed: [
          {
            questionId: 'q1',
            hintId: 'hint-1',
            usedAt: Date.now(),
            penaltyApplied: 10,
          },
          {
            questionId: 'q1',
            hintId: 'hint-2',
            usedAt: Date.now(),
            penaltyApplied: 15,
          },
        ],
        totalPenalty: 25,
        remainingHints: 2,
        hintsPerQuestion: 0,
      };

      const hint = mockHints[0];
      const canUse = canUseHint(hint, hintState, mockConfig);
      expect(canUse.allowed).toBe(false);
      expect(canUse.reason).toContain('reached limit for this question');
    });

    it('should deny hint when already used', () => {
      const hintState: HintState = {
        hintsUsed: [
          {
            questionId: 'q1',
            hintId: 'hint-1',
            usedAt: Date.now(),
            penaltyApplied: 10,
          },
        ],
        totalPenalty: 10,
        remainingHints: 2,
        hintsPerQuestion: 1,
      };

      const hint = mockHints[0];
      const canUse = canUseHint(hint, hintState, mockConfig);
      expect(canUse.allowed).toBe(false);
      expect(canUse.reason).toContain('already used');
    });
  });

  describe('trackHintUsage', () => {
    it('should track hint usage correctly', () => {
      const hintState: HintState = {
        hintsUsed: [],
        totalPenalty: 0,
        remainingHints: 3,
        hintsPerQuestion: 2,
      };

      const hint = mockHints[0];
      const newState = trackHintUsage(hint, hintState, 10);

      expect(newState.hintsUsed).toHaveLength(1);
      expect(newState.hintsUsed[0].hintId).toBe('hint-1');
      expect(newState.hintsUsed[0].penaltyApplied).toBe(10);
      expect(newState.totalPenalty).toBe(10);
      expect(newState.remainingHints).toBe(2);
      expect(newState.hintsPerQuestion).toBe(1);
    });

    it('should update per-question count correctly', () => {
      const hintState: HintState = {
        hintsUsed: [
          {
            questionId: 'q1',
            hintId: 'hint-1',
            usedAt: Date.now(),
            penaltyApplied: 10,
          },
        ],
        totalPenalty: 10,
        remainingHints: 2,
        hintsPerQuestion: 1,
      };

      const hint = mockHints[1];
      const newState = trackHintUsage(hint, hintState, 15);

      expect(newState.hintsUsed).toHaveLength(2);
      expect(newState.totalPenalty).toBe(25);
      expect(newState.remainingHints).toBe(1);
      expect(newState.hintsPerQuestion).toBe(0);
    });

    it('should handle different questions separately', () => {
      const hintState: HintState = {
        hintsUsed: [
          {
            questionId: 'q1',
            hintId: 'hint-1',
            usedAt: Date.now(),
            penaltyApplied: 10,
          },
        ],
        totalPenalty: 10,
        remainingHints: 2,
        hintsPerQuestion: 1,
      };

      const hint = mockHints[2]; // Different question
      const newState = trackHintUsage(hint, hintState, 10);

      expect(newState.hintsUsed).toHaveLength(2);
      expect(newState.hintsPerQuestion).toBe(1); // Should still be 1 for new question
    });
  });

  describe('getHintsForQuestion', () => {
    it('should return hints for specific question', () => {
      const hints = getHintsForQuestion('q1', mockHints);
      expect(hints).toHaveLength(2);
      expect(hints[0].id).toBe('hint-1');
      expect(hints[1].id).toBe('hint-2');
    });

    it('should return empty array for question with no hints', () => {
      const hints = getHintsForQuestion('q3', mockHints);
      expect(hints).toHaveLength(0);
    });

    it('should sort hints by order', () => {
      const unorderedHints: QuizHint[] = [
        {
          id: 'hint-2',
          questionId: 'q1',
          text: 'Second hint',
          order: 2,
        },
        {
          id: 'hint-1',
          questionId: 'q1',
          text: 'First hint',
          order: 1,
        },
      ];

      const hints = getHintsForQuestion('q1', unorderedHints);
      expect(hints[0].id).toBe('hint-1');
      expect(hints[1].id).toBe('hint-2');
    });
  });

  describe('getRemainingHints', () => {
    it('should calculate remaining hints correctly', () => {
      const hintState: HintState = {
        hintsUsed: [],
        totalPenalty: 0,
        remainingHints: 3,
        hintsPerQuestion: 2,
      };

      const remaining = getRemainingHints(hintState);
      expect(remaining).toBe(3);
    });

    it('should return 0 when no hints remaining', () => {
      const hintState: HintState = {
        hintsUsed: [
          {
            questionId: 'q1',
            hintId: 'hint-1',
            usedAt: Date.now(),
            penaltyApplied: 10,
          },
          {
            questionId: 'q1',
            hintId: 'hint-2',
            usedAt: Date.now(),
            penaltyApplied: 15,
          },
          {
            questionId: 'q2',
            hintId: 'hint-3',
            usedAt: Date.now(),
            penaltyApplied: 10,
          },
        ],
        totalPenalty: 35,
        remainingHints: 0,
        hintsPerQuestion: 2,
      };

      const remaining = getRemainingHints(hintState);
      expect(remaining).toBe(0);
    });
  });

  describe('shouldShowHintButton', () => {
    it('should show button when hints available', () => {
      const hints = getHintsForQuestion('q1', mockHints);
      const hintState: HintState = {
        hintsUsed: [],
        totalPenalty: 0,
        remainingHints: 3,
        hintsPerQuestion: 2,
      };

      const shouldShow = shouldShowHintButton('q1', hints, hintState, mockConfig);
      expect(shouldShow).toBe(true);
    });

    it('should not show button when no hints for question', () => {
      const hints = getHintsForQuestion('q3', mockHints);
      const hintState: HintState = {
        hintsUsed: [],
        totalPenalty: 0,
        remainingHints: 3,
        hintsPerQuestion: 2,
      };

      const shouldShow = shouldShowHintButton('q3', hints, hintState, mockConfig);
      expect(shouldShow).toBe(false);
    });

    it('should not show button when all hints used', () => {
      const hints = getHintsForQuestion('q1', mockHints);
      const hintState: HintState = {
        hintsUsed: [
          {
            questionId: 'q1',
            hintId: 'hint-1',
            usedAt: Date.now(),
            penaltyApplied: 10,
          },
          {
            questionId: 'q1',
            hintId: 'hint-2',
            usedAt: Date.now(),
            penaltyApplied: 15,
          },
        ],
        totalPenalty: 25,
        remainingHints: 0,
        hintsPerQuestion: 0,
      };

      const shouldShow = shouldShowHintButton('q1', hints, hintState, mockConfig);
      expect(shouldShow).toBe(false);
    });

    it('should not show button when global limit reached', () => {
      const hints = getHintsForQuestion('q1', mockHints);
      const hintState: HintState = {
        hintsUsed: [],
        totalPenalty: 0,
        remainingHints: 0,
        hintsPerQuestion: 2,
      };

      const shouldShow = shouldShowHintButton('q1', hints, hintState, mockConfig);
      expect(shouldShow).toBe(false);
    });
  });
});
