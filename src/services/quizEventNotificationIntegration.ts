/**
 * Quiz Event Notification Integration
 *
 * Complete integration example showing how to use the enhanced OneSignal
 * notification system throughout the quiz lifecycle.
 *
 * This file demonstrates the proper way to integrate notifications with:
 * - Quiz creation events
 * - Quiz completion celebrations
 * - Leaderboard updates
 * - Weekly challenges
 * - Friend activities
 * - Inactivity warnings
 * - Milestone achievements
 * - Streak management
 */

import {
  initializeOneSignalIntegration,
  scheduleLeaderboardUpdate,
  scheduleWeeklyChallenge,
  scheduleFriendActivity,
  scheduleStudyReminder,
  scheduleInactivityWarning,
  scheduleMilestoneAchievement,
  scheduleStreakFreezeAvailable,
  trackUserActivity,
  updateEnhancedPreferences,
  getEnhancedPreferences,
  EnhancedNotificationType,
} from './oneSignalIntegration';
import {
  onFirstQuizStarted,
  onQuizStarted,
  onQuizCompleted,
  onQuizAbandoned,
  onQuizPaused,
  onQuizDeadlineUpdated,
  onNotificationsEnabled,
  onNotificationsDisabled,
  useQuizNotifications,
} from './quizNotificationIntegration';
import { getQuizNotificationService } from './quizNotificationService';
import { getDailyChallengeNotificationService } from './dailyChallengeNotificationService';

/**
 * Quiz Event Notification Manager
 *
 * Central service for managing all quiz-related notifications
 * using the enhanced OneSignal integration.
 */
class QuizEventNotificationManager {
  private isInitialized: boolean = false;

  /**
   * Initialize the notification system
   */
  async initialize(): Promise<void> {
    try {
      console.log('[QuizEventNotificationManager] Initializing quiz event notification system...');

      // Initialize enhanced OneSignal integration
      await initializeOneSignalIntegration();

      // Initialize base quiz notification service
      const quizNotificationService = getQuizNotificationService();
      await quizNotificationService.initialize();

      // Initialize daily challenge service
      const dailyChallengeService = getDailyChallengeNotificationService();
      await dailyChallengeService.initialize();

      this.isInitialized = true;
      console.log('[QuizEventNotificationManager] Quiz event notification system initialized successfully');
    } catch (error) {
      console.error('[QuizEventNotificationManager] Initialization failed:', error);
      throw error;
    }
  }

  /**
   * Handle quiz created event
   */
  async handleQuizCreated(params: {
    quizId: string;
    quizTitle: string;
    quizType: 'topic' | 'comprehensive' | 'solo';
    creatorId: string;
    deadline?: Date;
    isWeeklyChallenge?: boolean;
    skipNotification?: boolean; // Add flag to skip notifications
  }): Promise<void> {
    try {
      console.log('[QuizEventNotificationManager] Handling quiz created:', params.quizId);

      // Skip notifications if this is a quiz completion (not a new quiz creation)
      if (params.skipNotification) {
        console.log('[QuizEventNotificationManager] Skipping notifications for quiz completion');
        return;
      }

      if (!this.isInitialized) {
        await this.initialize();
      }

      // Schedule quiz available notification
      const quizNotificationService = getQuizNotificationService();
      await quizNotificationService.scheduleQuizNotifications({
        quizId: params.quizId,
        quizTitle: params.quizTitle,
        quizType: params.quizType,
        deadline: params.deadline,
      });

      // If this is a weekly challenge, schedule weekly challenge notification
      if (params.isWeeklyChallenge) {
        await scheduleWeeklyChallenge(
          params.quizId,
          params.quizTitle,
          new Date(),
          params.deadline
        );
      }

      console.log('[QuizEventNotificationManager] Quiz created notifications scheduled');
    } catch (error) {
      console.error('[QuizEventNotificationManager] Failed to handle quiz created:', error);
    }
  }

  /**
   * Handle quiz started event
   */
  async handleQuizStarted(params: {
    quizId: string;
    quizTitle: string;
    userId: string;
    isFirstQuiz: boolean;
    deadline?: Date;
  }): Promise<void> {
    try {
      console.log('[QuizEventNotificationManager] Handling quiz started:', params.quizId);

      if (!this.isInitialized) {
        await this.initialize();
      }

      // Track user activity
      await trackUserActivity('quiz_started');

      // Use base notification integration for quiz start
      if (params.isFirstQuiz) {
        await onFirstQuizStarted(params.quizId, params.quizTitle);
      } else {
        await onQuizStarted(
          params.quizId,
          params.quizTitle,
          'solo',
          params.deadline,
          true
        );
      }

      console.log('[QuizEventNotificationManager] Quiz started notifications handled');
    } catch (error) {
      console.error('[QuizEventNotificationManager] Failed to handle quiz started:', error);
    }
  }

  /**
   * Handle quiz completed event
   */
  async handleQuizCompleted(params: {
    quizId: string;
    quizTitle: string;
    userId: string;
    score: number;
    accuracy: number;
    streak?: number;
    completionTime: number;
    leaderboardPosition?: number;
    previousLeaderboardPosition?: number;
    newMilestones?: string[];
  }): Promise<void> {
    try {
      console.log('[QuizEventNotificationManager] Handling quiz completed:', params.quizId);

      if (!this.isInitialized) {
        await this.initialize();
      }

      // Track user activity
      await trackUserActivity('quiz_completed');

      // Use base notification integration for quiz completion
      await onQuizCompleted({
        quizId: params.quizId,
        quizTitle: params.quizTitle,
        quizType: 'solo',
        score: params.score,
        accuracy: params.accuracy,
        streak: params.streak,
        achievement: params.newMilestones?.[0],
        topicsCovered: [],
      });

      // Schedule leaderboard update notification if position changed
      if (params.leaderboardPosition && params.previousLeaderboardPosition) {
        await scheduleLeaderboardUpdate(
          params.leaderboardPosition,
          params.previousLeaderboardPosition
        );
      }

      // Schedule milestone achievement notifications
      if (params.newMilestones && params.newMilestones.length > 0) {
        for (const milestone of params.newMilestones) {
          await scheduleMilestoneAchievement(milestone, 100, params.quizId);
        }
      }

      // Schedule streak freeze notification if streak is high
      if (params.streak && params.streak >= 7) {
        const streakExpiryTime = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours from now
        await scheduleStreakFreezeAvailable(streakExpiryTime);
      }

      console.log('[QuizEventNotificationManager] Quiz completed notifications handled');
    } catch (error) {
      console.error('[QuizEventNotificationManager] Failed to handle quiz completed:', error);
    }
  }

  /**
   * Handle leaderboard update event
   */
  async handleLeaderboardUpdate(params: {
    userId: string;
    currentPosition: number;
    previousPosition: number;
    leaderboardType: 'daily' | 'weekly' | 'all_time';
  }): Promise<void> {
    try {
      console.log('[QuizEventNotificationManager] Handling leaderboard update for user:', params.userId);

      if (!this.isInitialized) {
        await this.initialize();
      }

      await scheduleLeaderboardUpdate(params.currentPosition, params.previousPosition);

      console.log('[QuizEventNotificationManager] Leaderboard update notification handled');
    } catch (error) {
      console.error('[QuizEventNotificationManager] Failed to handle leaderboard update:', error);
    }
  }

  /**
   * Handle weekly challenge created event
   */
  async handleWeeklyChallengeCreated(params: {
    challengeId: string;
    challengeTitle: string;
    availableFrom: Date;
    deadline: Date;
    difficulty: 'easy' | 'medium' | 'hard';
  }): Promise<void> {
    try {
      console.log('[QuizEventNotificationManager] Handling weekly challenge created:', params.challengeId);

      if (!this.isInitialized) {
        await this.initialize();
      }

      await scheduleWeeklyChallenge(
        params.challengeId,
        params.challengeTitle,
        params.availableFrom,
        params.deadline
      );

      console.log('[QuizEventNotificationManager] Weekly challenge notification handled');
    } catch (error) {
      console.error('[QuizEventNotificationManager] Failed to handle weekly challenge:', error);
    }
  }

  /**
   * Handle friend activity event
   */
  async handleFriendActivity(params: {
    friendId: string;
    friendName: string;
    activityType: 'quiz_completed' | 'streak_achievement' | 'milestone_reached';
    activityDetails: {
      quizTitle?: string;
      streak?: number;
      milestone?: string;
    };
  }): Promise<void> {
    try {
      console.log('[QuizEventNotificationManager] Handling friend activity:', params.friendId);

      if (!this.isInitialized) {
        await this.initialize();
      }

      let activityMessage = '';

      switch (params.activityType) {
        case 'quiz_completed':
          activityMessage = `completed ${params.activityDetails.quizTitle || 'a quiz'}`;
          break;
        case 'streak_achievement':
          activityMessage = `reached a ${params.activityDetails.streak}-day streak!`;
          break;
        case 'milestone_reached':
          activityMessage = `achieved ${params.activityDetails.milestone || 'a milestone'}!`;
          break;
      }

      await scheduleFriendActivity(
        params.friendId,
        params.friendName,
        activityMessage,
        params.activityType
      );

      console.log('[QuizEventNotificationManager] Friend activity notification handled');
    } catch (error) {
      console.error('[QuizEventNotificationManager] Failed to handle friend activity:', error);
    }
  }

  /**
   * Handle user inactivity event
   */
  async handleUserInactivity(params: {
    userId: string;
    inactivityDays: number;
    lastActivityDate: Date;
  }): Promise<void> {
    try {
      console.log('[QuizEventNotificationManager] Handling user inactivity:', params.userId);

      if (!this.isInitialized) {
        await this.initialize();
      }

      // Only send inactivity warnings at specific intervals
      const warningIntervals = [3, 5, 7, 14, 30]; // days
      if (warningIntervals.includes(params.inactivityDays)) {
        await scheduleInactivityWarning(params.inactivityDays);
      }

      console.log('[QuizEventNotificationManager] User inactivity notification handled');
    } catch (error) {
      console.error('[QuizEventNotificationManager] Failed to handle user inactivity:', error);
    }
  }

  /**
   * Handle study reminder scheduling
   */
  async scheduleStudyReminders(params: {
    userId: string;
    quizId?: string;
    quizTitle?: string;
    reminderTimes: Date[];
  }): Promise<void> {
    try {
      console.log('[QuizEventNotificationManager] Scheduling study reminders for user:', params.userId);

      if (!this.isInitialized) {
        await this.initialize();
      }

      for (const reminderTime of params.reminderTimes) {
        await scheduleStudyReminder(params.quizId, params.quizTitle, reminderTime);
      }

      console.log('[QuizEventNotificationManager] Study reminders scheduled');
    } catch (error) {
      console.error('[QuizEventNotificationManager] Failed to schedule study reminders:', error);
    }
  }

  /**
   * Handle notification preference change
   */
  async handleNotificationPreferenceChange(preferences: {
    enabled?: boolean;
    leaderboardUpdates?: boolean;
    weeklyChallenges?: boolean;
    friendActivities?: boolean;
    studyReminders?: boolean;
    inactivityWarnings?: boolean;
    milestoneAchievements?: boolean;
  }): Promise<void> {
    try {
      console.log('[QuizEventNotificationManager] Handling notification preference change');

      if (!this.isInitialized) {
        await this.initialize();
      }

      await updateEnhancedPreferences(preferences);

      console.log('[QuizEventNotificationManager] Notification preferences updated');
    } catch (error) {
      console.error('[QuizEventNotificationManager] Failed to update preferences:', error);
      throw error;
    }
  }

  /**
   * Get current notification preferences
   */
  async getNotificationPreferences() {
    if (!this.isInitialized) {
      await this.initialize();
    }

    return await getEnhancedPreferences();
  }

  /**
   * Check if notification system is ready
   */
  isReady(): boolean {
    return this.isInitialized;
  }
}

/**
 * Singleton instance
 */
let quizEventNotificationManagerInstance: QuizEventNotificationManager | null = null;

/**
 * Get quiz event notification manager instance
 */
export function getQuizEventNotificationManager(): QuizEventNotificationManager {
  if (!quizEventNotificationManagerInstance) {
    quizEventNotificationManagerInstance = new QuizEventNotificationManager();
  }
  return quizEventNotificationManagerInstance;
}

/**
 * React Hook for using quiz event notifications
 *
 * Usage example in a component:
 *
 * ```tsx
 * function QuizComponent() {
 *   const { handleQuizCompleted, handleQuizStarted } = useQuizEventNotifications();
 *
 *   const onQuizFinish = async (score, accuracy) => {
 *     await handleQuizCompleted({
 *       quizId: '123',
 *       quizTitle: 'Math Quiz',
 *       userId: 'user123',
 *       score,
 *       accuracy,
 *       completionTime: 120000,
 *     });
 *   };
 *
 *   return <YourQuizUI onFinish={onQuizFinish} />;
 * }
 * ```
 */
export function useQuizEventNotifications() {
  const manager = getQuizEventNotificationManager();

  return {
    /**
     * Initialize the notification system
     */
    initialize: async () => {
      await manager.initialize();
    },

    /**
     * Handle quiz created event
     */
    handleQuizCreated: async (params: {
      quizId: string;
      quizTitle: string;
      quizType: 'topic' | 'comprehensive' | 'solo';
      creatorId: string;
      deadline?: Date;
      isWeeklyChallenge?: boolean;
      skipNotification?: boolean; // Add flag to skip notifications
    }) => {
      await manager.handleQuizCreated(params);
    },

    /**
     * Handle quiz started event
     */
    handleQuizStarted: async (params: {
      quizId: string;
      quizTitle: string;
      userId: string;
      isFirstQuiz: boolean;
      deadline?: Date;
    }) => {
      await manager.handleQuizStarted(params);
    },

    /**
     * Handle quiz completed event
     */
    handleQuizCompleted: async (params: {
      quizId: string;
      quizTitle: string;
      userId: string;
      score: number;
      accuracy: number;
      streak?: number;
      completionTime: number;
      leaderboardPosition?: number;
      previousLeaderboardPosition?: number;
      newMilestones?: string[];
    }) => {
      await manager.handleQuizCompleted(params);
    },

    /**
     * Handle leaderboard update event
     */
    handleLeaderboardUpdate: async (params: {
      userId: string;
      currentPosition: number;
      previousPosition: number;
      leaderboardType: 'daily' | 'weekly' | 'all_time';
    }) => {
      await manager.handleLeaderboardUpdate(params);
    },

    /**
     * Handle weekly challenge created event
     */
    handleWeeklyChallengeCreated: async (params: {
      challengeId: string;
      challengeTitle: string;
      availableFrom: Date;
      deadline: Date;
      difficulty: 'easy' | 'medium' | 'hard';
    }) => {
      await manager.handleWeeklyChallengeCreated(params);
    },

    /**
     * Handle friend activity event
     */
    handleFriendActivity: async (params: {
      friendId: string;
      friendName: string;
      activityType: 'quiz_completed' | 'streak_achievement' | 'milestone_reached';
      activityDetails: {
        quizTitle?: string;
        streak?: number;
        milestone?: string;
      };
    }) => {
      await manager.handleFriendActivity(params);
    },

    /**
     * Handle user inactivity event
     */
    handleUserInactivity: async (params: {
      userId: string;
      inactivityDays: number;
      lastActivityDate: Date;
    }) => {
      await manager.handleUserInactivity(params);
    },

    /**
     * Schedule study reminders
     */
    scheduleStudyReminders: async (params: {
      userId: string;
      quizId?: string;
      quizTitle?: string;
      reminderTimes: Date[];
    }) => {
      await manager.scheduleStudyReminders(params);
    },

    /**
     * Handle notification preference change
     */
    handleNotificationPreferenceChange: async (preferences: {
      enabled?: boolean;
      leaderboardUpdates?: boolean;
      weeklyChallenges?: boolean;
      friendActivities?: boolean;
      studyReminders?: boolean;
      inactivityWarnings?: boolean;
      milestoneAchievements?: boolean;
    }) => {
      await manager.handleNotificationPreferenceChange(preferences);
    },

    /**
     * Get current notification preferences
     */
    getNotificationPreferences: async () => {
      return await manager.getNotificationPreferences();
    },

    /**
     * Check if notification system is ready
     */
    isReady: () => {
      return manager.isReady();
    },
  };
}

/**
 * Export the manager instance for direct use
 */
export default getQuizEventNotificationManager;