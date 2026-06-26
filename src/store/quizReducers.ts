/**
 * Quiz Reducers
 *
 * Pure functions that handle state updates for quiz-related operations.
 * Each reducer handles a specific slice of state and follows Redux best practices.
 */

import * as ActionTypes from './quizActionTypes';
import {
  QuizSession,
  QuizAnswer,
  NavigationHistoryEntry,
  TopicProgress,
  QuizAttempt,
} from './quizActions';

// ============================================================================
// QUIZ SESSION REDUCER
// ============================================================================

interface QuizSessionState {
  currentQuiz: QuizSession | null;
  isLoading: boolean;
  error: string | null;
}

const initialQuizSessionState: QuizSessionState = {
  currentQuiz: null,
  isLoading: false,
  error: null,
};

export const quizSessionReducer = (
  state: QuizSessionState = initialQuizSessionState,
  action: any
): QuizSessionState => {
  switch (action.type) {
    case ActionTypes.QUIZ_SESSION_START:
      return {
        ...state,
        currentQuiz: {
          quizId: action.payload?.quizId ?? '',
          title: action.payload?.title ?? 'Untitled Quiz',
          topic: action.payload?.topic ?? 'General',
          topicId: action.payload?.topicId,
          courseId: action.payload?.courseId,
          sessionCode: action.payload?.sessionCode,
          questions: Array.isArray(action.payload?.questions) ? action.payload.questions : [],
          currentIndex: 0,
          answers: [],
          startTime: Date.now(),
          timeLimit: action.payload?.timeLimit,
          showAnswersAfter: action.payload?.showAnswersAfter ?? true,
          isActive: true,
          isCompleted: false,
          metadata: action.payload?.metadata,
        },
        error: null,
      };

    case ActionTypes.QUIZ_SESSION_END:
      return state.currentQuiz
        ? {
            ...state,
            currentQuiz: {
              ...state.currentQuiz,
              isActive: false,
              endTime: Date.now(),
            },
          }
        : state;

    case ActionTypes.QUIZ_SESSION_RESET:
      return state.currentQuiz
        ? {
            ...state,
            currentQuiz: {
              ...state.currentQuiz,
              currentIndex: 0,
              answers: [],
              startTime: Date.now(),
              endTime: undefined,
              isActive: true,
              isCompleted: false,
            },
          }
        : state;

    case ActionTypes.QUIZ_SESSION_UPDATE:
      return state.currentQuiz
        ? {
            ...state,
            currentQuiz: {
              ...state.currentQuiz,
              ...action.payload,
            },
          }
        : state;

    case ActionTypes.QUIZ_SESSION_SET_CURRENT_QUESTION:
      return state.currentQuiz &&
             action.payload.index >= 0 &&
             action.payload.index < state.currentQuiz.questions.length
        ? {
            ...state,
            currentQuiz: {
              ...state.currentQuiz,
              currentIndex: action.payload.index,
            },
          }
        : state;

    case ActionTypes.QUIZ_SESSION_NEXT_QUESTION:
      return state.currentQuiz &&
             state.currentQuiz.currentIndex < state.currentQuiz.questions.length - 1
        ? {
            ...state,
            currentQuiz: {
              ...state.currentQuiz,
              currentIndex: state.currentQuiz.currentIndex + 1,
            },
          }
        : state;

    case ActionTypes.QUIZ_SESSION_PREVIOUS_QUESTION:
      return state.currentQuiz && state.currentQuiz.currentIndex > 0
        ? {
            ...state,
            currentQuiz: {
              ...state.currentQuiz,
              currentIndex: state.currentQuiz.currentIndex - 1,
            },
          }
        : state;

    case ActionTypes.QUIZ_SESSION_SKIP_QUESTION:
      if (!state.currentQuiz || !state.currentQuiz.questions?.[state.currentQuiz.currentIndex]) return state;

      const currentQuestion = state.currentQuiz.questions[state.currentQuiz.currentIndex];
      const skipAnswer: QuizAnswer = {
        questionId: currentQuestion?.id ?? `question_${state.currentQuiz.currentIndex}`,
        selectedAnswer: -1, // -1 indicates skipped
        isCorrect: false,
        timeSpent: 0,
      };

      return {
        ...state,
        currentQuiz: {
          ...state.currentQuiz,
          answers: [...state.currentQuiz.answers, skipAnswer],
          currentIndex: Math.min(
            state.currentQuiz.currentIndex + 1,
            (state.currentQuiz.questions?.length ?? 1) - 1
          ),
        },
      };

    case ActionTypes.QUIZ_ANSWER_SUBMIT:
      if (!state.currentQuiz) return state;

      const answer: QuizAnswer = action.payload;
      const existingAnswerIndex = state.currentQuiz.answers.findIndex(
        (a) => a.questionId === answer.questionId
      );

      let updatedAnswers: QuizAnswer[];
      if (existingAnswerIndex >= 0) {
        updatedAnswers = [...state.currentQuiz.answers];
        updatedAnswers[existingAnswerIndex] = answer;
      } else {
        updatedAnswers = [...state.currentQuiz.answers, answer];
      }

      return {
        ...state,
        currentQuiz: {
          ...state.currentQuiz,
          answers: updatedAnswers,
        },
      };

    case ActionTypes.QUIZ_ANSWER_UPDATE:
      if (!state.currentQuiz) return state;

      return {
        ...state,
        currentQuiz: {
          ...state.currentQuiz,
          answers: state.currentQuiz.answers.map((a) =>
            a.questionId === action.payload.questionId ? action.payload : a
          ),
        },
      };

    case ActionTypes.QUIZ_ANSWER_REMOVE:
      if (!state.currentQuiz) return state;

      return {
        ...state,
        currentQuiz: {
          ...state.currentQuiz,
          answers: state.currentQuiz.answers.filter(
            (a) => a.questionId !== action.payload.questionId
          ),
        },
      };

    case ActionTypes.QUIZ_ANSWERS_CLEAR:
      return state.currentQuiz
        ? {
            ...state,
            currentQuiz: {
              ...state.currentQuiz,
              answers: [],
            },
          }
        : state;

    case ActionTypes.QUIZ_COMPLETE:
      if (!state.currentQuiz) return state;

      return {
        ...state,
        currentQuiz: {
          ...state.currentQuiz,
          isCompleted: true,
          isActive: false,
          endTime: Date.now(),
        },
      };

    case ActionTypes.QUIZ_RETRY:
    case ActionTypes.QUIZ_RETRY_WITH_OPTIONS:
      if (!state.currentQuiz) return state;

      const retryOptions = action.type === ActionTypes.QUIZ_RETRY_WITH_OPTIONS
        ? action.payload
        : (action.payload || {});

      return {
        ...state,
        currentQuiz: {
          ...state.currentQuiz,
          currentIndex: 0,
          answers: retryOptions.preserveAnswers ? state.currentQuiz.answers : [],
          startTime: Date.now(),
          endTime: undefined,
          isActive: true,
          isCompleted: false,
        },
        error: null,
      };

    case ActionTypes.QUIZ_ERROR_SET:
      return {
        ...state,
        error: action.payload.error,
      };

    case ActionTypes.QUIZ_ERROR_CLEAR:
      return {
        ...state,
        error: null,
      };

    case ActionTypes.QUIZ_LOADING_SET:
      return {
        ...state,
        isLoading: action.payload.isLoading,
      };

    default:
      return state;
  }
};

// ============================================================================
// QUIZ NAVIGATION REDUCER
// ============================================================================

interface QuizNavigationState {
  navigationHistory: NavigationHistoryEntry[];
  currentScreen: string;
  previousScreen?: string;
  canGoBack: boolean;
  backTopicId?: string;
  backLessonId?: string;
  backCourseId?: string;
  isFinalQuiz: boolean;
  navigationContext: {
    currentTopic?: string;
    currentCourse?: string;
    currentLesson?: string;
    currentQuiz?: string;
    flowType?: 'learning' | 'assessment' | 'review' | 'exploration';
    entryPoint?: string;
  };
  quizFlowState: {
    isInQuiz: boolean;
    quizStartTime?: number;
    quizDuration?: number;
    questionsAnswered?: number;
    totalQuestions?: number;
    canSkipQuestions?: boolean;
    showImmediateFeedback?: boolean;
  };
}

const initialQuizNavigationState: QuizNavigationState = {
  navigationHistory: [],
  currentScreen: '',
  previousScreen: undefined,
  canGoBack: true,
  backTopicId: undefined,
  backLessonId: undefined,
  backCourseId: undefined,
  isFinalQuiz: false,
  navigationContext: {
    flowType: 'learning',
    entryPoint: 'dashboard',
  },
  quizFlowState: {
    isInQuiz: false,
    canSkipQuestions: true,
    showImmediateFeedback: true,
  },
};

export const quizNavigationReducer = (
  state: QuizNavigationState = initialQuizNavigationState,
  action: any
): QuizNavigationState => {
  switch (action.type) {
    case ActionTypes.QUIZ_NAVIGATION_PUSH:
      return {
        ...state,
        navigationHistory: [...state.navigationHistory, action.payload],
        currentScreen: action.payload.screen,
        previousScreen: state.currentScreen,
      };

    case ActionTypes.QUIZ_NAVIGATION_POP:
      if (state.navigationHistory.length === 0) return state;

      const newHistory = state.navigationHistory.slice(0, -1);
      const previousEntry = newHistory.length > 0 ? newHistory[newHistory.length - 1] : null;

      return {
        ...state,
        navigationHistory: newHistory,
        currentScreen: previousEntry?.screen || '',
        previousScreen: state.currentScreen,
      };

    case ActionTypes.QUIZ_NAVIGATION_REPLACE:
      return {
        ...state,
        navigationHistory: [
          ...state.navigationHistory.slice(0, -1),
          action.payload,
        ],
        currentScreen: action.payload.screen,
        previousScreen: state.navigationHistory.length > 1
          ? state.navigationHistory[state.navigationHistory.length - 2].screen
          : undefined,
      };

    case ActionTypes.QUIZ_NAVIGATION_BACK:
      // Similar to POP but with additional context
      if (state.navigationHistory.length <= 1) return state;

      const backHistory = state.navigationHistory.slice(0, -1);
      const backEntry = backHistory[backHistory.length - 1];

      return {
        ...state,
        navigationHistory: backHistory,
        currentScreen: backEntry.screen,
        previousScreen: state.currentScreen,
      };

    case ActionTypes.QUIZ_NAVIGATION_CLEAR:
      return {
        ...state,
        navigationHistory: [],
        currentScreen: '',
        previousScreen: undefined,
      };

    case ActionTypes.QUIZ_CONTEXT_SET:
      return {
        ...state,
        navigationContext: {
          ...state.navigationContext,
          ...action.payload,
        },
      };

    case ActionTypes.QUIZ_CONTEXT_UPDATE:
      return {
        ...state,
        navigationContext: {
          ...state.navigationContext,
          ...action.payload,
        },
      };

    case ActionTypes.QUIZ_CONTEXT_CLEAR:
      return {
        ...state,
        navigationContext: {
          flowType: 'learning',
          entryPoint: 'dashboard',
        },
      };

    case ActionTypes.QUIZ_FLOW_START:
      return {
        ...state,
        quizFlowState: {
          isInQuiz: true,
          quizStartTime: Date.now(),
          totalQuestions: action.payload.totalQuestions,
          questionsAnswered: 0,
          canSkipQuestions: action.payload.canSkip ?? true,
          showImmediateFeedback: action.payload.showFeedback ?? true,
        },
        navigationContext: {
          ...state.navigationContext,
          currentQuiz: action.payload.quizId,
          flowType: 'assessment',
        },
      };

    case ActionTypes.QUIZ_FLOW_END:
      return {
        ...state,
        quizFlowState: {
          ...state.quizFlowState,
          isInQuiz: false,
          quizDuration: state.quizFlowState.quizStartTime
            ? Date.now() - state.quizFlowState.quizStartTime
            : undefined,
        },
      };

    case ActionTypes.QUIZ_FLOW_UPDATE_PROGRESS:
      return {
        ...state,
        quizFlowState: {
          ...state.quizFlowState,
          questionsAnswered: action.payload.questionsAnswered,
        },
      };

    case ActionTypes.QUIZ_FLOW_SET_STATE:
      return {
        ...state,
        quizFlowState: {
          ...state.quizFlowState,
          ...action.payload,
        },
      };

    default:
      return state;
  }
};

// ============================================================================
// TOPIC PROGRESS REDUCER
// ============================================================================

interface TopicProgressState {
  topicProgress: TopicProgress[];
  isLoading: boolean;
  error: string | null;
}

const initialTopicProgressState: TopicProgressState = {
  topicProgress: [],
  isLoading: false,
  error: null,
};

export const topicProgressReducer = (
  state: TopicProgressState = initialTopicProgressState,
  action: any
): TopicProgressState => {
  switch (action.type) {
    case ActionTypes.TOPIC_PROGRESS_UPDATE:
      const { topicId, progress } = action.payload;

      return {
        ...state,
        topicProgress: state.topicProgress.some((t) => t.topicId === topicId)
          ? state.topicProgress.map((t) =>
              t.topicId === topicId
                ? { ...t, ...progress, lastStudiedAt: new Date().toISOString() }
                : t
            )
          : [
              ...state.topicProgress,
              {
                topicId,
                topicName: progress.topicName || 'Unknown Topic',
                courseId: progress.courseId || '',
                completedLessons: progress.completedLessons || 0,
                totalLessons: progress.totalLessons || 0,
                completedQuizzes: progress.completedQuizzes || 0,
                totalQuizzes: progress.totalQuizzes || 0,
                averageScore: progress.averageScore || 0,
                masteryLevel: progress.masteryLevel || 'beginner',
                lastStudiedAt: new Date().toISOString(),
                timeSpent: progress.timeSpent || 0,
                prerequisites: progress.prerequisites,
                isLocked: progress.isLocked || false,
              },
            ],
      };

    case ActionTypes.TOPIC_PROGRESS_INIT:
      if (state.topicProgress.some((t) => t.topicId === action.payload.topicId)) {
        return state;
      }

      return {
        ...state,
        topicProgress: [
          ...state.topicProgress,
          {
            ...action.payload,
            completedLessons: 0,
            completedQuizzes: 0,
            averageScore: 0,
            masteryLevel: 'beginner',
            lastStudiedAt: new Date().toISOString(),
            timeSpent: 0,
            isLocked: action.payload.prerequisites && action.payload.prerequisites.length > 0,
          },
        ],
      };

    case ActionTypes.TOPIC_LESSON_COMPLETE:
      return {
        ...state,
        topicProgress: state.topicProgress.map((topic) =>
          topic.topicId === action.payload.topicId
            ? {
                ...topic,
                completedLessons: topic.completedLessons + 1,
                lastStudiedAt: new Date().toISOString(),
              }
            : topic
        ),
      };

    case ActionTypes.TOPIC_QUIZ_COMPLETE:
      return {
        ...state,
        topicProgress: state.topicProgress.map((topic) => {
          if (topic.topicId !== action.payload.topicId) return topic;

          const newCompletedQuizzes = topic.completedQuizzes + 1;
          const newAverageScore = calculateNewAverage(
            topic.averageScore,
            topic.completedQuizzes,
            action.payload.score
          );

          return {
            ...topic,
            completedQuizzes: newCompletedQuizzes,
            averageScore: newAverageScore,
            lastStudiedAt: new Date().toISOString(),
          };
        }),
      };

    case ActionTypes.TOPIC_MASTERY_UPDATE:
      return {
        ...state,
        topicProgress: state.topicProgress.map((topic) =>
          topic.topicId === action.payload.topicId
            ? { ...topic, ...action.payload.masteryData }
            : topic
        ),
      };

    default:
      return state;
  }
};

// ============================================================================
// QUIZ HISTORY REDUCER
// ============================================================================

interface QuizHistoryState {
  quizAttempts: QuizAttempt[];
  quizHistory: {
    totalQuizzes: number;
    totalQuestions: number;
    correctAnswers: number;
    averageScore: number;
    bestScore: number;
    recentResults: any[];
    topicsStudied: string[];
    currentStreak: number;
    retryStats?: {
      totalRetries: number;
      quizzesRetried: number;
      improvementRate: number;
    };
  } | null;
  isLoading: boolean;
  error: string | null;
}

const initialQuizHistoryState: QuizHistoryState = {
  quizAttempts: [],
  quizHistory: null,
  isLoading: false,
  error: null,
};

export const quizHistoryReducer = (
  state: QuizHistoryState = initialQuizHistoryState,
  action: any
): QuizHistoryState => {
  switch (action.type) {
    case ActionTypes.QUIZ_ATTEMPT_RECORD:
      return {
        ...state,
        quizAttempts: [action.payload, ...state.quizAttempts],
      };

    case ActionTypes.QUIZ_RETRY_COUNT_INCREMENT:
      const { quizId: retryQuizId, attemptId: retryAttemptId, timestamp: retryTimestamp } = action.payload;

      // Find the quiz attempt and mark it as a retry
      const updatedAttemptsForRetry = state.quizAttempts.map((attempt) => {
        if (attempt.quizId === retryQuizId && !attempt.isRetry) {
          const retryCount = state.quizAttempts.filter(
            (a) => a.quizId === retryQuizId && a.isRetry
          ).length;

          return {
            ...attempt,
            retryNumber: retryCount + 1,
            isRetry: true,
          };
        }
        return attempt;
      });

      return {
        ...state,
        quizAttempts: updatedAttemptsForRetry,
      };

    case ActionTypes.QUIZ_ATTEMPT_UPDATE:
      return {
        ...state,
        quizAttempts: state.quizAttempts.map((attempt) =>
          attempt.attemptId === action.payload.attemptId
            ? { ...attempt, ...action.payload.updates }
            : attempt
        ),
      };

    case ActionTypes.QUIZ_HISTORY_UPDATE:
      return {
        ...state,
        quizHistory: action.payload,
      };

    case ActionTypes.QUIZ_HISTORY_CLEAR:
      return {
        ...state,
        quizAttempts: [],
        quizHistory: null,
      };

    case ActionTypes.QUIZ_LOADING_SET:
      return {
        ...state,
        isLoading: action.payload.isLoading,
      };

    default:
      return state;
  }
};

// ============================================================================
// ROOT REDUCER
// ============================================================================

export interface QuizStoreState {
  quizSession: QuizSessionState;
  quizNavigation: QuizNavigationState;
  topicProgress: TopicProgressState;
  quizHistory: QuizHistoryState;
}

export const quizRootReducer = (
  state: QuizStoreState | undefined = undefined,
  action: any
): QuizStoreState => {
  if (state === undefined) {
    state = {
      quizSession: initialQuizSessionState,
      quizNavigation: initialQuizNavigationState,
      topicProgress: initialTopicProgressState,
      quizHistory: initialQuizHistoryState,
    };
  }

  return {
    quizSession: quizSessionReducer(state.quizSession, action),
    quizNavigation: quizNavigationReducer(state.quizNavigation, action),
    topicProgress: topicProgressReducer(state.topicProgress, action),
    quizHistory: quizHistoryReducer(state.quizHistory, action),
  };
};

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

function calculateNewAverage(
  currentAverage: number,
  completedCount: number,
  newScore: number
): number {
  if (completedCount === 0) return newScore;
  return Math.round(((currentAverage * completedCount) + newScore) / (completedCount + 1));
}
