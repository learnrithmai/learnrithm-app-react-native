/**
 * Quiz Practice Mode Reducer
 *
 * State management for practice mode sessions including:
 * - Practice session lifecycle
 * - Answer tracking and validation
 * - Mistake tracking and learning
 * - Practice metrics
 */

import {
  PracticeSession,
  PracticeQuestion,
  PracticeAnswer,
  PracticeMistake,
  PracticeMetrics,
  PracticeModeConfig,
  DEFAULT_PRACTICE_CONFIG,
} from '@/types/quizPractice';

// ============================================================================
// ACTION TYPES
// ============================================================================

export const PRACTICE_ACTIONS = {
  // Session management
  START_PRACTICE: 'START_PRACTICE',
  END_PRACTICE: 'END_PRACTICE',
  RESET_PRACTICE: 'RESET_PRACTICE',
  ABANDON_PRACTICE: 'ABANDON_PRACTICE',

  // Question navigation
  GO_TO_QUESTION: 'GO_TO_QUESTION',
  NEXT_QUESTION: 'NEXT_QUESTION',
  PREVIOUS_QUESTION: 'PREVIOUS_QUESTION',

  // Answer management
  SUBMIT_PRACTICE_ANSWER: 'SUBMIT_PRACTICE_ANSWER',
  UPDATE_PRACTICE_ANSWER: 'UPDATE_PRACTICE_ANSWER',
  MARK_MASTERED: 'MARK_MASTERED',

  // Mistake tracking
  RECORD_MISTAKE: 'RECORD_MISTAKE',
  UPDATE_MISTAKE: 'UPDATE_MISTAKE',

  // Configuration
  UPDATE_CONFIG: 'UPDATE_CONFIG',
} as const;

// ============================================================================
// ACTION INTERFACES
// ============================================================================

interface StartPracticeAction {
  type: typeof PRACTICE_ACTIONS.START_PRACTICE;
  payload: {
    quizId: string;
    quizTitle: string;
    topic: string;
    questions: PracticeQuestion[];
    config?: Partial<PracticeModeConfig>;
    metadata?: any;
  };
}

interface EndPracticeAction {
  type: typeof PRACTICE_ACTIONS.END_PRACTICE;
}

interface ResetPracticeAction {
  type: typeof PRACTICE_ACTIONS.RESET_PRACTICE;
}

interface AbandonPracticeAction {
  type: typeof PRACTICE_ACTIONS.ABANDON_PRACTICE;
}

interface GoToQuestionAction {
  type: typeof PRACTICE_ACTIONS.GO_TO_QUESTION;
  payload: number;
}

interface NextQuestionAction {
  type: typeof PRACTICE_ACTIONS.NEXT_QUESTION;
}

interface PreviousQuestionAction {
  type: typeof PRACTICE_ACTIONS.PREVIOUS_QUESTION;
}

interface SubmitPracticeAnswerAction {
  type: typeof PRACTICE_ACTIONS.SUBMIT_PRACTICE_ANSWER;
  payload: {
    questionId: string | number;
    selectedAnswer: number;
    timeSpent: number;
    viewedExplanation?: boolean;
  };
}

interface UpdatePracticeAnswerAction {
  type: typeof PRACTICE_ACTIONS.UPDATE_PRACTICE_ANSWER;
  payload: {
    questionId: string | number;
    selectedAnswer: number;
  };
}

interface MarkMasteredAction {
  type: typeof PRACTICE_ACTIONS.MARK_MASTERED;
  payload: string | number;
}

interface RecordMistakeAction {
  type: typeof PRACTICE_ACTIONS.RECORD_MISTAKE;
  payload: PracticeMistake;
}

interface UpdateMistakeAction {
  type: typeof PRACTICE_ACTIONS.UPDATE_MISTAKE;
  payload: {
    questionId: string | number;
    eventuallyCorrect: boolean;
  };
}

interface UpdateConfigAction {
  type: typeof PRACTICE_ACTIONS.UPDATE_CONFIG;
  payload: Partial<PracticeModeConfig>;
}

export type PracticeAction =
  | StartPracticeAction
  | EndPracticeAction
  | ResetPracticeAction
  | AbandonPracticeAction
  | GoToQuestionAction
  | NextQuestionAction
  | PreviousQuestionAction
  | SubmitPracticeAnswerAction
  | UpdatePracticeAnswerAction
  | MarkMasteredAction
  | RecordMistakeAction
  | UpdateMistakeAction
  | UpdateConfigAction;

// ============================================================================
// STATE INTERFACE
// ============================================================================

export interface PracticeState {
  session: PracticeSession | null;
  isLoading: boolean;
  error: string | null;
}

// ============================================================================
// INITIAL STATE
// ============================================================================

const initialMetrics: PracticeMetrics = {
  totalQuestions: 0,
  correctAnswers: 0,
  masteredQuestions: 0,
  needsPractice: 0,
  totalTimeSpent: 0,
  averageTimePerQuestion: 0,
  totalAttempts: 0,
  averageAttemptsPerQuestion: 0,
  topicsMastered: [],
  topicsNeedingImprovement: [],
  improvementScore: 0,
};

export const initialState: PracticeState = {
  session: null,
  isLoading: false,
  error: null,
};

// ============================================================================
// REDUCER
// ============================================================================

export function practiceReducer(
  state: PracticeState = initialState,
  action: PracticeAction
): PracticeState {
  switch (action.type) {
    case PRACTICE_ACTIONS.START_PRACTICE: {
      const { quizId, quizTitle, topic, questions, config, metadata } = action.payload;

      const practiceConfig: PracticeModeConfig = {
        ...DEFAULT_PRACTICE_CONFIG,
        ...config,
      };

      const newSession: PracticeSession = {
        id: `practice-${Date.now()}`,
        quizId,
        quizTitle,
        topic,
        questions: questions.map((q) => ({
          ...q,
          attempts: 0,
          mastered: false,
        })),
        currentIndex: 0,
        startTime: Date.now(),
        config: practiceConfig,
        answers: [],
        mistakes: [],
        status: 'active',
        metrics: { ...initialMetrics, totalQuestions: questions.length },
        metadata,
      };

      return {
        ...state,
        session: newSession,
        isLoading: false,
        error: null,
      };
    }

    case PRACTICE_ACTIONS.END_PRACTICE: {
      if (!state.session || state.session.status !== 'active') {
        return state;
      }

      const completedSession: PracticeSession = {
        ...state.session,
        status: 'completed',
        endTime: Date.now(),
        metrics: calculatePracticeMetrics(state.session),
      };

      return {
        ...state,
        session: completedSession,
      };
    }

    case PRACTICE_ACTIONS.RESET_PRACTICE: {
      if (!state.session) {
        return state;
      }

      const resetSession: PracticeSession = {
        ...state.session,
        currentIndex: 0,
        answers: [],
        mistakes: [],
        status: 'active',
        startTime: Date.now(),
        endTime: undefined,
        questions: state.session.questions.map((q) => ({
          ...q,
          attempts: 0,
          mastered: false,
        })),
        metrics: { ...initialMetrics, totalQuestions: state.session.questions.length },
      };

      return {
        ...state,
        session: resetSession,
      };
    }

    case PRACTICE_ACTIONS.ABANDON_PRACTICE: {
      if (!state.session || state.session.status !== 'active') {
        return state;
      }

      const abandonedSession: PracticeSession = {
        ...state.session,
        status: 'abandoned',
        endTime: Date.now(),
      };

      return {
        ...state,
        session: abandonedSession,
      };
    }

    case PRACTICE_ACTIONS.GO_TO_QUESTION: {
      if (!state.session) {
        return state;
      }

      const index = action.payload;
      if (index < 0 || index >= state.session.questions.length) {
        return state;
      }

      return {
        ...state,
        session: {
          ...state.session,
          currentIndex: index,
        },
      };
    }

    case PRACTICE_ACTIONS.NEXT_QUESTION: {
      if (!state.session) {
        return state;
      }

      const nextIndex = Math.min(
        state.session.currentIndex + 1,
        state.session.questions.length - 1
      );

      return {
        ...state,
        session: {
          ...state.session,
          currentIndex: nextIndex,
        },
      };
    }

    case PRACTICE_ACTIONS.PREVIOUS_QUESTION: {
      if (!state.session) {
        return state;
      }

      const prevIndex = Math.max(state.session.currentIndex - 1, 0);

      return {
        ...state,
        session: {
          ...state.session,
          currentIndex: prevIndex,
        },
      };
    }

    case PRACTICE_ACTIONS.SUBMIT_PRACTICE_ANSWER: {
      if (!state.session) {
        return state;
      }

      const { questionId, selectedAnswer, timeSpent, viewedExplanation } = action.payload;
      const question = state.session.questions.find((q) => q.id === questionId);

      if (!question) {
        return state;
      }

      const isCorrect = selectedAnswer === question.correctAnswer;
      const existingAnswerIndex = state.session.answers.findIndex(
        (a) => a.questionId === questionId
      );

      const attemptNumber =
        existingAnswerIndex >= 0
          ? state.session.answers[existingAnswerIndex].attemptNumber + 1
          : 1;

      const newAnswer: PracticeAnswer = {
        questionId,
        selectedAnswer,
        isCorrect,
        timeSpent,
        attemptNumber,
        timestamp: Date.now(),
        viewedExplanation: viewedExplanation || false,
      };

      let updatedAnswers: PracticeAnswer[];
      if (existingAnswerIndex >= 0) {
        updatedAnswers = [...state.session.answers];
        updatedAnswers[existingAnswerIndex] = newAnswer;
      } else {
        updatedAnswers = [...state.session.answers, newAnswer];
      }

      // Update question attempts and mastery
      const updatedQuestions = state.session.questions.map((q) =>
        q.id === questionId
          ? {
              ...q,
              attempts: q.attempts + 1,
              mastered: isCorrect && attemptNumber <= 2,
            }
          : q
      );

      // Track mistake if incorrect, update if correct after mistake
      let updatedMistakes = state.session.mistakes;
      const existingMistake = updatedMistakes.find((m) => m.questionId === questionId);

      if (!isCorrect) {
        // Record incorrect answer
        if (existingMistake) {
          updatedMistakes = updatedMistakes.map((m) =>
            m.questionId === questionId
              ? {
                  ...m,
                  incorrectAnswers: [...m.incorrectAnswers, selectedAnswer],
                  attempts: m.attempts + 1,
                  totalTimeSpent: m.totalTimeSpent + timeSpent,
                }
              : m
          );
        } else {
          const newMistake: PracticeMistake = {
            questionId,
            incorrectAnswers: [selectedAnswer],
            correctAnswer: question.correctAnswer,
            attempts: 1,
            eventuallyCorrect: false,
            totalTimeSpent: timeSpent,
            difficulty: question.difficulty,
            topic: question.topic,
            timestamp: Date.now(),
          };
          updatedMistakes = [...updatedMistakes, newMistake];
        }
      } else if (existingMistake && !existingMistake.eventuallyCorrect) {
        // Mark as eventually correct if user answered correctly after making mistakes
        updatedMistakes = updatedMistakes.map((m) =>
          m.questionId === questionId
            ? {
                ...m,
                eventuallyCorrect: true,
                totalTimeSpent: m.totalTimeSpent + timeSpent,
                attempts: m.attempts + 1,
              }
            : m
        );
      }

      return {
        ...state,
        session: {
          ...state.session,
          questions: updatedQuestions,
          answers: updatedAnswers,
          mistakes: updatedMistakes,
        },
      };
    }

    case PRACTICE_ACTIONS.UPDATE_PRACTICE_ANSWER: {
      if (!state.session) {
        return state;
      }

      const { questionId, selectedAnswer } = action.payload;
      const question = state.session.questions.find((q) => q.id === questionId);

      if (!question) {
        return state;
      }

      const isCorrect = selectedAnswer === question.correctAnswer;

      const updatedAnswers = state.session.answers.map((a) =>
        a.questionId === questionId
          ? { ...a, selectedAnswer, isCorrect }
          : a
      );

      return {
        ...state,
        session: {
          ...state.session,
          answers: updatedAnswers,
        },
      };
    }

    case PRACTICE_ACTIONS.MARK_MASTERED: {
      if (!state.session) {
        return state;
      }

      const questionId = action.payload;

      const updatedQuestions = state.session.questions.map((q) =>
        q.id === questionId ? { ...q, mastered: true } : q
      );

      return {
        ...state,
        session: {
          ...state.session,
          questions: updatedQuestions,
        },
      };
    }

    case PRACTICE_ACTIONS.UPDATE_MISTAKE: {
      if (!state.session) {
        return state;
      }

      const { questionId, eventuallyCorrect } = action.payload;

      const updatedMistakes = state.session.mistakes.map((m) =>
        m.questionId === questionId
          ? { ...m, eventuallyCorrect }
          : m
      );

      return {
        ...state,
        session: {
          ...state.session,
          mistakes: updatedMistakes,
        },
      };
    }

    case PRACTICE_ACTIONS.UPDATE_CONFIG: {
      if (!state.session) {
        return state;
      }

      const updatedConfig: PracticeModeConfig = {
        ...state.session.config,
        ...action.payload,
      };

      return {
        ...state,
        session: {
          ...state.session,
          config: updatedConfig,
        },
      };
    }

    default:
      return state;
  }
}

// ============================================================================
// ACTION CREATORS
// ============================================================================

export const practiceActions = {
  startPractice: (payload: StartPracticeAction['payload']): StartPracticeAction => ({
    type: PRACTICE_ACTIONS.START_PRACTICE,
    payload,
  }),

  endPractice: (): EndPracticeAction => ({
    type: PRACTICE_ACTIONS.END_PRACTICE,
  }),

  resetPractice: (): ResetPracticeAction => ({
    type: PRACTICE_ACTIONS.RESET_PRACTICE,
  }),

  abandonPractice: (): AbandonPracticeAction => ({
    type: PRACTICE_ACTIONS.ABANDON_PRACTICE,
  }),

  goToQuestion: (index: number): GoToQuestionAction => ({
    type: PRACTICE_ACTIONS.GO_TO_QUESTION,
    payload: index,
  }),

  nextQuestion: (): NextQuestionAction => ({
    type: PRACTICE_ACTIONS.NEXT_QUESTION,
  }),

  previousQuestion: (): PreviousQuestionAction => ({
    type: PRACTICE_ACTIONS.PREVIOUS_QUESTION,
  }),

  submitPracticeAnswer: (
    payload: SubmitPracticeAnswerAction['payload']
  ): SubmitPracticeAnswerAction => ({
    type: PRACTICE_ACTIONS.SUBMIT_PRACTICE_ANSWER,
    payload,
  }),

  updatePracticeAnswer: (
    payload: UpdatePracticeAnswerAction['payload']
  ): UpdatePracticeAnswerAction => ({
    type: PRACTICE_ACTIONS.UPDATE_PRACTICE_ANSWER,
    payload,
  }),

  markMastered: (questionId: string | number): MarkMasteredAction => ({
    type: PRACTICE_ACTIONS.MARK_MASTERED,
    payload: questionId,
  }),

  recordMistake: (mistake: PracticeMistake): RecordMistakeAction => ({
    type: PRACTICE_ACTIONS.RECORD_MISTAKE,
    payload: mistake,
  }),

  updateMistake: (
    payload: UpdateMistakeAction['payload']
  ): UpdateMistakeAction => ({
    type: PRACTICE_ACTIONS.UPDATE_MISTAKE,
    payload,
  }),

  updateConfig: (config: Partial<PracticeModeConfig>): UpdateConfigAction => ({
    type: PRACTICE_ACTIONS.UPDATE_CONFIG,
    payload: config,
  }),
};

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

function calculatePracticeMetrics(session: PracticeSession): PracticeMetrics {
  const totalQuestions = session.questions.length;
  const correctAnswers = session.answers.filter((a) => a.isCorrect).length;
  const masteredQuestions = session.questions.filter((q) => q.mastered).length;
  const needsPractice = session.mistakes.filter((m) => !m.eventuallyCorrect).length;

  const totalTimeSpent = session.answers.reduce((sum, a) => sum + a.timeSpent, 0);
  const averageTimePerQuestion =
    totalQuestions > 0 ? Math.round(totalTimeSpent / totalQuestions) : 0;

  const totalAttempts = session.answers.reduce((sum, a) => sum + a.attemptNumber, 0);
  const averageAttemptsPerQuestion =
    totalQuestions > 0 ? Math.round(totalAttempts / totalQuestions) : 0;

  const topicsMastered = session.questions
    .filter((q) => q.mastered && q.topic)
    .map((q) => q.topic!)
    .filter((value, index, self) => self.indexOf(value) === index);

  const topicsNeedingImprovement = session.mistakes
    .filter((m) => !m.eventuallyCorrect && m.topic)
    .map((m) => m.topic!)
    .filter((value, index, self) => self.indexOf(value) === index);

  const improvementScore =
    totalQuestions > 0 ? Math.round((masteredQuestions / totalQuestions) * 100) : 0;

  return {
    totalQuestions,
    correctAnswers,
    masteredQuestions,
    needsPractice,
    totalTimeSpent,
    averageTimePerQuestion,
    totalAttempts,
    averageAttemptsPerQuestion,
    topicsMastered,
    topicsNeedingImprovement,
    improvementScore,
  };
}
