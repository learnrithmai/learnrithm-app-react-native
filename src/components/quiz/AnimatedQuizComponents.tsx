/**
 * Animated Quiz Components
 *
 * Reusable animated components for quiz interactions including:
 * - Animated buttons with micro-interactions
 * - Loading states with smooth animations
 * - Answer selection animations
 * - Progress indicators
 * - Feedback overlays
 */

import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Animated,
  Dimensions,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import {
  Colors,
  Typography,
  Spacing,
  BorderRadius,
  Shadows,
} from '@/styles/theme';
import {
  buttonPressWithHaptic,
  shake,
  celebrateCorrect,
  pulse,
  loadingPulse,
  createAnimationValues,
} from '@/utils/animations/quizAnimations';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

// ============================================================================
// ANIMATED BUTTON COMPONENT
// ============================================================================

interface AnimatedButtonProps {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'success' | 'error' | 'warning';
  size?: 'small' | 'medium' | 'large';
  disabled?: boolean;
  loading?: boolean;
  icon?: string;
  hapticFeedback?: boolean;
  hapticStyle?: 'light' | 'medium' | 'heavy' | 'success' | 'warning' | 'error';
  style?: any;
  testID?: string;
}

export const AnimatedButton: React.FC<AnimatedButtonProps> = ({
  title,
  onPress,
  variant = 'primary',
  size = 'medium',
  disabled = false,
  loading = false,
  icon,
  hapticFeedback = true,
  hapticStyle = 'light',
  style,
  testID = 'animated-button',
}) => {
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const opacityAnim = useRef(new Animated.Value(1)).current;

  const handlePress = () => {
    if (disabled || loading) return;

    if (hapticFeedback) {
      buttonPressWithHaptic(scaleAnim, onPress, hapticStyle);
    } else {
      onPress();
    }
  };

  useEffect(() => {
    let animation: Animated.CompositeAnimation | null = null;

    if (disabled) {
      animation = Animated.timing(opacityAnim, {
        toValue: 0.5,
        duration: 200,
        useNativeDriver: true,
      });
    } else {
      animation = Animated.timing(opacityAnim, {
        toValue: 1,
        duration: 200,
        useNativeDriver: true,
      });
    }

    animation?.start();

    return () => {
      animation?.stop();
    };
  }, [disabled, opacityAnim]);

  const sizeStyles = {
    small: { paddingVertical: Spacing.sm, paddingHorizontal: Spacing.md, minHeight: 36 },
    medium: { paddingVertical: Spacing.md, paddingHorizontal: Spacing.lg, minHeight: 48 },
    large: { paddingVertical: Spacing.lg, paddingHorizontal: Spacing.xl, minHeight: 56 },
  };

  const variantStyles = {
    primary: { backgroundColor: Colors.primary },
    secondary: { backgroundColor: Colors.secondary },
    success: { backgroundColor: Colors.success },
    error: { backgroundColor: Colors.error },
    warning: { backgroundColor: Colors.warning },
  };

  const textColor = {
    primary: Colors.textLight,
    secondary: Colors.textLight,
    success: Colors.textLight,
    error: Colors.textLight,
    warning: Colors.textLight,
  };

  return (
    <Animated.View
      style={[
        {
          transform: [{ scale: scaleAnim }],
          opacity: opacityAnim,
        },
      ]}
    >
      <TouchableOpacity
        testID={testID}
        onPress={handlePress}
        disabled={disabled || loading}
        activeOpacity={0.8}
        style={[
          styles.buttonContainer,
          sizeStyles[size],
          variantStyles[variant],
          disabled && styles.disabledButton,
          style,
        ]}
      >
        {loading ? (
          <AnimatedLoadingSpinner size="small" color={textColor[variant]} />
        ) : (
          <View style={styles.buttonContent}>
            {icon && (
              <Ionicons
                name={icon as any}
                size={size === 'small' ? 16 : size === 'large' ? 24 : 20}
                color={textColor[variant]}
                style={styles.buttonIcon}
              />
            )}
            <Text
              style={[
                styles.buttonText,
                size === 'small' && styles.buttonTextSmall,
                size === 'large' && styles.buttonTextLarge,
                { color: textColor[variant] },
              ]}
            >
              {title}
            </Text>
          </View>
        )}
      </TouchableOpacity>
    </Animated.View>
  );
};

// ============================================================================
// ANIMATED ANSWER OPTION COMPONENT
// ============================================================================

interface AnimatedAnswerOptionProps {
  option: string;
  index: number;
  isSelected: boolean;
  isCorrect?: boolean;
  isIncorrect?: boolean;
  showResult?: boolean;
  onPress: () => void;
  disabled?: boolean;
  delay?: number;
  alphabet?: string;
}

export const AnimatedAnswerOption: React.FC<AnimatedAnswerOptionProps> = ({
  option,
  index,
  isSelected,
  isCorrect = false,
  isIncorrect = false,
  showResult = false,
  onPress,
  disabled = false,
  delay = 0,
  alphabet,
}) => {
  const scaleAnim = useRef(new Animated.Value(0.95)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(20)).current;
  const shakeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    let delayAnimation: Animated.CompositeAnimation | null = null;
    let mainAnimation: Animated.CompositeAnimation | null = null;

    delayAnimation = Animated.delay(delay);
    delayAnimation.start(() => {
      mainAnimation = Animated.parallel([
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 300,
          useNativeDriver: true,
        }),
        Animated.spring(scaleAnim, {
          toValue: 1,
          friction: 8,
          tension: 40,
          useNativeDriver: true,
        }),
        Animated.timing(slideAnim, {
          toValue: 0,
          duration: 300,
          useNativeDriver: true,
        }),
      ]);
      mainAnimation.start();
    });

    return () => {
      delayAnimation?.stop();
      mainAnimation?.stop();
    };
  }, [delay, fadeAnim, scaleAnim, slideAnim]);

  useEffect(() => {
    let shakeAnimation: Animated.CompositeAnimation | null = null;

    if (isIncorrect && showResult) {
      shakeAnimation = shake(shakeAnim);
      shakeAnimation.start();
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } else if (isCorrect && showResult) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }

    return () => {
      shakeAnimation?.stop();
    };
  }, [isIncorrect, isCorrect, showResult, shakeAnim]);

  const handlePress = () => {
    if (disabled) return;

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    const pressAnimation = Animated.sequence([
      Animated.timing(scaleAnim, {
        toValue: 0.95,
        duration: 100,
        useNativeDriver: true,
      }),
      Animated.timing(scaleAnim, {
        toValue: 1,
        duration: 100,
        useNativeDriver: true,
      }),
    ]);

    pressAnimation.start();

    onPress();
  };

  const getVariantStyle = () => {
    if (showResult) {
      if (isCorrect) return styles.correctOption;
      if (isIncorrect) return styles.incorrectOption;
    }
    if (isSelected) return styles.selectedOption;
    return styles.defaultOption;
  };

  const getVariantBorderColor = () => {
    if (showResult) {
      if (isCorrect) return Colors.success;
      if (isIncorrect) return Colors.error;
    }
    if (isSelected) return Colors.primary;
    return Colors.border;
  };

  const getIcon = () => {
    if (showResult) {
      if (isCorrect) return 'checkmark-circle';
      if (isIncorrect) return 'close-circle';
    }
    if (isSelected) return 'checkmark-circle';
    return null;
  };

  const getIconColor = () => {
    if (showResult) {
      if (isCorrect) return Colors.success;
      if (isIncorrect) return Colors.error;
    }
    return Colors.primary;
  };

  return (
    <Animated.View
      style={[
        styles.answerOptionContainer,
        {
          opacity: fadeAnim,
          transform: [
            { scale: scaleAnim },
            { translateX: slideAnim },
            { translateX: shakeAnim },
          ],
        },
      ]}
    >
      <TouchableOpacity
        onPress={handlePress}
        disabled={disabled}
        activeOpacity={0.7}
        style={[
          styles.answerOption,
          getVariantStyle(),
          { borderColor: getVariantBorderColor() },
        ]}
      >
        <View style={styles.answerOptionContent}>
          <View style={styles.answerOptionIndex}>
            <Text style={styles.answerOptionIndexText}>
              {alphabet || String.fromCharCode(65 + index)}
            </Text>
          </View>
          <Text style={styles.answerOptionText}>{option}</Text>
          {getIcon() && (
            <Ionicons
              name={getIcon() as any}
              size={24}
              color={getIconColor()}
              style={styles.answerOptionIcon}
            />
          )}
        </View>
      </TouchableOpacity>
    </Animated.View>
  );
};

// ============================================================================
// ANIMATED PROGRESS BAR COMPONENT
// ============================================================================

interface AnimatedProgressBarProps {
  progress: number; // 0-100
  height?: number;
  backgroundColor?: string;
  fillColor?: string;
  showPercentage?: boolean;
  animated?: boolean;
  duration?: number;
}

export const AnimatedProgressBar: React.FC<AnimatedProgressBarProps> = ({
  progress,
  height = 8,
  backgroundColor = Colors.border,
  fillColor = Colors.primary,
  showPercentage = false,
  animated = true,
  duration = 500,
}) => {
  const progressAnim = useRef(new Animated.Value(0)).current;
  const percentageAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    let animation: Animated.CompositeAnimation | null = null;

    if (animated) {
      animation = Animated.parallel([
        Animated.timing(progressAnim, {
          toValue: progress,
          duration,
          useNativeDriver: false,
        }),
        Animated.timing(percentageAnim, {
          toValue: progress,
          duration,
          useNativeDriver: true,
        }),
      ]);
      animation.start();
    } else {
      progressAnim.setValue(progress);
      percentageAnim.setValue(progress);
    }

    return () => {
      animation?.stop();
    };
  }, [progress, animated, duration, progressAnim, percentageAnim]);

  const percentageText = percentageAnim.interpolate({
    inputRange: [0, 100],
    outputRange: ['0%', '100%'],
  });

  return (
    <View style={styles.progressBarContainer}>
      <View
        style={[
          styles.progressBarBackground,
          { height, backgroundColor },
        ]}
      >
        <Animated.View
          style={[
            styles.progressBarFill,
            {
              width: progressAnim.interpolate({
                inputRange: [0, 100],
                outputRange: ['0%', '100%'],
              }),
              backgroundColor: fillColor,
              height,
            },
          ]}
        />
      </View>
      {showPercentage && (
        <Animated.Text style={styles.progressBarText}>
          {percentageText}
        </Animated.Text>
      )}
    </View>
  );
};

// ============================================================================
// ANIMATED LOADING SPINNER COMPONENT
// ============================================================================

interface AnimatedLoadingSpinnerProps {
  size?: 'small' | 'medium' | 'large';
  color?: string;
  style?: any;
}

export const AnimatedLoadingSpinner: React.FC<AnimatedLoadingSpinnerProps> = ({
  size = 'medium',
  color = Colors.primary,
  style,
}) => {
  const rotateAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const rotateLoop = Animated.loop(
      Animated.timing(rotateAnim, {
        toValue: 1,
        duration: 1500,
        useNativeDriver: true,
      })
    );
    rotateLoop.start();

    const pulseLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(scaleAnim, {
          toValue: 1.1,
          duration: 750,
          useNativeDriver: true,
        }),
        Animated.timing(scaleAnim, {
          toValue: 1,
          duration: 750,
          useNativeDriver: true,
        }),
      ])
    );
    pulseLoop.start();

    return () => {
      rotateLoop.stop();
      pulseLoop.stop();
    };
  }, [rotateAnim, scaleAnim]);

  const sizeValue = size === 'small' ? 24 : size === 'large' ? 48 : 36;

  const rotate = rotateAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  return (
    <Animated.View
      style={[
        styles.spinnerContainer,
        {
          width: sizeValue * 2,
          height: sizeValue * 2,
          transform: [{ rotate }, { scale: scaleAnim }],
        },
        style,
      ]}
    >
      <View
        style={[
          styles.spinner,
          {
            width: sizeValue,
            height: sizeValue,
            borderTopColor: color,
            borderRightColor: color,
            borderBottomColor: `${color}33`,
            borderLeftColor: `${color}33`,
          },
        ]}
      />
    </Animated.View>
  );
};

// ============================================================================
// ANIMATED LOADING STATE COMPONENT
// ============================================================================

interface AnimatedLoadingStateProps {
  message?: string;
  progress?: number;
  showProgress?: boolean;
  variant?: 'default' | 'generating' | 'analyzing';
}

export const AnimatedLoadingState: React.FC<AnimatedLoadingStateProps> = ({
  message = 'Loading...',
  progress = 0,
  showProgress = false,
  variant = 'default',
}) => {
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(0.8)).current;

  useEffect(() => {
    const animation = Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 400,
        useNativeDriver: true,
      }),
      Animated.spring(scaleAnim, {
        toValue: 1,
        friction: 8,
        tension: 40,
        useNativeDriver: true,
      }),
    ]);
    animation.start();

    return () => {
      animation.stop();
    };
  }, [fadeAnim, scaleAnim]);

  const getIcon = () => {
    switch (variant) {
      case 'generating':
        return 'sparkles';
      case 'analyzing':
        return 'analytics';
      default:
        return 'hourglass';
    }
  };

  return (
    <Animated.View
      style={[
        styles.loadingStateContainer,
        {
          opacity: fadeAnim,
          transform: [{ scale: scaleAnim }],
        },
      ]}
    >
      <AnimatedLoadingSpinner size="large" />
      <Text style={styles.loadingStateMessage}>{message}</Text>
      {showProgress && (
        <View style={styles.loadingStateProgress}>
          <AnimatedProgressBar progress={progress} showPercentage />
        </View>
      )}
      <View style={styles.loadingStateIcon}>
        <Ionicons name={getIcon() as any} size={32} color={Colors.primary} />
      </View>
    </Animated.View>
  );
};

// ============================================================================
// ANIMATED FEEDBACK OVERLAY COMPONENT
// ============================================================================

interface AnimatedFeedbackOverlayProps {
  visible: boolean;
  isCorrect: boolean;
  message: string;
  onDismiss: () => void;
  autoDismiss?: boolean;
  duration?: number;
}

export const AnimatedFeedbackOverlay: React.FC<AnimatedFeedbackOverlayProps> = ({
  visible,
  isCorrect,
  message,
  onDismiss,
  autoDismiss = true,
  duration = 2000,
}) => {
  const opacityAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(0.8)).current;

  useEffect(() => {
    let animation: Animated.CompositeAnimation | null = null;
    let timer: NodeJS.Timeout | null = null;

    if (visible) {
      animation = Animated.parallel([
        Animated.timing(opacityAnim, {
          toValue: 1,
          duration: 200,
          useNativeDriver: true,
        }),
        Animated.spring(scaleAnim, {
          toValue: 1,
          friction: 8,
          tension: 40,
          useNativeDriver: true,
        }),
      ]);
      animation.start();

      if (autoDismiss) {
        timer = setTimeout(() => {
          handleDismiss();
        }, duration);
      }
    } else {
      handleDismiss();
    }

    return () => {
      animation?.stop();
      if (timer) clearTimeout(timer);
    };
  }, [visible, duration, autoDismiss, opacityAnim, scaleAnim]);

  const handleDismiss = () => {
    Animated.parallel([
      Animated.timing(opacityAnim, {
        toValue: 0,
        duration: 200,
        useNativeDriver: true,
      }),
      Animated.timing(scaleAnim, {
        toValue: 0.8,
        duration: 200,
        useNativeDriver: true,
      }),
    ]).start(() => {
      onDismiss();
    });
  };

  if (!visible) return null;

  return (
    <Animated.View
      style={[
        styles.feedbackOverlay,
        {
          opacity: opacityAnim,
          transform: [{ scale: scaleAnim }],
          backgroundColor: isCorrect ? `${Colors.success}99` : `${Colors.error}99`,
        },
      ]}
    >
      <View style={styles.feedbackContent}>
        <Ionicons
          name={isCorrect ? 'checkmark-circle' : 'close-circle'}
          size={48}
          color={isCorrect ? Colors.success : Colors.error}
        />
        <Text style={styles.feedbackMessage}>{message}</Text>
      </View>
    </Animated.View>
  );
};

// ============================================================================
// STYLES
// ============================================================================

const styles = StyleSheet.create({
  buttonContainer: {
    borderRadius: BorderRadius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    ...Shadows.md,
  },
  buttonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonText: {
    fontSize: Typography.fontSize.md,
    fontWeight: Typography.fontWeight.semibold,
    textAlign: 'center',
  },
  buttonTextSmall: {
    fontSize: Typography.fontSize.sm,
  },
  buttonTextLarge: {
    fontSize: Typography.fontSize.lg,
  },
  buttonIcon: {
    marginRight: Spacing.sm,
  },
  disabledButton: {
    opacity: 0.5,
  },

  answerOptionContainer: {
    marginBottom: Spacing.sm,
  },
  answerOption: {
    backgroundColor: Colors.surface,
    borderWidth: 2,
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    ...Shadows.sm,
  },
  defaultOption: {
    backgroundColor: Colors.surface,
  },
  selectedOption: {
    backgroundColor: `${Colors.primary}11`,
  },
  correctOption: {
    backgroundColor: `${Colors.success}11`,
  },
  incorrectOption: {
    backgroundColor: `${Colors.error}11`,
  },
  answerOptionContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  answerOptionIndex: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.md,
  },
  answerOptionIndexText: {
    color: Colors.textLight,
    fontSize: Typography.fontSize.sm,
    fontWeight: Typography.fontWeight.bold,
  },
  answerOptionText: {
    flex: 1,
    fontSize: Typography.fontSize.md,
    color: Colors.text,
    fontWeight: Typography.fontWeight.medium,
  },
  answerOptionIcon: {
    marginLeft: Spacing.sm,
  },

  progressBarContainer: {
    width: '100%',
  },
  progressBarBackground: {
    width: '100%',
    borderRadius: BorderRadius.pill,
    overflow: 'hidden',
  },
  progressBarFill: {
    borderRadius: BorderRadius.pill,
  },
  progressBarText: {
    fontSize: Typography.fontSize.sm,
    color: Colors.textSecondary,
    marginTop: Spacing.xs,
    textAlign: 'center',
  },

  spinnerContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  spinner: {
    borderRadius: 999,
    borderWidth: 3,
  },

  loadingStateContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.xl,
  },
  loadingStateMessage: {
    fontSize: Typography.fontSize.lg,
    color: Colors.text,
    marginTop: Spacing.lg,
    textAlign: 'center',
  },
  loadingStateProgress: {
    width: '100%',
    marginTop: Spacing.lg,
  },
  loadingStateIcon: {
    marginTop: Spacing.lg,
  },

  feedbackOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1000,
  },
  feedbackContent: {
    backgroundColor: Colors.surface,
    padding: Spacing.xl,
    borderRadius: BorderRadius.lg,
    alignItems: 'center',
    ...Shadows.lg,
    minWidth: SCREEN_WIDTH * 0.7,
  },
  feedbackMessage: {
    fontSize: Typography.fontSize.lg,
    color: Colors.text,
    marginTop: Spacing.md,
    textAlign: 'center',
    fontWeight: Typography.fontWeight.semibold,
  },
});