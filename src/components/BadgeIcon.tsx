import React, { useEffect, useState } from 'react';
import { View, StyleSheet, Animated } from 'react-native';
import { useBadge } from '@/context/BadgeContext';

/**
 * Badge Icon Props
 */
interface BadgeIconProps {
  children: React.ReactNode;
  size?: number;
  offset?: { top?: number; right?: number };
  showZero?: boolean;
  maxCount?: number;
  color?: string;
  textColor?: string;
}

/**
 * Badge Icon Component
 * Displays a badge count overlay on any icon component
 */
export function BadgeIcon({
  children,
  size = 16,
  offset = { top: -4, right: -4 },
  showZero = false,
  maxCount = 99,
  color = '#FF3B30',
  textColor = '#FFFFFF'
}: BadgeIconProps) {
  const { badgeCount } = useBadge();
  const [scaleAnimation] = useState(new Animated.Value(0));

  const displayCount = badgeCount > maxCount ? `${maxCount}+` : badgeCount.toString();
  const shouldShow = showZero || badgeCount > 0;

  useEffect(() => {
    if (shouldShow && badgeCount > 0) {
      // Animate badge appearance
      Animated.spring(scaleAnimation, {
        toValue: 1,
        friction: 6,
        tension: 40,
        useNativeDriver: true
      }).start();
    } else {
      scaleAnimation.setValue(0);
    }
  }, [badgeCount, shouldShow, scaleAnimation]);

  if (!shouldShow) {
    return <>{children}</>;
  }

  const badgeSize = size;
  const fontSize = Math.max(10, size * 0.7);

  return (
    <View style={styles.container}>
      {children}
      <Animated.View
        style={[
          styles.badge,
          {
            width: badgeCount > 9 ? badgeSize + 4 : badgeSize,
            height: badgeSize,
            top: offset.top,
            right: offset.right,
            backgroundColor: color,
            transform: [{ scale: scaleAnimation }]
          }
        ]}
      >
        <Animated.Text
          style={[
            styles.text,
            {
              fontSize,
              color: textColor
            }
          ]}
          numberOfLines={1}
        >
          {displayCount}
        </Animated.Text>
      </Animated.View>
    </View>
  );
}

/**
 * Minimal Badge Component
 * Shows a dot indicator instead of count
 */
interface MinimalBadgeProps {
  children: React.ReactNode;
  size?: number;
  offset?: { top?: number; right?: number };
  color?: string;
  animate?: boolean;
}

export function MinimalBadge({
  children,
  size = 8,
  offset = { top: 0, right: 0 },
  color = '#FF3B30',
  animate = true
}: MinimalBadgeProps) {
  const { badgeCount } = useBadge();
  const [pulseAnimation] = useState(new Animated.Value(1));

  const shouldShow = badgeCount > 0;

  useEffect(() => {
    if (animate && shouldShow) {
      const pulse = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnimation, {
            toValue: 1.2,
            duration: 1000,
            useNativeDriver: true
          }),
          Animated.timing(pulseAnimation, {
            toValue: 1,
            duration: 1000,
            useNativeDriver: true
          })
        ])
      );
      pulse.start();

      return () => pulse.stop();
    }
  }, [animate, shouldShow, pulseAnimation]);

  if (!shouldShow) {
    return <>{children}</>;
  }

  return (
    <View style={styles.container}>
      {children}
      <Animated.View
        style={[
          styles.minimalBadge,
          {
            width: size,
            height: size,
            top: offset.top,
            right: offset.right,
            backgroundColor: color,
            borderRadius: size / 2,
            transform: [{ scale: pulseAnimation }]
          }
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'relative',
  },
  badge: {
    position: 'absolute',
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 12,
    paddingHorizontal: 4,
    minWidth: 16,
    zIndex: 1000,
  },
  minimalBadge: {
    position: 'absolute',
    zIndex: 1000,
  },
  text: {
    fontWeight: '700',
    includeFontPadding: false,
    textAlign: 'center',
  }
});