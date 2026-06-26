/**
 * Quiz Action Creators
 *
 * Provides type-safe action creators for all quiz-related state operations.
 * Each action creator follows the Flux Standard Action (FSA) format.
 */

import * as ActionTypes from './quizActionTypes';

// ============================================================================
// INTERFACES
// ============================================================================

export interface QuizAnswer {
  questionId: string | number;
  selectedAnswer: string | number;
  isCorrect?: boolean;
  timeSpent?: number;
}

export interface QuizQuestion {
  id: string | number;
  question: string;
  options: string[];
  correctAnswer: string | number;
  explanation?: string;
  difficulty?: 'easy' | 'medium' | 'hard';
}

export interface QuizSession {
  quizId: string;
  title: string;
  topic: string;
  topicId?: string;
  courseId?: string;
  sessionCode?: string;
  questions: QuizQuestion[];
  currentIndex: number;
  answers: QuizAnswer[];
  startTime: number;
  endTime?: number;
  timeLimit?: number;
  showAnswersAfter: boolean;
  isActive: boolean;
  isCompleted: boolean;
  metadata?: any;
}

export interface NavigationHistoryEntry {
  screen: string;
  params?: Record<string, any>;
  timestamp: number;
  courseId?: string;
  topicId?: string;
  lessonId?: string;
  quizId?: string;
  navigationType?: 'push' | 'replace' | 'back';
  context?: string;
}

export interface TopicProgress {
  topicId: string;
  topicName: string;
  courseId: string;
  completedLessons: number;
  totalLessons: number;
  completedQuizzes: number;
  totalQuizzes: number;
  averageScore: number;
  masteryLevel: 'beginner' | 'intermediate' | 'advanced' | 'expert';
  lastStudiedAt: string;
  timeSpent: number;
  prerequisites?: string[];
  isLocked?: boolean;
}

export interface QuizAttempt {
  attemptId: string;
  quizId: string;
  quizTitle: string;
  topicId: string;
  courseId: string;
  score: number;
  totalQuestions: number;
  accuracy: number;
  timeSpent: number;
  attemptedAt: string;
  answers: QuizAnswer[];
  passed: boolean;
  difficulty: string;
  retryNumber?: number;
  isRetry?: boolean;
  parentAttemptId?: string;
}

export interface QuizRetryOptions {
  mode?: 'standard' | 'review' | 'practice';
  preserveAnswers?: boolean;
  showImmediateFeedback?: boolean;
  timeLimit?: number;
  shuffleQuestions?: boolean;
  skipTutorial?: boolean;
}

export interface QuizRetryState {
  maxRetries: number;
  currentRetries: number;
  remainingRetries: number;
  isRetryAvailable: boolean;
  retryAttempts: {
    attemptId: string;
    attemptedAt: string;
    score: number;
    passed: boolean;
  }[];
  lastRetryAt?: string;
  canRetry: boolean;
}

// ============================================================================
// QUIZ SESSION ACTIONS
// ============================================================================

export const startQuizSession = (quizData: {
  quizId: string;
  title: string;
  topic: string;
  questions: QuizQuestion[];
  sessionCode?: string;
  timeLimit?: number;
  showAnswersAfter?: boolean;
  metadata?: any;
  topicId?: string;
  courseId?: string;
}) => ({
  type: ActionTypes.QUIZ_SESSION_START,
  payload: quizData,
});

export const endQuizSession = () => ({
  type: ActionTypes.QUIZ_SESSION_END,
  payload: null,
});

export const resetQuizSession = () => ({
  type: ActionTypes.QUIZ_SESSION_RESET,
  payload: null,
});

export const updateQuizSession = (updates: Partial<QuizSession>) => ({
  type: ActionTypes.QUIZ_SESSION_UPDATE,
  payload: updates,
});

export const setCurrentQuestion = (index: number) => ({
  type: ActionTypes.QUIZ_SESSION_SET_CURRENT_QUESTION,
  payload: { index },
});

export const nextQuestion = () => ({
  type: ActionTypes.QUIZ_SESSION_NEXT_QUESTION,
  payload: null,
});

export const previousQuestion = () => ({
  type: ActionTypes.QUIZ_SESSION_PREVIOUS_QUESTION,
  payload: null,
});

export const skipQuestion = () => ({
  type: ActionTypes.QUIZ_SESSION_SKIP_QUESTION,
  payload: null,
});

// ============================================================================
// QUIZ ANSWER ACTIONS
// ============================================================================

export const submitQuizAnswer = (answer: QuizAnswer) => ({
  type: ActionTypes.QUIZ_ANSWER_SUBMIT,
  payload: answer,
});

export const updateQuizAnswer = (answer: QuizAnswer) => ({
  type: ActionTypes.QUIZ_ANSWER_UPDATE,
  payload: answer,
});

export const removeQuizAnswer = (questionId: string | number) => ({
  type: ActionTypes.QUIZ_ANSWER_REMOVE,
  payload: { questionId },
});

export const clearQuizAnswers = () => ({
  type: ActionTypes.QUIZ_ANSWERS_CLEAR,
  payload: null,
});

// ============================================================================
// QUIZ COMPLETION ACTIONS
// ============================================================================

export const completeQuiz = (result: {
  quizId: string;
  quizTitle: string;
  topic: string;
  score: number;
  totalQuestions: number;
  accuracy: number;
  timeSpent: number;
  answers: QuizAnswer[];
  passed: boolean;
  metadata?: any;
  topicId?: string;
  courseId?: string;
}) => ({
  type: ActionTypes.QUIZ_COMPLETE,
  payload: result,
});

export const saveQuizResult = (result: any) => ({
  type: ActionTypes.QUIZ_RESULT_SAVE,
  payload: result,
});

export const updateQuizResult = (quizId: string, updates: any) => ({
  type: ActionTypes.QUIZ_RESULT_UPDATE,
  payload: { quizId, updates },
});

export const retryQuiz = (options?: QuizRetryOptions) => ({
  type: ActionTypes.QUIZ_RETRY,
  payload: options || {},
});

export const retryQuizWithOptions = (quizId: string, options: QuizRetryOptions) => ({
  type: ActionTypes.QUIZ_RETRY_WITH_OPTIONS,
  payload: { quizId, ...options },
});

export const setQuizRetryLimit = (quizId: string, maxRetries: number) => ({
  type: ActionTypes.QUIZ_RETRY_LIMIT_SET,
  payload: { quizId, maxRetries },
});

export const incrementRetryCount = (quizId: string, attemptId: string) => ({
  type: ActionTypes.QUIZ_RETRY_COUNT_INCREMENT,
  payload: { quizId, attemptId, timestamp: new Date().toISOString() },
});

export const checkRetryAvailability = (quizId: string) => ({
  type: ActionTypes.QUIZ_RETRY_AVAILABLE_CHECK,
  payload: { quizId },
});

// ============================================================================
// QUIZ NAVIGATION ACTIONS
// ============================================================================

export const pushNavigation = (entry: NavigationHistoryEntry) => ({
  type: ActionTypes.QUIZ_NAVIGATION_PUSH,
  payload: entry,
});

export const popNavigation = () => ({
  type: ActionTypes.QUIZ_NAVIGATION_POP,
  payload: null,
});

export const replaceNavigation = (entry: NavigationHistoryEntry) => ({
  type: ActionTypes.QUIZ_NAVIGATION_REPLACE,
  payload: entry,
});

export const navigateBack = () => ({
  type: ActionTypes.QUIZ_NAVIGATION_BACK,
  payload: null,
});

export const clearNavigation = () => ({
  type: ActionTypes.QUIZ_NAVIGATION_CLEAR,
  payload: null,
});

// ============================================================================
// QUIZ CONTEXT ACTIONS
// ============================================================================

export const setQuizContext = (context: {
  currentTopic?: string;
  currentCourse?: string;
  currentLesson?: string;
  currentQuiz?: string;
  flowType?: 'learning' | 'assessment' | 'review' | 'exploration';
  entryPoint?: string;
}) => ({
  type: ActionTypes.QUIZ_CONTEXT_SET,
  payload: context,
});

export const updateQuizContext = (updates: any) => ({
  type: ActionTypes.QUIZ_CONTEXT_UPDATE,
  payload: updates,
});

export const clearQuizContext = () => ({
  type: ActionTypes.QUIZ_CONTEXT_CLEAR,
  payload: null,
});

// ============================================================================
// QUIZ FLOW ACTIONS
// ============================================================================

export const startQuizFlow = (quizId: string, totalQuestions: number, options?: {
  canSkip?: boolean;
  showFeedback?: boolean;
}) => ({
  type: ActionTypes.QUIZ_FLOW_START,
  payload: { quizId, totalQuestions, ...options },
});

export const endQuizFlow = () => ({
  type: ActionTypes.QUIZ_FLOW_END,
  payload: null,
});

export const updateQuizFlowProgress = (questionsAnswered: number) => ({
  type: ActionTypes.QUIZ_FLOW_UPDATE_PROGRESS,
  payload: { questionsAnswered },
});

export const setQuizFlowState = (state: any) => ({
  type: ActionTypes.QUIZ_FLOW_SET_STATE,
  payload: state,
});

// ============================================================================
// TOPIC PROGRESS ACTIONS
// ============================================================================

export const updateTopicProgress = (topicId: string, progress: Partial<TopicProgress>) => ({
  type: ActionTypes.TOPIC_PROGRESS_UPDATE,
  payload: { topicId, progress },
});

export const initializeTopicProgress = (topicData: {
  topicId: string;
  topicName: string;
  courseId: string;
  totalLessons: number;
  totalQuizzes: number;
  prerequisites?: string[];
}) => ({
  type: ActionTypes.TOPIC_PROGRESS_INIT,
  payload: topicData,
});

export const completeTopicLesson = (topicId: string) => ({
  type: ActionTypes.TOPIC_LESSON_COMPLETE,
  payload: { topicId },
});

export const completeTopicQuiz = (topicId: string, score: number, totalQuestions: number) => ({
  type: ActionTypes.TOPIC_QUIZ_COMPLETE,
  payload: { topicId, score, totalQuestions },
});

export const updateTopicMastery = (topicId: string, masteryData: any) => ({
  type: ActionTypes.TOPIC_MASTERY_UPDATE,
  payload: { topicId, masteryData },
});

export const calculateTopicMastery = (topicId: string) => ({
  type: ActionTypes.TOPIC_MASTERY_CALCULATE,
  payload: { topicId },
});

// ============================================================================
// COURSE PROGRESS ACTIONS
// ============================================================================

export const updateCourseProgress = (courseId: string, progress: any) => ({
  type: ActionTypes.COURSE_PROGRESS_UPDATE,
  payload: { courseId, progress },
});

export const initializeCourseProgress = (courseData: {
  courseId: string;
  courseName: string;
}) => ({
  type: ActionTypes.COURSE_PROGRESS_INIT,
  payload: courseData,
});

export const enrollInCourse = (courseId: string, courseName: string) => ({
  type: ActionTypes.COURSE_ENROLL,
  payload: { courseId, courseName },
});

export const completeCourse = (courseId: string) => ({
  type: ActionTypes.COURSE_COMPLETE,
  payload: { courseId },
});

export const earnCourseCertificate = (courseId: string, certificateData: any) => ({
  type: ActionTypes.COURSE_CERTIFICATE_EARN,
  payload: { courseId, certificateData },
});

// ============================================================================
// QUIZ HISTORY ACTIONS
// ============================================================================

export const loadQuizHistory = () => ({
  type: ActionTypes.QUIZ_HISTORY_LOAD,
  payload: null,
});

export const updateQuizHistory = (history: any) => ({
  type: ActionTypes.QUIZ_HISTORY_UPDATE,
  payload: history,
});

export const clearQuizHistory = () => ({
  type: ActionTypes.QUIZ_HISTORY_CLEAR,
  payload: null,
});

export const recordQuizAttempt = (attempt: QuizAttempt) => ({
  type: ActionTypes.QUIZ_ATTEMPT_RECORD,
  payload: attempt,
});

export const updateQuizAttempt = (attemptId: string, updates: any) => ({
  type: ActionTypes.QUIZ_ATTEMPT_UPDATE,
  payload: { attemptId, updates },
});

// ============================================================================
// LEARNING ANALYTICS ACTIONS
// ============================================================================

export const updateLearningAnalytics = (analytics: any) => ({
  type: ActionTypes.LEARNING_ANALYTICS_UPDATE,
  payload: analytics,
});

export const calculateLearningAnalytics = () => ({
  type: ActionTypes.LEARNING_ANALYTICS_CALCULATE,
  payload: null,
});

export const recordLearningPattern = (pattern: any) => ({
  type: ActionTypes.LEARNING_PATTERN_RECORD,
  payload: pattern,
});

export const updateLearningStreak = (streak: number) => ({
  type: ActionTypes.LEARNING_STREAK_UPDATE,
  payload: { streak },
});

export const generateLearningInsight = () => ({
  type: ActionTypes.LEARNING_INSIGHT_GENERATE,
  payload: null,
});

// ============================================================================
// ACHIEVEMENT ACTIONS
// ============================================================================

export const unlockAchievement = (achievementId: string) => ({
  type: ActionTypes.ACHIEVEMENT_UNLOCK,
  payload: { achievementId },
});

export const updateAchievementProgress = (achievementId: string, progress: number) => ({
  type: ActionTypes.ACHIEVEMENT_PROGRESS_UPDATE,
  payload: { achievementId, progress },
});

export const checkAchievements = () => ({
  type: ActionTypes.ACHIEVEMENT_CHECK,
  payload: null,
});

export const loadAchievements = () => ({
  type: ActionTypes.ACHIEVEMENT_LOAD,
  payload: null,
});

// ============================================================================
// STUDY SESSION ACTIONS
// ============================================================================

export const startStudySession = (sessionId: string) => ({
  type: ActionTypes.STUDY_SESSION_START,
  payload: { sessionId },
});

export const endStudySession = (sessionId: string, summary: any) => ({
  type: ActionTypes.STUDY_SESSION_END,
  payload: { sessionId, summary },
});

export const recordSessionActivity = (sessionId: string, activity: any) => ({
  type: ActionTypes.STUDY_SESSION_ACTIVITY_RECORD,
  payload: { sessionId, activity },
});

export const updateStudySession = (sessionId: string, updates: any) => ({
  type: ActionTypes.STUDY_SESSION_UPDATE,
  payload: { sessionId, updates },
});

// ============================================================================
// STATE PERSISTENCE ACTIONS
// ============================================================================

export const loadState = () => ({
  type: ActionTypes.STATE_LOAD,
  payload: null,
});

export const saveState = () => ({
  type: ActionTypes.STATE_SAVE,
  payload: null,
});

export const clearState = () => ({
  type: ActionTypes.STATE_CLEAR,
  payload: null,
});

export const resetState = () => ({
  type: ActionTypes.STATE_RESET,
  payload: null,
});

// ============================================================================
// ERROR ACTIONS
// ============================================================================

export const setQuizError = (error: string) => ({
  type: ActionTypes.QUIZ_ERROR_SET,
  payload: { error },
});

export const clearQuizError = () => ({
  type: ActionTypes.QUIZ_ERROR_CLEAR,
  payload: null,
});

// ============================================================================
// LOADING ACTIONS
// ============================================================================

export const setQuizLoading = (isLoading: boolean) => ({
  type: ActionTypes.QUIZ_LOADING_SET,
  payload: { isLoading },
});

export const clearQuizLoading = () => ({
  type: ActionTypes.QUIZ_LOADING_CLEAR,
  payload: null,
});
