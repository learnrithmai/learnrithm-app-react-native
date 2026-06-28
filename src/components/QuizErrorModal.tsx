/**
 * Quiz Error Modal Component
 *
 * User-friendly error display for quiz operations with recovery options
 */

import React, { useState } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Dimensions,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Typography, Spacing, BorderRadius, Shadows } from '@/styles/theme';
import {
  QuizError,
  QuizErrorType,
  RecoveryAction,
  ErrorSeverity,
} from '@/utils/quizErrorHandler';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

interface QuizErrorModalProps {
  visible: boolean;
  error: QuizError | null;
  onRetry?: () => void;
  onNavigateBack?: () => void;
  onClearCache?: () => void;
  onDismiss?: () => void;
  onContactSupport?: () => void;
}

const QuizErrorModal: React.FC<QuizErrorModalProps> = ({
  visible,
  error,
  onRetry,
  onNavigateBack,
  onClearCache,
  onDismiss,
  onContactSupport,
}) => {
  const [isProcessing, setIsProcessing] = useState(false);

  if (!error) return null;

  const handleAction = async (action: RecoveryAction) => {
    setIsProcessing(true);

    try {
      switch (action) {
        case RecoveryAction.RETRY:
          if (onRetry) {
            await onRetry();
          }
          break;
        case RecoveryAction.NAVIGATE_BACK:
          if (onNavigateBack) {
            await onNavigateBack();
          }
          break;
        case RecoveryAction.CLEAR_CACHE:
          if (onClearCache) {
            await onClearCache();
          }
          break;
        case RecoveryAction.CONTACT_SUPPORT:
          if (onContactSupport) {
            await onContactSupport();
          }
          break;
        case RecoveryAction.REFRESH:
          if (onRetry) {
            await onRetry();
          }
          break;
        default:
          break;
      }
    } catch (err) {
      console.error('Error handling recovery action:', err);
    } finally {
      setIsProcessing(false);
    }
  };

  const getErrorIcon = () => {
    switch (error.severity) {
      case ErrorSeverity.LOW:
        return 'information-circle';
      case ErrorSeverity.MEDIUM:
        return 'warning';
      case ErrorSeverity.HIGH:
        return 'alert-circle';
      case ErrorSeverity.CRITICAL:
        return 'close-circle';
      default:
        return 'alert-circle';
    }
  };

  const getErrorColor = () => {
    switch (error.severity) {
      case ErrorSeverity.LOW:
        return Colors.text.secondary;
      case ErrorSeverity.MEDIUM:
        return '#F59E0B'; // Warning orange
      case ErrorSeverity.HIGH:
        return Colors.warning;
      case ErrorSeverity.CRITICAL:
        return '#DC2626'; // Critical red
      default:
        return Colors.warning;
    }
  };

  const getSeverityLabel = () => {
    switch (error.severity) {
      case ErrorSeverity.LOW:
        return 'Notice';
      case ErrorSeverity.MEDIUM:
        return 'Warning';
      case ErrorSeverity.HIGH:
        return 'Error';
      case ErrorSeverity.CRITICAL:
        return 'Critical';
      default:
        return 'Error';
    }
  };

  const renderActionButton = (action: RecoveryAction, index: number) => {
    const buttonConfig = {
      [RecoveryAction.RETRY]: {
        title: 'Try Again',
        icon: 'refresh',
        primary: true,
      },
      [RecoveryAction.REFRESH]: {
        title: 'Refresh',
        icon: 'refresh',
        primary: true,
      },
      [RecoveryAction.NAVIGATE_BACK]: {
        title: 'Go Back',
        icon: 'arrow-back',
        primary: false,
      },
      [RecoveryAction.CLEAR_CACHE]: {
        title: 'Clear Cache',
        icon: 'trash',
        primary: false,
      },
      [RecoveryAction.CONTACT_SUPPORT]: {
        title: 'Contact Support',
        icon: 'mail',
        primary: false,
      },
      [RecoveryAction.RESET_QUIZ]: {
        title: 'Reset Quiz',
        icon: 'refresh',
        primary: false,
      },
    }[action];

    if (!buttonConfig) return null;

    return (
      <TouchableOpacity
        key={index}
        style={[
          styles.actionButton,
          buttonConfig.primary ? styles.actionButtonPrimary : styles.actionButtonSecondary,
          isProcessing && styles.actionButtonDisabled,
        ]}
        onPress={() => handleAction(action)}
        disabled={isProcessing}
        activeOpacity={0.7}
      >
        {isProcessing ? (
          <ActivityIndicator color={buttonConfig.primary ? '#FFFFFF' : Colors.primary} />
        ) : (
          <>
            <Ionicons
              name={buttonConfig.icon as any}
              size={20}
              color={buttonConfig.primary ? '#FFFFFF' : Colors.primary}
            />
            <Text
              style={[
                styles.actionButtonText,
                buttonConfig.primary ? styles.actionButtonTextPrimary : styles.actionButtonTextSecondary,
              ]}
            >
              {buttonConfig.title}
            </Text>
          </>
        )}
      </TouchableOpacity>
    );
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onDismiss}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          {/* Header */}
          <View style={styles.header}>
            <View style={[styles.iconContainer, { backgroundColor: `${getErrorColor()}20` }]}>
              <Ionicons name={getErrorIcon() as any} size={48} color={getErrorColor()} />
            </View>
            <View style={styles.headerTextContainer}>
              <Text style={styles.severityLabel}>{getSeverityLabel()}</Text>
              <Text style={styles.errorTypeLabel}>
                {error.errorType.replace(/_/g, ' ').toLowerCase()}
              </Text>
            </View>
          </View>

          {/* Error Message */}
          <ScrollView style={styles.messageContainer}>
            <Text style={styles.userMessage}>{error.userMessage}</Text>

            {/* Technical Details (Optional - could be expandable) */}
            {error.severity === ErrorSeverity.CRITICAL && (
              <View style={styles.technicalDetails}>
                <Text style={styles.technicalDetailsLabel}>Technical Details:</Text>
                <Text style={styles.technicalDetailsText}>{error.message}</Text>
              </View>
            )}

            {/* Metadata for debugging */}
            {error.metadata && Object.keys(error.metadata).length > 0 && (
              <View style={styles.metadataContainer}>
                <Text style={styles.metadataLabel}>Additional Information:</Text>
                {Object.entries(error.metadata).map(([key, value]) => (
                  <View key={key} style={styles.metadataItem}>
                    <Text style={styles.metadataKey}>{key}:</Text>
                    <Text style={styles.metadataValue}>
                      {typeof value === 'object' ? JSON.stringify(value, null, 2) : String(value)}
                    </Text>
                  </View>
                ))}
              </View>
            )}
          </ScrollView>

          {/* Action Buttons */}
          <View style={styles.actionsContainer}>
            {error.recoveryActions.map((action, index) =>
              renderActionButton(action, index)
            )}
          </View>

          {/* Dismiss Button */}
          {onDismiss && (
            <TouchableOpacity
              style={styles.dismissButton}
              onPress={onDismiss}
              activeOpacity={0.7}
              disabled={isProcessing}
            >
              <Text style={styles.dismissButtonText}>Close</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.lg,
  },
  modalContent: {
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.xl,
    width: '100%',
    maxWidth: 500,
    maxHeight: '80%',
    ...Shadows.large,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: Colors.ui.border,
  },
  iconContainer: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.md,
  },
  headerTextContainer: {
    flex: 1,
  },
  severityLabel: {
    ...Typography.display,
    fontSize: Typography.display.fontSize.title,
    fontWeight: '700',
    color: Colors.text.primary,
    marginBottom: 4,
  },
  errorTypeLabel: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    color: Colors.text.secondary,
    textTransform: 'capitalize',
  },
  messageContainer: {
    padding: Spacing.lg,
    flex: 1,
  },
  userMessage: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    color: Colors.text.primary,
    lineHeight: Typography.body.fontSize.regular * 1.5,
    marginBottom: Spacing.md,
  },
  technicalDetails: {
    backgroundColor: Colors.ui.background,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    marginTop: Spacing.md,
  },
  technicalDetailsLabel: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    fontWeight: '600',
    color: Colors.text.secondary,
    marginBottom: Spacing.xs,
  },
  technicalDetailsText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    color: Colors.text.secondary,
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'Courier New',
  },
  metadataContainer: {
    backgroundColor: Colors.ui.background,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    marginTop: Spacing.md,
  },
  metadataLabel: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    fontWeight: '600',
    color: Colors.text.secondary,
    marginBottom: Spacing.sm,
  },
  metadataItem: {
    flexDirection: 'row',
    marginBottom: Spacing.xs,
  },
  metadataKey: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    fontWeight: '600',
    color: Colors.text.secondary,
    marginRight: Spacing.xs,
  },
  metadataValue: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    color: Colors.text.secondary,
    flex: 1,
  },
  actionsContainer: {
    flexDirection: 'row',
    padding: Spacing.lg,
    gap: Spacing.md,
    flexWrap: 'wrap',
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: BorderRadius.md,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.lg,
    minWidth: 120,
    ...Shadows.medium,
  },
  actionButtonPrimary: {
    backgroundColor: Colors.primary,
    flex: 1,
  },
  actionButtonSecondary: {
    backgroundColor: Colors.primaryLight,
  },
  actionButtonDisabled: {
    opacity: 0.6,
  },
  actionButtonText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    fontWeight: '600',
    marginLeft: Spacing.sm,
  },
  actionButtonTextPrimary: {
    color: '#FFFFFF',
  },
  actionButtonTextSecondary: {
    color: Colors.primary,
  },
  dismissButton: {
    padding: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: Colors.ui.border,
  },
  dismissButtonText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    fontWeight: '600',
    color: Colors.primary,
    textAlign: 'center',
  },
});

export default QuizErrorModal;