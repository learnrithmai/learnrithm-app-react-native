/**
 * Quiz Internationalization Formatters
 *
 * Provides localized formatting utilities for:
 * - Numbers and percentages
 * - Time and duration
 * - Dates and timestamps
 * - Points and scores
 * - Statistical data
 *
 * Supports English, French, Spanish, and Arabic with proper RTL handling
 */

import i18n from '@/i18n/i18n.config';
import { isLanguageRTL } from '@/i18n/i18n.config';

/**
 * Format percentage with locale-specific formatting
 */
export const formatPercentage = (value: number, decimals: number = 1): string => {
  const lang = i18n.language;
  const formattedValue = value.toFixed(decimals);

  // Arabic uses different percentage format
  if (lang === 'ar') {
    return `%${formattedValue}`;
  }

  return `${formattedValue}%`;
};

/**
 * Format points with locale-specific formatting
 */
export const formatPoints = (points: number): string => {
  const lang = i18n.language;
  const formattedPoints = Math.round(points).toLocaleString(lang);

  if (lang === 'ar') {
    return `نقطة ${formattedPoints}`;
  }

  return `${formattedPoints} pts`;
};

/**
 * Format score as percentage with locale-specific formatting
 */
export const formatScore = (score: number): string => {
  return formatPercentage(Math.round(score));
};

/**
 * Format time remaining in seconds
 */
export const formatTimeRemaining = (seconds: number): string => {
  const lang = i18n.language;

  if (seconds < 60) {
    return i18n.t('time.seconds', { seconds: Math.round(seconds) });
  }

  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = Math.round(seconds % 60);

  if (minutes < 60) {
    if (remainingSeconds === 0) {
      return i18n.t('time.minutes', { minutes });
    }
    return i18n.t('time.minutesSeconds', { minutes, seconds: remainingSeconds });
  }

  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;

  if (remainingMinutes === 0 && remainingSeconds === 0) {
    return i18n.t('time.hours', { hours });
  }

  if (remainingMinutes > 0 && remainingSeconds === 0) {
    return i18n.t('time.hoursMinutes', { hours, minutes: remainingMinutes });
  }

  return i18n.t('time.hoursMinutesSeconds', {
    hours,
    minutes: remainingMinutes,
    seconds: remainingSeconds,
  });
};

/**
 * Format time elapsed
 */
export const formatTimeElapsed = (milliseconds: number): string => {
  const seconds = Math.floor(milliseconds / 1000);
  return i18n.t('time.timeElapsed', { time: formatTimeRemaining(seconds) });
};

/**
 * Format relative time (ago, in, etc.)
 */
export const formatRelativeTime = (milliseconds: number, type: 'ago' | 'in' = 'ago'): string => {
  const lang = i18n.language;
  const seconds = Math.floor(milliseconds / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);
  const weeks = Math.floor(days / 7);
  const months = Math.floor(days / 30);

  let timeString: string;
  let i18nKey: string;

  if (seconds < 60) {
    return i18n.t('time.justNow');
  } else if (minutes < 60) {
    if (minutes === 1) {
      timeString = i18n.t('time.aboutMinute');
    } else {
      timeString = i18n.t('time.aboutMinutes', { minutes });
    }
  } else if (hours < 24) {
    if (hours === 1) {
      timeString = i18n.t('time.aboutHour');
    } else {
      timeString = i18n.t('time.aboutHours', { hours });
    }
  } else if (days < 7) {
    if (days === 1) {
      timeString = i18n.t('time.oneDay');
    } else {
      timeString = i18n.t('time.days', { days });
    }
  } else if (weeks < 4) {
    if (weeks === 1) {
      timeString = i18n.t('time.oneWeek');
    } else {
      timeString = i18n.t('time.weeks', { weeks });
    }
  } else {
    if (months === 1) {
      timeString = i18n.t('time.oneMonth');
    } else {
      timeString = i18n.t('time.months', { months });
    }
  }

  if (type === 'ago') {
    return i18n.t('time.ago', { time: timeString });
  } else {
    return i18n.t('time.in', { time: timeString });
  }
};

/**
 * Format date with locale-specific formatting
 */
export const formatDate = (date: Date, format: 'short' | 'medium' | 'long' = 'medium'): string => {
  const lang = i18n.language;

  const options: Intl.DateTimeFormatOptions = {
    short: { month: 'numeric', day: 'numeric', year: 'numeric' },
    medium: { month: 'short', day: 'numeric', year: 'numeric' },
    long: { month: 'long', day: 'numeric', year: 'numeric' },
  }[format];

  return date.toLocaleDateString(lang, options);
};

/**
 * Format date and time with locale-specific formatting
 */
export const formatDateTime = (date: Date, format: 'short' | 'medium' | 'long' = 'medium'): string => {
  const lang = i18n.language;

  const options: Intl.DateTimeFormatOptions = {
    short: {
      month: 'numeric',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
    },
    medium: {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
    },
    long: {
      month: 'long',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric',
    },
  }[format];

  return date.toLocaleString(lang, options);
};

/**
 * Format question progress (e.g., "Question 5/10")
 */
export const formatQuestionProgress = (current: number, total: number): string => {
  return i18n.t('quizTaking.question', { current: current + 1, total });
};

/**
 * Format streak count
 */
export const formatStreak = (count: number): string => {
  return i18n.t('quizTaking.streak', { count });
};

/**
 * Format questions per minute
 */
export const formatQuestionsPerMinute = (qpm: number): string => {
  return i18n.t('numbers.questionsPerMinute', { qpm: qpm.toFixed(1) });
};

/**
 * Format accuracy rate
 */
export const formatAccuracyRate = (accuracy: number): string => {
  return i18n.t('numbers.accuracyRate', { accuracy: Math.round(accuracy) });
};

/**
 * Format completion rate
 */
export const formatCompletionRate = (completion: number): string => {
  return i18n.t('numbers.completionRate', { completion: Math.round(completion) });
};

/**
 * Format number per total (e.g., "5/10")
 */
export const formatNumberPerTotal = (current: number, total: number): string => {
  return i18n.t('numbers.numberPerTotal', { current, total });
};

/**
 * Format currency amount
 */
export const formatCurrency = (amount: number): string => {
  const lang = i18n.language;
  return amount.toLocaleString(lang, { style: 'currency', currency: 'USD' });
};

/**
 * Format decimal number
 */
export const formatDecimal = (number: number, decimals: number = 2): string => {
  const lang = i18n.language;
  return number.toFixed(decimals);
};

/**
 * Format integer number
 */
export const formatInteger = (number: number): string => {
  const lang = i18n.language;
  return Math.round(number).toLocaleString(lang);
};

/**
 * Format quiz statistics with locale-specific formatting
 */
export const formatQuizStatistics = (stats: {
  totalQuestions: number;
  correctAnswers: number;
  timeSpent: number;
  accuracy: number;
  completionRate: number;
}): string => {
  const parts = [
    i18n.t('results.correct', { count: stats.correctAnswers }),
    i18n.t('numbers.accuracyRate', { accuracy: Math.round(stats.accuracy) }),
    i18n.t('time.timeElapsed', { time: formatTimeRemaining(stats.timeSpent) }),
  ];

  return parts.join(' • ');
};

/**
 * Format leaderboard position
 */
export const formatLeaderboardPosition = (position: number): string => {
  const lang = i18n.language;

  // Handle ordinal numbers
  if (lang === 'en') {
    const suffixes = ['th', 'st', 'nd', 'rd'];
    const relevantDigits = position > 10 && position < 20 ? 0 : position % 10;
    const suffix = suffixes[relevantDigits] || suffixes[0];
    return `${position}${suffix}`;
  }

  // For other languages, just return the number
  return position.toString();
};

/**
 * Format achievement notification
 */
export const formatAchievementNotification = (
  type: 'levelUp' | 'badge' | 'achievement',
  data: { level?: number; badge?: string; achievement?: string; points?: number }
): string => {
  if (type === 'levelUp' && data.level) {
    return i18n.t('achievements.newLevel', { level: data.level });
  } else if (type === 'badge' && data.badge) {
    return i18n.t('achievements.badgeUnlocked', { badge: data.badge });
  } else if (type === 'achievement' && data.achievement) {
    return i18n.t('achievements.achievementUnlocked', { achievement: data.achievement });
  } else if (data.points) {
    return i18n.t('achievements.pointsEarned', { points: data.points });
  }

  return i18n.t('achievements.milestoneReached');
};

/**
 * Format timer warning with proper RTL support
 */
export const formatTimerWarning = (seconds: number, isCritical: boolean = false): string => {
  const key = isCritical ? 'notifications.timeWarningCritical' : 'notifications.timeWarning';
  return i18n.t(key, { time: Math.round(seconds) });
};

/**
 * Format validation error with field interpolation
 */
export const formatValidationError = (key: string, field?: string, index?: number): string => {
  if (field && index) {
    return i18n.t(`validation.${key}`, { field, index: index + 1 });
  } else if (field) {
    return i18n.t(`validation.${key}`, { field });
  } else if (index) {
    return i18n.t(`validation.${key}`, { index: index + 1 });
  } else {
    return i18n.t(`validation.${key}`);
  }
};

/**
 * Format error message with context interpolation
 */
export const formatErrorMessage = (key: string, context?: Record<string, any>): string => {
  return i18n.t(`errors.${key}`, context);
};

/**
 * Format accessibility label with proper RTL support
 */
export const formatAccessibilityLabel = (key: string, context?: Record<string, any>): string => {
  const label = i18n.t(`accessibility.${key}`, context);
  const isRTL = isLanguageRTL();

  // For RTL languages, ensure proper text direction
  if (isRTL) {
    return label; // React Native will handle RTL automatically
  }

  return label;
};

/**
 * Get localized number formatting options
 */
export const getNumberFormatOptions = (): Intl.NumberFormatOptions => {
  const lang = i18n.language;

  return {
    style: 'decimal',
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  };
};

/**
 * Format large numbers with abbreviations (1K, 1M, etc.)
 */
export const formatLargeNumber = (number: number): string => {
  const lang = i18n.language;

  if (number >= 1000000) {
    return i18n.t('numbers.largeMillions', { millions: (number / 1000000).toFixed(1) });
  } else if (number >= 1000) {
    return i18n.t('numbers.largeThousands', { thousands: (number / 1000).toFixed(1) });
  }

  return formatInteger(number);
};

/**
 * Format duration in human-readable format
 */
export const formatDuration = (milliseconds: number): string => {
  const seconds = Math.floor(milliseconds / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);

  if (hours > 0) {
    return i18n.t('time.hours', { hours });
  } else if (minutes > 0) {
    return i18n.t('time.minutes', { minutes });
  } else {
    return i18n.t('time.seconds', { seconds });
  }
};

/**
 * Format quiz time limit display
 */
export const formatTimeLimit = (seconds: number): string => {
  if (seconds >= 60) {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return i18n.t('time.minutesSeconds', { minutes, seconds: remainingSeconds });
  }
  return i18n.t('time.seconds', { seconds });
};

/**
 * Format skip validation message
 */
export const formatSkipValidation = (key: string, context?: Record<string, any>): string => {
  return i18n.t(`skipValidation.${key}`, context);
};

/**
 * Format setting description
 */
export const formatSettingDescription = (key: string): string => {
  return i18n.t(`settings.${key}Description`);
};

// Export all formatters as a single object for convenience
export const quizFormatters = {
  percentage: formatPercentage,
  points: formatPoints,
  score: formatScore,
  timeRemaining: formatTimeRemaining,
  timeElapsed: formatTimeElapsed,
  relativeTime: formatRelativeTime,
  date: formatDate,
  dateTime: formatDateTime,
  questionProgress: formatQuestionProgress,
  streak: formatStreak,
  questionsPerMinute: formatQuestionsPerMinute,
  accuracyRate: formatAccuracyRate,
  completionRate: formatCompletionRate,
  numberPerTotal: formatNumberPerTotal,
  currency: formatCurrency,
  decimal: formatDecimal,
  integer: formatInteger,
  statistics: formatQuizStatistics,
  leaderboardPosition: formatLeaderboardPosition,
  achievementNotification: formatAchievementNotification,
  timerWarning: formatTimerWarning,
  validationError: formatValidationError,
  errorMessage: formatErrorMessage,
  accessibilityLabel: formatAccessibilityLabel,
  largeNumber: formatLargeNumber,
  duration: formatDuration,
  timeLimit: formatTimeLimit,
  skipValidation: formatSkipValidation,
  settingDescription: formatSettingDescription,
};