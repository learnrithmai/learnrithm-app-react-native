/**
 * Shared identifiers for widgets / Live Activities.
 *
 * APP_GROUP must match:
 *  - app.json → ios.entitlements["com.apple.security.application-groups"]
 *  - targets/widgets/WidgetData.swift → learnrithmAppGroup
 * WIDGET_DATA_KEY must match learnrithmWidgetDataKey in the same Swift file.
 */
export const APP_GROUP = 'group.com.learnrithm.learnrithmai.widgets';
export const WIDGET_DATA_KEY = 'widgetData';
/** Question of the day (targets/widgets/QuestionWidget.swift reads the same keys). */
export const QOTD_WIDGET_KEY = 'qotd';
export const QOTD_TOKEN_KEY = 'qotdToken';
export const QOTD_API_BASE_KEY = 'apiBaseUrl';

/** AsyncStorage copy, read by the Android widget task handler (headless JS). */
export const ANDROID_WIDGET_STORAGE_KEY = 'learnrithm_widget_data';

/** Android widget names — must match the plugin config in app.config.js. */
export const ANDROID_WIDGETS = {
  streak: 'StreakGoal',
  continueLearning: 'ContinueLearning',
  question: 'QuestionOfTheDay',
} as const;

export const ANDROID_PROGRESS_CHANNEL_ID = 'generation-progress';

export const LIVE_ACTIVITY_TOKEN_ENDPOINT = '/notifications/live-activity-token';

export const courseDeepLink = (courseId: string) =>
  `learnrithm://course/detail/${encodeURIComponent(courseId)}`;
export const courseRoute = (courseId: string) => `/course/detail/${courseId}`;
