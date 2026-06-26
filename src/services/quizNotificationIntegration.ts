/**
 * Quiz Notification Integration Service
 *
 * Integration layer for quiz notifications with the quiz flow:
 * - First action completion tracking for permission requests
 * - Achievement celebration scheduling
 * - Reminder scheduling for pending quizzes
 * - Deadline warning management
 * - Permission request coordination
 */

import { markFirstActionCompleted } from '@/services/notificationPermissionManager';
import { scheduleAchievementCelebration, scheduleQuizReminders } from '@/services/quizNotificationManager';
import { scheduleSmartReminders, cancelQuizReminders, trackReminderResponse } from '@/services/reminderScheduler';
import { QuizNotificationType } from '@/types/quizNotifications';

/**
 * Quiz metadata for notifications
 */
interface QuizNotificationMetadata {
  quizId: string;
  quizTitle?: string;
  quizType?: 'topic' | 'comprehensive' | 'solo';
  deadline?: Date;
  hasReminder?: boolean;
  courseId?: string;
  lessonId?: string;
}

/**
 * Quiz completion data for celebrations
 */
interface QuizCompletionData {
  quizId: string;
  quizTitle?: string;
  quizType?: 'topic' | 'comprehensive' | 'solo';
  score: number;
  accuracy: number;
  streak?: number;
  achievement?: string;
  topicsCovered?: string[];
}

/**
 * Called when user starts their first quiz
 * Triggers the "first action" logic for permission requests
 */
export async function onFirstQuizStarted(
  quizId: string,
  quizTitle?: string
): Promise<void> {
  try {
    console.log('[QuizNotificationIntegration] First quiz started:', quizId);

    // Mark first action as completed
    await markFirstActionCompleted('quiz', quizId);

    // Schedule reminders for this quiz
    await scheduleSmartReminders(quizId, quizTitle, 'solo');

    console.log('[QuizNotificationIntegration] First quiz tracking complete');
  } catch (error) {
    console.error('[QuizNotificationIntegration] Failed to track first quiz:', error);
  }
}

/**
 * Called when user starts a quiz (not necessarily first)
 */
export async function onQuizStarted(
  quizId: string,
  quizTitle?: string,
  quizType: 'topic' | 'comprehensive' | 'solo' = 'solo',
  deadline?: Date,
  hasReminder: boolean = true
): Promise<void> {
  try {
    console.log('[QuizNotificationIntegration] Quiz started:', quizId);

    // Cancel existing reminders for this quiz
    await cancelQuizReminders(quizId);

    // Schedule new reminders if enabled
    if (hasReminder) {
      await scheduleSmartReminders(quizId, quizTitle, quizType, deadline);
    }

    console.log('[QuizNotificationIntegration] Quiz started notifications setup complete');
  } catch (error) {
    console.error('[QuizNotificationIntegration] Failed to setup quiz notifications:', error);
  }
}

/**
 * Called when user completes a quiz
 */
export async function onQuizCompleted(
  completionData: QuizCompletionData
): Promise<void> {
  try {
    console.log('[QuizNotificationIntegration] Quiz completed:', completionData.quizId);

    // Cancel all reminders for this quiz
    await cancelQuizReminders(completionData.quizId);

    // Schedule achievement celebration if score is good (> 70%)
    if (completionData.score >= 70) {
      await scheduleAchievementCelebration({
        quizId: completionData.quizId,
        quizTitle: completionData.quizTitle,
        quizType: completionData.quizType,
        achievementData: {
          score: completionData.score,
          accuracy: completionData.accuracy,
          streak: completionData.streak,
          achievement: completionData.achievement,
        },
        topicsCovered: completionData.topicsCovered,
      });

      console.log('[QuizNotificationIntegration] Achievement celebration scheduled');
    }

    // Track that user responded to reminder (if this was triggered by reminder)
    // In a real app, you'd track which specific reminder led to this completion
    const now = Date.now();
    await trackReminderResponse(completionData.quizId, now);

    console.log('[QuizNotificationIntegration] Quiz completion notifications complete');
  } catch (error) {
    console.error('[QuizNotificationIntegration] Failed to handle quiz completion:', error);
  }
}

/**
 * Called when user abandons a quiz (doesn't complete)
 */
export async function onQuizAbandoned(
  quizId: string,
  quizTitle?: string
): Promise<void> {
  try {
    console.log('[QuizNotificationIntegration] Quiz abandoned:', quizId);

    // Keep reminders active (don't cancel them)
    // The reminder scheduler will continue to send reminders

    // Optionally schedule an additional "abandoned quiz" reminder
    // This could be sent sooner than regular reminders
    console.log('[QuizNotificationIntegration] Quiz abandoned - keeping reminders active');
  } catch (error) {
    console.error('[QuizNotificationIntegration] Failed to handle quiz abandonment:', error);
  }
}

/**
 * Called when user pauses a quiz mid-way
 */
export async function onQuizPaused(
  quizId: string,
  quizTitle?: string,
  progress: number = 0.5 // 0.5 = 50% complete
): Promise<void> {
  try {
    console.log('[QuizNotificationIntegration] Quiz paused:', quizId, `progress: ${progress * 100}%`);

    // If quiz is more than 30% complete, send a "resume quiz" reminder sooner
    if (progress >= 0.3) {
      // This could be enhanced to send a specialized "resume" reminder
      // For now, we'll let the regular reminder scheduler handle it
      console.log('[QuizNotificationIntegration] Quiz paused - reminders will continue');
    }

    console.log('[QuizNotificationIntegration] Quiz paused tracking complete');
  } catch (error) {
    console.error('[QuizNotificationIntegration] Failed to handle quiz pause:', error);
  }
}

/**
 * Called when quiz deadline is updated
 */
export async function onQuizDeadlineUpdated(
  quizId: string,
  quizTitle?: string,
  newDeadline?: Date
): Promise<void> {
  try {
    console.log('[QuizNotificationIntegration] Quiz deadline updated:', quizId);

    // Cancel existing reminders
    await cancelQuizReminders(quizId);

    // Reschedule with new deadline
    if (newDeadline) {
      await scheduleSmartReminders(quizId, quizTitle, 'solo', newDeadline);
    }

    console.log('[QuizNotificationIntegration] Quiz deadline update complete');
  } catch (error) {
    console.error('[QuizNotificationIntegration] Failed to handle deadline update:', error);
  }
}

/**
 * Called when user manually enables notifications
 */
export async function onNotificationsEnabled(
  pendingQuizzes: QuizNotificationMetadata[]
): Promise<void> {
  try {
    console.log('[QuizNotificationIntegration] Notifications enabled, scheduling for pending quizzes');

    // Schedule reminders for all pending quizzes
    for (const quiz of pendingQuizzes) {
      await scheduleSmartReminders(
        quiz.quizId,
        quiz.quizTitle,
        quiz.quizType,
        quiz.deadline
      );
    }

    console.log(`[QuizNotificationIntegration] Scheduled reminders for ${pendingQuizzes.length} pending quizzes`);
  } catch (error) {
    console.error('[QuizNotificationIntegration] Failed to schedule pending quizzes:', error);
  }
}

/**
 * Called when user manually disables notifications
 */
export async function onNotificationsDisabled(
  pendingQuizzes: QuizNotificationMetadata[]
): Promise<void> {
  try {
    console.log('[QuizNotificationIntegration] Notifications disabled, cancelling pending quizzes');

    // Cancel all reminders
    for (const quiz of pendingQuizzes) {
      await cancelQuizReminders(quiz.quizId);
    }

    console.log(`[QuizNotificationIntegration] Cancelled reminders for ${pendingQuizzes.length} quizzes`);
  } catch (error) {
    console.error('[QuizNotificationIntegration] Failed to cancel pending quizzes:', error);
  }
}

/**
 * Hook for React components to integrate notifications
 */
export function useQuizNotifications() {
  /**
   * Call when quiz starts
   */
  const handleQuizStart = async (
    quizId: string,
    quizTitle?: string,
    isFirstQuiz: boolean = false,
    deadline?: Date
  ) => {
    if (isFirstQuiz) {
      await onFirstQuizStarted(quizId, quizTitle);
    } else {
      await onQuizStarted(quizId, quizTitle, 'solo', deadline);
    }
  };

  /**
   * Call when quiz completes
   */
  const handleQuizComplete = async (
    quizId: string,
    score: number,
    accuracy: number,
    streak?: number,
    achievement?: string,
    quizTitle?: string,
    topicsCovered?: string[]
  ) => {
    await onQuizCompleted({
      quizId,
      quizTitle,
      quizType: 'solo',
      score,
      accuracy,
      streak,
      achievement,
      topicsCovered,
    });
  };

  /**
   * Call when quiz is abandoned
   */
  const handleQuizAbandon = async (quizId: string, quizTitle?: string) => {
    await onQuizAbandoned(quizId, quizTitle);
  };

  return {
    handleQuizStart,
    handleQuizComplete,
    handleQuizAbandon,
    onQuizPaused,
    onQuizDeadlineUpdated,
    onNotificationsEnabled,
    onNotificationsDisabled,
  };
}