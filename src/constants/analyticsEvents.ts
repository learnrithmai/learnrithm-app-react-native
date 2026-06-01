/**
 * Analytics Event Names & Parameters
 *
 * Centralized event name constants prevent typos and ensure consistency.
 * All event names use snake_case per Firebase Analytics conventions.
 * All parameter values must be primitive types (string, number, boolean).
 */

// ─── ONBOARDING EVENTS ────────────────────────────────────────────────────────
export const ANALYTICS_EVENTS = {
  // Onboarding
  ONBOARDING_STARTED: 'onboarding_started',
  ONBOARDING_STEP_COMPLETED: 'onboarding_step_completed',
  ONBOARDING_GRADE_SELECTED: 'onboarding_grade_selected',
  ONBOARDING_SUBJECT_ENTERED: 'onboarding_subject_entered',
  ONBOARDING_GOAL_SELECTED: 'onboarding_goal_selected',
  ONBOARDING_COMPLETED: 'onboarding_completed',

  // Signup
  SIGNUP_STARTED: 'signup_started',
  SIGNUP_COMPLETED: 'signup_completed',

  // Course Generation
  COURSE_GENERATION_INITIATED: 'course_generation_initiated',
  COURSE_GENERATION_COMPLETED: 'course_generation_completed',
  COURSE_GENERATION_FAILED: 'course_generation_failed',
  COURSE_LIMIT_REACHED: 'course_limit_reached',
  COURSE_OPENED: 'course_opened',
  LESSON_COMPLETED: 'lesson_completed',

  // Quiz
  QUIZ_GENERATION_INITIATED: 'quiz_generation_initiated',
  QUIZ_GENERATION_COMPLETED: 'quiz_generation_completed',
  QUIZ_GENERATION_FAILED: 'quiz_generation_failed',
  QUIZ_STARTED: 'quiz_started',
  QUIZ_QUESTION_ANSWERED: 'quiz_question_answered',
  QUIZ_COMPLETED: 'quiz_completed',
  QUIZ_LIMIT_REACHED: 'quiz_limit_reached',

  // Content
  CONTENT_MODE_SWITCHED: 'content_mode_switched',
  VIDEO_PAYWALL_VIEWED: 'video_paywall_viewed',
  VIDEO_UPGRADE_CTA_TAPPED: 'video_upgrade_cta_tapped',

  // Subscription
  PAYWALL_VIEWED: 'paywall_viewed',
  SUBSCRIPTION_PURCHASE_INITIATED: 'subscription_purchase_initiated',
  SUBSCRIPTION_PURCHASE_COMPLETED: 'subscription_purchase_completed',
  SUBSCRIPTION_PURCHASE_FAILED: 'subscription_purchase_failed',
  SUBSCRIPTION_RESTORED: 'subscription_restored',

  // Engagement
  STREAK_MILESTONE_REACHED: 'streak_milestone_reached',
  DAILY_GOAL_MET: 'daily_goal_met',
  NOTIFICATION_PERMISSION_GRANTED: 'notification_permission_granted',
  NOTIFICATION_PERMISSION_DENIED: 'notification_permission_denied',
  ACCOUNT_DELETED: 'account_deleted',
} as const;

// Event parameter name constants
export const ANALYTICS_PARAMS = {
  // User properties
  USER_PLAN: 'plan',
  PLATFORM: 'platform',

  // Onboarding
  STEP_NUMBER: 'step_number',
  STEP_NAME: 'step_name',
  GRADE_LEVEL: 'grade_level',
  SUBJECT: 'subject',
  DAILY_GOAL_MINUTES: 'daily_goal_minutes',
  TOTAL_XP: 'total_xp',

  // Signup
  METHOD_SHOWN: 'method_shown',
  METHOD: 'method',

  // Course
  COURSE_SUBJECT: 'subject',
  COURSE_USER_PLAN: 'user_plan',
  LESSON_COUNT: 'lesson_count',
  COURSE_ID: 'course_id',
  LESSON_INDEX: 'lesson_index',
  ERROR_TYPE: 'error_type',

  // Quiz
  QUESTION_COUNT_REQUESTED: 'question_count_requested',
  QUESTION_COUNT_GENERATED: 'question_count_generated',
  QUESTION_COUNT: 'question_count',
  IS_CORRECT: 'is_correct',
  QUESTION_INDEX: 'question_index',
  SCORE: 'score',
  TOTAL_QUESTIONS: 'total_questions',
  PASS_RATE: 'pass_rate',
  QUESTIONS_USED: 'questions_used',

  // Content
  NEW_MODE: 'new_mode',
  SCREEN_NAME: 'screen_name',

  // Subscription
  TRIGGER_SOURCE: 'trigger_source',
  PLAN_ID: 'plan_id',
  PRICE: 'price',
  REVENUE: 'revenue',
  ERROR_CODE: 'error_code',

  // Engagement
  STREAK_DAYS: 'streak_days',
  GOAL_MINUTES: 'goal_minutes',
  ACTUAL_MINUTES: 'actual_minutes',
} as const;

// Parameter value constants
export const PARAM_VALUES = {
  PLAN: {
    FREE: 'free',
    PRO: 'pro',
  },
  PLATFORM: {
    IOS: 'ios',
    ANDROID: 'android',
  },
  SIGNUP_METHOD: {
    GOOGLE: 'google',
    APPLE: 'apple',
    EMAIL: 'email',
  },
  PAYWALL_TRIGGER: {
    LIMIT_REACHED: 'limit_reached',
    ONBOARDING: 'onboarding',
    MANUAL: 'manual',
  },
  CONTENT_MODE: {
    THEORY: 'theory',
    VIDEO: 'video',
  },
} as const;