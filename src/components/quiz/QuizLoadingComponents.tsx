/**
 * Quiz Loading Components
 *
 * Advanced loading animations for quiz operations including:
 * - Skeleton loaders
 * - Shimmer effects
 * - Progress indicators
 * - State-specific loaders
 */

import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Animated,
  Dimensions,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import {
  Colors,
  Typography,
  Spacing,
  BorderRadius,
} from '@/styles/theme';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

// ============================================================================
// SKELETON LOADER COMPONENT
// ============================================================================

interface SkeletonLoaderProps {
  width?: number | string;
  height?: number;
  borderRadius?: number;
  style?: any;
  variant?: 'rect' | 'circle';
}

export const SkeletonLoader: React.FC<SkeletonLoaderProps> = ({
  width = '100%',
  height = 40,
  borderRadius = BorderRadius.md,
  style,
  variant = 'rect',
}) => {
  const shimmerAnim = useRef(new Animated.Value(-1)).current;

  useEffect(() => {
    Animated.loop(
      Animated.timing(shimmerAnim, {
        toValue: 1,
        duration: 1500,
        useNativeDriver: true,
      })
    ).start();
  }, []);

  const shimmerWidth = 0.5;
  const shimmerLeft = shimmerAnim.interpolate({
    inputRange: [-1, 1],
    outputRange: [-1, 2],
  });

  const skeletonStyle = {
    width,
    height,
    borderRadius: variant === 'circle' ? height / 2 : borderRadius,
    backgroundColor: Colors.border,
    overflow: 'hidden' as const,
  };

  return (
    <View style={[skeletonStyle, style]}>
      <Animated.View
        style={[
          styles.shimmer,
          {
            left: shimmerLeft,
          },
        ]}
      >
        <LinearGradient
          colors={['transparent', 'rgba(255,255,255,0.3)', 'transparent']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={styles.shimmerGradient}
        />
      </Animated.View>
    </View>
  );
};

// ============================================================================
// QUESTION SKELETON COMPONENT
// ============================================================================

export const QuestionSkeleton: React.FC = () => {
  return (
    <View style={styles.questionSkeleton}>
      <View style={styles.questionHeader}>
        <SkeletonLoader width={60} height={24} borderRadius={12} />
        <SkeletonLoader width={80} height={24} borderRadius={12} />
      </View>

      <SkeletonLoader
        width="100%"
        height={80}
        style={styles.questionTextSkeleton}
      />

      <View style={styles.answerOptionsSkeleton}>
        {[1, 2, 3, 4].map((index) => (
          <View key={index} style={styles.answerOptionSkeleton}>
            <SkeletonLoader
              width={32}
              height={32}
              borderRadius={16}
              variant="circle"
            />
            <SkeletonLoader
              width="80%"
              height={24}
              style={styles.answerTextSkeleton}
            />
          </View>
        ))}
      </View>
    </View>
  );
};

// ============================================================================
// QUIZ CARD SKELETON COMPONENT
// ============================================================================

export const QuizCardSkeleton: React.FC = () => {
  return (
    <View style={styles.quizCardSkeleton}>
      <View style={styles.quizCardHeader}>
        <SkeletonLoader width={48} height={48} borderRadius={24} />
        <View style={styles.quizCardHeaderInfo}>
          <SkeletonLoader width={120} height={20} />
          <SkeletonLoader width={80} height={16} style={styles.quizCardSubtitle} />
        </View>
      </View>

      <SkeletonLoader
        width="100%"
        height={60}
        style={styles.quizCardTitleSkeleton}
      />

      <View style={styles.quizCardStats}>
        {[1, 2, 3].map((index) => (
          <View key={index} style={styles.quizCardStat}>
            <SkeletonLoader width={24} height={24} borderRadius={12} />
            <SkeletonLoader width={40} height={16} style={styles.statTextSkeleton} />
          </View>
        ))}
      </View>
    </View>
  );
};

// ============================================================================
// PROGRESS INDICATOR COMPONENT
// ============================================================================

interface ProgressIndicatorProps {
  progress: number; // 0-100
  size?: number;
  strokeWidth?: number;
  showPercentage?: boolean;
  color?: string;
  backgroundColor?: string;
}

export const ProgressIndicator: React.FC<ProgressIndicatorProps> = ({
  progress,
  size = 120,
  strokeWidth = 8,
  showPercentage = true,
  color = Colors.primary,
  backgroundColor = Colors.border,
}) => {
  const progressAnim = useRef(new Animated.Value(0)).current;
  const rotationAnim = useRef(new Animated.Value(0)).current;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(progressAnim, {
        toValue: progress,
        duration: 1000,
        useNativeDriver: true,
      }),
      Animated.timing(rotationAnim, {
        toValue: 1,
        duration: 1500,
        useNativeDriver: true,
      }),
    ]).start();
  }, [progress]);

  const strokeDashoffset = progressAnim.interpolate({
    inputRange: [0, 100],
    outputRange: [circumference, 0],
  });

  const rotate = rotationAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['-90deg', '-90deg'],
  });

  return (
    <View style={[styles.progressContainer, { width: size, height: size }]}>
      <Animated.View
        style={[
          styles.progressCircle,
          {
            transform: [{ rotate }],
          },
        ]}
      >
        <View
          style={[
            styles.progressBackground,
            {
              width: size,
              height: size,
              borderRadius: size / 2,
              borderWidth: strokeWidth,
              borderColor: backgroundColor,
            },
          ]}
        />
        <Animated.View
          style={[
            styles.progressFill,
            {
              width: size,
              height: size,
              borderRadius: size / 2,
              borderWidth: strokeWidth,
              borderColor: color,
              borderDasharray: [circumference],
              borderDashoffset: strokeDashoffset,
            },
          ]}
        />
      </Animated.View>
      {showPercentage && (
        <View style={styles.progressTextContainer}>
          <Animated.Text style={styles.progressText}>
            {Math.round(progress)}%
          </Animated.Text>
        </View>
      )}
    </View>
  );
};

// ============================================================================
// DOTTED PROGRESS INDICATOR
// ============================================================================

interface DottedProgressProps {
  steps: number;
  currentStep: number;
  completed?: boolean;
  color?: string;
  incompleteColor?: string;
}

export const DottedProgress: React.FC<DottedProgressProps> = ({
  steps,
  currentStep,
  completed = false,
  color = Colors.primary,
  incompleteColor = Colors.border,
}) => {
  const progressAnim = useRef(
    steps.map(() => new Animated.Value(0))
  ).current;

  useEffect(() => {
    steps.forEach((_, index) => {
      const delay = index * 100;
      Animated.delay(delay).start(() => {
        Animated.timing(progressAnim[index], {
          toValue: 1,
          duration: 300,
          useNativeDriver: true,
        }).start();
      });
    });
  }, []);

  return (
    <View style={styles.dottedProgressContainer}>
      {steps.map((_, index) => {
        const isCompleted = index < currentStep || completed;
        const isCurrent = index === currentStep;

        return (
          <View key={index} style={styles.dottedStepContainer}>
            <Animated.View
              style={[
                styles.dottedStep,
                {
                  opacity: progressAnim[index],
                  backgroundColor: isCompleted ? color : incompleteColor,
                  transform: [{ scale: progressAnim[index] }],
                },
              ]}
            />
            {index < steps - 1 && (
              <View
                style={[
                  styles.dottedLine,
                  {
                    backgroundColor: isCompleted ? color : incompleteColor,
                  },
                ]}
              />
            )}
          </View>
        );
      })}
    </View>
  );
};

// ============================================================================
// STEP LOADER COMPONENT
// ============================================================================

interface StepLoaderProps {
  steps: Array<{
    title: string;
    icon: string;
    status: 'pending' | 'loading' | 'completed' | 'error';
  }>;
}

export const StepLoader: React.FC<StepLoaderProps> = ({ steps }) => {
  return (
    <View style={styles.stepLoaderContainer}>
      {steps.map((step, index) => (
        <View key={index} style={styles.stepContainer}>
          <View style={styles.stepIconContainer}>
            <View
              style={[
                styles.stepIcon,
                step.status === 'completed' && styles.stepCompleted,
                step.status === 'loading' && styles.stepLoading,
                step.status === 'error' && styles.stepError,
              ]}
            >
              {step.status === 'loading' ? (
                <View style={styles.spinnerSmall} />
              ) : step.status === 'completed' ? (
                <Ionicons name="checkmark" size={20} color={Colors.success} />
              ) : step.status === 'error' ? (
                <Ionicons name="close" size={20} color={Colors.error} />
              ) : (
                <Ionicons name={step.icon as any} size={20} color={Colors.textSecondary} />
              )}
            </View>
            {index < steps.length - 1 && (
              <View
                style={[
                  styles.stepConnector,
                  step.status === 'completed' && styles.connectorCompleted,
                ]}
              />
            )}
          </View>
          <View style={styles.stepInfo}>
            <Text
              style={[
                styles.stepTitle,
                step.status === 'completed' && styles.stepTextCompleted,
              ]}
            >
              {step.title}
            </Text>
            {step.status === 'loading' && (
              <View style={styles.loadingDots}>
                <View style={styles.dot} />
                <View style={styles.dot} />
                <View style={styles.dot} />
              </View>
            )}
          </View>
        </View>
      ))}
    </View>
  );
};

// ============================================================================
// QUIZ GENERATION LOADER
// ============================================================================

interface QuizGenerationLoaderProps {
  stage: string;
  progress: number;
}

export const QuizGenerationLoader: React.FC<QuizGenerationLoaderProps> = ({
  stage,
  progress,
}) => {
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const rotateAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const pulseAnimation = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.1,
          duration: 800,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 800,
          useNativeDriver: true,
        }),
      ])
    ).start();

    const rotateAnimation = Animated.loop(
      Animated.timing(rotateAnim, {
        toValue: 1,
        duration: 10000,
        useNativeDriver: true,
      })
    ).start();

    return () => {
      pulseAnimation.stop();
      rotateAnimation.stop();
    };
  }, []);

  const rotate = rotateAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  return (
    <View style={styles.generationLoaderContainer}>
      <Animated.View
        style={[
          styles.generationIconContainer,
          {
            transform: [{ scale: pulseAnim }],
          },
        ]}
      >
        <Animated.View
          style={[
            styles.generationRings,
            {
              transform: [{ rotate }],
            },
          ]}
        >
          <View style={[styles.generationRing, styles.generationRing1]} />
          <View style={[styles.generationRing, styles.generationRing2]} />
          <View style={[styles.generationRing, styles.generationRing3]} />
        </Animated.View>
        <Ionicons name="sparkles" size={48} color={Colors.primary} />
      </Animated.View>

      <Text style={styles.generationStage}>{stage}</Text>

      <View style={styles.generationProgress}>
        <ProgressIndicator progress={progress} size={100} />
      </View>

      <View style={styles.generationSteps}>
        <View style={styles.generationStep}>
          <Ionicons
            name="checkmark-circle"
            size={20}
            color={progress > 25 ? Colors.success : Colors.border}
          />
          <Text style={styles.generationStepText}>Analyzing</Text>
        </View>
        <View style={styles.generationStep}>
          <Ionicons
            name="checkmark-circle"
            size={20}
            color={progress > 50 ? Colors.success : Colors.border}
          />
          <Text style={styles.generationStepText}>Generating</Text>
        </View>
        <View style={styles.generationStep}>
          <Ionicons
            name="checkmark-circle"
            size={20}
            color={progress > 75 ? Colors.success : Colors.border}
          />
          <Text style={styles.generationStepText}>Optimizing</Text>
        </View>
      </View>
    </View>
  );
};

// ============================================================================
// STYLES
// ============================================================================

const styles = StyleSheet.create({
  shimmer: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    width: '100%',
  },
  shimmerGradient: {
    flex: 1,
    width: '100%',
  },

  questionSkeleton: {
    padding: Spacing.lg,
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.lg,
  },
  questionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: Spacing.md,
  },
  questionTextSkeleton: {
    marginBottom: Spacing.lg,
  },
  answerOptionsSkeleton: {
    gap: Spacing.sm,
  },
  answerOptionSkeleton: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.md,
    backgroundColor: Colors.background,
    borderRadius: BorderRadius.md,
  },
  answerTextSkeleton: {
    marginLeft: Spacing.md,
  },

  quizCardSkeleton: {
    padding: Spacing.lg,
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.lg,
    marginBottom: Spacing.md,
  },
  quizCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  quizCardHeaderInfo: {
    marginLeft: Spacing.md,
    flex: 1,
  },
  quizCardSubtitle: {
    marginTop: Spacing.xs,
  },
  quizCardTitleSkeleton: {
    marginBottom: Spacing.md,
  },
  quizCardStats: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  quizCardStat: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statTextSkeleton: {
    marginLeft: Spacing.xs,
  },

  progressContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressCircle: {
    position: 'absolute',
    width: '100%',
    height: '100%',
  },
  progressBackground: {
    position: 'absolute',
  },
  progressFill: {
    position: 'absolute',
    transform: [{ rotate: '-90deg' }],
  },
  progressTextContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressText: {
    fontSize: Typography.fontSize.lg,
    fontWeight: Typography.fontWeight.bold,
    color: Colors.text,
  },

  dottedProgressContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.md,
  },
  dottedStepContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  dottedStep: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  dottedLine: {
    flex: 1,
    height: 2,
    marginLeft: Spacing.xs,
  },

  stepLoaderContainer: {
    padding: Spacing.lg,
  },
  stepContainer: {
    flexDirection: 'row',
    marginBottom: Spacing.lg,
  },
  stepIconContainer: {
    alignItems: 'center',
  },
  stepIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: Colors.border,
  },
  stepCompleted: {
    backgroundColor: Colors.success,
    borderColor: Colors.success,
  },
  stepLoading: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  stepError: {
    backgroundColor: Colors.error,
    borderColor: Colors.error,
  },
  stepConnector: {
    position: 'absolute',
    top: 40,
    left: 20,
    width: 2,
    height: 40,
    backgroundColor: Colors.border,
  },
  connectorCompleted: {
    backgroundColor: Colors.success,
  },
  stepInfo: {
    marginLeft: Spacing.md,
    flex: 1,
  },
  stepTitle: {
    fontSize: Typography.fontSize.md,
    fontWeight: Typography.fontWeight.medium,
    color: Colors.text,
  },
  stepTextCompleted: {
    color: Colors.success,
  },
  loadingDots: {
    flexDirection: 'row',
    marginTop: Spacing.xs,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.primary,
    marginRight: Spacing.xs,
  },
  spinnerSmall: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: Colors.primary,
    borderTopColor: 'transparent',
    borderRightColor: 'transparent',
  },

  generationLoaderContainer: {
    alignItems: 'center',
    padding: Spacing.xl,
  },
  generationIconContainer: {
    width: 100,
    height: 100,
    alignItems: 'center',
    justifyContent: 'center',
  },
  generationRings: {
    position: 'absolute',
    width: '100%',
    height: '100%',
  },
  generationRing: {
    position: 'absolute',
    borderRadius: 999,
    borderWidth: 2,
    borderColor: `${Colors.primary}33`,
  },
  generationRing1: {
    width: 60,
    height: 60,
    top: 20,
    left: 20,
  },
  generationRing2: {
    width: 80,
    height: 80,
    top: 10,
    left: 10,
  },
  generationRing3: {
    width: 100,
    height: 100,
    top: 0,
    left: 0,
  },
  generationStage: {
    fontSize: Typography.fontSize.lg,
    fontWeight: Typography.fontWeight.semibold,
    color: Colors.text,
    marginTop: Spacing.lg,
  },
  generationProgress: {
    marginTop: Spacing.lg,
  },
  generationSteps: {
    flexDirection: 'row',
    marginTop: Spacing.lg,
    width: '100%',
    justifyContent: 'space-around',
  },
  generationStep: {
    alignItems: 'center',
  },
  generationStepText: {
    fontSize: Typography.fontSize.sm,
    color: Colors.textSecondary,
    marginTop: Spacing.xs,
  },
});