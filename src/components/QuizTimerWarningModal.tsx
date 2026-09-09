/**
 * QuizTimerWarningModal Component
 *
 * Modal component for displaying timer warnings during quiz sessions.
 * Features:
 * - Auto-dismiss after 3 seconds
 * - Visual warning feedback
 * - Accessible alert dialog
 * - Customizable warning message
 */

import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  Modal,
  StyleSheet,
  Animated,
  AccessibilityInfo,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Colors,
  Typography,
  Spacing,
  BorderRadius,
  Shadows,
} from '@/styles/theme';

interface QuizTimerWarningModalProps {
  /** Whether the modal is visible */
  visible: boolean;
  /** Remaining seconds for the timer */
  remainingSeconds: number;
  /** Optional callback when modal is dismissed */
  onDismiss?: () => void;
  /** Auto-dismiss timeout in milliseconds (default: 3000ms) */
  autoDismissTimeout?: number;
}

export const QuizTimerWarningModal: React.FC<QuizTimerWarningModalProps> = ({
  visible,
  remainingSeconds,
  onDismiss,
  autoDismissTimeout = 3000,
}) => {
  const insets = useSafeAreaInsets();
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(-50)).current;
  const dismissTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Animation for modal appearance
  useEffect(() => {
    if (visible) {
      // Reset animations
      fadeAnim.setValue(0);
      slideAnim.setValue(-50);

      // Run entrance animations
      Animated.parallel([
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 300,
          useNativeDriver: true,
        }),
        Animated.timing(slideAnim, {
          toValue: 0,
          duration: 300,
          useNativeDriver: true,
        }),
      ]).start();

      // Announce to screen readers
      if (AccessibilityInfo.announceForAccessibility) {
        AccessibilityInfo.announceForAccessibility(
          `Time warning: ${remainingSeconds} seconds remaining`
        );
      }

      // Auto-dismiss after timeout
      if (dismissTimerRef.current) {
        clearTimeout(dismissTimerRef.current);
      }

      dismissTimerRef.current = setTimeout(() => {
        onDismiss?.();
      }, autoDismissTimeout);
    } else {
      // Clear timer if modal is hidden
      if (dismissTimerRef.current) {
        clearTimeout(dismissTimerRef.current);
        dismissTimerRef.current = null;
      }
    }

    return () => {
      if (dismissTimerRef.current) {
        clearTimeout(dismissTimerRef.current);
      }
    };
  }, [visible, remainingSeconds, autoDismissTimeout, onDismiss, fadeAnim, slideAnim]);

  // Format time display
  const formatTime = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  // Get warning level based on remaining time
  const getWarningLevel = () => {
    if (remainingSeconds <= 10) return 'critical';
    if (remainingSeconds <= 30) return 'warning';
    return 'caution';
  };

  const warningLevel = getWarningLevel();

  // Get styling based on warning level
  const getWarningStyles = () => {
    switch (warningLevel) {
      case 'critical':
        return {
          icon: 'warning-outline' as const,
          iconColor: '#FFFFFF',
          backgroundColor: '#DC2626',
          borderColor: '#B91C1C',
          message: 'Critical: Time almost up!',
        };
      case 'warning':
        return {
          icon: 'time-outline' as const,
          iconColor: '#FFFFFF',
          backgroundColor: '#F59E0B',
          borderColor: '#D97706',
          message: 'Warning: Low on time',
        };
      default:
        return {
          icon: 'information-circle-outline' as const,
          iconColor: '#FFFFFF',
          backgroundColor: '#3B82F6',
          borderColor: '#2563EB',
          message: 'Time running low',
        };
    }
  };

  const warningStyles = getWarningStyles();

  if (!visible) return null;

  return (
    <Modal
      visible={visible}
      transparent={true}
      animationType="none"
      onRequestClose={onDismiss}
      testID="timer-warning-modal"
    >
      <View style={[styles.overlay, { paddingTop: insets.top }]}>
        <Animated.View
          style={[
            styles.modalContainer,
            {
              opacity: fadeAnim,
              transform: [{ translateY: slideAnim }],
              backgroundColor: warningStyles.backgroundColor,
              borderColor: warningStyles.borderColor,
            },
          ]}
          accessible={true}
          accessibilityLabel="Timer warning"
          accessibilityHint={`${warningStyles.message}. ${remainingSeconds} seconds remaining.`}
          accessibilityRole="alert"
        >
          <View style={styles.content}>
            <Ionicons
              name={warningStyles.icon}
              size={32}
              color={warningStyles.iconColor}
              style={styles.icon}
            />

            <View style={styles.textContainer}>
              <Text style={styles.title}>{warningStyles.message}</Text>
              <Text style={styles.timeDisplay}>{formatTime(remainingSeconds)}</Text>
              <Text style={styles.subtitle}>remaining</Text>
            </View>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-start',
    alignItems: 'center',
  },
  modalContainer: {
    marginTop: Spacing.xl,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.lg,
    borderRadius: BorderRadius.lg,
    borderWidth: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 5,
    minWidth: 280,
    maxWidth: 320,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  icon: {
    flexShrink: 0,
  },
  textContainer: {
    flex: 1,
    alignItems: 'center',
  },
  title: {
    fontFamily: 'Urbanist_700Bold',
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: Spacing.xs,
    textAlign: 'center',
  },
  timeDisplay: {
    fontFamily: 'Urbanist_700Bold',
    fontSize: 32,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: 2,
    textAlign: 'center',
  },
  subtitle: {
    fontFamily: 'Syne_400Regular',
    fontSize: 14,
    fontWeight: '400',
    color: '#FFFFFF',
    opacity: 0.9,
    textAlign: 'center',
    marginTop: Spacing.xs,
  },
});