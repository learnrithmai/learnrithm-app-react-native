/**
 * Quiz Practice Mode Reducer Tests
 *
 * TDD tests for practice mode state management
 */

import {
  practiceReducer,
  initialState,
  practiceActions,
  PRACTICE_ACTIONS,
} from '../quizPracticeReducer';
import {
  PracticeQuestion,
  PracticeModeConfig,
  DEFAULT_PRACTICE_CONFIG,
} from '@/types/quizPractice';

describe('quizPracticeReducer', () => {
  const mockQuestions: PracticeQuestion[] = [
    {
      id: 'q1',
      question: 'Test question 1',
      options: ['A', 'B', 'C', 'D'],
      correctAnswer: 0,
      explanation: 'Explanation 1',
      difficulty: 'easy',
      attempts: 0,
      mastered: false,
    },
    {
      id: 'q2',
      question: 'Test question 2',
      options: ['A', 'B', 'C', 'D'],
      correctAnswer: 1,
      explanation: 'Explanation 2',
      difficulty: 'medium',
      attempts: 0,
      mastered: false,
    },
  ];

  describe('initial state', () => {
    it('should have initial state', () => {
      const state = practiceReducer(undefined, { type: '@@INIT' } as any);

      expect(state).toEqual(initialState);
      expect(state.session).toBeNull();
      expect(state.isLoading).toBe(false);
      expect(state.error).toBeNull();
    });
  });

  describe('START_PRACTICE', () => {
    it('should start a new practice session', () => {
      const action = practiceActions.startPractice({
        quizId: 'quiz-1',
        quizTitle: 'Test Quiz',
        topic: 'Test Topic',
        questions: mockQuestions,
        config: { untimed: true },
        metadata: { difficulty: 'easy' },
      });

      const state = practiceReducer(initialState, action);

      expect(state.session).toBeDefined();
      expect(state.session?.quizId).toBe('quiz-1');
      expect(state.session?.quizTitle).toBe('Test Quiz');
      expect(state.session?.topic).toBe('Test Topic');
      expect(state.session?.questions.length).toBe(2);
      expect(state.session?.status).toBe('active');
      expect(state.session?.currentIndex).toBe(0);
      expect(state.session?.config.untimed).toBe(true);
      expect(state.session?.config.trackMistakes).toBe(true);
      expect(state.session?.metadata?.difficulty).toBe('easy');
    });

    it('should initialize questions with zero attempts and not mastered', () => {
      const action = practiceActions.startPractice({
        quizId: 'quiz-1',
        quizTitle: 'Test Quiz',
        topic: 'Test Topic',
        questions: mockQuestions,
      });

      const state = practiceReducer(initialState, action);

      state.session?.questions.forEach((question) => {
        expect(question.attempts).toBe(0);
        expect(question.mastered).toBe(false);
      });
    });

    it('should use default config when not provided', () => {
      const action = practiceActions.startPractice({
        quizId: 'quiz-1',
        quizTitle: 'Test Quiz',
        topic: 'Test Topic',
        questions: mockQuestions,
      });

      const state = practiceReducer(initialState, action);

      expect(state.session?.config).toEqual(DEFAULT_PRACTICE_CONFIG);
    });
  });

  describe('END_PRACTICE', () => {
    it('should end active practice session and calculate metrics', () => {
      let state = practiceReducer(
        initialState,
        practiceActions.startPractice({
          quizId: 'quiz-1',
          quizTitle: 'Test Quiz',
          topic: 'Test Topic',
          questions: mockQuestions,
        })
      );

      // Add some answers
      state = practiceReducer(
        state,
        practiceActions.submitPracticeAnswer({
          questionId: 'q1',
          selectedAnswer: 0,
          timeSpent: 10,
        })
      );

      state = practiceReducer(state, practiceActions.endPractice());

      expect(state.session?.status).toBe('completed');
      expect(state.session?.endTime).toBeDefined();
      expect(state.session?.metrics.masteredQuestions).toBe(1);
      expect(state.session?.metrics.totalQuestions).toBe(2);
    });

    it('should not end session if not active', () => {
      let state = practiceReducer(
        initialState,
        practiceActions.startPractice({
          quizId: 'quiz-1',
          quizTitle: 'Test Quiz',
          topic: 'Test Topic',
          questions: mockQuestions,
        })
      );

      state = practiceReducer(state, practiceActions.endPractice());
      const firstEndTime = state.session?.endTime;

      state = practiceReducer(state, practiceActions.endPractice());

      expect(state.session?.endTime).toBe(firstEndTime);
    });

    it('should do nothing if no session exists', () => {
      const state = practiceReducer(initialState, practiceActions.endPractice());

      expect(state.session).toBeNull();
    });
  });

  describe('RESET_PRACTICE', () => {
    it('should reset practice session to initial state', () => {
      let state = practiceReducer(
        initialState,
        practiceActions.startPractice({
          quizId: 'quiz-1',
          quizTitle: 'Test Quiz',
          topic: 'Test Topic',
          questions: mockQuestions,
        })
      );

      // Add some activity
      state = practiceReducer(
        state,
        practiceActions.submitPracticeAnswer({
          questionId: 'q1',
          selectedAnswer: 0,
          timeSpent: 10,
        })
      );

      state = practiceReducer(state, practiceActions.nextQuestion());

      // Reset
      state = practiceReducer(state, practiceActions.resetPractice());

      expect(state.session?.currentIndex).toBe(0);
      expect(state.session?.answers.length).toBe(0);
      expect(state.session?.mistakes.length).toBe(0);
      expect(state.session?.status).toBe('active');
      expect(state.session?.questions[0].attempts).toBe(0);
      expect(state.session?.questions[0].mastered).toBe(false);
    });

    it('should preserve quiz metadata on reset', () => {
      let state = practiceReducer(
        initialState,
        practiceActions.startPractice({
          quizId: 'quiz-1',
          quizTitle: 'Test Quiz',
          topic: 'Test Topic',
          questions: mockQuestions,
          metadata: { difficulty: 'easy' },
        })
      );

      state = practiceReducer(state, practiceActions.resetPractice());

      expect(state.session?.quizId).toBe('quiz-1');
      expect(state.session?.quizTitle).toBe('Test Quiz');
      expect(state.session?.metadata?.difficulty).toBe('easy');
    });
  });

  describe('ABANDON_PRACTICE', () => {
    it('should mark session as abandoned', () => {
      let state = practiceReducer(
        initialState,
        practiceActions.startPractice({
          quizId: 'quiz-1',
          quizTitle: 'Test Quiz',
          topic: 'Test Topic',
          questions: mockQuestions,
        })
      );

      state = practiceReducer(state, practiceActions.abandonPractice());

      expect(state.session?.status).toBe('abandoned');
      expect(state.session?.endTime).toBeDefined();
    });
  });

  describe('question navigation', () => {
    beforeEach(() => {
      // Setup a practice session
      initialState.session = null;
    });

    it('should go to specific question', () => {
      let state = practiceReducer(
        initialState,
        practiceActions.startPractice({
          quizId: 'quiz-1',
          quizTitle: 'Test Quiz',
          topic: 'Test Topic',
          questions: mockQuestions,
        })
      );

      state = practiceReducer(state, practiceActions.goToQuestion(1));

      expect(state.session?.currentIndex).toBe(1);
    });

    it('should not go to invalid question index', () => {
      let state = practiceReducer(
        initialState,
        practiceActions.startPractice({
          quizId: 'quiz-1',
          quizTitle: 'Test Quiz',
          topic: 'Test Topic',
          questions: mockQuestions,
        })
      );

      const originalIndex = state.session?.currentIndex || 0;
      state = practiceReducer(state, practiceActions.goToQuestion(10));

      expect(state.session?.currentIndex).toBe(originalIndex);
    });

    it('should move to next question', () => {
      let state = practiceReducer(
        initialState,
        practiceActions.startPractice({
          quizId: 'quiz-1',
          quizTitle: 'Test Quiz',
          topic: 'Test Topic',
          questions: mockQuestions,
        })
      );

      state = practiceReducer(state, practiceActions.nextQuestion());

      expect(state.session?.currentIndex).toBe(1);
    });

    it('should not move beyond last question', () => {
      let state = practiceReducer(
        initialState,
        practiceActions.startPractice({
          quizId: 'quiz-1',
          quizTitle: 'Test Quiz',
          topic: 'Test Topic',
          questions: mockQuestions,
        })
      );

      state = practiceReducer(state, practiceActions.nextQuestion());
      state = practiceReducer(state, practiceActions.nextQuestion());

      expect(state.session?.currentIndex).toBe(1); // Last question
    });

    it('should move to previous question', () => {
      let state = practiceReducer(
        initialState,
        practiceActions.startPractice({
          quizId: 'quiz-1',
          quizTitle: 'Test Quiz',
          topic: 'Test Topic',
          questions: mockQuestions,
        })
      );

      state = practiceReducer(state, practiceActions.nextQuestion());
      state = practiceReducer(state, practiceActions.previousQuestion());

      expect(state.session?.currentIndex).toBe(0);
    });

    it('should not go before first question', () => {
      let state = practiceReducer(
        initialState,
        practiceActions.startPractice({
          quizId: 'quiz-1',
          quizTitle: 'Test Quiz',
          topic: 'Test Topic',
          questions: mockQuestions,
        })
      );

      state = practiceReducer(state, practiceActions.previousQuestion());

      expect(state.session?.currentIndex).toBe(0);
    });
  });

  describe('SUBMIT_PRACTICE_ANSWER', () => {
    it('should record correct answer', () => {
      let state = practiceReducer(
        initialState,
        practiceActions.startPractice({
          quizId: 'quiz-1',
          quizTitle: 'Test Quiz',
          topic: 'Test Topic',
          questions: mockQuestions,
        })
      );

      state = practiceReducer(
        state,
        practiceActions.submitPracticeAnswer({
          questionId: 'q1',
          selectedAnswer: 0,
          timeSpent: 15,
        })
      );

      expect(state.session?.answers.length).toBe(1);
      expect(state.session?.answers[0].questionId).toBe('q1');
      expect(state.session?.answers[0].selectedAnswer).toBe(0);
      expect(state.session?.answers[0].isCorrect).toBe(true);
      expect(state.session?.answers[0].attemptNumber).toBe(1);
      expect(state.session?.questions[0].mastered).toBe(true);
    });

    it('should record incorrect answer and track mistake', () => {
      let state = practiceReducer(
        initialState,
        practiceActions.startPractice({
          quizId: 'quiz-1',
          quizTitle: 'Test Quiz',
          topic: 'Test Topic',
          questions: mockQuestions,
        })
      );

      state = practiceReducer(
        state,
        practiceActions.submitPracticeAnswer({
          questionId: 'q1',
          selectedAnswer: 1, // Wrong answer
          timeSpent: 20,
        })
      );

      expect(state.session?.answers[0].isCorrect).toBe(false);
      expect(state.session?.mistakes.length).toBe(1);
      expect(state.session?.mistakes[0].questionId).toBe('q1');
      expect(state.session?.mistakes[0].incorrectAnswers).toEqual([1]);
      expect(state.session?.mistakes[0].correctAnswer).toBe(0);
      expect(state.session?.questions[0].mastered).toBe(false);
    });

    it('should track multiple attempts on same question', () => {
      let state = practiceReducer(
        initialState,
        practiceActions.startPractice({
          quizId: 'quiz-1',
          quizTitle: 'Test Quiz',
          topic: 'Test Topic',
          questions: mockQuestions,
        })
      );

      // First attempt - wrong
      state = practiceReducer(
        state,
        practiceActions.submitPracticeAnswer({
          questionId: 'q1',
          selectedAnswer: 1,
          timeSpent: 10,
        })
      );

      // Second attempt - correct
      state = practiceReducer(
        state,
        practiceActions.submitPracticeAnswer({
          questionId: 'q1',
          selectedAnswer: 0,
          timeSpent: 15,
        })
      );

      expect(state.session?.answers.length).toBe(1); // Updated answer
      expect(state.session?.answers[0].attemptNumber).toBe(2);
      expect(state.session?.questions[0].attempts).toBe(2);
    });

    it('should mark as mastered if correct on second try', () => {
      let state = practiceReducer(
        initialState,
        practiceActions.startPractice({
          quizId: 'quiz-1',
          quizTitle: 'Test Quiz',
          topic: 'Test Topic',
          questions: mockQuestions,
        })
      );

      // First attempt - wrong
      state = practiceReducer(
        state,
        practiceActions.submitPracticeAnswer({
          questionId: 'q1',
          selectedAnswer: 1,
          timeSpent: 10,
        })
      );

      // Second attempt - correct
      state = practiceReducer(
        state,
        practiceActions.submitPracticeAnswer({
          questionId: 'q1',
          selectedAnswer: 0,
          timeSpent: 15,
        })
      );

      expect(state.session?.questions[0].mastered).toBe(true);
    });

    it('should not mark as mastered if correct on third try', () => {
      let state = practiceReducer(
        initialState,
        practiceActions.startPractice({
          quizId: 'quiz-1',
          quizTitle: 'Test Quiz',
          topic: 'Test Topic',
          questions: mockQuestions,
        })
      );

      // First two attempts - wrong
      state = practiceReducer(
        state,
        practiceActions.submitPracticeAnswer({
          questionId: 'q1',
          selectedAnswer: 1,
          timeSpent: 10,
        })
      );

      state = practiceReducer(
        state,
        practiceActions.submitPracticeAnswer({
          questionId: 'q1',
          selectedAnswer: 2,
          timeSpent: 15,
        })
      );

      // Third attempt - correct
      state = practiceReducer(
        state,
        practiceActions.submitPracticeAnswer({
          questionId: 'q1',
          selectedAnswer: 0,
          timeSpent: 20,
        })
      );

      expect(state.session?.questions[0].mastered).toBe(false);
    });

    it('should track multiple mistakes for same question', () => {
      let state = practiceReducer(
        initialState,
        practiceActions.startPractice({
          quizId: 'quiz-1',
          quizTitle: 'Test Quiz',
          topic: 'Test Topic',
          questions: mockQuestions,
        })
      );

      state = practiceReducer(
        state,
        practiceActions.submitPracticeAnswer({
          questionId: 'q1',
          selectedAnswer: 1,
          timeSpent: 10,
        })
      );

      state = practiceReducer(
        state,
        practiceActions.submitPracticeAnswer({
          questionId: 'q1',
          selectedAnswer: 2,
          timeSpent: 15,
        })
      );

      expect(state.session?.mistakes[0].incorrectAnswers).toEqual([1, 2]);
      expect(state.session?.mistakes[0].attempts).toBe(2);
    });
  });

  describe('UPDATE_PRACTICE_ANSWER', () => {
    it('should update existing answer', () => {
      let state = practiceReducer(
        initialState,
        practiceActions.startPractice({
          quizId: 'quiz-1',
          quizTitle: 'Test Quiz',
          topic: 'Test Topic',
          questions: mockQuestions,
        })
      );

      state = practiceReducer(
        state,
        practiceActions.submitPracticeAnswer({
          questionId: 'q1',
          selectedAnswer: 1,
          timeSpent: 10,
        })
      );

      state = practiceReducer(
        state,
        practiceActions.updatePracticeAnswer({
          questionId: 'q1',
          selectedAnswer: 0,
        })
      );

      expect(state.session?.answers[0].selectedAnswer).toBe(0);
      expect(state.session?.answers[0].isCorrect).toBe(true);
    });
  });

  describe('MARK_MASTERED', () => {
    it('should manually mark question as mastered', () => {
      let state = practiceReducer(
        initialState,
        practiceActions.startPractice({
          quizId: 'quiz-1',
          quizTitle: 'Test Quiz',
          topic: 'Test Topic',
          questions: mockQuestions,
        })
      );

      state = practiceReducer(state, practiceActions.markMastered('q1'));

      expect(state.session?.questions[0].mastered).toBe(true);
    });
  });

  describe('UPDATE_MISTAKE', () => {
    it('should update mistake correction status', () => {
      let state = practiceReducer(
        initialState,
        practiceActions.startPractice({
          quizId: 'quiz-1',
          quizTitle: 'Test Quiz',
          topic: 'Test Topic',
          questions: mockQuestions,
        })
      );

      // Create a mistake first
      state = practiceReducer(
        state,
        practiceActions.submitPracticeAnswer({
          questionId: 'q1',
          selectedAnswer: 1,
          timeSpent: 10,
        })
      );

      state = practiceReducer(
        state,
        practiceActions.updateMistake({
          questionId: 'q1',
          eventuallyCorrect: true,
        })
      );

      expect(state.session?.mistakes[0].eventuallyCorrect).toBe(true);
    });
  });

  describe('UPDATE_CONFIG', () => {
    it('should update practice configuration', () => {
      let state = practiceReducer(
        initialState,
        practiceActions.startPractice({
          quizId: 'quiz-1',
          quizTitle: 'Test Quiz',
          topic: 'Test Topic',
          questions: mockQuestions,
        })
      );

      state = practiceReducer(
        state,
        practiceActions.updateConfig({
          untimed: false,
          maxAttemptsPerQuestion: 3,
        })
      );

      expect(state.session?.config.untimed).toBe(false);
      expect(state.session?.config.maxAttemptsPerQuestion).toBe(3);
      expect(state.session?.config.trackMistakes).toBe(true); // Unchanged
    });
  });

  describe('practice metrics calculation', () => {
    it('should calculate accurate metrics on session end', () => {
      let state = practiceReducer(
        initialState,
        practiceActions.startPractice({
          quizId: 'quiz-1',
          quizTitle: 'Test Quiz',
          topic: 'Test Topic',
          questions: mockQuestions,
        })
      );

      // Answer q1 correctly (mastered)
      state = practiceReducer(
        state,
        practiceActions.submitPracticeAnswer({
          questionId: 'q1',
          selectedAnswer: 0,
          timeSpent: 10,
        })
      );

      // Answer q2 incorrectly then correctly (mastered)
      state = practiceReducer(
        state,
        practiceActions.submitPracticeAnswer({
          questionId: 'q2',
          selectedAnswer: 0,
          timeSpent: 15,
        })
      );

      state = practiceReducer(
        state,
        practiceActions.submitPracticeAnswer({
          questionId: 'q2',
          selectedAnswer: 1,
          timeSpent: 20,
        })
      );

      state = practiceReducer(state, practiceActions.endPractice());

      expect(state.session?.metrics.totalQuestions).toBe(2);
      expect(state.session?.metrics.masteredQuestions).toBe(2);
      expect(state.session?.metrics.correctAnswers).toBe(2);
      expect(state.session?.metrics.needsPractice).toBe(0);
      expect(state.session?.metrics.totalTimeSpent).toBe(45);
      expect(state.session?.metrics.averageTimePerQuestion).toBe(22); // 45/2 rounded
      expect(state.session?.metrics.improvementScore).toBe(100);
    });

    it('should identify topics needing improvement', () => {
      const questionsWithTopics: PracticeQuestion[] = [
        {
          ...mockQuestions[0],
          topic: 'Algebra',
        },
        {
          ...mockQuestions[1],
          topic: 'Geometry',
        },
      ];

      let state = practiceReducer(
        initialState,
        practiceActions.startPractice({
          quizId: 'quiz-1',
          quizTitle: 'Test Quiz',
          topic: 'Math',
          questions: questionsWithTopics,
        })
      );

      // Fail Algebra question
      state = practiceReducer(
        state,
        practiceActions.submitPracticeAnswer({
          questionId: 'q1',
          selectedAnswer: 1,
          timeSpent: 10,
        })
      );

      // Answer Geometry correctly
      state = practiceReducer(
        state,
        practiceActions.submitPracticeAnswer({
          questionId: 'q2',
          selectedAnswer: 1,
          timeSpent: 15,
        })
      );

      state = practiceReducer(state, practiceActions.endPractice());

      expect(state.session?.metrics.topicsNeedingImprovement).toContain('Algebra');
      expect(state.session?.metrics.topicsMastered).toContain('Geometry');
    });
  });
});
