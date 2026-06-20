/**
 * Notification Permission Modal
 *
 * A beautiful, reusable modal for requesting notification permissions.
 * Shows different messages based on user's permission history.
 * Used strategically across the app for optimal permission rates.
 */

import React, { useEffect, useState } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Dimensions,
  Animated,
} from 'react-native';
import { Colors } from '@/styles/theme';
import * as Haptics from 'expo-haptics';

const { width } = Dimensions.get('window');

interface NotificationPermissionModalProps {
  visible: boolean;
  onEnable: () => void;
  onDisable: () => void;
  onDismiss: () => void;
  message?: string;
  permissionStatus?: 'granted' | 'declined' | 'dismissed' | 'not_requested';
  firstActionType?: 'quiz' | 'course';
  firstActionId?: string;
}

export const NotificationPermissionModal: React.FC<NotificationPermissionModalProps> = ({
  visible,
  onEnable,
  onDisable,
  onDismiss,
  message = 'Stay in the loop with notifications about your courses, quizzes, and learning progress!',
  permissionStatus = 'not_requested',
  firstActionType,
  firstActionId,
}) => {
  const [scaleAnim] = useState(new Animated.Value(0));
  const [fadeAnim] = useState(new Animated.Value(0));

  useEffect(() => {
    if (visible) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

      // Animate in
      Animated.parallel([
        Animated.timing(scaleAnim, {
          toValue: 1,
          duration: 300,
          useNativeDriver: true,
        }),
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 300,
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      // Reset animations
      scaleAnim.setValue(0);
      fadeAnim.setValue(0);
    }
  }, [visible]);

  const getTitle = () => {
    if (permissionStatus === 'declined') {
      return 'Enable Notifications?';
    } else if (permissionStatus === 'dismissed') {
      return 'Stay Connected! 🎯';
    }

    // Contextual title based on first action type
    if (firstActionType === 'quiz') {
      return 'Quiz Complete! 🎉';
    } else if (firstActionType === 'course') {
      return 'Let\'s Learn! 📚';
    }

    return 'Stay in the Loop 🔔';
  };

  const getSubtitle = () => {
    if (permissionStatus === 'declined') {
      return 'You previously declined notifications. Would you like to enable them now?';
    }

    // Contextual messaging based on first action type
    if (firstActionType === 'quiz') {
      return 'Great job completing your first quiz! Enable notifications to stay updated on your quiz results and new learning opportunities.';
    } else if (firstActionType === 'course') {
      return 'Welcome to your first course! Enable notifications to track your progress and get reminders as you learn.';
    }

    return message;
  };

  const handleEnable = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    onEnable();
  };

  const handleDisable = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onDisable();
  };

  const handleDismiss = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onDismiss();
  };

  if (!visible) return null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      onRequestClose={handleDismiss}
    >
      <Animated.View style={[styles.modalOverlay, { opacity: fadeAnim }]}>
        <Animated.View style={[styles.modalContent, { transform: [{ scale: scaleAnim }] }]}>
          {/* Icon Container */}
          <View style={styles.modalIconContainer}>
            <Text style={styles.modalIcon}>
              {permissionStatus === 'declined' ? '🔕' : '🔔'}
            </Text>
          </View>

          {/* Title */}
          <Text style={styles.modalTitle}>{getTitle()}</Text>

          {/* Message */}
          <Text style={styles.modalDescription}>{getSubtitle()}</Text>

          {/* Benefits List */}
          {permissionStatus !== 'declined' && (
            <View style={styles.benefitsList}>
              {firstActionType === 'quiz' ? (
                <>
                  <View style={styles.benefitItem}>
                    <Text style={styles.benefitIcon}>✓</Text>
                    <Text style={styles.benefitText}>Quiz result notifications</Text>
                  </View>
                  <View style={styles.benefitItem}>
                    <Text style={styles.benefitIcon}>✓</Text>
                    <Text style={styles.benefitText}>New quiz alerts</Text>
                  </View>
                  <View style={styles.benefitItem}>
                    <Text style={styles.benefitIcon}>✓</Text>
                    <Text style={styles.benefitText}>Learning streak reminders</Text>
                  </View>
                  <View style={styles.benefitItem}>
                    <Text style={styles.benefitIcon}>✓</Text>
                    <Text style={styles.benefitText}>Progress milestones</Text>
                  </View>
                </>
              ) : firstActionType === 'course' ? (
                <>
                  <View style={styles.benefitItem}>
                    <Text style={styles.benefitIcon}>✓</Text>
                    <Text style={styles.benefitText}>Course progress updates</Text>
                  </View>
                  <View style={styles.benefitItem}>
                    <Text style={styles.benefitIcon}>✓</Text>
                    <Text style={styles.benefitText}>Lesson completion alerts</Text>
                  </View>
                  <View style={styles.benefitItem}>
                    <Text style={styles.benefitIcon}>✓</Text>
                    <Text style={styles.benefitText}>Learning reminders</Text>
                  </View>
                  <View style={styles.benefitItem}>
                    <Text style={styles.benefitIcon}>✓</Text>
                    <Text style={styles.benefitText}>New course recommendations</Text>
                  </View>
                </>
              ) : (
                <>
                  <View style={styles.benefitItem}>
                    <Text style={styles.benefitIcon}>✓</Text>
                    <Text style={styles.benefitText}>Course completion alerts</Text>
                  </View>
                  <View style={styles.benefitItem}>
                    <Text style={styles.benefitIcon}>✓</Text>
                    <Text style={styles.benefitText}>Quiz result updates</Text>
                  </View>
                  <View style={styles.benefitItem}>
                    <Text style={styles.benefitIcon}>✓</Text>
                    <Text style={styles.benefitText}>Streak reminders & milestones</Text>
                  </View>
                  <View style={styles.benefitItem}>
                    <Text style={styles.benefitIcon}>✓</Text>
                    <Text style={styles.benefitText}>Usage limit warnings</Text>
                  </View>
                </>
              )}
            </View>
          )}

          {/* Action Buttons */}
          <TouchableOpacity
            style={styles.modalButton}
            onPress={handleEnable}
            activeOpacity={0.8}
          >
            <Text style={styles.modalButtonText}>Enable Notifications</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.modalSecondaryButton}
            onPress={handleDisable}
            activeOpacity={0.8}
          >
            <Text style={styles.modalSecondaryButtonText}>Not Now</Text>
          </TouchableOpacity>

          {/* Skip for later */}
          <TouchableOpacity
            style={styles.modalSkipButton}
            onPress={handleDismiss}
            activeOpacity={0.8}
          >
            <Text style={styles.modalSkipButtonText}>Skip for now</Text>
          </TouchableOpacity>
        </Animated.View>
      </Animated.View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContent: {
    backgroundColor: Colors.background.secondary,
    borderRadius: 20,
    padding: 24,
    width: '100%',
    maxWidth: 400,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 8,
  },
  modalIconContainer: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: Colors.primary + '20',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  modalIcon: {
    fontSize: 36,
  },
  modalTitle: {
    fontSize: 26,
    fontWeight: 'bold',
    color: Colors.text.primary,
    textAlign: 'center',
    marginBottom: 12,
  },
  modalDescription: {
    fontSize: 16,
    color: Colors.text.secondary,
    textAlign: 'center',
    marginBottom: 20,
    lineHeight: 24,
  },
  benefitsList: {
    width: '100%',
    marginBottom: 20,
  },
  benefitItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  benefitIcon: {
    fontSize: 20,
    marginRight: 12,
    color: Colors.primary,
    fontWeight: 'bold',
  },
  benefitText: {
    fontSize: 15,
    color: Colors.text.primary,
    flex: 1,
  },
  modalButton: {
    backgroundColor: Colors.primary,
    borderRadius: 14,
    padding: 16,
    width: '100%',
    alignItems: 'center',
    marginBottom: 12,
    shadowColor: Colors.primary,
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 4,
  },
  modalButtonText: {
    color: Colors.text.inverse,
    fontSize: 16,
    fontWeight: '700',
  },
  modalSecondaryButton: {
    backgroundColor: 'transparent',
    borderRadius: 14,
    padding: 16,
    width: '100%',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: Colors.primary + '30',
    marginBottom: 8,
  },
  modalSecondaryButtonText: {
    color: Colors.primary,
    fontSize: 15,
    fontWeight: '600',
  },
  modalSkipButton: {
    backgroundColor: 'transparent',
    padding: 12,
    width: '100%',
    alignItems: 'center',
  },
  modalSkipButtonText: {
    color: Colors.text.tertiary,
    fontSize: 14,
    fontWeight: '500',
  },
});