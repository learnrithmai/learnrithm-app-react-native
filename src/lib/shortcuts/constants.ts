/**
 * Shared identifiers for Siri shortcuts and home-screen quick actions.
 * PENDING_INTENT_LINK_KEY must match intentPendingLinkKey in
 * targets/widgets/_shared/LearnrithmIntents.swift.
 */
export const PENDING_INTENT_LINK_KEY = 'pendingIntentLink';
/** A stored Siri link older than this is ignored (the app was not opened by it). */
export const PENDING_INTENT_MAX_AGE_MS = 2 * 60 * 1000;

export const APP_SCHEME = 'learnrithm';

export const SHORTCUT_ROUTES = {
  continueCourse: '/courses',
  newQuiz: '/quiz',
  snapNotes: '/scan-notes',
  askKito: '/ai-helper',
  /** Siri "Start a study session" (StartStudySessionIntent). */
  studySession: '/study-lock',
  dashboard: '/dashboard',
} as const;

export const QUICK_ACTION_IDS = {
  continueCourse: 'continue_course',
  newQuiz: 'new_quiz',
  snapNotes: 'snap_notes',
  askKito: 'ask_kito',
} as const;
