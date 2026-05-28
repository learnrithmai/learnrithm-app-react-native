/**
 * Onboarding Selection Card Component
 *
 * Reusable tappable card for onboarding options with selection state,
 * animations, and optional sublabel/emoji display.
 */

import React, { useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withSequence,
} from 'react-native-reanimated';
import { Colors, Spacing, BorderRadius } from '@/styles/theme';
import * as Haptics from 'expo-haptics';

interface OnboardingCardProps {
  id: string;
  emoji?: string;
  label: string;
  sublabel?: string;
  selected: boolean;
  onPress: (id: string) => void;
  style?: any;
  disabled?: boolean;
}

export const OnboardingCard: React.FC<OnboardingCardProps> = ({
  id,
  emoji,
  label,
  sublabel,
  selected,
  onPress,
  style,
  disabled = false,
}) => {
  const scaleValue = useSharedValue(1);
  const backgroundColor = useSharedValue(Colors.background.secondary);

  useEffect(() => {
    if (selected) {
      // Animate selection
      scaleValue.value = withSequence(
        withSpring(0.95, { damping: 15, stiffness: 200 }),
        withSpring(1, { damping: 15, stiffness: 200 })
      );
      backgroundColor.value = withSpring(Colors.primaryLight, {
        damping: 15,
        stiffness: 150,
      });

      // Provide haptic feedback
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    } else {
      // Reset to unselected
      scaleValue.value = withSpring(1, { damping: 15, stiffness: 200 });
      backgroundColor.value = withSpring(Colors.background.secondary, {
        damping: 15,
        stiffness: 150,
      });
    }
  }, [selected]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scaleValue.value }],
    backgroundColor: backgroundColor.value,
  }));

  const handlePress = () => {
    if (!disabled) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      onPress(id);
    }
  };

  return (
    <Animated.View
      style={[
        styles.card,
        animatedStyle,
        selected && styles.selectedCard,
        disabled && styles.disabledCard,
        style,
      ]}
    >
      <TouchableOpacity
        onPress={handlePress}
        activeOpacity={0.8}
        disabled={disabled}
        style={styles.touchable}
        accessibilityLabel={label}
        accessibilityRole="button"
        accessibilityState={{ selected, disabled }}
      >
        <View style={styles.content}>
          {emoji && <Text style={styles.emoji}>{emoji}</Text>}
          <View style={styles.textContainer}>
            <Text
              style={[
                styles.label,
                selected && styles.selectedLabel,
                disabled && styles.disabledLabel,
              ]}
            >
              {label}
            </Text>
            {sublabel && (
              <Text
                style={[
                  styles.sublabel,
                  selected && styles.selectedSublabel,
                  disabled && styles.disabledSublabel,
                ]}
              >
                {sublabel}
              </Text>
            )}
          </View>
          {selected && (
            <View style={styles.checkmarkContainer}>
              <Text style={styles.checkmark}>✓</Text>
            </View>
          )}
        </View>
      </TouchableOpacity>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.lg,
    borderWidth: 2,
    borderColor: Colors.ui.border,
    minHeight: 72,
    overflow: 'hidden',
  },
  selectedCard: {
    borderColor: Colors.primary,
  },
  disabledCard: {
    opacity: 0.5,
  },
  touchable: {
    flex: 1,
    padding: Spacing.md,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  emoji: {
    fontSize: 24,
  },
  textContainer: {
    flex: 1,
  },
  label: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 16,
    fontWeight: '600',
    color: Colors.text.primary,
    marginBottom: Spacing.xs,
  },
  selectedLabel: {
    color: Colors.primary,
  },
  disabledLabel: {
    color: Colors.text.tertiary,
  },
  sublabel: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    color: Colors.text.secondary,
  },
  selectedSublabel: {
    color: Colors.primaryDark,
  },
  disabledSublabel: {
    color: Colors.text.tertiary,
  },
  checkmarkContainer: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkmark: {
    color: Colors.background.secondary,
    fontSize: 16,
    fontWeight: '700',
  },
});