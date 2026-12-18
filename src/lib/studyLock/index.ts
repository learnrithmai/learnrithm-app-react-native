/**
 * Study lock — JS bridge. Safe to ship OTA before the native build: every
 * call feature-detects modules/learnrithm-study-lock and falls back to a
 * plain in-app focus timer when it is missing.
 */
export {
  STUDY_DURATIONS,
  startStudySession,
  getCurrentStudySession,
  completeStudySession,
  giveUpStudySession,
  finishGuidedStudySession,
  getStudyLockCapabilities,
  getScreenTimeStatus,
  getBlockedSelection,
  chooseAppsToBlock,
  hasDndAccess,
  openDndSettings,
  requestAddQuickTile,
  loadStudyLockPrefs,
  saveStudyLockPrefs,
  xpForMinutes,
  remainingMs,
  isSessionFinished,
  formatCountdown,
  describeSelection,
} from './session';
export type {
  StudySession,
  StudyDuration,
  StudyLockPrefs,
  StudyLockCapabilities,
  CompleteResult,
  StartOptions,
} from './session';
export type { SelectionSummary, ScreenTimeStatus } from './native';
