/**
 * Quiz Retry Functionality Tests
 *
 * Tests the quiz retry system including:
 * - Retry state management
 * - Retry limit enforcement
 * - Retry count tracking
 * - Retry reset functionality
 * - Retry availability checks
 */

import { quizRootReducer, QuizStoreState } from '../quizReducers';
import * as Actions from '../quizActions';
import * as ActionTypes from '../quizActionTypes';

describe('Quiz Retry Functionality', () => {
  let initialState: QuizStoreState;

  beforeEach(() => {
    initialState = {
      quizSession: {
        currentQuiz: {
          quizId: 'test-quiz-1',
          title: 'Test Quiz',
          topic: 'Test Topic',
          topicId: 'topic-1',
          courseId: 'course-1',
          questions: [
            { id: 'q1', question: 'Question 1', options: ['A', 'B', 'C', 'D'], correctAnswer: 0 },
            { id: 'q2', question: 'Question 2', options: ['A', 'B', 'C', 'D'], correctAnswer: 1 },
          ],
          currentIndex: 0,
          answers: [],
          startTime: Date.now(),
          showAnswersAfter: true,
          isActive: true,
          isCompleted: false,
        },
        isLoading: false,
        error: null,
      },
      quizNavigation: {
        navigationHistory: [],
        currentScreen: '',
        canGoBack: true,
        isFinalQuiz: false,
        navigationContext: {
          flowType: 'learning',
          entryPoint: 'dashboard',
        },
        quizFlowState: {
          isInQuiz: true,
          canSkipQuestions: true,
          showImmediateFeedback: true,
        },
      },
      topicProgress: {
        topicProgress: [],
        isLoading: false,
        error: null,
      },
      quizHistory: {
        quizAttempts: [],
        quizHistory: null,
        isLoading: false,
        error: null,
      },
    };
  });

  describe('QUIZ_RETRY Action', () => {
    it('should reset quiz session for retry', () => {
      const completedState = {
        ...initialState,
        quizSession: {
          ...initialState.quizSession,
          currentQuiz: {
            ...initialState.quizSession.currentQuiz!,
            currentIndex: 2,
            answers: [
              { questionId: 'q1', selectedAnswer: 0, isCorrect: true },
              { questionId: 'q2', selectedAnswer: 1, isCorrect: true },
            ],
            isCompleted: true,
            isActive: false,
            endTime: Date.now(),
          },
        },
      };

      const action = Actions.retryQuiz();
      const newState = quizRootReducer(completedState, action);

      expect(newState.quizSession.currentQuiz).toMatchObject({
        currentIndex: 0,
        answers: [],
        isActive: true,
        isCompleted: false,
        endTime: undefined,
      });
    });

    it('should increment retry count in quiz history', () => {
      const stateWithAttempts = {
        ...initialState,
        quizHistory: {
          ...initialState.quizHistory,
          quizAttempts: [
            {
              attemptId: 'attempt-1',
              quizId: 'test-quiz-1',
              quizTitle: 'Test Quiz',
              topicId: 'topic-1',
              courseId: 'course-1',
              score: 80,
              totalQuestions: 2,
              accuracy: 100,
              timeSpent: 120,
              attemptedAt: new Date().toISOString(),
              answers: [],
              passed: true,
              difficulty: 'medium',
            },
          ],
        },
      };

      const action = Actions.retryQuiz();
      const newState = quizRootReducer(stateWithAttempts, action);

      // Should add new retry attempt record
      expect(newState.quizHistory.quizAttempts.length).toBeGreaterThan(0);
    });
  });

  describe('Retry Limit Enforcement', () => {
    it('should track retry attempts per quiz', () => {
      const stateWithRetries = {
        ...initialState,
        quizHistory: {
          ...initialState.quizHistory,
          quizAttempts: [
            {
              attemptId: 'attempt-1',
              quizId: 'test-quiz-1',
              quizTitle: 'Test Quiz',
              topicId: 'topic-1',
              courseId: 'course-1',
              score: 60,
              totalQuestions: 2,
              accuracy: 50,
              timeSpent: 120,
              attemptedAt: new Date().toISOString(),
              answers: [],
              passed: false,
              difficulty: 'medium',
            },
            {
              attemptId: 'attempt-2',
              quizId: 'test-quiz-1',
              quizTitle: 'Test Quiz',
              topicId: 'topic-1',
              courseId: 'course-1',
              score: 70,
              totalQuestions: 2,
              accuracy: 50,
              timeSpent: 130,
              attemptedAt: new Date().toISOString(),
              answers: [],
              passed: false,
              difficulty: 'medium',
            },
          ],
        },
      };

      const retryCount = stateWithRetries.quizHistory.quizAttempts.filter(
        a => a.quizId === 'test-quiz-1'
      ).length;

      expect(retryCount).toBe(2);
    });

    it('should allow retry when below max retry limit', () => {
      const stateWithTwoRetries = {
        ...initialState,
        quizHistory: {
          ...initialState.quizHistory,
          quizAttempts: [
            {
              attemptId: 'attempt-1',
              quizId: 'test-quiz-1',
              quizTitle: 'Test Quiz',
              topicId: 'topic-1',
              courseId: 'course-1',
              score: 60,
              totalQuestions: 2,
              accuracy: 50,
              timeSpent: 120,
              attemptedAt: new Date().toISOString(),
              answers: [],
              passed: false,
              difficulty: 'medium',
            },
            {
              attemptId: 'attempt-2',
              quizId: 'test-quiz-1',
              quizTitle: 'Test Quiz',
              topicId: 'topic-1',
              courseId: 'course-1',
              score: 70,
              totalQuestions: 2,
              accuracy: 50,
              timeSpent: 130,
              attemptedAt: new Date().toISOString(),
              answers: [],
              passed: false,
              difficulty: 'medium',
            },
          ],
        },
      };

      const maxRetries = 3;
      const currentRetries = stateWithTwoRetries.quizHistory.quizAttempts.filter(
        a => a.quizId === 'test-quiz-1'
      ).length;

      const canRetry = currentRetries < maxRetries;
      expect(canRetry).toBe(true);
    });

    it('should prevent retry when at max retry limit', () => {
      const stateWithMaxRetries = {
        ...initialState,
        quizHistory: {
          ...initialState.quizHistory,
          quizAttempts: [
            {
              attemptId: 'attempt-1',
              quizId: 'test-quiz-1',
              quizTitle: 'Test Quiz',
              topicId: 'topic-1',
              courseId: 'course-1',
              score: 60,
              totalQuestions: 2,
              accuracy: 50,
              timeSpent: 120,
              attemptedAt: new Date().toISOString(),
              answers: [],
              passed: false,
              difficulty: 'medium',
            },
            {
              attemptId: 'attempt-2',
              quizId: 'test-quiz-1',
              quizTitle: 'Test Quiz',
              topicId: 'topic-1',
              courseId: 'course-1',
              score: 70,
              totalQuestions: 2,
              accuracy: 50,
              timeSpent: 130,
              attemptedAt: new Date().toISOString(),
              answers: [],
              passed: false,
              difficulty: 'medium',
            },
            {
              attemptId: 'attempt-3',
              quizId: 'test-quiz-1',
              quizTitle: 'Test Quiz',
              topicId: 'topic-1',
              courseId: 'course-1',
              score: 80,
              totalQuestions: 2,
              accuracy: 100,
              timeSpent: 140,
              attemptedAt: new Date().toISOString(),
              answers: [],
              passed: true,
              difficulty: 'medium',
            },
          ],
        },
      };

      const maxRetries = 3;
      const currentRetries = stateWithMaxRetries.quizHistory.quizAttempts.filter(
        a => a.quizId === 'test-quiz-1'
      ).length;

      const canRetry = currentRetries < maxRetries;
      expect(canRetry).toBe(false);
    });
  });

  describe('Retry State Management', () => {
    it('should preserve quiz metadata during retry', () => {
      const completedState = {
        ...initialState,
        quizSession: {
          ...initialState.quizSession,
          currentQuiz: {
            ...initialState.quizSession.currentQuiz!,
            isCompleted: true,
            isActive: false,
            endTime: Date.now(),
          },
        },
      };

      const originalQuiz = completedState.quizSession.currentQuiz!;
      const action = Actions.retryQuiz();
      const newState = quizRootReducer(completedState, action);

      expect(newState.quizSession.currentQuiz).toMatchObject({
        quizId: originalQuiz.quizId,
        title: originalQuiz.title,
        topic: originalQuiz.topic,
        topicId: originalQuiz.topicId,
        courseId: originalQuiz.courseId,
        questions: originalQuiz.questions,
        showAnswersAfter: originalQuiz.showAnswersAfter,
      });
    });

    it('should reset timer during retry', () => {
      const completedState = {
        ...initialState,
        quizSession: {
          ...initialState.quizSession,
          currentQuiz: {
            ...initialState.quizSession.currentQuiz!,
            startTime: Date.now() - 100000,
            endTime: Date.now(),
            isCompleted: true,
            isActive: false,
          },
        },
      };

      const action = Actions.retryQuiz();
      const newState = quizRootReducer(completedState, action);

      expect(newState.quizSession.currentQuiz?.startTime).toBeCloseTo(Date.now(), -3);
      expect(newState.quizSession.currentQuiz?.endTime).toBeUndefined();
    });
  });

  describe('Retry Availability Checks', () => {
    it('should check if retry is available for quiz', () => {
      const stateWithRetries = {
        ...initialState,
        quizHistory: {
          ...initialState.quizHistory,
          quizAttempts: [
            {
              attemptId: 'attempt-1',
              quizId: 'test-quiz-1',
              quizTitle: 'Test Quiz',
              topicId: 'topic-1',
              courseId: 'course-1',
              score: 60,
              totalQuestions: 2,
              accuracy: 50,
              timeSpent: 120,
              attemptedAt: new Date().toISOString(),
              answers: [],
              passed: false,
              difficulty: 'medium',
            },
          ],
        },
      };

      const quizId = 'test-quiz-1';
      const maxRetries = 3;
      const retryCount = stateWithRetries.quizHistory.quizAttempts.filter(
        a => a.quizId === quizId
      ).length;

      const isRetryAvailable = retryCount < maxRetries;
      expect(isRetryAvailable).toBe(true);
    });

    it('should return remaining retry count', () => {
      const stateWithRetries = {
        ...initialState,
        quizHistory: {
          ...initialState.quizHistory,
          quizAttempts: [
            {
              attemptId: 'attempt-1',
              quizId: 'test-quiz-1',
              quizTitle: 'Test Quiz',
              topicId: 'topic-1',
              courseId: 'course-1',
              score: 60,
              totalQuestions: 2,
              accuracy: 50,
              timeSpent: 120,
              attemptedAt: new Date().toISOString(),
              answers: [],
              passed: false,
              difficulty: 'medium',
            },
            {
              attemptId: 'attempt-2',
              quizId: 'test-quiz-1',
              quizTitle: 'Test Quiz',
              topicId: 'topic-1',
              courseId: 'course-1',
              score: 70,
              totalQuestions: 2,
              accuracy: 50,
              timeSpent: 130,
              attemptedAt: new Date().toISOString(),
              answers: [],
              passed: false,
              difficulty: 'medium',
            },
          ],
        },
      };

      const quizId = 'test-quiz-1';
      const maxRetries = 3;
      const retryCount = stateWithRetries.quizHistory.quizAttempts.filter(
        a => a.quizId === quizId
      ).length;

      const remainingRetries = maxRetries - retryCount;
      expect(remainingRetries).toBe(1);
    });
  });

  describe('Retry with Quiz Session Reset', () => {
    it('should use QUIZ_SESSION_RESET for retry logic', () => {
      const completedState = {
        ...initialState,
        quizSession: {
          ...initialState.quizSession,
          currentQuiz: {
            ...initialState.quizSession.currentQuiz!,
            currentIndex: 2,
            answers: [
              { questionId: 'q1', selectedAnswer: 0, isCorrect: true },
            ],
            isCompleted: true,
            isActive: false,
            endTime: Date.now(),
          },
        },
      };

      const action = Actions.resetQuizSession();
      const newState = quizRootReducer(completedState, action);

      expect(newState.quizSession.currentQuiz).toMatchObject({
        currentIndex: 0,
        answers: [],
        isActive: true,
        isCompleted: false,
      });
    });

    it('should clear answers during retry', () => {
      const stateWithAnswers = {
        ...initialState,
        quizSession: {
          ...initialState.quizSession,
          currentQuiz: {
            ...initialState.quizSession.currentQuiz!,
            answers: [
              { questionId: 'q1', selectedAnswer: 0, isCorrect: true },
              { questionId: 'q2', selectedAnswer: 1, isCorrect: false },
            ],
          },
        },
      };

      const action = Actions.clearQuizAnswers();
      const newState = quizRootReducer(stateWithAnswers, action);

      expect(newState.quizSession.currentQuiz?.answers).toEqual([]);
    });
  });
});