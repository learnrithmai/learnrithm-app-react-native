/**
 * StreakFreezeActiveIndicator Component
 *
 * Visual indicator showing when streak freeze is active with countdown and effects.
 * Features:
 * - Animated countdown timer
 * - Visual effects (snowflake particles, blue tint)
 * - Remaining turns display
 * - Pulsing animations
 * - Freeze expiration warning
 * - Accessibility support
 */

import React, { useEffect, useState, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Animated,
  Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  Colors,
  Typography,
  Spacing,
  BorderRadius,
  Shadows,
} from '@/styles/theme';
import { StreakFreeze } from '@/types/quizStreak';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

// ============================================================================
// TYPES
// ============================================================================

interface StreakFreezeActiveIndicatorProps {
  isActive: boolean;
  activeFreeze: StreakFreeze | null;
  remainingTurns: number;
  currentStreak: number;
  compact?: boolean;
  showWarning?: boolean;
}

// ============================================================================
// SNOWFLAKE PARTICLE COMPONENT
// ============================================================================

interface SnowflakeParticleProps {
  delay: number;
}

const SnowflakeParticle: React.FC<SnowflakeParticleProps> = ({ delay }) => {
  const [fadeAnim] = useState(new Animated.Value(0));
  const [translateY] = useState(new Animated.Value(-20));
  const [translateX] = useState(new Animated.Value(Math.random() * 100 - 50));
  const [scale] = useState(new Animated.Value(Math.random() * 0.5 + 0.5));

  useEffect(() => {
    const animation = Animated.sequence([
      Animated.delay(delay),
      Animated.parallel([
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 500,
          useNativeDriver: true,
        }),
        Animated.timing(translateY, {
          toValue: 100,
          duration: 3000,
          useNativeDriver: true,
        }),
        Animated.timing(scale, {
          toValue: 0,
          duration: 3000,
          useNativeDriver: true,
        }),
      ]),
    ]);

    animation.start();

    return () => animation.stop();
  }, []);

  return (
    <Animated.View
      style={[
        styles.snowflake,
        {
          opacity: fadeAnim,
          transform: [{ translateY }, { translateX }, { scale }],
        },
      ]}
    >
      <Ionicons name="snow" size={8} color={Colors.primary} />
    </Animated.View>
  );
};

// ============================================================================
// COUNTDOWN CIRCLE COMPONENT
// ============================================================================

interface CountdownCircleProps {
  remaining: number;
  total: number;
  size?: number;
}

const CountdownCircle: React.FC<CountdownCircleProps> = ({
  remaining,
  total,
  size = 60,
}) => {
  const [rotation] = useState(new Animated.Value(0));
  const circumference = 2 * Math.PI * ((size - 8) / 2);
  const progress = remaining / total;
  const strokeDashoffset = circumference * (1 - progress);

  useEffect(() => {
    const rotateAnimation = Animated.loop(
      Animated.timing(rotation, {
        toValue: 360,
        duration: 2000,
        useNativeDriver: true,
      })
    );
    rotateAnimation.start();

    return () => rotateAnimation.stop();
  }, []);

  return (
    <View style={[styles.countdownCircle, { width: size, height: size }]}>
      <Animated.View
        style={[
          styles.countdownProgress,
          {
            width: size - 8,
            height: size - 8,
            borderRadius: (size - 8) / 2,
            borderWidth: 4,
            borderColor: Colors.primary,
            borderTopColor: 'transparent',
            borderLeftColor: 'transparent',
            transform: [{ rotate: rotation.interpolate({
              inputRange: [0, 360],
              outputRange: ['0deg', '360deg'],
            }) }],
          },
        ]}
      />
      <View style={styles.countdownTextContainer}>
        <Text style={styles.countdownText}>{remaining}</Text>
      </View>
    </View>
  );
};

// ============================================================================
// MAIN COMPONENT
// ============================================================================

const StreakFreezeActiveIndicator: React.FC<StreakFreezeActiveIndicatorProps> = ({
  isActive,
  activeFreeze,
  remainingTurns,
  currentStreak,
  compact = false,
  showWarning = false,
}) => {
  const [pulseAnimation] = useState(new Animated.Value(1));
  const [glowAnimation] = useState(new Animated.Value(0.3));
  const [showSnowflakes, setShowSnowflakes] = useState(true);
  const snowflakes = useRef<number[]>([0, 500, 1000, 1500, 2000, 2500]).current;

  useEffect(() => {
    if (!isActive) {
      setShowSnowflakes(false);
      return;
    }

    setShowSnowflakes(true);

    // Pulse animation
    const pulseSequence = Animated.sequence([
      Animated.timing(pulseAnimation, {
        toValue: 1.1,
        duration: 800,
        useNativeDriver: true,
      }),
      Animated.timing(pulseAnimation, {
        toValue: 1,
        duration: 800,
        useNativeDriver: true,
      }),
    ]);

    const pulseLoop = Animated.loop(pulseSequence);
    pulseLoop.start();

    // Glow animation
    const glowSequence = Animated.sequence([
      Animated.timing(glowAnimation, {
        toValue: 0.6,
        duration: 1000,
        useNativeDriver: true,
      }),
      Animated.timing(glowAnimation, {
        toValue: 0.3,
        duration: 1000,
        useNativeDriver: true,
      }),
    ]);

    const glowLoop = Animated.loop(glowSequence);
    glowLoop.start();

    return () => {
      pulseLoop.stop();
      glowLoop.stop();
    };
  }, [isActive]);

  if (!isActive || !activeFreeze) return null;

  const isLowTurns = remainingTurns <= 1 && activeFreeze.duration > 1;

  return (
    <Animated.View
      style={[
        styles.container,
        compact && styles.containerCompact,
        {
          backgroundColor: `rgba(14, 95, 159, ${glowAnimation})`,
          transform: [{ scale: pulseAnimation }],
        },
      ]}
      accessible={true}
      accessibilityLabel="Streak freeze active"
      accessibilityHint={`${remainingTurns} ${remainingTurns === 1 ? 'turn' : 'turns'} remaining`}
    >
      {/* Snowflake particles */}
      {showSnowflakes && !compact && (
        <View style={styles.snowflakeContainer}>
          {snowflakes.map((delay, index) => (
            <SnowflakeParticle key={index} delay={delay} />
          ))}
        </View>
      )}

      {/* Content */}
      <View style={styles.content}>
        {/* Countdown circle */}
        {!compact && (
          <CountdownCircle
            remaining={remainingTurns}
            total={activeFreeze.duration}
          />
        )}

        {/* Freeze info */}
        <View style={styles.infoContainer}>
          <View style={styles.header}>
            <Ionicons name="snow" size={compact ? 16 : 24} color={Colors.primary} />
            <View style={styles.textContainer}>
              <Text
                style={[
                  styles.title,
                  compact && styles.titleCompact,
                ]}
              >
                Freeze Active
              </Text>
              {activeFreeze.name !== 'Basic Freeze' && (
                <Text style={styles.freezeName}>{activeFreeze.name}</Text>
              )}
            </View>
          </View>

          <Text
            style={[
              styles.remainingText,
              isLowTurns && styles.remainingTextWarning,
            ]}
          >
            {remainingTurns} {remainingTurns === 1 ? 'turn' : 'turns'} remaining
          </Text>

          {!compact && (
            <Text style={styles.streakText}>
              Streak: {currentStreak} protected
            </Text>
          )}
        </View>

        {/* Warning icon */}
        {isLowTurns && showWarning && (
          <View style={styles.warningContainer}>
            <Ionicons name="warning" size={20} color={Colors.warning} />
            <Text style={styles.warningText}>Last turn!</Text>
          </View>
        )}
      </View>

      {/* Progress bar */}
      {!compact && (
        <View style={styles.progressBarContainer}>
          <View
            style={[
              styles.progressBar,
              {
                width: `${(remainingTurns / activeFreeze.duration) * 100}%`,
                backgroundColor: isLowTurns ? Colors.warning : Colors.secondary,
              },
            ]}
          />
        </View>
      )}
    </Animated.View>
  );
};

// ============================================================================
// STYLES
// ============================================================================

const styles = StyleSheet.create({
  container: {
    backgroundColor: Colors.primaryLight,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    marginHorizontal: Spacing.md,
    marginTop: Spacing.md,
    borderWidth: 2,
    borderColor: Colors.primary,
    ...Shadows.lg,
    overflow: 'hidden',
  },

  containerCompact: {
    padding: Spacing.sm,
    marginHorizontal: 0,
    marginTop: Spacing.sm,
  },

  snowflakeContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    overflow: 'hidden',
  },

  snowflake: {
    position: 'absolute',
    top: 0,
  },

  content: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },

  infoContainer: {
    flex: 1,
  },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.xs,
  },

  textContainer: {
    marginLeft: Spacing.sm,
  },

  title: {
    fontSize: Typography.fontSize.lg,
    fontWeight: Typography.fontWeight.bold,
    color: Colors.primary,
  },

  titleCompact: {
    fontSize: Typography.fontSize.md,
  },

  freezeName: {
    fontSize: Typography.fontSize.xs,
    color: Colors.primaryDark,
    marginTop: 2,
  },

  remainingText: {
    fontSize: Typography.fontSize.sm,
    fontWeight: Typography.fontWeight.semibold,
    color: Colors.text.secondary,
    marginTop: Spacing.xs,
  },

  remainingTextWarning: {
    color: Colors.warning,
  },

  streakText: {
    fontSize: Typography.fontSize.xs,
    color: Colors.text.tertiary,
    marginTop: Spacing.xs,
  },

  warningContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.warning + '20',
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.sm,
    gap: Spacing.xs,
  },

  warningText: {
    fontSize: Typography.fontSize.xs,
    fontWeight: Typography.fontWeight.bold,
    color: Colors.warning,
  },

  countdownCircle: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },

  countdownProgress: {
    position: 'absolute',
    top: 4,
    left: 4,
  },

  countdownTextContainer: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },

  countdownText: {
    fontSize: Typography.fontSize.md,
    fontWeight: Typography.fontWeight.bold,
    color: Colors.primary,
  },

  progressBarContainer: {
    height: 4,
    backgroundColor: Colors.ui.divider,
    borderRadius: 2,
    marginTop: Spacing.md,
    overflow: 'hidden',
  },

  progressBar: {
    height: '100%',
    borderRadius: 2,
    transition: 'width 0.3s ease',
  },
});

export default StreakFreezeActiveIndicator;