/**
 * Input Validation Component
 *
 * Provides real-time validation feedback for form inputs:
 * - Error messages display
 * - Warning messages display
 * - Success indicators
 * - Accessible error announcements
 */

import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ViewStyle,
  TextStyle,
  AccessibilityInfo,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Typography, Spacing } from '@/styles/theme';

export interface ValidationFeedbackProps {
  isValid?: boolean;
  error?: string | null;
  warning?: string;
  showIcon?: boolean;
  style?: ViewStyle;
  testID?: string;
}

/**
 * Validation feedback component for form inputs
 */
export const ValidationFeedback: React.FC<ValidationFeedbackProps> = ({
  isValid,
  error,
  warning,
  showIcon = true,
  style,
  testID,
}) => {
  // Announce errors to screen readers
  React.useEffect(() => {
    if (error) {
      AccessibilityInfo.announceForAccessibility(`Error: ${error}`);
    } else if (warning) {
      AccessibilityInfo.announceForAccessibility(`Warning: ${warning}`);
    }
  }, [error, warning]);

  if (!error && !warning && isValid !== false) {
    return null;
  }

  return (
    <View
      style={[
        styles.feedbackContainer,
        error && styles.errorContainer,
        warning && styles.warningContainer,
        isValid && styles.successContainer,
        style,
      ]}
      testID={testID}
      accessible={true}
      accessibilityRole="alert"
      accessibilityLabel={error || warning || 'Valid input'}
    >
      {showIcon && (
        <Ionicons
          name={error ? 'close-circle' : warning ? 'warning' : 'checkmark-circle'}
          size={16}
          color={error ? Colors.error : warning ? Colors.warning : Colors.success}
          style={styles.icon}
        />
      )}
      <Text
        style={[
          styles.feedbackText,
          error && styles.errorText,
          warning && styles.warningText,
          isValid && styles.successText,
        ]}
        numberOfLines={2}
      >
        {error || warning || 'Looks good!'}
      </Text>
    </View>
  );
};

export interface ValidationIconProps {
  isValid?: boolean;
  error?: string | null;
  warning?: string;
  size?: number;
  style?: ViewStyle;
}

/**
 * Compact validation icon for inline display
 */
export const ValidationIcon: React.FC<ValidationIconProps> = ({
  isValid,
  error,
  warning,
  size = 20,
  style,
}) => {
  if (!error && !warning && !isValid) {
    return null;
  }

  const iconName = error ? 'close-circle' : warning ? 'warning' : 'checkmark-circle';
  const iconColor = error ? Colors.error : warning ? Colors.warning : Colors.success;

  return (
    <Ionicons
      name={iconName}
      size={size}
      color={iconColor}
      style={style}
      accessible={true}
      accessibilityLabel={error || warning || 'Valid input'}
    />
  );
};

export interface InputWrapperProps {
  children: React.ReactNode;
  isValid?: boolean;
  error?: string | null;
  warning?: string;
  isFocused?: boolean;
  style?: ViewStyle;
  contentStyle?: ViewStyle;
}

/**
 * Input wrapper with validation border styling
 */
export const InputWrapper: React.FC<InputWrapperProps> = ({
  children,
  isValid,
  error,
  warning,
  isFocused,
  style,
  contentStyle,
}) => {
  const getBorderColor = () => {
    if (error) return Colors.error;
    if (warning) return Colors.warning;
    if (isValid) return Colors.success;
    if (isFocused) return Colors.primary;
    return Colors.border;
  };

  return (
    <View
      style={[
        styles.inputWrapper,
        { borderColor: getBorderColor() },
        style,
      ]}
    >
      {children}
    </View>
  );
};

const styles = StyleSheet.create({
  feedbackContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: Spacing.xs,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: 8,
    gap: Spacing.xs,
  },

  errorContainer: {
    backgroundColor: `${Colors.error}10`,
    borderLeftWidth: 3,
    borderLeftColor: Colors.error,
  },

  warningContainer: {
    backgroundColor: `${Colors.warning}10`,
    borderLeftWidth: 3,
    borderLeftColor: Colors.warning,
  },

  successContainer: {
    backgroundColor: `${Colors.success}10`,
    borderLeftWidth: 3,
    borderLeftColor: Colors.success,
  },

  icon: {
    marginTop: 2,
  },

  feedbackText: {
    flex: 1,
    fontSize: Typography.sizes.sm,
    lineHeight: Typography.sizes.sm * 1.4,
  },

  errorText: {
    color: Colors.error,
    fontWeight: Typography.weights.medium,
  },

  warningText: {
    color: Colors.warning,
    fontWeight: Typography.weights.medium,
  },

  successText: {
    color: Colors.success,
    fontWeight: Typography.weights.medium,
  },

  inputWrapper: {
    borderWidth: 2,
    borderRadius: 12,
    overflow: 'hidden',
  },
});

export default ValidationFeedback;
