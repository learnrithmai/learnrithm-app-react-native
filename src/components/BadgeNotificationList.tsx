import React, { useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  ScrollView,
  Modal,
  SafeAreaView,
} from 'react-native';
import { useBadge, QuizNotification, QuizNotificationType } from '@/context/BadgeContext';
import { X, Check, Trash2, Quiz as QuizIcon, Trophy, Clock, Award } from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';

/**
 * Badge Notification List Props
 */
interface BadgeNotificationListProps {
  visible: boolean;
  onClose: () => void;
  onNotificationPress?: (notification: QuizNotification) => void;
}

// Fixed height for notification items to enable getItemLayout optimization
const NOTIFICATION_ITEM_HEIGHT = 80; // Approximate height per notification item

// Performance optimization: getItemLayout for fixed-size items
const getNotificationItemLayout = (data: any, index: number) => ({
  length: NOTIFICATION_ITEM_HEIGHT,
  offset: NOTIFICATION_ITEM_HEIGHT * index,
  index,
});

/**
 * Badge Notification List Component
 * Displays a list of all badge notifications with actions
 */
export function BadgeNotificationList({
  visible,
  onClose,
  onNotificationPress
}: BadgeNotificationListProps) {
  const { notifications, markAsRead, clearAll, clearByType } = useBadge();
  const [selectedType, setSelectedType] = useState<QuizNotificationType | 'all'>('all');

  const filteredNotifications = useMemo(() => selectedType === 'all'
    ? notifications
    : notifications.filter(n => n.type === selectedType)
  , [notifications, selectedType]);

  const unreadCount = useMemo(() => notifications.filter(n => !n.read).length, [notifications]);

  const handleMarkAllAsRead = async () => {
    await Promise.all(
      notifications
        .filter(n => !n.read)
        .map(n => markAsRead(n.id))
    );
  };

  const handleClearAll = async () => {
    await clearAll();
  };

  const handleClearByType = async (type: QuizNotificationType) => {
    await clearByType(type);
  };

  const handleNotificationPress = (notification: QuizNotification) => {
    if (!notification.read) {
      markAsRead(notification.id);
    }
    if (onNotificationPress) {
      onNotificationPress(notification);
    }
  };

  const renderNotification = useCallback(({ item }: { item: QuizNotification }) => {
    return (
      <TouchableOpacity
        style={[
          styles.notificationItem,
          !item.read && styles.unreadNotification
        ]}
        onPress={() => handleNotificationPress(item)}
      >
        <LinearGradient
          colors={!item.read ? ['#E8F4FF', '#F0F9FF'] : ['#F9FAFB', '#FFFFFF']}
          style={styles.notificationGradient}
        >
          <View style={styles.notificationContent}>
            <View style={styles.iconContainer}>
              {getNotificationIcon(item.type)}
            </View>
            <View style={styles.textContainer}>
              <Text style={styles.notificationTitle}>
                {getNotificationTitle(item)}
              </Text>
              <Text style={styles.notificationTime}>
                {formatTime(item.timestamp)}
              </Text>
            </View>
            {!item.read && (
              <View style={styles.unreadDot} />
            )}
          </View>
        </LinearGradient>
      </TouchableOpacity>
    );
  }, [handleNotificationPress]);

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Notifications</Text>
          <TouchableOpacity onPress={onClose} style={styles.closeButton}>
            <X size={24} color="#374151" />
          </TouchableOpacity>
        </View>

        {notifications.length > 0 && (
          <View style={styles.actionButtons}>
            <TouchableOpacity
              style={styles.actionButton}
              onPress={handleMarkAllAsRead}
            >
              <Check size={16} color="#4B5563" />
              <Text style={styles.actionButtonText}>Mark all read</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.actionButton}
              onPress={handleClearAll}
            >
              <Trash2 size={16} color="#DC2626" />
              <Text style={[styles.actionButtonText, styles.clearButtonText]}>Clear all</Text>
            </TouchableOpacity>
          </View>
        )}

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.filterContainer}
          contentContainerStyle={styles.filterContent}
        >
          <TouchableOpacity
            style={[styles.filterButton, selectedType === 'all' && styles.activeFilter]}
            onPress={() => setSelectedType('all')}
          >
            <Text style={[styles.filterText, selectedType === 'all' && styles.activeFilterText]}>
              All ({notifications.length})
            </Text>
          </TouchableOpacity>
          {Object.values(QuizNotificationType).map(type => (
            <TouchableOpacity
              key={type}
              style={[styles.filterButton, selectedType === type && styles.activeFilter]}
              onPress={() => setSelectedType(type)}
            >
              <Text style={[styles.filterText, selectedType === type && styles.activeFilterText]}>
                {getFilterLabel(type)} ({notifications.filter(n => n.type === type).length})
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {notifications.length === 0 ? (
          <View style={styles.emptyState}>
            <Award size={48} color="#9CA3AF" />
            <Text style={styles.emptyTitle}>No notifications</Text>
            <Text style={styles.emptyText}>
              You're all caught up! Check back later for updates.
            </Text>
          </View>
        ) : filteredNotifications.length === 0 ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyTitle}>No notifications in this category</Text>
          </View>
        ) : (
          <FlatList
            data={filteredNotifications.sort((a, b) => b.timestamp - a.timestamp)}
            renderItem={renderNotification}
            keyExtractor={item => item.id}
            getItemLayout={getNotificationItemLayout}
            removeClippedSubviews={true}
            maxToRenderPerBatch={10}
            updateCellsBatchingPeriod={50}
            initialNumToRender={10}
            windowSize={5}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
          />
        )}
      </SafeAreaView>
    </Modal>
  );
}

/**
 * Helper functions
 */
function getNotificationIcon(type: QuizNotificationType) {
  const iconStyle = { size: 20, color: '#3B82F6' };

  switch (type) {
    case QuizNotificationType.QUIZ_AVAILABLE:
    case QuizNotificationType.QUIZ_REMINDER:
      return <QuizIcon {...iconStyle} />;
    case QuizNotificationType.QUIZ_DEADLINE:
      return <Clock {...iconStyle} />;
    case QuizNotificationType.STREAK_MILESTONE:
    case QuizNotificationType.ACHIEVEMENT:
      return <Trophy {...iconStyle} color="#F59E0B" />;
    default:
      return <QuizIcon {...iconStyle} />;
  }
}

function getNotificationTitle(notification: QuizNotification): string {
  switch (notification.type) {
    case QuizNotificationType.QUIZ_AVAILABLE:
      return `New Quiz Available: ${notification.quizTitle || 'Untitled Quiz'}`;
    case QuizNotificationType.QUIZ_REMINDER:
      return `Quiz Reminder: ${notification.quizTitle || 'Untitled Quiz'}`;
    case QuizNotificationType.QUIZ_DEADLINE:
      return `Quiz Deadline Soon: ${notification.quizTitle || 'Untitled Quiz'}`;
    case QuizNotificationType.QUIZ_RESULT:
      return `Quiz Results Available: ${notification.quizTitle || 'Untitled Quiz'}`;
    case QuizNotificationType.STREAK_MILESTONE:
      return `🔥 Streak Milestone: Day ${notification.data?.streak || 0}`;
    case QuizNotificationType.ACHIEVEMENT:
      return `🏆 Achievement: ${notification.data?.achievement || 'New Badge!'}`;
    default:
      return 'Quiz Notification';
  }
}

function getFilterLabel(type: QuizNotificationType): string {
  switch (type) {
    case QuizNotificationType.QUIZ_AVAILABLE:
      return 'New';
    case QuizNotificationType.QUIZ_REMINDER:
      return 'Reminders';
    case QuizNotificationType.QUIZ_DEADLINE:
      return 'Deadlines';
    case QuizNotificationType.QUIZ_RESULT:
      return 'Results';
    case QuizNotificationType.STREAK_MILESTONE:
      return 'Streaks';
    case QuizNotificationType.ACHIEVEMENT:
      return 'Achievements';
    default:
      return type;
  }
}

function formatTime(timestamp: number): string {
  const now = Date.now();
  const diff = now - timestamp;
  const minutes = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);

  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes}m ago`;
  if (hours < 24) return `${hours}h ago`;
  if (days < 7) return `${days}d ago`;
  return new Date(timestamp).toLocaleDateString();
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F9FAFB',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#111827',
  },
  closeButton: {
    padding: 4,
  },
  actionButtons: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    padding: 16,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  actionButtonText: {
    fontSize: 14,
    color: '#4B5563',
  },
  clearButtonText: {
    color: '#DC2626',
  },
  filterContainer: {
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  filterContent: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 8,
  },
  filterButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: '#F3F4F6',
    marginRight: 8,
  },
  activeFilter: {
    backgroundColor: '#3B82F6',
  },
  filterText: {
    fontSize: 13,
    color: '#6B7280',
  },
  activeFilterText: {
    color: '#FFFFFF',
    fontWeight: '600',
  },
  listContent: {
    padding: 16,
  },
  notificationItem: {
    marginBottom: 12,
    borderRadius: 12,
    overflow: 'hidden',
  },
  unreadNotification: {
    borderWidth: 2,
    borderColor: '#3B82F6',
  },
  notificationGradient: {
    padding: 16,
  },
  notificationContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconContainer: {
    marginRight: 12,
  },
  textContainer: {
    flex: 1,
  },
  notificationTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: '#111827',
    marginBottom: 4,
  },
  notificationTime: {
    fontSize: 13,
    color: '#6B7280',
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#3B82F6',
    marginLeft: 8,
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#374151',
    marginTop: 16,
    marginBottom: 8,
  },
  emptyText: {
    fontSize: 14,
    color: '#6B7280',
    textAlign: 'center',
  },
});