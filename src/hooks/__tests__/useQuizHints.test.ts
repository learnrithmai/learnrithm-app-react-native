/**
 * Quiz Hint Hook Tests
 *
 * Tests for useQuizHints hook including:
 * - Hint state initialization
 * - Hint usage functionality
 * - Score penalty calculation
 * - Hint availability checking
 */

import { renderHook, act } from '@testing-library/react';
import { useQuizHints } from '../useQuizHints';
import { QuizHint, HintConfig, DEFAULT_HINT_CONFIG } from '@/types/quizHints';

describe('useQuizHints Hook', () => {
  const mockHints: QuizHint[] = [
    {
      id: 'hint-1',
      questionId: 'q1',
      text: 'First hint',
      type: 'text',
      penalty: 10,
      order: 1,
    },
    {
      id: 'hint-2',
      questionId: 'q1',
      text: 'Second hint',
      type: 'formula',
      penalty: 15,
      order: 2,
    },
    {
      id: 'hint-3',
      questionId: 'q2',
      text: 'Third hint',
      type: 'example',
      penalty: 10,
      order: 1,
    },
  ];

  const mockConfig: HintConfig = {
    ...DEFAULT_HINT_CONFIG,
    maxHintsPerQuiz: 2,
    maxHintsPerQuestion: 2,
  };

  it('should initialize hint state correctly', () => {
    const { result } = renderHook(() => useQuizHints({
      allHints: mockHints,
      config: mockConfig,
    }));

    expect(result.current.hintState.hintsUsed).toHaveLength(0);
    expect(result.current.hintState.totalPenalty).toBe(0);
    expect(result.current.hintState.remainingHints).toBe(2);
    expect(result.current.hintState.hintsPerQuestion).toBe(2);
  });

  it('should use hint successfully', () => {
    const { result } = renderHook(() => useQuizHints({
      allHints: mockHints,
      config: mockConfig,
    }));

    const hint = mockHints[0];
    const initialScore = 100;

    let useResult;
    act(() => {
      useResult = result.current.useHint(hint, initialScore);
    });

    expect(useResult.success).toBe(true);
    expect(useResult.newScore).toBe(90);
    expect(result.current.hintState.hintsUsed).toHaveLength(1);
    expect(result.current.hintState.totalPenalty).toBe(10);
    expect(result.current.hintState.remainingHints).toBe(1);
  });

  it('should not use hint when limit reached', () => {
    const { result } = renderHook(() => useQuizHints({
      allHints: mockHints,
      config: mockConfig,
    }));

    // Use both hints
    act(() => {
      result.current.useHint(mockHints[0], 100);
      result.current.useHint(mockHints[1], 100);
    });

    expect(result.current.hintState.remainingHints).toBe(0);

    // Try to use third hint
    let useResult;
    act(() => {
      useResult = result.current.useHint(mockHints[2], 100);
    });

    expect(useResult.success).toBe(false);
    expect(useResult.error).toContain('No hints remaining');
  });

  it('should get available hints for question', () => {
    const { result } = renderHook(() => useQuizHints({
      allHints: mockHints,
      config: mockConfig,
    }));

    const availableHints = result.current.getAvailableHints('q1');
    expect(availableHints).toHaveLength(2);
    expect(availableHints[0].id).toBe('hint-1');
    expect(availableHints[1].id).toBe('hint-2');
  });

  it('should exclude used hints from available hints', () => {
    const { result } = renderHook(() => useQuizHints({
      allHints: mockHints,
      config: mockConfig,
    }));

    // Use first hint
    act(() => {
      result.current.useHint(mockHints[0], 100);
    });

    const availableHints = result.current.getAvailableHints('q1');
    expect(availableHints).toHaveLength(1);
    expect(availableHints[0].id).toBe('hint-2');
  });

  it('should check if hint can be used for question', () => {
    const { result } = renderHook(() => useQuizHints({
      allHints: mockHints,
      config: mockConfig,
    }));

    expect(result.current.canUseHintForQuestion('q1')).toBe(true);
    expect(result.current.canUseHintForQuestion('q2')).toBe(true);
  });

  it('should return false for question with no hints', () => {
    const { result } = renderHook(() => useQuizHints({
      allHints: mockHints,
      config: mockConfig,
    }));

    expect(result.current.canUseHintForQuestion('q3')).toBe(false);
  });

  it('should get question hints separated by availability', () => {
    const { result } = renderHook(() => useQuizHints({
      allHints: mockHints,
      config: mockConfig,
    }));

    // Use first hint
    act(() => {
      result.current.useHint(mockHints[0], 100);
    });

    const questionHints = result.current.getQuestionHints('q1');
    expect(questionHints.available).toHaveLength(1);
    expect(questionHints.available[0].id).toBe('hint-2');
    expect(questionHints.used).toHaveLength(1);
    expect(questionHints.used[0].id).toBe('hint-1');
  });

  it('should calculate total penalty correctly', () => {
    const { result } = renderHook(() => useQuizHints({
      allHints: mockHints,
      config: mockConfig,
    }));

    expect(result.current.getTotalPenalty()).toBe(0);

    act(() => {
      result.current.useHint(mockHints[0], 100);
    });

    expect(result.current.getTotalPenalty()).toBe(10);

    act(() => {
      result.current.useHint(mockHints[1], 100);
    });

    expect(result.current.getTotalPenalty()).toBe(25);
  });

  it('should get question-specific penalty', () => {
    const { result } = renderHook(() => useQuizHints({
      allHints: mockHints,
      config: mockConfig,
    }));

    act(() => {
      result.current.useHint(mockHints[0], 100);
      result.current.useHint(mockHints[2], 100);
    });

    expect(result.current.getQuestionPenalty('q1')).toBe(10);
    expect(result.current.getQuestionPenalty('q2')).toBe(10);
  });

  it('should reset hints correctly', () => {
    const { result } = renderHook(() => useQuizHints({
      allHints: mockHints,
      config: mockConfig,
    }));

    // Use some hints
    act(() => {
      result.current.useHint(mockHints[0], 100);
      result.current.useHint(mockHints[1], 100);
    });

    expect(result.current.hintState.hintsUsed).toHaveLength(2);
    expect(result.current.hintState.remainingHints).toBe(0);

    // Reset
    act(() => {
      result.current.resetHints();
    });

    expect(result.current.hintState.hintsUsed).toHaveLength(0);
    expect(result.current.hintState.remainingHints).toBe(2);
    expect(result.current.hintState.totalPenalty).toBe(0);
  });

  it('should call onHintUsed callback when hint is used', () => {
    const onHintUsed = jest.fn();
    const { result } = renderHook(() => useQuizHints({
      allHints: mockHints,
      config: mockConfig,
      onHintUsed,
    }));

    act(() => {
      result.current.useHint(mockHints[0], 100);
    });

    expect(onHintUsed).toHaveBeenCalledWith(mockHints[0], 10);
  });

  it('should handle per-question hint limits', () => {
    const configWithLowerLimit: HintConfig = {
      ...mockConfig,
      maxHintsPerQuestion: 1,
    };

    const { result } = renderHook(() => useQuizHints({
      allHints: mockHints,
      config: configWithLowerLimit,
    }));

    // Use first hint for q1
    act(() => {
      result.current.useHint(mockHints[0], 100);
    });

    // Try to use second hint for q1 (should fail)
    let useResult;
    act(() => {
      useResult = result.current.useHint(mockHints[1], 100);
    });

    expect(useResult.success).toBe(false);
    expect(useResult.error).toContain('reached the hint limit');
  });
});
