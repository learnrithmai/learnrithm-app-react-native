/**
 * Enhanced Accessible Quiz Timer Component
 *
 * Features comprehensive accessibility support including:
 * - Screen reader announcements for time warnings
 * - High contrast mode support
 * - Reduced motion support
 * - Critical time indicators
 * - WCAG 2.1 AA compliance
 */

import React, { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, Animated, AccessibilityInfo } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useQuizAccessibility } from '@/hooks/useQuizAccessibility';
import {
  QuizAccessibilityLabels,
  QuizScreenReaderAnnouncer,
} from '@/utils/accessibility/quizAccessibility';
import { Colors, Spacing, BorderRadius, Typography } from '@/styles/theme';

interface AccessibleQuizTimerEnhancedProps {
  timeRemaining: number;
  totalTime: number;
  onWarning?: (seconds: number) => void;
  onCritical?: (seconds: number) => void;
  warningThreshold?: number;
  criticalThreshold?: number;
  showLabel?: boolean;
  accessibilityLevel?: 'A' | 'AA' | 'AAA';
}

export const AccessibleQuizTimerEnhanced: React.FC<AccessibleQuizTimerEnhancedProps> = ({
  timeRemaining,
  totalTime,
  onWarning,
  onCritical,
  warningThreshold = 60,
  criticalThreshold = 10,
  showLabel = true,
  accessibilityLevel = 'AA',
}) => {
  const pulseAnimation = useRef(new Animated.Value(1)).current;
  const [lastAnnouncedTime, setLastAnnouncedTime] = useState<number | null>(null);

  const {
    screenReaderEnabled,
    reduceMotionEnabled,
    announceTimerWarningUpdate,
    getColorScheme,
    shouldUseReducedMotion,
  } = useQuizAccessibility();

  const colors = getColorScheme();
  const isCritical = timeRemaining <= criticalThreshold;
  const isWarning = timeRemaining <= warningThreshold && timeRemaining > criticalThreshold;

  // Handle pulse animation for critical time
  useEffect(() => {
    if (isCritical && !shouldUseReducedMotion()) {
      const pulse = Animated.sequence([
        Animated.timing(pulseAnimation, {
          toValue: 1.1,
          duration: 500,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnimation, {
          toValue: 1,
          duration: 500,
          useNativeDriver: true,
        }),
      ]);

      const pulseLoop = Animated.loop(pulse);
      pulseLoop.start();

      return () => {
        pulseLoop.stop();
      };
    } else {
      pulseAnimation.setValue(1);
    }
  }, [isCritical, shouldUseReducedMotion]);

  // Announce time warnings at specific intervals
  useEffect(() => {
    if (!screenReaderEnabled) return;

    const warningIntervals = [60, 30, 20, 15, 10, 5, 3, 2, 1];

    if (warningIntervals.includes(timeRemaining) && lastAnnouncedTime !== timeRemaining) {
      announceTimerWarningUpdate({
        timeRemaining,
        totalTime,
        isCritical: timeRemaining <= criticalThreshold,
      });

      setLastAnnouncedTime(timeRemaining);

      // Trigger callbacks
      if (timeRemaining <= criticalThreshold) {
        onCritical?.(timeRemaining);
      } else if (timeRemaining <= warningThreshold) {
        onWarning?.(timeRemaining);
      }
    }
  }, [
    timeRemaining,
    lastAnnouncedTime,
    screenReaderEnabled,
    warningThreshold,
    criticalThreshold,
    announceTimerWarningUpdate,
    onWarning,
    onCritical,
  ]);

  // Format time display
  const formatTime = (seconds: number): string => {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return `${minutes.toString().padStart(2, '0')}:${remainingSeconds.toString().padStart(2, '0')}`;
  };

  // Generate accessibility label
  const accessibilityLabel = QuizAccessibilityLabels.timer(timeRemaining, totalTime);

  const accessibilityHint = isCritical
    ? `Critical: ${timeRemaining} seconds remaining`
    : `Time remaining for quiz`;

  const accessibilityValue = {
    min: 0,
    max: totalTime,
    now: timeRemaining,
  };

  // Dynamic styling
  const containerStyle = [
    styles.container,
    isCritical && { backgroundColor: colors.error },
    isWarning && { backgroundColor: colors.warning },
  ];

  const timeTextStyle = [
    styles.timeText,
    isCritical && { color: '#FFFFFF', fontWeight: '700' },
    isWarning && { color: Colors.text.primary },
  ];

  const labelTextStyle = [
    styles.labelText,
    isCritical && { color: '#FFFFFF' },
    isWarning && { color: Colors.text.secondary },
  ];

  return (
    <View
      style={containerStyle}
      accessible={true}
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      accessibilityRole="timer"
      accessibilityLiveRegion={isCritical ? 'assertive' : 'polite'}
      accessibilityValue={accessibilityValue}
      testID="quiz-timer"
    >
      <Animated.View
        style={[
          styles.timerDisplay,
          isCritical && { transform: [{ scale: pulseAnimation }] },
        ]}
      >
        {isCritical && (
          <Ionicons
            name="warning"
            size={24}
            color="#FFFFFF"
            style={styles.warningIcon}
          />
        )}
        {isWarning && !isCritical && (
          <Ionicons
            name="time"
            size={20}
            color={Colors.text.primary}
            style={styles.warningIcon}
          />
        )}
        <Text style={timeTextStyle}>{formatTime(timeRemaining)}</Text>
        {showLabel && (
          <Text style={labelTextStyle}>
            {isCritical ? 'Low time' : 'Time remaining'}
          </Text>
        )}
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.sm,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.background.secondary,
    marginHorizontal: Spacing.md,
    marginVertical: Spacing.sm,
  },
  timerDisplay: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  warningIcon: {
    marginRight: Spacing.xs,
  },
  timeText: {
    fontSize: Typography.display.fontSize.subtitle,
    fontWeight: '600',
    color: Colors.text.primary,
  },
  labelText: {
    fontSize: Typography.body.fontSize.small,
    color: Colors.text.secondary,
    marginLeft: Spacing.xs,
  },
});