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
  SAMPLE_QUIZ_COMPLETED: 'sample_quiz_completed',
  SCREEN_TIME: 'screen_time',

  // Signup
  SIGNUP_STARTED: 'signup_started',
  SIGNUP_COMPLETED: 'signup_completed',

  // Course Generation
  COURSE_GENERATION_INITIATED: 'course_generation_initiated',
  COURSE_GENERATION_COMPLETED: 'course_generation_completed',
  COURSE_GENERATION_FAILED: 'course_generation_failed',
  COURSE_CREATED: 'course_created',
  COURSE_LIMIT_REACHED: 'course_limit_reached',
  COURSE_OPENED: 'course_opened',
  LESSON_COMPLETED: 'lesson_completed',
  MODULE_COMPLETED: 'module_completed',
  WIZARD_STEP_COMPLETED: 'wizard_step_completed',

  // Quiz
  QUIZ_GENERATION_INITIATED: 'quiz_generation_initiated',
  QUIZ_GENERATION_COMPLETED: 'quiz_generation_completed',
  QUIZ_GENERATION_FAILED: 'quiz_generation_failed',
  QUIZ_STARTED: 'quiz_started',
  QUIZ_QUESTION_ANSWERED: 'quiz_question_answered',
  QUIZ_QUESTION_VIEWED: 'quiz_question_viewed',
  QUIZ_ANSWER_CHANGED: 'quiz_answer_changed',
  QUIZ_HINT_REQUESTED: 'quiz_hint_requested',
  QUIZ_BOOKMARK_TOGGLED: 'quiz_bookmark_toggled',
  QUIZ_SKIPPED: 'quiz_skipped',
  QUIZ_PAUSED: 'quiz_paused',
  QUIZ_RESUMED: 'quiz_resumed',
  QUIZ_ABANDONED: 'quiz_abandoned',
  QUIZ_COMPLETED: 'quiz_completed',
  QUIZ_LIMIT_REACHED: 'quiz_limit_reached',
  QUIZ_RESULT_SHARED: 'quiz_result_shared',
  QUIZ_IMAGE_GENERATED: 'quiz_image_generated',
  QUIZ_DROPPOINT_REACHED: 'quiz_droppoint_reached',
  QUIZ_PERFORMANCE_BENCHMARK: 'quiz_performance_benchmark',
  QUIZ_ERROR: 'quiz_error',
  QUIZ_TIMER_WARNING: 'quiz_timer_warning',

  // Quiz resume / restart / result flows (used by QuizResumeModal,
  // QuizResultDisplay — these were called with raw names that were never in
  // this map, so ANALYTICS_EVENTS[key] resolved to undefined and the events
  // silently dropped with a "[Analytics] Failed to log event undefined")
  QUIZ_RESUME_PROMPT_SHOWN: 'quiz_resume_prompt_shown',
  QUIZ_RESUME_SELECTED: 'quiz_resume_selected',
  QUIZ_RESUME_DISMISSED: 'quiz_resume_dismissed',
  QUIZ_RESTART_SELECTED: 'quiz_restart_selected',
  QUIZ_RETRY_ATTEMPTED: 'quiz_retry_attempted',
  QUIZ_RESULT_CONTINUE: 'quiz_result_continue',
  LEADERBOARD_VIEWED: 'leaderboard_viewed',

  // Content
  CONTENT_MODE_SWITCHED: 'content_mode_switched',
  VIDEO_PAYWALL_VIEWED: 'video_paywall_viewed',
  VIDEO_UPGRADE_CTA_TAPPED: 'video_upgrade_cta_tapped',

  // Video engagement (e.g. the Olivia intro on Screen 11)
  VIDEO_STARTED: 'video_started',
  VIDEO_COMPLETED: 'video_completed',
  VIDEO_ERROR: 'video_error',

  // Subscription
  PAYWALL_VIEWED: 'paywall_viewed',
  PAYWALL_DISMISSED: 'paywall_dismissed',
  PAYWALL_DECISION_MADE: 'paywall_decision_made',
  SUBSCRIPTION_PURCHASE_INITIATED: 'subscription_purchase_initiated',
  SUBSCRIPTION_PURCHASE_COMPLETED: 'subscription_purchase_completed',
  SUBSCRIPTION_PURCHASE_FAILED: 'subscription_purchase_failed',
  SUBSCRIPTION_RESTORED: 'subscription_restored',

  // Engagement
  STREAK_MILESTONE_REACHED: 'streak_milestone_reached',
  DAILY_GOAL_MET: 'daily_goal_met',
  DASHBOARD_VIEWED: 'dashboard_viewed',
  WHATSAPP_CHANNEL_OPENED: 'whatsapp_channel_opened',
  NOTIFICATION_PERMISSION_GRANTED: 'notification_permission_granted',
  NOTIFICATION_PERMISSION_DENIED: 'notification_permission_denied',
  ACCOUNT_DELETED: 'account_deleted',

  // System
  API_ERROR: 'api_error',
} as const;

// Event parameter name constants
export const ANALYTICS_PARAMS = {
  // User properties
  USER_PLAN: 'plan',
  PLATFORM: 'platform',

  // Onboarding
  STEP_NUMBER: 'step_number',
  STEP_NAME: 'step_name',
  SECONDS: 'seconds',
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
  MODULE_ID: 'module_id',
  MODULE_TITLE: 'module_title',
  WIZARD_STEP: 'wizard_step',
  ERROR_TYPE: 'error_type',
  ERROR_SEVERITY: 'error_severity',
  HTTP_STATUS: 'http_status',
  FAILURE_PHASE: 'failure_phase',

  // Quiz
  QUESTION_COUNT_REQUESTED: 'question_count_requested',
  QUESTION_COUNT_GENERATED: 'question_count_generated',
  QUESTION_COUNT: 'question_count',
  IS_CORRECT: 'is_correct',
  QUESTION_INDEX: 'question_index',
  QUESTION_ID: 'question_id',
  SCORE: 'score',
  TOTAL: 'total',
  TOTAL_QUESTIONS: 'total_questions',
  PASS_RATE: 'pass_rate',
  QUESTIONS_USED: 'questions_used',
  QUIZ_TYPE: 'quiz_type',
  QUIZ_ID: 'quiz_id',
  QUIZ_TITLE: 'quiz_title',
  QUIZ_PROGRESS: 'quiz_progress',
  SESSION_CODE: 'session_code',
  PASSED: 'passed',
  TOPICS_COVERED: 'topics_covered',
  SHARE_PLATFORM: 'share_platform',
  SHARE_FORMAT: 'share_format',
  IMAGE_STYLE: 'image_style',
  TIME_SPENT: 'time_spent',
  TIME_TO_ANSWER: 'time_to_answer',
  HESITATION_TIME: 'hesitation_time',
  ATTEMPT_NUMBER: 'attempt_number',
  PREVIOUS_ANSWER: 'previous_answer',
  CONFIDENCE_LEVEL: 'confidence_level',
  DIFFICULTY_LEVEL: 'difficulty_level',
  COMPLETION_PERCENTAGE: 'completion_percentage',
  DROPOUT_POINT: 'dropout_point',
  DROPOUT_REASON: 'dropout_reason',
  STREAK_CURRENT: 'streak_current',
  STREAK_MAXIMUM: 'streak_maximum',
  POINTS_EARNED: 'points_earned',
  XP_EARNED: 'xp_earned',
  BENCHMARK_TYPE: 'benchmark_type',
  BENCHMARK_VALUE: 'benchmark_value',
  BENCHMARK_COMPARISON: 'benchmark_comparison',
  BEHAVIOR_PATTERN: 'behavior_pattern',
  SESSION_DURATION: 'session_duration',

  // Content
  NEW_MODE: 'new_mode',
  SCREEN_NAME: 'screen_name',
  VIDEO_NAME: 'video_name',

  // Subscription
  TRIGGER_SOURCE: 'trigger_source',
  PLAN_ID: 'plan_id',
  PRICE: 'price',
  REVENUE: 'revenue',
  ERROR_CODE: 'error_code',
  DWELL_SECONDS: 'dwell_seconds',

  // Engagement
  STREAK_DAYS: 'streak_days',
  GOAL_MINUTES: 'goal_minutes',
  ACTUAL_MINUTES: 'actual_minutes',

  // System
  ENDPOINT: 'endpoint',
  STATUS_CODE: 'status_code',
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
  SHARE_PLATFORM: {
    TWITTER: 'twitter',
    FACEBOOK: 'facebook',
    LINKEDIN: 'linkedin',
    WHATSAPP: 'whatsapp',
    TELEGRAM: 'telegram',
    COPY: 'copy',
    NATIVE: 'native',
  },
  SHARE_FORMAT: {
    TEXT: 'text',
    IMAGE: 'image',
    JSON: 'json',
    CSV: 'csv',
  },
  IMAGE_STYLE: {
    MINIMAL: 'minimal',
    DETAILED: 'detailed',
    CELEBRATION: 'celebration',
  },
  FAILURE_PHASE: {
    INITIATE: 'initiate',
    JOB_FAILED: 'job_failed',
    CREATE_COURSE: 'create_course',
  },
} as const;