/**
 * QuizNotificationManager Component
 *
 * Integration component that demonstrates quiz notification system usage.
 * This component can be added to quiz screens to automatically handle notifications.
 */

import React, { useEffect, useMemo } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { useQuizNotifications } from '@/hooks/useQuizNotifications';
import { QuizNotificationType } from '@/types/quizNotifications';

interface QuizNotificationManagerProps {
  quizId: string;
  quizTitle?: string;
  quizType?: 'topic' | 'comprehensive' | 'solo';
  deadline?: Date;
  topicsCovered?: string[];
  onQuizCompleted?: (result: QuizCompletionResult) => void;
  onQuizCancelled?: () => void;
  showNotificationCount?: boolean;
}

interface QuizCompletionResult {
  score: number;
  accuracy: number;
  streak?: number;
  achievement?: string;
}

/**
 * QuizNotificationManager Component
 *
 * Automatically handles quiz notifications throughout the quiz lifecycle:
 * 1. Schedules notifications when quiz is available
 * 2. Cancels notifications when quiz is completed
 * 3. Celebrates achievements when quiz is completed
 */
export function QuizNotificationManager({
  quizId,
  quizTitle,
  quizType,
  deadline,
  topicsCovered,
  onQuizCompleted,
  onQuizCancelled,
  showNotificationCount = true,
}: QuizNotificationManagerProps) {
  const {
    scheduleQuiz,
    celebrateAchievement,
    cancelQuiz,
    getQuizNotificationList,
    getStats,
    isInitialized,
    isEnabled,
  } = useQuizNotifications();

  // Schedule notifications when component mounts
  useEffect(() => {
    if (!isInitialized || !isEnabled) {
      return;
    }

    console.log('[QuizNotificationManager] Scheduling notifications for quiz:', quizId);

    scheduleQuiz({
      quizId,
      quizTitle,
      quizType,
      deadline,
      topicsCovered,
    });
  }, [quizId, isInitialized, isEnabled]);

  // Handle quiz completion
  const handleQuizCompletion = (result: QuizCompletionResult) => {
    console.log('[QuizNotificationManager] Quiz completed, celebrating achievement');

    // Cancel pending reminders
    cancelQuiz(quizId);

    // Celebrate achievement
    celebrateAchievement({
      quizId,
      quizTitle,
      achievementData: result,
    });

    // Call callback
    onQuizCompleted?.(result);
  };

  // Handle quiz cancellation
  const handleQuizCancellation = () => {
    console.log('[QuizNotificationManager] Quiz cancelled, cleaning up notifications');

    // Cancel all notifications
    cancelQuiz(quizId);

    // Call callback
    onQuizCancelled?.();
  };

  // Get pending notification count
  const notificationList = useMemo(() => {
    return getQuizNotificationList(quizId);
  }, [quizId, getQuizNotificationList]);

  const pendingCount = notificationList.filter(
    (n) => n.type === QuizNotificationType.PENDING_REMINDER ||
    n.type === QuizNotificationType.DEADLINE_APPROACHING
  ).length;

  if (!isInitialized || !isEnabled) {
    return null;
  }

  return (
    <View style={styles.container}>
      {showNotificationCount && pendingCount > 0 && (
        <View style={styles.notificationBadge}>
          <Text style={styles.badgeText}>{pendingCount}</Text>
        </View>
      )}

      {/* Debug buttons for testing */}
      {__DEV__ && (
        <View style={styles.debugContainer}>
          <Text style={styles.debugTitle}>Notification Debug</Text>

          <TouchableOpacity
            style={styles.debugButton}
            onPress={() => {
              console.log('[QuizNotificationManager] Current notifications:', notificationList);
              console.log('[QuizNotificationManager] Global stats:', getStats());
            }}
          >
            <Text style={styles.debugButtonText}>Log Notifications</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.debugButton}
            onPress={() => handleQuizCompletion({
              score: 85,
              accuracy: 90,
              streak: 5,
            })}
          >
            <Text style={styles.debugButtonText}>Test Achievement</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.debugButton}
            onPress={handleQuizCancellation}
          >
            <Text style={styles.debugButtonText}>Cancel Quiz</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

/**
 * Hook for quiz notification management
 *
 * Provides a simple interface for quiz screens to manage notifications
 */
export function useQuizNotificationManager(quizId: string) {
  const {
    scheduleQuiz,
    celebrateAchievement,
    cancelQuiz,
    getQuizNotificationList,
    isInitialized,
    isEnabled,
  } = useQuizNotifications();

  const scheduleNotifications = React.useCallback(
    async (options: {
      quizTitle?: string;
      quizType?: 'topic' | 'comprehensive' | 'solo';
      deadline?: Date;
      topicsCovered?: string[];
    }) => {
      if (!isInitialized || !isEnabled) {
        console.warn('[useQuizNotificationManager] Service not ready');
        return;
      }

      await scheduleQuiz({
        quizId,
        ...options,
      });
    },
    [quizId, isInitialized, isEnabled, scheduleQuiz]
  );

  const completeQuiz = React.useCallback(
    async (result: QuizCompletionResult) => {
      if (!isInitialized || !isEnabled) {
        console.warn('[useQuizNotificationManager] Service not ready');
        return;
      }

      await cancelQuiz(quizId);
      await celebrateAchievement({
        quizId,
        achievementData: result,
      });
    },
    [quizId, isInitialized, isEnabled, cancelQuiz, celebrateAchievement]
  );

  const cancelNotifications = React.useCallback(async () => {
    if (!isInitialized) {
      console.warn('[useQuizNotificationManager] Service not ready');
      return;
    }

    await cancelQuiz(quizId);
  }, [quizId, isInitialized, cancelQuiz]);

  const getPendingNotifications = React.useCallback(() => {
    return getQuizNotificationList(quizId);
  }, [quizId, getQuizNotificationList]);

  return {
    scheduleNotifications,
    completeQuiz,
    cancelNotifications,
    getPendingNotifications,
    isInitialized,
    isEnabled,
  };
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 10,
    right: 10,
    zIndex: 1000,
  },
  notificationBadge: {
    backgroundColor: '#FF6B6B',
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 4,
    minWidth: 24,
    alignItems: 'center',
  },
  badgeText: {
    color: 'white',
    fontSize: 12,
    fontWeight: 'bold',
  },
  debugContainer: {
    position: 'absolute',
    top: 50,
    right: 10,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    borderRadius: 8,
    padding: 12,
    minWidth: 200,
  },
  debugTitle: {
    color: 'white',
    fontSize: 14,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  debugButton: {
    backgroundColor: '#4CAF50',
    borderRadius: 4,
    padding: 8,
    marginBottom: 4,
  },
  debugButtonText: {
    color: 'white',
    fontSize: 12,
    textAlign: 'center',
  },
});

export default QuizNotificationManager;
