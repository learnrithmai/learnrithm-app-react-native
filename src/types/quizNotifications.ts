/**
 * Quiz Notification System Types
 *
 * Manages notifications for:
 * - Quiz availability
 * - Pending quiz reminders
 * - Deadline approaching warnings
 * - Achievement celebrations
 */

import { NotificationRequestInput } from 'expo-notifications';

/**
 * Quiz notification types
 */
export enum QuizNotificationType {
  QUIZ_AVAILABLE = 'quiz_available',
  PENDING_REMINDER = 'pending_reminder',
  DEADLINE_APPROACHING = 'deadline_approaching',
  ACHIEVEMENT_CELEBRATION = 'achievement_celebration',
  STREAK_MILESTONE = 'streak_milestone',
}

/**
 * Quiz notification data structure
 */
export interface QuizNotificationData {
  quizId: string;
  quizTitle?: string;
  quizType?: 'topic' | 'comprehensive' | 'solo';
  deadline?: string; // ISO timestamp
  score?: number;
  accuracy?: number;
  streak?: number;
  achievement?: string;
  topicsCovered?: string[];
}

/**
 * Scheduled notification metadata
 */
export interface ScheduledNotification {
  id: string;
  type: QuizNotificationType;
  quizId: string;
  scheduledTime: number; // Unix timestamp
  data: QuizNotificationData;
  trigger: NotificationRequestInput['trigger'];
}

/**
 * Notification scheduling options
 */
export interface NotificationSchedulingOptions {
  quizId: string;
  quizTitle?: string;
  quizType?: 'topic' | 'comprehensive' | 'solo';
  deadline?: Date;
  remindBeforeDeadline?: number[]; // Hours before deadline to remind (e.g., [24, 6, 1])
  achievementData?: {
    score: number;
    accuracy: number;
    streak?: number;
    achievement?: string;
  };
  topicsCovered?: string[];
}

/**
 * Notification timing configuration
 */
export interface NotificationTimingConfig {
  /**
   * When to send quiz available notification (milliseconds from quiz creation)
   */
  quizAvailableDelay?: number;

  /**
   * When to send pending quiz reminders (intervals in milliseconds)
   */
  pendingReminderIntervals?: number[];

  /**
   * When to send deadline warnings (hours before deadline)
   */
  deadlineWarningHours?: number[];

  /**
   * When to send achievement celebration (milliseconds after quiz completion)
   */
  celebrationDelay?: number;

  /**
   * Maximum number of reminders to send for a quiz
   */
  maxReminders?: number;
}

/**
 * Notification content templates
 */
export interface NotificationContentTemplates {
  title: string;
  body: string;
  data?: QuizNotificationData;
}

/**
 * Notification scheduler state
 */
export interface NotificationSchedulerState {
  scheduledNotifications: Map<string, ScheduledNotification>;
  isInitialized: boolean;
  hasPermission: boolean;
}

/**
 * Notification scheduling result
 */
export interface SchedulingResult {
  success: boolean;
  notificationId?: string;
  error?: string;
}

/**
 * Batch scheduling result
 */
export interface BatchSchedulingResult {
  total: number;
  successful: number;
  failed: number;
  results: Map<string, SchedulingResult>;
}
