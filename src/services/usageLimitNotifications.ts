/**
 * Usage Limit Notices
 *
 * Shows in-app notices when free tier users approach their usage limits for
 * quizzes and courses, and a welcome notice when they upgrade.
 *
 * These are IN-APP only. They used to be local OS notifications with a
 * 1-second trigger — they looked like pushes but only fired while the app was
 * open, cluttering the tray. The "limit reached" moment is handled by
 * LimitReachedModal / the paywall at the call site.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { showInAppNotice } from './inAppNotice';

interface UsageStats {
  coursesGenerated: number;
  quizQuestionsGenerated: number;
  isPro: boolean;
  remainingCourses: number;
  remainingQuizQuestions: number;
}

interface LimitNotificationConfig {
  type: 'quiz' | 'course';
  currentUsage: number;
  remaining: number;
  totalLimit: number;
  percentageUsed: number;
}

// Storage keys to track which notifications have been sent
const QUIZ_WARNING_SENT_KEY = '@quiz_limit_warning_sent';
const COURSE_WARNING_SENT_KEY = '@course_limit_warning_sent';

/**
 * Calculate usage percentage
 */
const calculateUsagePercentage = (used: number, total: number): number => {
  if (total <= 0) return 100;
  return Math.round((used / total) * 100);
};

/**
 * Generate Gen Z-friendly messages based on usage level
 */
const generateGenZMessage = (config: LimitNotificationConfig): { title: string; body: string } => {
  const { type, currentUsage, remaining, totalLimit, percentageUsed } = config;

  if (type === 'quiz') {
    if (percentageUsed >= 90) {
      return {
        title: '⚠️ Quiz stash running low!',
        body: `${remaining} questions left. Time to upgrade or get creative with what you got! No cap, you've been crushing it! 🎯`
      };
    } else if (percentageUsed >= 80) {
      return {
        title: '📢 Heads up! Quiz limit approaching',
        body: `${remaining} questions remaining. You're lowkey killing it - consider upgrading to keep the streak alive! 🔥`
      };
    } else if (percentageUsed >= 50) {
      return {
        title: '✨ Halfway there!',
        body: `${remaining} questions left in your free tier. You're slaying so far! Level up time? 💅`
      };
    }
  } else if (type === 'course') {
    if (remaining === 1) {
      return {
        title: '⚠️ Last course alert!',
        body: '1 course left. You\'ve been absolutely cooking! Upgrade to keep the learning streak going or make this last one count! 🚀'
      };
    } else if (remaining === 2) {
      return {
        title: '📢 Course stash getting low!',
        body: '2 courses remaining. You\'re lowkey crushing it! Pro tip: Upgrade now to unlock unlimited learning! 💫'
      };
    } else if (percentageUsed >= 60) {
      return {
        title: '✨ Course game strong!',
        body: `${remaining} courses left. You\'re absolutely slaying your learning journey! Keep it up! 📚`
      };
    }
  }

  // Default messages
  return {
    title: `${type === 'quiz' ? 'Quiz' : 'Course'} limit update`,
    body: `${remaining} ${type === 'quiz' ? 'questions' : 'courses'} remaining. Keep grinding! 💪`
  };
};

/**
 * Check if we should send a warning notification
 */
const shouldSendWarning = async (
  type: 'quiz' | 'course',
  percentageUsed: number,
  remaining: number
): Promise<boolean> => {
  const storageKey = type === 'quiz' ? QUIZ_WARNING_SENT_KEY : COURSE_WARNING_SENT_KEY;
  const lastWarningSent = await AsyncStorage.getItem(storageKey);

  // Quiz warnings: at 80%, 90%
  if (type === 'quiz') {
    if (percentageUsed >= 90 && lastWarningSent !== '90%') {
      await AsyncStorage.setItem(storageKey, '90%');
      return true;
    } else if (percentageUsed >= 80 && lastWarningSent !== '80%') {
      await AsyncStorage.setItem(storageKey, '80%');
      return true;
    } else if (percentageUsed >= 50 && (!lastWarningSent || lastWarningSent === '0%')) {
      await AsyncStorage.setItem(storageKey, '50%');
      return true;
    }
  }

  // Course warnings: when 2 or 1 remaining
  if (type === 'course') {
    if (remaining === 2 && lastWarningSent !== '2') {
      await AsyncStorage.setItem(storageKey, '2');
      return true;
    } else if (remaining === 1 && lastWarningSent !== '1') {
      await AsyncStorage.setItem(storageKey, '1');
      return true;
    }
  }

  return false;
};

/**
 * Show the usage-limit warning in-app (tapping it opens the paywall).
 */
const sendUsageLimitNotification = async (config: LimitNotificationConfig): Promise<void> => {
  try {
    const { title, body } = generateGenZMessage(config);
    showInAppNotice({ title, body, route: '/pricing', kind: 'usage_limit_warning' });
  } catch (error) {
    console.error('[UsageLimitNotifications] Failed to show usage limit notice:', error);
  }
};

/**
 * Check and send usage limit warnings
 * Call this when users generate quizzes or courses
 */
export const checkAndSendUsageWarning = async (
  usageStats: UsageStats | null,
  type: 'quiz' | 'course',
  requestedAmount?: number
): Promise<void> => {
  if (!usageStats || usageStats.isPro) {
    return; // Don't send warnings for pro users
  }

  let config: LimitNotificationConfig;

  if (type === 'quiz') {
    const currentUsage = usageStats.quizQuestionsGenerated + (requestedAmount || 0);
    const totalLimit = currentUsage + usageStats.remainingQuizQuestions;
    const percentageUsed = calculateUsagePercentage(currentUsage, totalLimit);

    config = {
      type: 'quiz',
      currentUsage,
      remaining: usageStats.remainingQuizQuestions,
      totalLimit,
      percentageUsed,
    };
  } else {
    // Course
    const currentUsage = usageStats.coursesGenerated;
    const totalLimit = 5; // Free tier gets 5 courses
    const percentageUsed = calculateUsagePercentage(currentUsage, totalLimit);

    config = {
      type: 'course',
      currentUsage,
      remaining: usageStats.remainingCourses,
      totalLimit,
      percentageUsed,
    };
  }

  // Check if we should send a warning
  const shouldSend = await shouldSendWarning(
    config.type,
    config.percentageUsed,
    config.remaining
  );

  if (shouldSend) {
    await sendUsageLimitNotification(config);
  }
};

/**
 * Reset warning tracking (call after user upgrades to pro)
 */
export const resetUsageWarnings = async (): Promise<void> => {
  try {
    await AsyncStorage.removeItem(QUIZ_WARNING_SENT_KEY);
    await AsyncStorage.removeItem(COURSE_WARNING_SENT_KEY);
    console.log('[UsageLimitNotifications] Usage warnings reset');
  } catch (error) {
    console.error('[UsageLimitNotifications] Failed to reset warnings:', error);
  }
};

/**
 * Pro upgrade welcome, shown in-app when the user successfully upgrades.
 */
export const sendProUpgradeNotification = async (): Promise<void> => {
  try {
    showInAppNotice({
      title: 'Welcome to Pro',
      body: 'Unlimited quizzes and courses are unlocked. Enjoy.',
      kind: 'pro_upgrade',
    });
    await resetUsageWarnings();
  } catch (error) {
    console.error('[ProUpgradeNotification] Failed to show pro upgrade notice:', error);
  }
};
