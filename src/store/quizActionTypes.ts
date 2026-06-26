/**
 * Quiz Action Types
 *
 * Defines all action types for quiz-related state management.
 * These actions follow Redux-style conventions for predictable state updates.
 */

// ============================================================================
// QUIZ SESSION ACTIONS
// ============================================================================

export const QUIZ_SESSION_START = 'QUIZ_SESSION_START';
export const QUIZ_SESSION_END = 'QUIZ_SESSION_END';
export const QUIZ_SESSION_RESET = 'QUIZ_SESSION_RESET';
export const QUIZ_SESSION_UPDATE = 'QUIZ_SESSION_UPDATE';
export const QUIZ_SESSION_SET_CURRENT_QUESTION = 'QUIZ_SESSION_SET_CURRENT_QUESTION';
export const QUIZ_SESSION_NEXT_QUESTION = 'QUIZ_SESSION_NEXT_QUESTION';
export const QUIZ_SESSION_PREVIOUS_QUESTION = 'QUIZ_SESSION_PREVIOUS_QUESTION';
export const QUIZ_SESSION_SKIP_QUESTION = 'QUIZ_SESSION_SKIP_QUESTION';

// ============================================================================
// QUIZ ANSWER ACTIONS
// ============================================================================

export const QUIZ_ANSWER_SUBMIT = 'QUIZ_ANSWER_SUBMIT';
export const QUIZ_ANSWER_UPDATE = 'QUIZ_ANSWER_UPDATE';
export const QUIZ_ANSWER_REMOVE = 'QUIZ_ANSWER_REMOVE';
export const QUIZ_ANSWERS_CLEAR = 'QUIZ_ANSWERS_CLEAR';

// ============================================================================
// QUIZ COMPLETION ACTIONS
// ============================================================================

export const QUIZ_COMPLETE = 'QUIZ_COMPLETE';
export const QUIZ_RESULT_SAVE = 'QUIZ_RESULT_SAVE';
export const QUIZ_RESULT_UPDATE = 'QUIZ_RESULT_UPDATE';
export const QUIZ_RETRY = 'QUIZ_RETRY';
export const QUIZ_RETRY_WITH_OPTIONS = 'QUIZ_RETRY_WITH_OPTIONS';
export const QUIZ_RETRY_LIMIT_SET = 'QUIZ_RETRY_LIMIT_SET';
export const QUIZ_RETRY_COUNT_INCREMENT = 'QUIZ_RETRY_COUNT_INCREMENT';
export const QUIZ_RETRY_AVAILABLE_CHECK = 'QUIZ_RETRY_AVAILABLE_CHECK';

// ============================================================================
// QUIZ NAVIGATION ACTIONS
// ============================================================================

export const QUIZ_NAVIGATION_PUSH = 'QUIZ_NAVIGATION_PUSH';
export const QUIZ_NAVIGATION_POP = 'QUIZ_NAVIGATION_POP';
export const QUIZ_NAVIGATION_REPLACE = 'QUIZ_NAVIGATION_REPLACE';
export const QUIZ_NAVIGATION_BACK = 'QUIZ_NAVIGATION_BACK';
export const QUIZ_NAVIGATION_CLEAR = 'QUIZ_NAVIGATION_CLEAR';

// ============================================================================
// QUIZ CONTEXT ACTIONS
// ============================================================================

export const QUIZ_CONTEXT_SET = 'QUIZ_CONTEXT_SET';
export const QUIZ_CONTEXT_UPDATE = 'QUIZ_CONTEXT_UPDATE';
export const QUIZ_CONTEXT_CLEAR = 'QUIZ_CONTEXT_CLEAR';

// ============================================================================
// QUIZ FLOW ACTIONS
// ============================================================================

export const QUIZ_FLOW_START = 'QUIZ_FLOW_START';
export const QUIZ_FLOW_END = 'QUIZ_FLOW_END';
export const QUIZ_FLOW_UPDATE_PROGRESS = 'QUIZ_FLOW_UPDATE_PROGRESS';
export const QUIZ_FLOW_SET_STATE = 'QUIZ_FLOW_SET_STATE';

// ============================================================================
// TOPIC PROGRESS ACTIONS
// ============================================================================

export const TOPIC_PROGRESS_UPDATE = 'TOPIC_PROGRESS_UPDATE';
export const TOPIC_PROGRESS_INIT = 'TOPIC_PROGRESS_INIT';
export const TOPIC_LESSON_COMPLETE = 'TOPIC_LESSON_COMPLETE';
export const TOPIC_QUIZ_COMPLETE = 'TOPIC_QUIZ_COMPLETE';
export const TOPIC_MASTERY_UPDATE = 'TOPIC_MASTERY_UPDATE';
export const TOPIC_MASTERY_CALCULATE = 'TOPIC_MASTERY_CALCULATE';

// ============================================================================
// COURSE PROGRESS ACTIONS
// ============================================================================

export const COURSE_PROGRESS_UPDATE = 'COURSE_PROGRESS_UPDATE';
export const COURSE_PROGRESS_INIT = 'COURSE_PROGRESS_INIT';
export const COURSE_ENROLL = 'COURSE_ENROLL';
export const COURSE_COMPLETE = 'COURSE_COMPLETE';
export const COURSE_CERTIFICATE_EARN = 'COURSE_CERTIFICATE_EARN';

// ============================================================================
// QUIZ HISTORY ACTIONS
// ============================================================================

export const QUIZ_HISTORY_LOAD = 'QUIZ_HISTORY_LOAD';
export const QUIZ_HISTORY_UPDATE = 'QUIZ_HISTORY_UPDATE';
export const QUIZ_HISTORY_CLEAR = 'QUIZ_HISTORY_CLEAR';
export const QUIZ_ATTEMPT_RECORD = 'QUIZ_ATTEMPT_RECORD';
export const QUIZ_ATTEMPT_UPDATE = 'QUIZ_ATTEMPT_UPDATE';

// ============================================================================
// LEARNING ANALYTICS ACTIONS
// ============================================================================

export const LEARNING_ANALYTICS_UPDATE = 'LEARNING_ANALYTICS_UPDATE';
export const LEARNING_ANALYTICS_CALCULATE = 'LEARNING_ANALYTICS_CALCULATE';
export const LEARNING_PATTERN_RECORD = 'LEARNING_PATTERN_RECORD';
export const LEARNING_STREAK_UPDATE = 'LEARNING_STREAK_UPDATE';
export const LEARNING_INSIGHT_GENERATE = 'LEARNING_INSIGHT_GENERATE';

// ============================================================================
// ACHIEVEMENT ACTIONS
// ============================================================================

export const ACHIEVEMENT_UNLOCK = 'ACHIEVEMENT_UNLOCK';
export const ACHIEVEMENT_PROGRESS_UPDATE = 'ACHIEVEMENT_PROGRESS_UPDATE';
export const ACHIEVEMENT_CHECK = 'ACHIEVEMENT_CHECK';
export const ACHIEVEMENT_LOAD = 'ACHIEVEMENT_LOAD';

// ============================================================================
// STUDY SESSION ACTIONS
// ============================================================================

export const STUDY_SESSION_START = 'STUDY_SESSION_START';
export const STUDY_SESSION_END = 'STUDY_SESSION_END';
export const STUDY_SESSION_ACTIVITY_RECORD = 'STUDY_SESSION_ACTIVITY_RECORD';
export const STUDY_SESSION_UPDATE = 'STUDY_SESSION_UPDATE';

// ============================================================================
// STATE PERSISTENCE ACTIONS
// ============================================================================

export const STATE_LOAD = 'STATE_LOAD';
export const STATE_SAVE = 'STATE_SAVE';
export const STATE_CLEAR = 'STATE_CLEAR';
export const STATE_RESET = 'STATE_RESET';

// ============================================================================
// ERROR ACTIONS
// ============================================================================

export const QUIZ_ERROR_SET = 'QUIZ_ERROR_SET';
export const QUIZ_ERROR_CLEAR = 'QUIZ_ERROR_CLEAR';

// ============================================================================
// LOADING ACTIONS
// ============================================================================

export const QUIZ_LOADING_SET = 'QUIZ_LOADING_SET';
export const QUIZ_LOADING_CLEAR = 'QUIZ_LOADING_CLEAR';
