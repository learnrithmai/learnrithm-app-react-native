/**
 * Widgets & Live Activities — JS bridge.
 *
 * Safe to ship OTA before the native build: every call feature-detects the
 * native module and no-ops when it's missing (store builds without the
 * widget extension, Expo Go, web).
 */
export {
  updateWidgetData,
  clearWidgetData,
  getWidgetData,
  subscribeWidgetData,
  pickContinueCourse,
  localDayKey,
  examLine,
  examTodayLine,
  examDaysLeft,
  syncExamWidget,
} from './widgetData';
export {
  startProgress,
  updateProgress,
  completeProgress,
  failProgress,
  cancelProgress,
  startCourseProgress,
  updateCourseProgress,
  completeCourseProgress,
  failCourseProgress,
  cancelCourseProgress,
  courseActivityTitle,
  progressSurface,
} from './progressActivity';
export {
  startAssignmentDueCountdown,
  endAssignmentDueCountdown,
  syncAssignmentDueCountdowns,
  shouldShowDueCountdown,
  refreshAssignmentDueCountdowns,
} from './assignmentDue';
export { isLiveActivitySupported, endAllLiveActivities } from './liveActivity';
export { installQotdWidgetBridge, syncWidgetToken, clearQotdWidget } from './qotdWidget';
export type { WidgetData, WidgetCourse, WidgetExam, ProgressState, ProgressKind } from './types';
