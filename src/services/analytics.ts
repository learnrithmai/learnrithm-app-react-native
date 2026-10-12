/**
 * Analytics Service Layer
 *
 * Centralized Firebase Analytics service preventing direct Firebase imports throughout the app.
 * All analytics operations must go through this service layer.
 *
 * This service provides:
 * - User identification and management
 * - Event logging with type-safe parameters
 * - Screen view tracking
 * - Error handling and logging
 */

import { getAnalytics ,
  setUserId as fbSetUserId,
  setUserProperty as fbSetUserProperty,
  logEvent as fbLogEvent,
  logSignUp as fbLogSignUp,
  logPurchase as fbLogPurchase,
} from '@react-native-firebase/analytics';
import { ANALYTICS_EVENTS, ANALYTICS_PARAMS, PARAM_VALUES } from '../constants/analyticsEvents';
import { appsFlyerService } from './appsflyer';

// Shared analytics instance (modular API)
const analyticsInstance = getAnalytics();

// User identification interface
interface UserTraits {
  plan?: 'free' | 'pro';
  [key: string]: string | number | boolean | undefined;
}

/**
 * Identify the current user with analytics
 * @param userId - Unique user identifier (Firebase Auth UID)
 * @param traits - Additional user properties to track
 */
export const identifyUser = async (userId: string, traits?: UserTraits): Promise<void> => {
  try {
    await fbSetUserId(analyticsInstance, userId);

    if (traits) {
      // Set user properties
      if (traits.plan) {
        await fbSetUserProperty(analyticsInstance, ANALYTICS_PARAMS.USER_PLAN, traits.plan);
      }

      // Set any additional custom properties
      for (const [key, value] of Object.entries(traits)) {
        if (key !== 'plan' && value !== undefined) {
          await fbSetUserProperty(analyticsInstance, key, String(value));
        }
      }
    }

  } catch (error) {
    console.error('[Analytics] Failed to identify user:', error);
    // Silently fail to not break app functionality
  }
};

/**
 * Reset user identification (logout)
 * Clears the current user ID and associated properties
 */
export const resetUser = async (): Promise<void> => {
  try {
    await fbSetUserId(analyticsInstance, null);
  } catch (error) {
    console.error('[Analytics] Failed to reset user:', error);
    // Silently fail to not break app functionality
  }
};

/**
 * Log a custom analytics event
 * @param eventName - Name of the event to log (from ANALYTICS_EVENTS)
 * @param params - Event parameters (must be primitive types: string, number, boolean)
 */
export const logEvent = async (
  eventName: string,
  params?: Record<string, string | number | boolean>
): Promise<void> => {
  try {
    await fbLogEvent(analyticsInstance, eventName, params);
  } catch (error) {
    console.error(`[Analytics] Failed to log event ${eventName}:`, error);
    // Silently fail to not break app functionality
  }
};

/**
 * Log registration event to both Firebase and AppsFlyer
 * @param userId - User ID
 * @param method - Registration method (email, oauth, etc.)
 */
export const logRegistrationEvent = async (userId: string, method: string = 'email'): Promise<void> => {
  try {
    // Firebase Analytics
    await fbLogSignUp(analyticsInstance, {
      method,
    });

    // AppsFlyer
    await appsFlyerService.logRegistration(userId, method);
  } catch (error) {
    console.error('[Analytics] Failed to log registration:', error);
  }
};

/**
 * Log the canonical `course_created` funnel event (BUG-012).
 *
 * Distinct from `course_generation_completed`: this is the PM-funnel event
 * counted when a user's course is actually created, under the name the funnel
 * dashboards expect. Firebase-only — AppsFlyer already receives its own
 * course events via logCourseCompleted.
 *
 * WIRING NOTE: both natural call sites (CourseCreatedSuccess.tsx, the
 * course-creation success screen, and quizApi.createCourse in lib/api/client.ts)
 * are owned by other agents this sprint. The export below is the hand-off —
 * wire `logCourseCreated({ courseId })` right after `quizApi.createCourse`
 * resolves in CourseCreatedSuccess.tsx.
 */
export const logCourseCreated = async (params: {
  courseId: string;
  courseName?: string;
  lessonCount?: number;
}): Promise<void> => {
  try {
    await fbLogEvent(analyticsInstance, ANALYTICS_EVENTS.COURSE_CREATED, {
      course_id: params.courseId,
      ...(params.courseName ? { course_name: params.courseName } : {}),
      ...(typeof params.lessonCount === 'number'
        ? { lesson_count: params.lessonCount }
        : {}),
    });
  } catch (error) {
    console.error('[Analytics] Failed to log course created:', error);
  }
};

/**
 * Log the canonical `module_completed` funnel event (BUG-012).
 *
 * A "module" in this app is a course topic; the event fires from the
 * progress-tracking service when a topic FIRST transitions to completed, so
 * repeat/idempotent completion calls never double-count.
 */
export const logModuleCompleted = async (params: {
  moduleId: string;
  courseId?: string;
  moduleTitle?: string;
}): Promise<void> => {
  try {
    await fbLogEvent(analyticsInstance, ANALYTICS_EVENTS.MODULE_COMPLETED, {
      module_id: params.moduleId,
      ...(params.courseId ? { course_id: params.courseId } : {}),
      ...(params.moduleTitle ? { module_title: params.moduleTitle } : {}),
    });
  } catch (error) {
    console.error('[Analytics] Failed to log module completed:', error);
  }
};

/**
 * Log lesson completed event to both Firebase and AppsFlyer
 * @param lessonId - Lesson ID
 * @param lessonName - Lesson name
 */
export const logLessonCompleted = async (lessonId: string, lessonName: string): Promise<void> => {
  try {
    // Firebase Analytics
    await fbLogEvent(analyticsInstance, 'lesson_completed', {
      lesson_id: lessonId,
      lesson_name: lessonName,
      timestamp: Date.now(),
    });

    // AppsFlyer custom event
    await appsFlyerService.logLessonCompleted(lessonId, lessonName);

  } catch (error) {
    console.error('[Analytics] Failed to log lesson completed:', error);
  }
};

/**
 * Log subscription started event to both Firebase and AppsFlyer
 * @param params - Subscription parameters
 */
export const logSubscriptionStarted = async (params: {
  userId: string;
  planType: string;
  amount: number;
  currency: string;
  isTrial: boolean;
}): Promise<void> => {
  try {
    const { userId, planType, amount, currency, isTrial } = params;

    // Firebase Analytics
    await fbLogEvent(analyticsInstance, 'subscription_started', {
      plan_type: planType,
      value: amount,
      currency,
      is_trial: isTrial,
    });

    // AppsFlyer subscription event
    await appsFlyerService.logSubscription({
      transactionId: `sub_${userId}_${Date.now()}`,
      amount,
      currency,
      planName: planType,
      isTrial,
    });

  } catch (error) {
    console.error('[Analytics] Failed to log subscription started:', error);
  }
};

/**
 * Log tutorial completed event (AppsFlyer Online Education template)
 * @param params - Tutorial completion parameters
 */
export const logTutorialCompleted = async (params: {
  tutorialId: string;
  success: boolean;
  content?: string;
}): Promise<void> => {
  try {
    const { tutorialId, success, content = 'onboarding' } = params;

    // Firebase Analytics
    await fbLogEvent(analyticsInstance, 'tutorial_completed', {
      tutorial_id: tutorialId,
      success,
      content,
      timestamp: Date.now(),
    });

    // AppsFlyer tutorial completion event
    await appsFlyerService.logTutorialCompleted({
      tutorialId,
      success,
      content,
    });

  } catch (error) {
    console.error('[Analytics] Failed to log tutorial completed:', error);
  }
};

/**
 * Log complete exercise event (AppsFlyer Online Education template)
 * @param courseName - Course name
 * @param exerciseName - Exercise name
 */
export const logCompleteExercise = async (courseName: string, exerciseName: string): Promise<void> => {
  try {
    // Firebase Analytics
    await fbLogEvent(analyticsInstance, 'exercise_completed', {
      course_name: courseName,
      exercise_name: exerciseName,
      timestamp: Date.now(),
    });

    // AppsFlyer complete exercise event
    await appsFlyerService.logCompleteExercise({
      courseName,
      exerciseName,
    });

  } catch (error) {
    console.error('[Analytics] Failed to log exercise completed:', error);
  }
};

/**
 * Log course completed event (AppsFlyer Online Education template)
 * @param courseName - Course name
 * @param completed - Whether course was completed
 */
export const logCourseCompleted = async (courseName: string, completed: boolean): Promise<void> => {
  try {
    // Firebase Analytics
    await fbLogEvent(analyticsInstance, 'course_completed', {
      course_name: courseName,
      completed,
      timestamp: Date.now(),
    });

    // AppsFlyer course completed event
    await appsFlyerService.logCourseCompleted({
      courseName,
      completed,
    });

  } catch (error) {
    console.error('[Analytics] Failed to log course completed:', error);
  }
};

/**
 * Log certificate issued event (AppsFlyer Online Education template)
 * @param courseName - Course name
 * @param received - Whether certificate was received
 */
export const logCertificateIssued = async (courseName: string, received: boolean): Promise<void> => {
  try {
    // Firebase Analytics
    await fbLogEvent(analyticsInstance, 'certificate_issued', {
      course_name: courseName,
      received,
      timestamp: Date.now(),
    });

    // AppsFlyer certificate issued event
    await appsFlyerService.logCertificateIssued({
      courseName,
      received,
    });

  } catch (error) {
    console.error('[Analytics] Failed to log certificate issued:', error);
  }
};

/**
 * Log purchase event to both Firebase and AppsFlyer
 * @param params - Purchase parameters
 */
export const logPurchaseEventAppsFlyer = async (params: {
  transactionId: string;
  amount: number;
  currency: string;
  productName: string;
  itemId: string;
}): Promise<void> => {
  try {
    const { transactionId, amount, currency, productName, itemId } = params;

    // Firebase Analytics
    await fbLogPurchase(analyticsInstance, {
      transaction_id: transactionId,
      value: amount,
      currency,
      items: [{
        item_id: itemId,
        item_name: productName,
        price: amount,
        quantity: 1,
      }],
    });

    // AppsFlyer purchase event
    await appsFlyerService.logPurchase({
      transactionId,
      amount,
      currency,
      productName,
      itemId,
    });

  } catch (error) {
    console.error('[Analytics] Failed to log purchase:', error);
  }
};

/**
 * Log a screen view event
 * @param screenName - Name of the screen being viewed
 * @param screenClass - Optional class name of the screen
 */
export const logScreenView = async (
  screenName: string,
  screenClass?: string
): Promise<void> => {
  try {
    await fbLogEvent(analyticsInstance, 'screen_view', {
      screen_name: screenName,
      screen_class: screenClass || screenName,
    });
  } catch (error) {
    console.error(`[Analytics] Failed to log screen view ${screenName}:`, error);
    // Silently fail to not break app functionality
  }
};

/**
 * Convenience function for logging onboarding events
 */
export const logOnboardingEvent = async (
  event: keyof typeof ANALYTICS_EVENTS,
  params?: Record<string, string | number | boolean>
): Promise<void> => {
  const eventName = ANALYTICS_EVENTS[event];
  // A key missing from the map resolves to undefined, which the Firebase SDK
  // rejects ("'name' expected a string value") — the error spam seen 2026-10
  // came from call sites using keys that were never added to the map.
  if (!eventName) {
    if (__DEV__) console.warn(`[Analytics] Event key not in ANALYTICS_EVENTS, skipped: ${String(event)}`);
    return;
  }
  await logEvent(eventName, params);
};

/**
 * Convenience function for logging course generation events
 */
export const logCourseEvent = async (
  event: keyof typeof ANALYTICS_EVENTS,
  params?: Record<string, string | number | boolean>
): Promise<void> => {
  const eventName = ANALYTICS_EVENTS[event];
  // A key missing from the map resolves to undefined, which the Firebase SDK
  // rejects ("'name' expected a string value") — the error spam seen 2026-10
  // came from call sites using keys that were never added to the map.
  if (!eventName) {
    if (__DEV__) console.warn(`[Analytics] Event key not in ANALYTICS_EVENTS, skipped: ${String(event)}`);
    return;
  }
  await logEvent(eventName, params);
};

/**
 * Convenience function for logging quiz events
 */
export const logQuizEvent = async (
  event: keyof typeof ANALYTICS_EVENTS,
  params?: Record<string, string | number | boolean>
): Promise<void> => {
  const eventName = ANALYTICS_EVENTS[event];
  // A key missing from the map resolves to undefined, which the Firebase SDK
  // rejects ("'name' expected a string value") — the error spam seen 2026-10
  // came from call sites using keys that were never added to the map.
  if (!eventName) {
    if (__DEV__) console.warn(`[Analytics] Event key not in ANALYTICS_EVENTS, skipped: ${String(event)}`);
    return;
  }
  await logEvent(eventName, params);
};

/**
 * Convenience function for logging subscription events
 */
export const logSubscriptionEvent = async (
  event: keyof typeof ANALYTICS_EVENTS,
  params?: Record<string, string | number | boolean>
): Promise<void> => {
  const eventName = ANALYTICS_EVENTS[event];
  // A key missing from the map resolves to undefined, which the Firebase SDK
  // rejects ("'name' expected a string value") — the error spam seen 2026-10
  // came from call sites using keys that were never added to the map.
  if (!eventName) {
    if (__DEV__) console.warn(`[Analytics] Event key not in ANALYTICS_EVENTS, skipped: ${String(event)}`);
    return;
  }
  await logEvent(eventName, params);
};

/**
 * Convenience function for logging engagement events
 */
export const logEngagementEvent = async (
  event: keyof typeof ANALYTICS_EVENTS,
  params?: Record<string, string | number | boolean>
): Promise<void> => {
  const eventName = ANALYTICS_EVENTS[event];
  // A key missing from the map resolves to undefined, which the Firebase SDK
  // rejects ("'name' expected a string value") — the error spam seen 2026-10
  // came from call sites using keys that were never added to the map.
  if (!eventName) {
    if (__DEV__) console.warn(`[Analytics] Event key not in ANALYTICS_EVENTS, skipped: ${String(event)}`);
    return;
  }
  await logEvent(eventName, params);
};

/**
 * Map a purchase-flow error to a user-facing message.
 *
 * Pure helper extracted from the pricing screen's `handlePurchaseError` so the
 * branch logic is reusable and unit-testable. Pass it whatever a `catch` block
 * receives: it safely reads `.message` and classifies the error.
 *
 * @param error - The error thrown during a purchase / restore flow.
 * @returns A human-readable message safe to surface in an Alert.
 */
export const getPurchaseErrorMessage = (error: unknown): string => {
  const message = (error as { message?: string } | null | undefined)?.message ?? '';

  if (message.includes('network') || message.includes('connection')) {
    return 'Network connection error. Please check your internet connection and try again.';
  }

  if (message.includes('StoreKit') || message.includes('In-App Purchase')) {
    return 'App Store error. Please ensure In-App Purchases are enabled in your device settings.';
  }

  if (message.includes('product')) {
    return 'Product configuration error. Please contact support.';
  }

  return 'Your purchase could not be completed. Please try again.';
};

// Export analytics constants for convenience
export { ANALYTICS_EVENTS, ANALYTICS_PARAMS, PARAM_VALUES };

/**
 * Analytics service object for organized imports
 */
export const AnalyticsService = {
  identifyUser,
  resetUser,
  logEvent,
  logScreenView,
  logOnboardingEvent,
  logCourseEvent,
  logQuizEvent,
  logSubscriptionEvent,
  logEngagementEvent,
  logCourseCreated,
  logModuleCompleted,
  constants: {
    EVENTS: ANALYTICS_EVENTS,
    PARAMS: ANALYTICS_PARAMS,
    VALUES: PARAM_VALUES,
  },
};
