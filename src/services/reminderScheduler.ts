/**
 * Reminder Scheduler Service
 *
 * Intelligent reminder scheduling system for quizzes:
 * - Adaptive reminder timing based on user behavior
 * - Smart reminder frequency adjustment
 * - Deadline-aware reminder scheduling
 * - User engagement tracking
 * - Quiet hours respect
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  scheduleQuizNotification,
  scheduleQuizReminders,
  cancelQuizNotifications,
} from '@/services/quizNotificationManager';
import { QuizNotificationType } from '@/types/quizNotifications';
import { getNotificationPreferences, isInQuietHours } from '@/services/notificationPreferencesService';

/**
 * Storage keys
 */
const REMINDER_SCHEDULE_KEY = '@reminder_schedule';
const USER_ENGAGEMENT_KEY = '@user_engagement';
const REMINDER_HISTORY_KEY = '@reminder_history';

/**
 * User engagement data
 */
interface UserEngagementData {
  averageResponseTime: number; // Hours
  completionRate: number; // 0-1
  preferredReminderTimes: number[]; // Hours of day (0-23)
  lastQuizCompletionTime: number; // Timestamp
  totalQuizzesCompleted: number;
  totalRemindersSent: number;
  totalRemindersResponded: number;
}

/**
 * Reminder schedule configuration
 */
interface ReminderScheduleConfig {
  quizId: string;
  quizTitle?: string;
  quizType?: 'topic' | 'comprehensive' | 'solo';
  deadline?: Date;
  createdTime: Date;
  reminderIntervals: number[]; // Hours
  maxReminders: number;
  adaptiveScheduling: boolean;
}

/**
 * Reminder history entry
 */
interface ReminderHistoryEntry {
  quizId: string;
  reminderTime: number;
  responseTime?: number;
  responded: boolean;
  reminderType: QuizNotificationType;
}

/**
 * Default engagement data
 */
const DEFAULT_ENGAGEMENT_DATA: UserEngagementData = {
  averageResponseTime: 24, // 24 hours default
  completionRate: 0.5,
  preferredReminderTimes: [9, 12, 18, 20], // Common times
  lastQuizCompletionTime: 0,
  totalQuizzesCompleted: 0,
  totalRemindersSent: 0,
  totalRemindersResponded: 0,
};

/**
 * Get user engagement data
 */
async function getUserEngagementData(): Promise<UserEngagementData> {
  try {
    const data = await AsyncStorage.getItem(USER_ENGAGEMENT_KEY);
    if (data) {
      return {
        ...DEFAULT_ENGAGEMENT_DATA,
        ...JSON.parse(data),
      };
    }
  } catch (error) {
    console.error('[ReminderScheduler] Failed to load engagement data:', error);
  }
  return DEFAULT_ENGAGEMENT_DATA;
}

/**
 * Save user engagement data
 */
async function saveUserEngagementData(data: UserEngagementData): Promise<void> {
  try {
    await AsyncStorage.setItem(USER_ENGAGEMENT_KEY, JSON.stringify(data));
  } catch (error) {
    console.error('[ReminderScheduler] Failed to save engagement data:', error);
  }
}

/**
 * Calculate adaptive reminder intervals
 */
async function calculateAdaptiveIntervals(
  deadline?: Date
): Promise<number[]> {
  const engagementData = await getUserEngagementData();
  const intervals: number[] = [];

  // Base intervals (in hours)
  const baseIntervals = [24, 48, 72, 120]; // 1, 2, 3, 5 days

  // Adjust based on user's average response time
  const avgResponseHours = engagementData.averageResponseTime;

  for (const baseInterval of baseIntervals) {
    // If user responds quickly, send reminders sooner
    // If user responds slowly, send reminders later
    const adjustedInterval = baseInterval * (avgResponseHours / 24);

    // Only add if it's before deadline
    if (deadline) {
      const hoursUntilDeadline = (deadline.getTime() - Date.now()) / (1000 * 60 * 60);
      if (adjustedInterval < hoursUntilDeadline) {
        intervals.push(adjustedInterval);
      }
    } else {
      intervals.push(adjustedInterval);
    }
  }

  return intervals;
}

/**
 * Find optimal reminder time based on user preferences
 */
async function findOptimalReminderTime(
  baseTime: Date,
  preferredHours?: number[]
): Promise<Date> {
  const engagementData = await getUserEngagementData();
  const preferredTimes = preferredHours || engagementData.preferredReminderTimes;

  // Sort preferred times
  const sortedTimes = [...preferredTimes].sort((a, b) => a - b);

  // Find the next preferred time after base time
  const baseHour = baseTime.getHours();
  let optimalHour = sortedTimes.find((hour) => hour > baseHour);

  // If no preferred time is later today, use the first one tomorrow
  if (!optimalHour) {
    optimalHour = sortedTimes[0];
    baseTime.setHours(baseTime.getHours() + 24);
  }

  // Set the optimal hour
  const optimalTime = new Date(baseTime);
  optimalTime.setHours(optimalHour, 0, 0, 0);

  // Check if optimal time is in quiet hours
  const inQuietHours = await isInQuietHours();
  if (inQuietHours) {
    // Move to next available time outside quiet hours
    // Quiet hours typically 22:00 - 08:00
    const quietHourEnd = 8; // 8 AM
    if (optimalHour < quietHourEnd) {
      optimalTime.setHours(quietHourEnd, 0, 0, 0);
    } else {
      // Move to next day morning
      optimalTime.setDate(optimalTime.getDate() + 1);
      optimalTime.setHours(quietHourEnd, 0, 0, 0);
    }
  }

  return optimalTime;
}

/**
 * Schedule smart reminders for a quiz
 */
export async function scheduleSmartReminders(
  quizId: string,
  quizTitle?: string,
  quizType?: 'topic' | 'comprehensive' | 'solo',
  deadline?: Date,
  adaptiveScheduling: boolean = true
): Promise<void> {
  try {
    console.log(`[ReminderScheduler] Scheduling smart reminders for quiz: ${quizId}`);

    // Check if notifications are enabled
    const preferences = await getNotificationPreferences();
    if (!preferences.enabled) {
      console.log('[ReminderScheduler] Notifications disabled, skipping reminders');
      return;
    }

    // Calculate reminder intervals
    const intervals = adaptiveScheduling
      ? await calculateAdaptiveIntervals(deadline)
      : [24, 48, 72, 120]; // Default intervals

    // Schedule reminders
    for (const intervalHours of intervals) {
      const baseReminderTime = new Date(Date.now() + intervalHours * 60 * 60 * 1000);
      const optimalTime = await findOptimalReminderTime(baseReminderTime);

      await scheduleQuizNotification(
        QuizNotificationType.PENDING_REMINDER,
        {
          quizId,
          quizTitle,
          quizType,
        },
        optimalTime
      );

      // Track reminder sent
      await trackReminderSent(quizId, optimalTime.getTime(), QuizNotificationType.PENDING_REMINDER);
    }

    // Schedule deadline warnings if deadline exists
    if (deadline) {
      await scheduleDeadlineWarnings(quizId, quizTitle, quizType, deadline);
    }

    // Save schedule configuration
    const scheduleConfig: ReminderScheduleConfig = {
      quizId,
      quizTitle,
      quizType,
      deadline,
      createdTime: new Date(),
      reminderIntervals: intervals,
      maxReminders: 5,
      adaptiveScheduling,
    };

    await AsyncStorage.setItem(REMINDER_SCHEDULE_KEY + quizId, JSON.stringify(scheduleConfig));

    console.log(`[ReminderScheduler] Scheduled ${intervals.length} reminders for quiz: ${quizId}`);
  } catch (error) {
    console.error('[ReminderScheduler] Failed to schedule smart reminders:', error);
  }
}

/**
 * Schedule deadline warnings
 */
async function scheduleDeadlineWarnings(
  quizId: string,
  quizTitle?: string,
  quizType?: 'topic' | 'comprehensive' | 'solo',
  deadline?: Date
): Promise<void> {
  if (!deadline) return;

  const warningHours = [24, 6, 1]; // Hours before deadline

  for (const hoursBefore of warningHours) {
    const warningTime = new Date(deadline.getTime() - hoursBefore * 60 * 60 * 1000);

    // Only schedule if warning time is in the future
    if (warningTime > new Date()) {
      const optimalTime = await findOptimalReminderTime(warningTime);

      await scheduleQuizNotification(
        QuizNotificationType.DEADLINE_APPROACHING,
        {
          quizId,
          quizTitle,
          quizType,
          deadline: deadline.toISOString(),
        },
        optimalTime
      );

      await trackReminderSent(quizId, optimalTime.getTime(), QuizNotificationType.DEADLINE_APPROACHING);
    }
  }

  console.log(`[ReminderScheduler] Scheduled deadline warnings for quiz: ${quizId}`);
}

/**
 * Track reminder sent
 */
async function trackReminderSent(
  quizId: string,
  reminderTime: number,
  reminderType: QuizNotificationType
): Promise<void> {
  try {
    const engagementData = await getUserEngagementData();
    engagementData.totalRemindersSent++;

    await saveUserEngagementData(engagementData);

    // Add to reminder history
    const historyEntry: ReminderHistoryEntry = {
      quizId,
      reminderTime,
      reminderType,
      responded: false,
    };

    const history = await getReminderHistory();
    history.push(historyEntry);

    await AsyncStorage.setItem(REMINDER_HISTORY_KEY, JSON.stringify(history));
  } catch (error) {
    console.error('[ReminderScheduler] Failed to track reminder:', error);
  }
}

/**
 * Track reminder response
 */
export async function trackReminderResponse(
  quizId: string,
  reminderTime: number
): Promise<void> {
  try {
    const engagementData = await getUserEngagementData();
    const now = Date.now();

    // Update response time statistics
    const responseTimeHours = (now - reminderTime) / (1000 * 60 * 60);
    engagementData.totalRemindersResponded++;

    // Update average response time (moving average)
    const currentAvg = engagementData.averageResponseTime;
    const newAvg = currentAvg + (responseTimeHours - currentAvg) / engagementData.totalRemindersResponded;
    engagementData.averageResponseTime = newAvg;

    // Update completion rate
    engagementData.totalQuizzesCompleted++;
    engagementData.completionRate =
      engagementData.totalRemindersResponded / engagementData.totalRemindersSent;

    // Update preferred reminder time based on response time
    const responseHour = new Date(reminderTime).getHours();
    if (!engagementData.preferredReminderTimes.includes(responseHour)) {
      engagementData.preferredReminderTimes.push(responseHour);
      // Keep only top 5 preferred times
      engagementData.preferredReminderTimes =
        engagementData.preferredReminderTimes.slice(-5);
    }

    engagementData.lastQuizCompletionTime = now;

    await saveUserEngagementData(engagementData);

    // Update reminder history
    const history = await getReminderHistory();
    const entry = history.find(
      (h) => h.quizId === quizId && h.reminderTime === reminderTime
    );

    if (entry) {
      entry.responseTime = now;
      entry.responded = true;
    }

    await AsyncStorage.setItem(REMINDER_HISTORY_KEY, JSON.stringify(history));

    console.log(`[ReminderScheduler] Tracked reminder response for quiz: ${quizId}`);
  } catch (error) {
    console.error('[ReminderScheduler] Failed to track reminder response:', error);
  }
}

/**
 * Get reminder history
 */
async function getReminderHistory(): Promise<ReminderHistoryEntry[]> {
  try {
    const data = await AsyncStorage.getItem(REMINDER_HISTORY_KEY);
    if (data) {
      return JSON.parse(data);
    }
  } catch (error) {
    console.error('[ReminderScheduler] Failed to load reminder history:', error);
  }
  return [];
}

/**
 * Cancel all reminders for a quiz
 */
export async function cancelQuizReminders(quizId: string): Promise<void> {
  try {
    await cancelQuizNotifications(quizId);
    await AsyncStorage.removeItem(REMINDER_SCHEDULE_KEY + quizId);

    console.log(`[ReminderScheduler] Cancelled reminders for quiz: ${quizId}`);
  } catch (error) {
    console.error('[ReminderScheduler] Failed to cancel reminders:', error);
  }
}

/**
 * Get user engagement statistics
 */
export async function getEngagementStatistics(): Promise<{
  averageResponseTime: number;
  completionRate: number;
  totalRemindersSent: number;
  totalRemindersResponded: number;
  responseRate: number;
}> {
  const engagementData = await getUserEngagementData();

  return {
    averageResponseTime: engagementData.averageResponseTime,
    completionRate: engagementData.completionRate,
    totalRemindersSent: engagementData.totalRemindersSent,
    totalRemindersResponded: engagementData.totalRemindersResponded,
    responseRate:
      engagementData.totalRemindersSent > 0
        ? engagementData.totalRemindersResponded / engagementData.totalRemindersSent
        : 0,
  };
}

/**
 * Reset reminder scheduler (for testing)
 */
export async function resetReminderScheduler(): Promise<void> {
  try {
    await AsyncStorage.removeItem(REMINDER_SCHEDULE_KEY);
    await AsyncStorage.removeItem(USER_ENGAGEMENT_KEY);
    await AsyncStorage.removeItem(REMINDER_HISTORY_KEY);

    console.log('[ReminderScheduler] Reset complete');
  } catch (error) {
    console.error('[ReminderScheduler] Failed to reset:', error);
  }
}