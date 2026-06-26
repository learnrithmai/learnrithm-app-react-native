/**
 * Quiz Loading Screen Component
 *
 * Complete loading screen for quiz operations with:
 * - Multiple loading states (initial, loading questions, submitting)
 * - Skeleton loaders for all quiz elements
 * - Smooth fade transitions
 * - Progress indicators
 * - Configurable loading messages
 *
 * Features:
 * - Multi-stage loading support
 * - Shimmer effects throughout
 * - Proper accessibility
 * - Performance optimized
 * - Type-safe props
 */

import React, { useEffect, useState, useRef } from 'react';
import { View, StyleSheet, Animated, Text, ViewStyle } from 'react-native';
import { QuizSkeletonLoader } from './QuizSkeletonLoader';
import { QuizQuestionSkeleton } from './QuizQuestionSkeleton';
import { QuizProgressSkeleton } from './QuizProgressSkeleton';
import { Colors, Spacing } from '@/styles/theme';

export type QuizLoadingStage = 'initial' | 'loading' | 'submitting' | 'processing';

interface QuizLoadingScreenProps {
  stage?: QuizLoadingStage;
  message?: string;
  progress?: number;
  showProgress?: boolean;
  style?: ViewStyle;
  onComplete?: () => void;
}

const STAGE_MESSAGES: Record<QuizLoadingStage, string> = {
  initial: 'Preparing quiz...',
  loading: 'Loading questions...',
  submitting: 'Submitting answers...',
  processing: 'Processing results...',
};

export const QuizLoadingScreen: React.FC<QuizLoadingScreenProps> = ({
  stage = 'loading',
  message,
  progress = 0,
  showProgress = true,
  style,
  onComplete,
}) => {
  const [fadeAnim] = useState(new Animated.Value(0));
  const [currentStage, setCurrentStage] = useState<QuizLoadingStage>(stage);
  const [displayProgress, setDisplayProgress] = useState(0);
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    // Fade-in animation
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 300,
      useNativeDriver: true,
    }).start();

    // Smooth progress animation
    if (progress > displayProgress) {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }

      timeoutRef.current = setTimeout(() => {
        setDisplayProgress(progress);
      }, 100);
    }

    // Handle stage changes
    if (stage !== currentStage) {
      setCurrentStage(stage);
    }

    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, [fadeAnim, progress, stage, currentStage, displayProgress]);

  const displayMessage = message || STAGE_MESSAGES[currentStage];

  const getProgressValue = () => {
    return Math.min(Math.max(displayProgress, 0), 100);
  };

  return (
    <Animated.View
      style={[
        styles.container,
        {
          opacity: fadeAnim,
        },
        style,
      ]}
      accessible={true}
      accessibilityLabel={`Quiz ${currentStage} screen`}
      accessibilityRole="progressbar"
      accessibilityState={{ busy: true }}
    >
      {/* Main Content */}
      <View style={styles.content}>
        {/* Loading Message */}
        <View style={styles.messageContainer}>
          <Text style={styles.messageText}>{displayMessage}</Text>
          {showProgress && currentStage !== 'initial' && (
            <Text style={styles.progressText}>
              {Math.round(getProgressValue())}%
            </Text>
          )}
        </View>

        {/* Progress Bar */}
        {showProgress && currentStage !== 'initial' && (
          <View style={styles.progressBarContainer}>
            <View style={styles.progressBar}>
              <Animated.View
                style={[
                  styles.progressFill,
                  {
                    width: `${getProgressValue()}%`,
                  },
                ]}
              />
            </View>
          </View>
        )}

        {/* Skeleton Components */}
        <View style={styles.skeletonContainer}>
          {currentStage === 'initial' ? (
            <QuizProgressSkeleton />
          ) : currentStage === 'loading' ? (
            <QuizSkeletonLoader message={displayMessage} showProgress={false} />
          ) : currentStage === 'submitting' ? (
            <QuizQuestionSkeleton showProgress={false} showNavigation={false} />
          ) : (
            <QuizQuestionSkeleton showProgress={false} />
          )}
        </View>
      </View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background.primary,
  },
  content: {
    flex: 1,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.xl,
    paddingBottom: Spacing.xl,
  },
  messageContainer: {
    alignItems: 'center',
    marginBottom: Spacing.lg,
  },
  messageText: {
    fontSize: 18,
    fontWeight: '600',
    color: Colors.text.primary,
    textAlign: 'center',
    marginBottom: Spacing.sm,
  },
  progressText: {
    fontSize: 14,
    color: Colors.text.secondary,
  },
  progressBarContainer: {
    marginBottom: Spacing.xl,
  },
  progressBar: {
    height: 8,
    backgroundColor: Colors.ui.divider,
    borderRadius: 1000,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: Colors.primary,
  },
  skeletonContainer: {
    flex: 1,
  },
});
