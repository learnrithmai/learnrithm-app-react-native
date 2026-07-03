/**
 * Firebase Analytics Production Configuration
 * Optimized for production environment with enhanced tracking
 */

import analytics from '@react-native-firebase/analytics';

const PRODUCTION_ANALYTICS_CONFIG = {
  // Production measurement ID (replace with actual GA4 property)
  measurementId: 'G-XXXXXXXXXX',

  // Collection configuration
  collectionEnabled: true,
  automaticScreenReportingEnabled: true,
  automaticUserTrackingEnabled: true,

  // Session configuration
  sessionTimeoutDuration: 1800000, // 30 minutes in milliseconds

  // Sampling rate (100% for production to get complete data)
  samplingRate: 1.0,

  // Debug mode (disabled in production)
  debugModeEnabled: false,

  // Consent mode
  consentMode: {
    analytics_storage: 'granted',
    ad_storage: 'granted',
    ad_user_data: 'granted',
    ad_personalization: 'granted',
  },
};

/**
 * Production event names and constants
 */
export const ANALYTICS_EVENTS = {
  // User engagement
  APP_OPEN: 'app_open',
  SESSION_START: 'session_start',
  APP_BACKGROUND: 'app_background',

  // Authentication
  SIGN_UP: 'sign_up',
  LOGIN: 'login',
  LOGOUT: 'logout',

  // Subscription
  SUBSCRIPTION_STARTED: 'subscription_started',
  SUBSCRIPTION_RENEWED: 'subscription_renewed',
  SUBSCRIPTION_CANCELLED: 'subscription_cancelled',
  PURCHASE: 'purchase',

  // Core features
  QUIZ_STARTED: 'quiz_started',
  QUIZ_COMPLETED: 'quiz_completed',
  COURSE_CREATED: 'course_created',
  LESSON_COMPLETED: 'lesson_completed',

  // Engagement
  SHARING: 'share',
  SEARCH: 'search',
  TUTORIAL_BEGIN: 'tutorial_begin',
  TUTORIAL_COMPLETE: 'tutorial_complete',

  // Errors
  SCREEN_VIEW: 'screen_view',
  EXCEPTION: 'app_exception',
};

/**
 * Production screen names
 */
export const ANALYTICS_SCREENS = {
  HOME: 'home',
  DASHBOARD: 'dashboard',
  QUIZ: 'quiz',
  COURSES: 'courses',
  PROFILE: 'profile',
  SETTINGS: 'settings',
  PRICING: 'pricing',
};

/**
 * Production user properties
 */
export const USER_PROPERTIES = {
  SUBSCRIPTION_TIER: 'subscription_tier',
  SIGNUP_METHOD: 'signup_method',
  EDUCATION_LEVEL: 'education_level',
  COUNTRY: 'country',
  LANGUAGE: 'language',
  ACCOUNT_AGE_DAYS: 'account_age_days',
};

/**
 * Production conversion events for Google Ads
 */
export const CONVERSION_EVENTS = {
  // Google Ads automatic conversions
  SIGN_UP: 'sign_up',
  PURCHASE: 'purchase',
  APP_OPEN: 'app_open',

  // Custom conversions
  TRIAL_STARTED: 'trial_started',
  QUIZ_COMPLETED: 'quiz_completed',
  COURSE_CREATED: 'course_created',
};

/**
 * Initialize Firebase Analytics for production
 */
export const initializeProductionAnalytics = async () => {
  try {
    // Check if analytics is available
    const isAvailable = await analytics().isSupported();
    if (!isAvailable) {
      console.warn('[Firebase Analytics] Not available on this platform');
      return false;
    }

    // Set production configuration
    await analytics().setAnalyticsCollectionEnabled(true);

    // Set default event parameters
    await analytics().setDefaultEventParameters({
      environment: 'production',
      app_version: PRODUCTION_ANALYTICS_CONFIG.measurementId,
    });

    console.log('[Firebase Analytics] Production initialized successfully');
    return true;
  } catch (error) {
    console.error('[Firebase Analytics] Failed to initialize:', error);
    return false;
  }
};

/**
 * Set user ID for cross-device tracking
 */
export const setProductionUserId = async (userId: string) => {
  try {
    await analytics().setUserId(userId);
    console.log('[Firebase Analytics] User ID set:', userId);
  } catch (error) {
    console.error('[Firebase Analytics] Failed to set user ID:', error);
  }
};

/**
 * Set user properties for segmentation
 */
export const setProductionUserProperties = async (properties: Record<string, string>) => {
  try {
    await analytics().setUserProperties(properties);
    console.log('[Firebase Analytics] User properties set:', properties);
  } catch (error) {
    console.error('[Firebase Analytics] Failed to set user properties:', error);
  }
};

/**
 * Log production conversion event
 */
export const logConversionEvent = async (eventName: string, params?: Record<string, any>) => {
  try {
    await analytics().logEvent(eventName, {
      ...params,
      timestamp: Date.now(),
      environment: 'production',
    });
    console.log(`[Firebase Analytics] Conversion event: ${eventName}`);
  } catch (error) {
    console.error('[Firebase Analytics] Failed to log conversion:', error);
  }
};

/**
 * Log screen view for user journey tracking
 */
export const logScreenView = async (screenName: string, screenClass?: string) => {
  try {
    await analytics().logEvent('screen_view', {
      screen_name: screenName,
      screen_class: screenClass || screenName,
    });
  } catch (error) {
    console.error('[Firebase Analytics] Failed to log screen view:', error);
  }
};

export default PRODUCTION_ANALYTICS_CONFIG;
