/**
 * QuizRetry Component
 *
 * Displays retry functionality for completed quizzes with:
 * - Retry button with remaining attempts
 * - Retry options modal
 * - Retry limit warnings
 * - Haptic feedback
 * - Accessibility support
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Modal,
  ActivityIndicator,
  Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import {
  Colors,
  Typography,
  Spacing,
  BorderRadius,
  Shadows,
} from '@/styles/theme';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

interface QuizRetryProps {
  quizId: string;
  quizTitle: string;
  currentRetries: number;
  maxRetries: number;
  onRetry: (options?: { mode?: 'standard' | 'review' | 'practice' }) => void;
  onRetryWithOptions?: (options: { mode: 'standard' | 'review' | 'practice' }) => void;
  onRetryLimitReached?: () => void;
  isLoading?: boolean;
  disabled?: boolean;
  showOptions?: boolean;
  showWarning?: boolean;
  warningMessage?: string;
  containerStyle?: any;
  compact?: boolean;
  testID?: string;
}

export const QuizRetry: React.FC<QuizRetryProps> = ({
  quizId,
  quizTitle,
  currentRetries,
  maxRetries,
  onRetry,
  onRetryWithOptions,
  onRetryLimitReached,
  isLoading = false,
  disabled = false,
  showOptions = false,
  showWarning = false,
  warningMessage = 'This is your last attempt!',
  containerStyle,
  compact = false,
  testID = 'retry-component',
}) => {
  const [showOptionsModal, setShowOptionsModal] = useState(false);
  const [isAnimating, setIsAnimating] = useState(false);

  const remainingRetries = Math.max(0, maxRetries - currentRetries);
  const isRetryAvailable = currentRetries < maxRetries && maxRetries > 0;
  const isLastAttempt = remainingRetries === 1 && showWarning;
  const isRetryLimitReached = currentRetries >= maxRetries && maxRetries > 0;

  useEffect(() => {
    if (isRetryLimitReached && onRetryLimitReached) {
      onRetryLimitReached();
    }
  }, [isRetryLimitReached, onRetryLimitReached]);

  const handleRetry = async (options?: { mode?: 'standard' | 'review' | 'practice' }) => {
    if (disabled || isLoading || !isRetryAvailable) return;

    setIsAnimating(true);

    try {
      await Haptics.triggerImpactAsync(Haptics.ImpactFeedbackStyle.Medium);

      if (onRetryWithOptions) {
        onRetryWithOptions(options || { mode: 'standard' });
      } else {
        onRetry(options);
      }

      setShowOptionsModal(false);
    } catch (error) {
      console.warn('Haptic feedback failed:', error);
    } finally {
      setTimeout(() => setIsAnimating(false), 200);
    }
  };

  const handleRetryWithOptions = () => {
    if (!isRetryAvailable) return;
    setShowOptionsModal(true);
  };

  if (isRetryLimitReached) {
    return (
      <View style={[styles.container, containerStyle]} testID={testID}>
        <View style={styles.limitReachedContainer}>
          <Ionicons name="close-circle" size={24} color={Colors.error} />
          <Text style={styles.limitReachedText}>Retry limit reached</Text>
          <Text style={styles.limitReachedSubtext}>
            You've used all {maxRetries} attempts for this quiz
          </Text>
        </View>
      </View>
    );
  }

  if (!isRetryAvailable) {
    return null;
  }

  return (
    <View style={[styles.container, containerStyle]} testID={testID}>
      {/* Warning for last attempt */}
      {isLastAttempt && (
        <View style={styles.warningContainer}>
          <Ionicons name="warning" size={20} color={Colors.warning} />
          <Text style={styles.warningText}>{warningMessage}</Text>
        </View>
      )}

      {/* Retry button */}
      <TouchableOpacity
        style={[
          styles.retryButton,
          isAnimating && styles.retryButtonPressed,
          (disabled || isLoading) && styles.retryButtonDisabled,
        ]}
        onPress={showOptions ? handleRetryWithOptions : () => handleRetry()}
        disabled={disabled || isLoading}
        accessible={true}
        accessibilityLabel="Try Again button"
        accessibilityHint={`${remainingRetries} ${remainingRetries === 1 ? 'retry' : 'retries'} left`}
        accessibilityRole="button"
        testID="retry-button"
      >
        {isLoading ? (
          <ActivityIndicator color={Colors.white} size="small" />
        ) : (
          <>
            <Ionicons name="refresh-outline" size={24} color={Colors.white} />
            <Text style={styles.retryButtonText}>Try Again</Text>
          </>
        )}
      </TouchableOpacity>

      {/* Retry count display (not in compact mode) */}
      {!compact && (
        <Text style={styles.retryCountText}>
          {remainingRetries} {remainingRetries === 1 ? 'retry' : 'retries'} left
        </Text>
      )}

      {/* Retry Options Modal */}
      <Modal
        visible={showOptionsModal}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setShowOptionsModal(false)}
      >
        <View style={styles.modalContainer}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Retry Options</Text>

            <TouchableOpacity
              style={styles.optionButton}
              onPress={() => handleRetry({ mode: 'standard' })}
            >
              <Ionicons name="refresh" size={24} color={Colors.primary} />
              <View style={styles.optionTextContainer}>
                <Text style={styles.optionTitle}>Standard Retry</Text>
                <Text style={styles.optionDescription}>
                  Start fresh with all questions
                </Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.optionButton}
              onPress={() => handleRetry({ mode: 'review' })}
            >
              <Ionicons name="eye" size={24} color={Colors.primary} />
              <View style={styles.optionTextContainer}>
                <Text style={styles.optionTitle}>Review Mode</Text>
                <Text style={styles.optionDescription}>
                  Review answers with explanations
                </Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.optionButton}
              onPress={() => handleRetry({ mode: 'practice' })}
            >
              <Ionicons name="body" size={24} color={Colors.primary} />
              <View style={styles.optionTextContainer}>
                <Text style={styles.optionTitle}>Practice Mode</Text>
                <Text style={styles.optionDescription}>
                  Practice without score tracking
                </Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.cancelButton}
              onPress={() => setShowOptionsModal(false)}
            >
              <Text style={styles.cancelButtonText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    paddingVertical: Spacing.md,
  },
  retryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.primary,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.md,
    minWidth: 150,
    minHeight: 50,
    ...Shadows.md,
  },
  retryButtonPressed: {
    transform: [{ scale: 0.95 }],
    backgroundColor: Colors.primaryDark,
  },
  retryButtonDisabled: {
    backgroundColor: Colors.gray,
    opacity: 0.6,
  },
  retryButtonText: {
    fontSize: Typography.fontSize.lg,
    fontWeight: Typography.fontWeight.bold,
    color: Colors.white,
    marginLeft: Spacing.sm,
  },
  retryCountText: {
    fontSize: Typography.fontSize.sm,
    color: Colors.textSecondary,
    marginTop: Spacing.sm,
  },
  limitReachedContainer: {
    flexDirection: 'column',
    alignItems: 'center',
    padding: Spacing.lg,
    backgroundColor: Colors.errorBackground,
    borderRadius: BorderRadius.md,
  },
  limitReachedText: {
    fontSize: Typography.fontSize.md,
    fontWeight: Typography.fontWeight.semiBold,
    color: Colors.error,
    marginTop: Spacing.sm,
  },
  limitReachedSubtext: {
    fontSize: Typography.fontSize.sm,
    color: Colors.textSecondary,
    marginTop: Spacing.xs,
    textAlign: 'center',
  },
  warningContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.warningBackground,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.sm,
    marginBottom: Spacing.sm,
  },
  warningText: {
    fontSize: Typography.fontSize.sm,
    color: Colors.warning,
    marginLeft: Spacing.sm,
    fontWeight: Typography.fontWeight.medium,
  },
  modalContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    padding: Spacing.lg,
  },
  modalContent: {
    backgroundColor: Colors.background,
    borderRadius: BorderRadius.lg,
    padding: Spacing.xl,
    width: '100%',
    maxWidth: SCREEN_WIDTH * 0.9,
    ...Shadows.xl,
  },
  modalTitle: {
    fontSize: Typography.fontSize.xl,
    fontWeight: Typography.fontWeight.bold,
    color: Colors.text,
    marginBottom: Spacing.lg,
  },
  optionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.md,
    backgroundColor: Colors.grayBackground,
    borderRadius: BorderRadius.md,
    marginBottom: Spacing.sm,
  },
  optionTextContainer: {
    marginLeft: Spacing.md,
    flex: 1,
  },
  optionTitle: {
    fontSize: Typography.fontSize.md,
    fontWeight: Typography.fontWeight.semiBold,
    color: Colors.text,
  },
  optionDescription: {
    fontSize: Typography.fontSize.sm,
    color: Colors.textSecondary,
    marginTop: Spacing.xs,
  },
  cancelButton: {
    alignItems: 'center',
    paddingVertical: Spacing.md,
    marginTop: Spacing.md,
  },
  cancelButtonText: {
    fontSize: Typography.fontSize.md,
    color: Colors.textSecondary,
    fontWeight: Typography.fontWeight.medium,
  },
});