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

import analytics from '@react-native-firebase/analytics';
import { ANALYTICS_EVENTS, ANALYTICS_PARAMS, PARAM_VALUES } from '../constants/analyticsEvents';
import { appsFlyerService } from './appsflyer';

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
    await analytics().setUserId(userId);

    if (traits) {
      // Set user properties
      if (traits.plan) {
        await analytics().setUserProperty(ANALYTICS_PARAMS.USER_PLAN, traits.plan);
      }

      // Set any additional custom properties
      for (const [key, value] of Object.entries(traits)) {
        if (key !== 'plan' && value !== undefined) {
          await analytics().setUserProperty(key, String(value));
        }
      }
    }

    console.log(`[Analytics] User identified: ${userId}`, traits);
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
    await analytics().setUserId(null);
    console.log('[Analytics] User identification reset');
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
    await analytics().logEvent(eventName, params);
    console.log(`[Analytics] Event logged: ${eventName}`, params);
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
    await analytics().logSignUp({
      method,
    });
    console.log('[Analytics] ✅ Registration event logged to Firebase');

    // AppsFlyer
    await appsFlyerService.logRegistration(userId, method);
    console.log('[Analytics] ✅ Registration event logged to AppsFlyer');
  } catch (error) {
    console.error('[Analytics] Failed to log registration:', error);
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
    await analytics().logEvent('lesson_completed', {
      lesson_id: lessonId,
      lesson_name: lessonName,
      timestamp: Date.now(),
    });

    // AppsFlyer custom event
    await appsFlyerService.logLessonCompleted(lessonId, lessonName);

    console.log('[Analytics] ✅ Lesson completed event logged to Firebase and AppsFlyer');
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
    await analytics().logEvent('subscription_started', {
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

    console.log('[Analytics] ✅ Subscription started event logged to Firebase and AppsFlyer');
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
    await analytics().logEvent('tutorial_completed', {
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

    console.log('[Analytics] ✅ Tutorial completed event logged to Firebase and AppsFlyer');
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
    await analytics().logEvent('exercise_completed', {
      course_name: courseName,
      exercise_name: exerciseName,
      timestamp: Date.now(),
    });

    // AppsFlyer complete exercise event
    await appsFlyerService.logCompleteExercise({
      courseName,
      exerciseName,
    });

    console.log('[Analytics] ✅ Exercise completed event logged to Firebase and AppsFlyer');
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
    await analytics().logEvent('course_completed', {
      course_name: courseName,
      completed,
      timestamp: Date.now(),
    });

    // AppsFlyer course completed event
    await appsFlyerService.logCourseCompleted({
      courseName,
      completed,
    });

    console.log('[Analytics] ✅ Course completed event logged to Firebase and AppsFlyer');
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
    await analytics().logEvent('certificate_issued', {
      course_name: courseName,
      received,
      timestamp: Date.now(),
    });

    // AppsFlyer certificate issued event
    await appsFlyerService.logCertificateIssued({
      courseName,
      received,
    });

    console.log('[Analytics] ✅ Certificate issued event logged to Firebase and AppsFlyer');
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
    await analytics().logPurchase({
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

    console.log('[Analytics] ✅ Purchase event logged to Firebase and AppsFlyer');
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
    await analytics().logScreenView({
      screen_name: screenName,
      screen_class: screenClass || screenName,
    });
    console.log(`[Analytics] Screen view logged: ${screenName}`);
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
  await logEvent(eventName, params);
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
  constants: {
    EVENTS: ANALYTICS_EVENTS,
    PARAMS: ANALYTICS_PARAMS,
    VALUES: PARAM_VALUES,
  },
};
