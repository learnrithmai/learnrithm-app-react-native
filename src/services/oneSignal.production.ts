/**
 * OneSignal Production Configuration
 * Optimized for production environment with enhanced segmentation
 */

import { LogLevel } from 'react-native-onesignal';

const PRODUCTION_ONESIGNAL_CONFIG = {
  // Production App ID
  appId: '54290f9b-1538-48b0-9262-d43cb7153c8a',

  // Logging configuration
  logLevel: LogLevel.Errors, // Only log errors in production

  // Notification settings
  settings: {
    // Auto-prompt for permissions
    autoPrompt: false, // Handle permission prompts manually

    // In-app alerts
    inAppAlerts: false, // Disable in-app alerts in production

    // Privacy settings
    privacyConsent: false, // Set to true if you want to require consent

    // Location
    locationSharing: false, // Disable location sharing for privacy

    // Biographic data
    biographicData: false, // Disable biographic data collection
  },

  // Segmentation
  segmentation: {
    // Track subscription tier
    subscriptionTier: 'subscription_tier',

    // Track education level
    educationLevel: 'education_level',

    // Track country
    country: 'country',

    // Track language
    language: 'language',

    // Track user engagement
    userEngagement: 'user_engagement',

    // Track quiz completion rate
    quizCompletionRate: 'quiz_completion_rate',
  },

  // Notification categories
  categories: {
    QUIZ_REMINDERS: 'quiz_reminders',
    LESSON_UPDATES: 'lesson_updates',
    PROMOTIONAL: 'promotional',
    SYSTEM: 'system',
    ACHIEVEMENTS: 'achievements',
  },

  // Notification templates
  templates: {
    DAILY_QUIZ: {
      title: 'Daily Quiz Ready! 🎯',
      body: 'Your personalized quiz is waiting. Test your knowledge now!',
      sound: 'default',
    },
    LESSON_COMPLETE: {
      title: 'Lesson Completed! 📚',
      body: 'Great progress! Start your next lesson today.',
      sound: 'success.wav',
    },
    ACHIEVEMENT_UNLOCKED: {
      title: 'Achievement Unlocked! 🏆',
      body: 'You earned a new badge. Check your profile!',
      sound: 'achievement.wav',
    },
    SUBSCRIPTION_EXPIRING: {
      title: 'Subscription Expiring Soon',
      body: 'Renew now to keep your Pro benefits.',
      sound: 'default',
    },
  },
};

/**
 * Production notification event names
 */
export const NOTIFICATION_EVENTS = {
  QUIZ_REMINDER: 'quiz_reminder',
  LESSON_REMINDER: 'lesson_reminder',
  STREAK_REMINDER: 'streak_reminder',
  ACHIEVEMENT: 'achievement',
  PROMOTION: 'promotion',
  SYSTEM: 'system',
};

/**
 * Production notification triggers
 */
export const NOTIFICATION_TRIGGERS = {
  DAILY_QUIZ: 'daily_quiz',
  WEEKLY_DIGEST: 'weekly_digest',
  STREAK_WARNING: 'streak_warning',
  MONTHLY_REPORT: 'monthly_report',
};

/**
 * Initialize OneSignal for production
 */
export const initializeProductionOneSignal = async () => {
  try {
    // Check if OneSignal is available
    const OneSignal = require('react-native-onesignal').default;

    // Initialize with production config
    await OneSignal.initialize(PRODUCTION_ONESIGNAL_CONFIG.appId);

    // Set log level to errors only
    OneSignal.Debug.setLogLevel(LogLevel.Errors);

    // Disable in-app alerts
    await OneSignal.InAppMessages.setPaused(true);

    // Require user consent (GDPR compliance)
    await OneSignal.Notifications.requestPermission(true);

    console.log('[OneSignal] Production initialized successfully');
    return true;
  } catch (error) {
    console.error('[OneSignal] Failed to initialize:', error);
    return false;
  }
};

/**
 * Set user tags for segmentation
 */
export const setProductionUserTags = async (tags: Record<string, string>) => {
  try {
    const OneSignal = require('react-native-onesignal').default;
    await OneSignal.User.addTags(tags);
    console.log('[OneSignal] User tags set:', tags);
  } catch (error) {
    console.error('[OneSignal] Failed to set tags:', error);
  }
};

/**
 * Set subscription tier for targeting
 */
export const setSubscriptionTier = async (tier: 'free' | 'pro') => {
  try {
    const OneSignal = require('react-native-onesignal').default;
    await OneSignal.User.addTag(PRODUCTION_ONESIGNAL_CONFIG.segmentation.subscriptionTier, tier);
  } catch (error) {
    console.error('[OneSignal] Failed to set subscription tier:', error);
  }
};

/**
 * Track user engagement
 */
export const trackEngagement = async (engagementLevel: 'high' | 'medium' | 'low') => {
  try {
    const OneSignal = require('react-native-onesignal').default;
    await OneSignal.User.addTag(PRODUCTION_ONESIGNAL_CONFIG.segmentation.userEngagement, engagementLevel);
  } catch (error) {
    console.error('[OneSignal] Failed to track engagement:', error);
  }
};

/**
 * Send targeted notification
 */
export const sendTargetedNotification = async (
  title: string,
  body: string,
  targetSegment?: Record<string, string>
) => {
  try {
    // This would be called from backend or through OneSignal API
    console.log('[OneSignal] Targeted notification prepared:', { title, body, targetSegment });
    // Note: Actual sending would be done through OneSignal REST API from backend
  } catch (error) {
    console.error('[OneSignal] Failed to prepare notification:', error);
  }
};

export default PRODUCTION_ONESIGNAL_CONFIG;
