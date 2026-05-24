import React, { Component, ErrorInfo, ReactNode } from 'react';
import { View, Text, StyleSheet, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Spacing, Typography, BorderRadius } from '@/styles/theme';
import * as Haptics from 'expo-haptics';

const ERROR_ICON_SIZE = 24;
const ERROR_CONTAINER_ALPHA = '20';

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  errorMessage?: string;
}

export class MarkdownMathErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      errorMessage: error.message
    };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('MarkdownMathRenderer error:', error, errorInfo);
    // Check if it's a native module error
    if (error.message?.includes('TurboModuleRegistry') || error.message?.includes('could not be found')) {
      console.warn('Native module error detected - this is expected if CocoaPods is not installed');
    } else {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        this.props.fallback || (
          <View style={styles.errorContainer}>
            <Ionicons name="alert-circle" size={ERROR_ICON_SIZE} color={Colors.warning} />
            <Text style={styles.errorTitle}>Content Formatting Error</Text>
            <Text style={styles.errorText}>
              Content formatting unavailable. Showing plain text.
            </Text>
            <Text style={styles.errorDetail}>
              Error: {this.state.errorMessage}
            </Text>
          </View>
        )
      );
    }
    return this.props.children;
  }
}

const styles = StyleSheet.create({
  errorContainer: {
    backgroundColor: Colors.warning + ERROR_CONTAINER_ALPHA,
    borderLeftWidth: 4,
    borderLeftColor: Colors.warning,
    padding: Spacing.md,
    marginVertical: Spacing.md,
    borderRadius: BorderRadius.sm,
  },
  errorTitle: {
    ...Typography.display,
    fontSize: Typography.display.fontSize.subtitle,
    color: Colors.warning,
    fontWeight: '700',
    marginTop: Spacing.sm,
  },
  errorText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    color: Colors.text.primary,
    marginTop: Spacing.sm,
  },
  errorDetail: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    color: Colors.text.secondary,
    marginTop: Spacing.xs,
    fontFamily: 'monospace',
  },
});