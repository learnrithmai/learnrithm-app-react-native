// src/lib/sentry/userContext.ts
import * as Sentry from '@sentry/react-native';

/**
 * User data interface for Sentry identification
 */
export interface SentryUser {
  id: string;
  email?: string;
  username?: string;
  name?: string;
  subscriptionStatus?: 'free' | 'pro';
  subscriptionSource?: 'revenuecat' | 'polar' | 'paystack' | 'none';
}

/**
 * Identify user to Sentry
 * This links all events and sessions to a specific user
 */
export const identifyUser = (user: SentryUser): void => {
  try {
    Sentry.setUser({
      id: user.id,
      email: user.email,
      username: user.username || user.name,
      // Additional context
      segment: user.subscriptionStatus || 'free',
    });

    // Set subscription context
    Sentry.setContext('user_subscription', {
      subscription_status: user.subscriptionStatus || 'free',
      subscription_source: user.subscriptionSource || 'none',
    });

    // Add breadcrumb for user identification
    Sentry.addBreadcrumb({
      category: 'user',
      message: `User identified: ${user.email || user.id}`,
      level: 'info',
      data: {
        user_id: user.id,
        email: user.email,
        subscription_status: user.subscriptionStatus,
        subscription_source: user.subscriptionSource,
        timestamp: new Date().toISOString(),
      },
    });

    console.log('[Sentry] User identified:', user.id);
  } catch (error) {
    console.error('[Sentry] Error identifying user:', error);
  }
};

/**
 * Update user subscription context
 * Call this when subscription status changes
 */
export const updateSubscriptionContext = (subscriptionData: {
  isPro: boolean;
  subscriptionSource?: string;
  plan?: string;
  remainingCourses?: number;
  remainingQuizQuestions?: number;
}): void => {
  try {
    Sentry.setContext('user_subscription', {
      subscription_status: subscriptionData.isPro ? 'pro' : 'free',
      subscription_source: subscriptionData.subscriptionSource || 'none',
      plan: subscriptionData.plan,
      remaining_courses: subscriptionData.remainingCourses,
      remaining_quiz_questions: subscriptionData.remainingQuizQuestions,
      timestamp: new Date().toISOString(),
    });

    // Add breadcrumb for subscription change
    Sentry.addBreadcrumb({
      category: 'subscription',
      message: `Subscription status: ${subscriptionData.isPro ? 'PRO' : 'FREE'}`,
      level: 'info',
      data: {
        is_pro: subscriptionData.isPro,
        source: subscriptionData.subscriptionSource,
        plan: subscriptionData.plan,
        timestamp: new Date().toISOString(),
      },
    });

    console.log('[Sentry] Subscription context updated:', subscriptionData.isPro ? 'PRO' : 'FREE');
  } catch (error) {
    console.error('[Sentry] Error updating subscription context:', error);
  }
};

/**
 * Clear user identification (on logout)
 */
export const clearUser = (): void => {
  try {
    Sentry.setUser(null);

    // Clear subscription context
    Sentry.setContext('user_subscription', null);

    // Add breadcrumb for user logout
    Sentry.addBreadcrumb({
      category: 'user',
      message: 'User logged out',
      level: 'info',
      data: {
        timestamp: new Date().toISOString(),
      },
    });

    console.log('[Sentry] User cleared');
  } catch (error) {
    console.error('[Sentry] Error clearing user:', error);
  }
};

/**
 * Set device context
 * Call this on app startup or when device info changes
 */
export const setDeviceContext = (deviceInfo: {
  model?: string;
  osName?: string;
  osVersion?: string;
  appVersion?: string;
  buildNumber?: string;
}): void => {
  try {
    Sentry.setContext('device', {
      model: deviceInfo.model,
      os_name: deviceInfo.osName,
      os_version: deviceInfo.osVersion,
      app_version: deviceInfo.appVersion,
      build_number: deviceInfo.buildNumber,
      timestamp: new Date().toISOString(),
    });

    console.log('[Sentry] Device context set');
  } catch (error) {
    console.error('[Sentry] Error setting device context:', error);
  }
};