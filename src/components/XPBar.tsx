/**
 * XP Progress Bar Component
 *
 * Animated progress bar showing XP progress through the onboarding flow.
 * Uses react-native-reanimated for smooth animations.
 */

import React, { useEffect, useRef } from 'react';
import { View, StyleSheet, Text } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
  Easing,
} from 'react-native-reanimated';
import { Colors, Spacing } from '@/styles/theme';
import { haptic } from '@/lib/haptics';

interface XPBarProps {
  progress: number; // 0-100 percentage
  xpEarned?: number; // Optional XP display
  animated?: boolean;
  showXP?: boolean;
}

export const XPBar: React.FC<XPBarProps> = ({
  progress,
  xpEarned,
  animated = true,
  showXP = false,
}) => {
  const progressValue = useSharedValue(0);
  const prevProgressRef = useRef<number | null>(null);

  useEffect(() => {
    // XP gained after the first paint → tick while the bar fills.
    if (prevProgressRef.current !== null && progress > prevProgressRef.current) haptic.countUp(600);
    prevProgressRef.current = progress;
    if (animated) {
      progressValue.value = withSpring(progress, {
        damping: 15,
        stiffness: 150,
        mass: 1,
      });
    } else {
      progressValue.value = withTiming(progress, {
        duration: 600,
        easing: Easing.out(Easing.cubic),
      });
    }
  }, [progress, animated]);

  const animatedStyle = useAnimatedStyle(() => ({
    width: `${progressValue.value}%`,
  }));

  return (
    <View style={styles.container}>
      <View style={styles.track}>
        <Animated.View style={[styles.fill, animatedStyle]} />
      </View>
      {showXP && xpEarned !== undefined && (
        <View style={styles.xpDisplay}>
          <Text style={styles.xpText}>
            +{xpEarned} XP
          </Text>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: '100%',
    marginBottom: Spacing.lg,
  },
  track: {
    height: 8,
    backgroundColor: Colors.ui.divider,
    borderRadius: 1000,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    backgroundColor: Colors.secondary,
    borderRadius: 1000,
  },
  xpDisplay: {
    alignItems: 'flex-end',
    marginTop: Spacing.xs,
  },
  xpText: {
    fontFamily: 'Syne_400Regular',
    fontSize: 13,
    fontWeight: '600',
    color: Colors.secondary,
  },
});