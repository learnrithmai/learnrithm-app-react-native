/**
 * AccessibleQuizTimer Component
 *
 * Accessibility-enhanced timer for quiz components.
 * Features:
 * - Screen reader announcements
 * - Critical time warnings
 * - High contrast display
 * - Reduced motion support
 * - ARIA timer role
 */

import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Animated, AccessibilityInfo } from 'react-native';
import {
  getTimerAriaLabels,
  announceTimerWarning,
  shouldReduceMotion,
  getHighContrastColors,
  type WCAGLevel,
} from '@/utils/quizAccessibility';

interface AccessibleQuizTimerProps {
  timeRemaining: number;
  totalTime: number;
  accessibilityLevel?: WCAGLevel;
  showWarning?: boolean;
  warningThreshold?: number;
}

export const AccessibleQuizTimer: React.FC<AccessibleQuizTimerProps> = ({
  timeRemaining,
  totalTime,
  accessibilityLevel = 'AA',
  showWarning = true,
  warningThreshold = 60,
}) => {
  const pulseAnimation = useRef(new Animated.Value(1)).current;
  const isCritical = timeRemaining < warningThreshold;

  useEffect(() => {
    // Animate pulse effect when time is critical
    if (isCritical && !shouldReduceMotion()) {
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

      Animated.loop(pulse).start();
    } else {
      pulseAnimation.setValue(1);
    }
  }, [isCritical]);

  useEffect(() => {
    // Announce critical time warnings
    if (
      showWarning &&
      isCritical &&
      AccessibilityInfo.announceForAccessibility
    ) {
      const announcement = announceTimerWarning({
        timeRemaining,
        totalTime,
      });
      AccessibilityInfo.announceForAccessibility(announcement);
    }
  }, [timeRemaining, isCritical]);

  const timerLabels = getTimerAriaLabels(timeRemaining, totalTime);
  const colors = getHighContrastColors(accessibilityLevel);

  const formatTime = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const containerStyle = [
    styles.container,
    isCritical && { backgroundColor: colors.warning },
  ];

  const textStyle = [
    styles.timeText,
    isCritical && { color: '#FFFFFF', fontWeight: 'bold' },
  ];

  return (
    <View
      style={containerStyle}
      accessible={true}
      accessibilityLabel={timerLabels.label}
      accessibilityHint={timerLabels.hint}
      accessibilityRole="timer"
      accessibilityLiveRegion={isCritical ? 'assertive' : 'polite'}
      accessibilityValue={{
        min: 0,
        max: totalTime,
        now: timeRemaining,
      }}
    >
      <Animated.View
        style={[
          styles.timerDisplay,
          isCritical && { transform: [{ scale: pulseAnimation }] },
        ]}
      >
        <Text style={textStyle}>{formatTime(timeRemaining)}</Text>
        <Text style={styles.labelText}>
          {timerLabels.critical ? '⚠️ Low time' : 'Time remaining'}
        </Text>
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 8,
    backgroundColor: '#F5F5F5',
  },
  timerDisplay: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  timeText: {
    fontSize: 18,
    color: '#212121',
    fontWeight: '600',
  },
  labelText: {
    fontSize: 12,
    color: '#666',
  },
});
