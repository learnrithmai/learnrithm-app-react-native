/**
 * Practice Mode Toggle Component
 *
 * Allows users to toggle between practice mode and regular quiz mode
 * with clear visual indicators and accessibility features
 */

import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ViewStyle,
  TextStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  Colors,
  Typography,
  Spacing,
  BorderRadius,
  Shadows,
} from '@/styles/theme';

interface PracticeModeToggleProps {
  /** Whether practice mode is enabled */
  isEnabled: boolean;
  /** Callback when toggle is pressed */
  onToggle: (enabled: boolean) => void;
  /** Optional custom container style */
  containerStyle?: ViewStyle;
  /** Optional custom label style */
  labelStyle?: TextStyle;
  /** Whether to show explanatory text */
  showDescription?: boolean;
  /** Size variant */
  size?: 'small' | 'medium' | 'large';
  /** Test ID for testing */
  testID?: string;
}

export const PracticeModeToggle: React.FC<PracticeModeToggleProps> = ({
  isEnabled,
  onToggle,
  containerStyle,
  labelStyle,
  showDescription = true,
  size = 'medium',
  testID,
}) => {
  const sizeStyles = {
    small: {
      switchWidth: 44,
      switchHeight: 24,
      thumbSize: 20,
      fontSize: 14,
    },
    medium: {
      switchWidth: 51,
      switchHeight: 28,
      thumbSize: 24,
      fontSize: 16,
    },
    large: {
      switchWidth: 60,
      switchHeight: 32,
      thumbSize: 28,
      fontSize: 18,
    },
  };

  const dimensions = sizeStyles[size];

  const handleToggle = () => {
    onToggle(!isEnabled);
  };

  const accessibilityLabel = isEnabled
    ? 'Practice mode enabled. Tap to disable.'
    : 'Practice mode disabled. Tap to enable.';

  const accessibilityHint = showDescription
    ? 'Practice mode allows you to practice without scores or time limits'
    : undefined;

  return (
    <View style={[styles.container, containerStyle]} testID={testID}>
      <View style={styles.content}>
        <View style={styles.textContainer}>
          <Text
            style={[
              styles.label,
              { fontSize: dimensions.fontSize },
              labelStyle,
            ]}
            accessibilityRole="text"
          >
            Practice Mode
          </Text>
          {showDescription && (
            <Text style={styles.description} accessibilityRole="text">
              {isEnabled
                ? 'No scores, no time limits'
                : 'Turn on to practice without pressure'}
            </Text>
          )}
        </View>

        <TouchableOpacity
          onPress={handleToggle}
          style={[
            styles.switch,
            {
              width: dimensions.switchWidth,
              height: dimensions.switchHeight,
              backgroundColor: isEnabled
                ? Colors.success.green
                : Colors.neutral.gray300,
            },
          ]}
          accessibilityRole="switch"
          accessibilityState={{ checked: isEnabled }}
          accessibilityLabel={accessibilityLabel}
          accessibilityHint={accessibilityHint}
          activeOpacity={0.7}
        >
          <View
            style={[
              styles.thumb,
              {
                width: dimensions.thumbSize,
                height: dimensions.thumbSize,
                transform: [
                  { translateX: isEnabled ? dimensions.switchWidth - dimensions.thumbSize - 4 : 4 },
                ],
              },
            ]}
          />
        </TouchableOpacity>
      </View>

      {isEnabled && (
        <View style={styles.features}>
          <FeatureItem icon="checkmark-circle" text="Untimed" />
          <FeatureItem icon="checkmark-circle" text="No scoring" />
          <FeatureItem icon="checkmark-circle" text="Instant feedback" />
        </View>
      )}
    </View>
  );
};

interface FeatureItemProps {
  icon: keyof typeof Ionicons.glyphMap;
  text: string;
}

const FeatureItem: React.FC<FeatureItemProps> = ({ icon, text }) => (
  <View style={styles.featureItem}>
    <Ionicons
      name={icon}
      size={14}
      color={Colors.success.green}
      style={styles.featureIcon}
    />
    <Text style={styles.featureText}>{text}</Text>
  </View>
);

const styles = StyleSheet.create({
  container: {
    backgroundColor: Colors.neutral.white,
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
    ...Shadows.sm,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  textContainer: {
    flex: 1,
    marginRight: Spacing.md,
  },
  label: {
    fontFamily: Typography.fontFamily.semibold,
    color: Colors.text.primary,
    marginBottom: Spacing.xs,
  },
  description: {
    fontFamily: Typography.fontFamily.regular,
    fontSize: 12,
    color: Colors.text.secondary,
    lineHeight: 16,
  },
  switch: {
    borderRadius: 999,
    padding: 2,
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  thumb: {
    backgroundColor: Colors.neutral.white,
    borderRadius: 999,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
    elevation: 2,
  },
  features: {
    flexDirection: 'row',
    marginTop: Spacing.sm,
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  featureItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.success.green10,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.sm,
  },
  featureIcon: {
    marginRight: 4,
  },
  featureText: {
    fontFamily: Typography.fontFamily.medium,
    fontSize: 12,
    color: Colors.success.green700,
  },
});

export default PracticeModeToggle;
