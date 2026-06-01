/**
 * AppsFlyer Service
 *
 * Comprehensive wrapper for AppsFlyer React Native SDK.
 * Provides mobile attribution, event tracking, and partner postbacks
 * for Meta, Google, TikTok, X, and custom integrations.
 *
 * Documentation: https://dev.appsflyer.com/hc/en-us/articles/360037258853-React-Native-SDK
 */

import ReactNativeAppsFlyer from 'react-native-appsflyer';

// AppsFlyer configuration from environment
const APPSFLYER_DEV_KEY = process.env.EXPO_PUBLIC_APPSFLYER_DEV_KEY || '';
const APPSFLYER_APP_ID = process.env.EXPO_PUBLIC_APPSFLYER_APP_ID || '';

// Event names matching AppsFlyer conventions
const APPSFLYER_EVENTS = {
  // Standard events
  COMPLETE_REGISTRATION: 'af_complete_registration',
  PURCHASE: 'af_purchase',
  SUBSCRIBE: 'af_subscribe',
  TRIAL_STARTED: 'af_trial_started',

  // Education-specific events (from AppsFlyer Online Education template)
  TUTORIAL_COMPLETION: 'af_tutorial_completion',
  COMPLETE_EXERCISE: 'complete_exercise',
  COURSE_COMPLETED: 'course_completed',
  CERTIFICATE_ISSUED: 'certificate_issued',

  // Additional tracking events
  ACHIEVEMENT_UNLOCKED: 'achievement_unlocked',
  LESSON_COMPLETED: 'lesson_completed', // For backward compatibility

  // Revenue events
  REVENUE_CAT_PURCHASE: 'revenuecat_purchase',
  RENEWAL: 'revenuecat_renewal',
} as const;

// Export event names
export { APPSFLYER_EVENTS };

type AppsFlyerEventHandler = (event: any) => void;

/**
 * AppsFlyer Service Class
 *
 * Singleton service for AppsFlyer SDK integration.
 * Handles initialization, user identification, event tracking,
 * and deep linking.
 */
class AppsFlyerService {
  private isInitialized = false;
  private conversionListener: AppsFlyerEventHandler | null = null;
  private deepLinkListener: AppsFlyerEventHandler | null = null;

  /**
   * Initialize AppsFlyer SDK
   * Should be called early in app lifecycle
   */
  async initialize(): Promise<boolean> {
    if (this.isInitialized) {
      console.log('[AppsFlyer] Already initialized');
      return true;
    }

    try {
      console.log('[AppsFlyer] 🚀 Initializing AppsFlyer SDK...');

      const config = {
        devKey: APPSFLYER_DEV_KEY,
        appId: APPSFLYER_APP_ID,
        isDebug: __DEV__,
        onInstallConversionDataListener: true,
        onDeepLinkListener: true,
        timeToWaitForATTUserAuthorization: 60,
        manualStart: false,
      };

      // Set up conversion data listener
      ReactNativeAppsFlyer.onInstallConversionData((data: any) => {
        console.log('[AppsFlyer] 📊 Install Conversion Data:', data);
        this.conversionListener?.(data);
      });

      ReactNativeAppsFlyer.onInstallConversionFailure((data: any) => {
        console.warn('[AppsFlyer] ⚠️ Install Conversion Failure:', data);
      });

      // Set up deep link listener
      ReactNativeAppsFlyer.onDeepLink((data: any) => {
        console.log('[AppsFlyer] 🔗 Deep Link Data:', data);
        this.deepLinkListener?.(data);
      });

      await ReactNativeAppsFlyer.initSdk(config);

      this.isInitialized = true;
      console.log('[AppsFlyer] ✅ SDK initialized successfully');
      return true;

    } catch (error) {
      console.error('[AppsFlyer] ❌ Initialization failed:', error);
      return false;
    }
  }

  /**
   * Set customer user ID (your internal user ID)
   * Call this after user authentication
   */
  async setCustomerUserId(userId: string): Promise<void> {
    if (!this.isInitialized) {
      console.warn('[AppsFlyer] SDK not initialized, skipping setCustomerUserId');
      return;
    }

    try {
      await ReactNativeAppsFlyer.setCustomerUserId(userId);
      console.log('[AppsFlyer] 👤 Customer user ID set:', userId);
    } catch (error) {
      console.error('[AppsFlyer] Failed to set customer user ID:', error);
    }
  }

  /**
   * Unset customer user ID (for logout)
   */
  async unsetCustomerUserId(): Promise<void> {
    if (!this.isInitialized) {
      return;
    }

    try {
      await ReactNativeAppsFlyer.setCustomerUserId('');
      console.log('[AppsFlyer] Customer user ID unset');
    } catch (error) {
      console.error('[AppsFlyer] Failed to unset customer user ID:', error);
    }
  }

  /**
   * Log standard AppsFlyer event
   */
  async logEvent(eventName: string, eventValues: Record<string, any> = {}): Promise<void> {
    if (!this.isInitialized) {
      console.warn('[AppsFlyer] SDK not initialized, skipping event');
      return;
    }

    try {
      await ReactNativeAppsFlyer.logEvent(eventName, eventValues);
      console.log('[AppsFlyer] 📝 Event logged:', eventName, eventValues);
    } catch (error) {
      console.error('[AppsFlyer] Failed to log event:', error);
    }
  }

  /**
   * Log registration complete event
   */
  async logRegistration(userId: string, method: string = 'email'): Promise<void> {
    await this.logEvent(APPSFLYER_EVENTS.COMPLETE_REGISTRATION, {
      af_registration_method: method,
      user_id: userId,
      timestamp: Date.now(),
    });
  }

  /**
   * Log purchase event (one-time purchase)
   */
  async logPurchase(params: {
    transactionId: string;
    amount: number;
    currency: string;
    productName: string;
    itemId: string;
  }): Promise<void> {
    const { transactionId, amount, currency, productName, itemId } = params;

    await this.logEvent(APPSFLYER_EVENTS.PURCHASE, {
      af_revenue: amount,
      af_currency: currency,
      af_receipt_id: transactionId,
      af_price: amount,
      af_quantity: 1,
      product_name: productName,
      item_id: itemId,
      timestamp: Date.now(),
    });
  }

  /**
   * Log subscription event
   */
  async logSubscription(params: {
    transactionId: string;
    amount: number;
    currency: string;
    planName: string;
    isTrial: boolean;
  }): Promise<void> {
    const { transactionId, amount, currency, planName, isTrial } = params;

    if (isTrial) {
      await this.logEvent(APPSFLYER_EVENTS.TRIAL_STARTED, {
        af_revenue: amount,
        af_currency: currency,
        af_receipt_id: transactionId,
        plan_name: planName,
        trial_period: '7_days',
        timestamp: Date.now(),
      });
    } else {
      await this.logEvent(APPSFLYER_EVENTS.SUBSCRIBE, {
        af_revenue: amount,
        af_currency: currency,
        af_receipt_id: transactionId,
        af_subscription_type: 'monthly',
        plan_name: planName,
        timestamp: Date.now(),
      });
    }
  }

  /**
   * Log custom lesson completed event
   */
  async logLessonCompleted(lessonId: string, lessonName: string): Promise<void> {
    await this.logEvent(APPSFLYER_EVENTS.LESSON_COMPLETED, {
      lesson_id: lessonId,
      lesson_name: lessonName,
      timestamp: Date.now(),
    });
  }

  /**
   * Log custom achievement unlocked event
   */
  async logAchievement(achievementId: string, achievementName: string): Promise<void> {
    await this.logEvent(APPSFLYER_EVENTS.ACHIEVEMENT_UNLOCKED, {
      achievement_id: achievementId,
      achievement_name: achievementName,
      timestamp: Date.now(),
    });
  }

  /**
   * Log tutorial completion event (AppsFlyer Online Education template)
   */
  async logTutorialCompleted(params: {
    tutorialId: string;
    success: boolean;
    content?: string;
  }): Promise<void> {
    const { tutorialId, success, content = 'onboarding' } = params;

    await this.logEvent(APPSFLYER_EVENTS.TUTORIAL_COMPLETION, {
      af_success: success ? 'yes' : 'no',
      af_tutorial_id: tutorialId,
      af_content: content,
      timestamp: Date.now(),
    });
  }

  /**
   * Log complete exercise event (AppsFlyer Online Education template)
   */
  async logCompleteExercise(params: {
    courseName: string;
    exerciseName: string;
  }): Promise<void> {
    const { courseName, exerciseName } = params;

    await this.logEvent(APPSFLYER_EVENTS.COMPLETE_EXERCISE, {
      course_name: courseName,
      exercise_name: exerciseName,
      timestamp: Date.now(),
    });
  }

  /**
   * Log course completed event (AppsFlyer Online Education template)
   */
  async logCourseCompleted(params: {
    courseName: string;
    completed: boolean;
  }): Promise<void> {
    const { courseName, completed } = params;

    await this.logEvent(APPSFLYER_EVENTS.COURSE_COMPLETED, {
      course_name: courseName,
      course_completed: completed ? 'yes' : 'no',
      timestamp: Date.now(),
    });
  }

  /**
   * Log certificate issued event (AppsFlyer Online Education template)
   */
  async logCertificateIssued(params: {
    courseName: string;
    received: boolean;
  }): Promise<void> {
    const { courseName, received } = params;

    await this.logEvent(APPSFLYER_EVENTS.CERTIFICATE_ISSUED, {
      course_name: courseName,
      certificate_received: received ? 'yes' : 'no',
      timestamp: Date.now(),
    });
  }

  /**
   * Register conversion data listener
   */
  onConversionData(callback: AppsFlyerEventHandler): void {
    this.conversionListener = callback;
  }

  /**
   * Register deep link listener
   */
  onDeepLink(callback: AppsFlyerEventHandler): void {
    this.deepLinkListener = callback;
  }

  /**
   * Get AppsFlyer ID (device-specific identifier)
   */
  async getAppsFlyerUID(): Promise<string | null> {
    if (!this.isInitialized) {
      return null;
    }

    return new Promise((resolve) => {
      try {
        ReactNativeAppsFlyer.getAppsFlyerUID((error: Error, uid: string) => {
          if (error) {
            console.error('[AppsFlyer] Failed to get UID:', error);
            resolve(null);
          } else {
            resolve(uid);
          }
        });
      } catch (error) {
        console.error('[AppsFlyer] Failed to get UID:', error);
        resolve(null);
      }
    });
  }

  /**
   * Check if SDK is initialized
   */
  isReady(): boolean {
    return this.isInitialized;
  }

  /**
   * Disable SKAdNetwork (if needed)
   */
  disableSKAD(disable: boolean): void {
    if (!this.isInitialized) {
      return;
    }

    try {
      ReactNativeAppsFlyer.disableSKAD(disable);
      console.log('[AppsFlyer] SKAD disabled:', disable);
    } catch (error) {
      console.error('[AppsFlyer] Failed to disable SKAD:', error);
    }
  }

  /**
   * Record user milestone
   * Note: SKAdNetwork conversion value tracking is not available in this version
   * Use AppsFlyer events instead for milestone tracking
   */
  async recordMilestone(milestone: 'registration' | 'first_lesson' | 'trial' | 'subscription' | 'engagement'): Promise<void> {
    const eventMap = {
      'registration': APPSFLYER_EVENTS.COMPLETE_REGISTRATION,
      'first_lesson': APPSFLYER_EVENTS.LESSON_COMPLETED,
      'trial': APPSFLYER_EVENTS.TRIAL_STARTED,
      'subscription': APPSFLYER_EVENTS.SUBSCRIBE,
      'engagement': 'af_engagement',
    };

    const eventName = eventMap[milestone] || milestone;
    await this.logEvent(eventName, { milestone });
    console.log('[AppsFlyer] 🎯 Milestone recorded:', milestone);
  }
}

// Export singleton instance
export const appsFlyerService = new AppsFlyerService();

/**
 * Initialize AppsFlyer early in app lifecycle
 * Call this from your app entry point (App.tsx or root layout)
 */
export const initializeAppsFlyer = async (): Promise<void> => {
  try {
    console.log('[AppsFlyer] Starting initialization...');
    await appsFlyerService.initialize();
    console.log('[AppsFlyer] Initialization complete');
  } catch (error) {
    console.error('[AppsFlyer] Initialization failed:', error);
  }
};
