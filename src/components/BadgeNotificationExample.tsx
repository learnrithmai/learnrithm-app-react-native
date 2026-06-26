import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Alert,
} from 'react-native';
import { useBadge, QuizNotificationType } from '@/context/BadgeContext';
import { BadgeIcon, MinimalBadge } from './BadgeIcon';
import { BadgeNotificationList } from './BadgeNotificationList';
import { Bell, Quiz, Award, Clock, Trash2, Check } from 'lucide-react-native';

/**
 * Badge Notification System Example Component
 * Demonstrates how to integrate and use the badge notification system
 */
export function BadgeNotificationExample() {
  const {
    badgeCount,
    notifications,
    unreadNotifications,
    addNotification,
    addMultipleNotifications,
    markAsRead,
    markAllAsRead,
    clearAll,
    clearByQuizId,
    clearByType,
  } = useBadge();

  const [showNotificationList, setShowNotificationList] = useState(false);

  // Example: Adding different types of notifications
  const handleAddQuizAvailable = () => {
    addNotification({
      type: QuizNotificationType.QUIZ_AVAILABLE,
      quizId: `quiz-${Date.now()}`,
      quizTitle: 'New Math Quiz',
      data: { difficulty: 'medium' }
    });
    Alert.alert('Success', 'Quiz available notification added!');
  };

  const handleAddQuizReminder = () => {
    addNotification({
      type: QuizNotificationType.QUIZ_REMINDER,
      quizId: `quiz-${Date.now()}`,
      quizTitle: 'Physics Quiz Reminder',
      data: { deadline: '2024-12-31T23:59:59Z' }
    });
    Alert.alert('Success', 'Quiz reminder notification added!');
  };

  const handleAddStreakMilestone = () => {
    addNotification({
      type: QuizNotificationType.STREAK_MILESTONE,
      quizId: `quiz-${Date.now()}`,
      data: { streak: 10 }
    });
    Alert.alert('Success', 'Streak milestone notification added!');
  };

  const handleAddAchievement = () => {
    addNotification({
      type: QuizNotificationType.ACHIEVEMENT,
      quizId: `quiz-${Date.now()}`,
      data: { achievement: 'Perfect Score' }
    });
    Alert.alert('Success', 'Achievement notification added!');
  };

  const handleAddMultiple = () => {
    const timestamp = Date.now();
    addMultipleNotifications([
      {
        type: QuizNotificationType.QUIZ_AVAILABLE,
        quizId: `quiz-${timestamp}-1`,
        quizTitle: 'Chemistry Quiz'
      },
      {
        type: QuizNotificationType.QUIZ_AVAILABLE,
        quizId: `quiz-${timestamp}-2`,
        quizTitle: 'Biology Quiz'
      },
      {
        type: QuizNotificationType.QUIZ_REMINDER,
        quizId: `quiz-${timestamp}-3`,
        quizTitle: 'Math Quiz Reminder'
      }
    ]);
    Alert.alert('Success', '3 notifications added at once!');
  };

  const handleMarkAllRead = () => {
    markAllAsRead();
    Alert.alert('Success', 'All notifications marked as read!');
  };

  const handleClearAll = () => {
    clearAll();
    Alert.alert('Success', 'All notifications cleared!');
  };

  const handleClearByType = () => {
    clearByType(QuizNotificationType.QUIZ_AVAILABLE);
    Alert.alert('Success', 'Quiz available notifications cleared!');
  };

  const handleNotificationPress = (notification: any) => {
    Alert.alert(
      'Notification Tapped',
      `Type: ${notification.type}\nQuiz ID: ${notification.quizId}\nRead: ${notification.read}`,
      [
        { text: 'OK', onPress: () => {} }
      ]
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Badge Notification System</Text>
        <Text style={styles.subtitle}>Example Implementation</Text>
      </View>

      {/* Badge Icon Examples */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Badge Icon Examples</Text>
        <View style={styles.badgeExamples}>
          <View style={styles.badgeExample}>
            <View style={styles.iconContainer}>
              <BadgeIcon>
                <Bell size={24} color="#3B82F6" />
              </BadgeIcon>
            </View>
            <Text style={styles.badgeLabel}>Standard Badge</Text>
          </View>

          <View style={styles.badgeExample}>
            <View style={styles.iconContainer}>
              <MinimalBadge>
                <Quiz size={24} color="#10B981" />
              </MinimalBadge>
            </View>
            <Text style={styles.badgeLabel}>Minimal Badge</Text>
          </View>

          <View style={styles.badgeExample}>
            <View style={styles.iconContainer}>
              <BadgeIcon size={20} color="#EF4444" textColor="#FFFFFF">
                <Award size={24} color="#F59E0B" />
              </BadgeIcon>
            </View>
            <Text style={styles.badgeLabel}>Custom Badge</Text>
          </View>
        </View>
      </View>

      {/* Statistics */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Statistics</Text>
        <View style={styles.statsContainer}>
          <View style={styles.statItem}>
            <Text style={styles.statValue}>{badgeCount}</Text>
            <Text style={styles.statLabel}>Badge Count</Text>
          </View>
          <View style={styles.statItem}>
            <Text style={styles.statValue}>{notifications.length}</Text>
            <Text style={styles.statLabel}>Total Notifications</Text>
          </View>
          <View style={styles.statItem}>
            <Text style={styles.statValue}>{unreadNotifications.length}</Text>
            <Text style={styles.statLabel}>Unread</Text>
          </View>
        </View>
      </View>

      {/* Action Buttons */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Add Notifications</Text>
        <ScrollView style={styles.buttonScroll}>
          <View style={styles.buttonGrid}>
            <TouchableOpacity style={styles.actionButton} onPress={handleAddQuizAvailable}>
              <Quiz size={20} color="#3B82F6" />
              <Text style={styles.buttonText}>Quiz Available</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.actionButton} onPress={handleAddQuizReminder}>
              <Clock size={20} color="#F59E0B" />
              <Text style={styles.buttonText}>Quiz Reminder</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.actionButton} onPress={handleAddStreakMilestone}>
              <Award size={20} color="#10B981" />
              <Text style={styles.buttonText}>Streak Milestone</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.actionButton} onPress={handleAddAchievement}>
              <Award size={20} color="#EF4444" />
              <Text style={styles.buttonText}>Achievement</Text>
            </TouchableOpacity>

            <TouchableOpacity style={[styles.actionButton, styles.primaryButton]} onPress={handleAddMultiple}>
              <Text style={styles.primaryButtonText}>+ Add Multiple</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </View>

      {/* Management Actions */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Manage Notifications</Text>
        <View style={styles.managementButtons}>
          <TouchableOpacity style={styles.manageButton} onPress={handleMarkAllRead}>
            <Check size={16} color="#10B981" />
            <Text style={styles.manageButtonText}>Mark All Read</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.manageButton} onPress={handleClearByType}>
            <Trash2 size={16} color="#F59E0B" />
            <Text style={styles.manageButtonText}>Clear by Type</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.manageButton} onPress={handleClearAll}>
            <Trash2 size={16} color="#EF4444" />
            <Text style={styles.manageButtonText}>Clear All</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.manageButton, styles.viewButton]}
            onPress={() => setShowNotificationList(true)}
          >
            <Bell size={16} color="#3B82F6" />
            <Text style={styles.manageButtonText}>View All</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Notification List Modal */}
      <BadgeNotificationList
        visible={showNotificationList}
        onClose={() => setShowNotificationList(false)}
        onNotificationPress={handleNotificationPress}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F9FAFB',
    padding: 16,
  },
  header: {
    marginBottom: 24,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: '#111827',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 16,
    color: '#6B7280',
  },
  section: {
    marginBottom: 24,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 3,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#111827',
    marginBottom: 16,
  },
  badgeExamples: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: 8,
  },
  badgeExample: {
    alignItems: 'center',
    gap: 8,
  },
  iconContainer: {
    padding: 12,
    backgroundColor: '#F3F4F6',
    borderRadius: 12,
  },
  badgeLabel: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: 4,
  },
  statsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: 8,
  },
  statItem: {
    alignItems: 'center',
  },
  statValue: {
    fontSize: 32,
    fontWeight: '700',
    color: '#3B82F6',
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 14,
    color: '#6B7280',
  },
  buttonScroll: {
    maxHeight: 200,
  },
  buttonGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#F3F4F6',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 8,
    width: '48%',
  },
  primaryButton: {
    backgroundColor: '#3B82F6',
    width: '100%',
    justifyContent: 'center',
  },
  buttonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
  },
  primaryButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  managementButtons: {
    gap: 8,
  },
  manageButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#F9FAFB',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  manageButtonText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#374151',
  },
  viewButton: {
    backgroundColor: '#EFF6FF',
    borderColor: '#3B82F6',
  },
});