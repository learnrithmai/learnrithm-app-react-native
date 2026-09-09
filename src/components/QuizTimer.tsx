/**
 * QuizTimer Component
 *
 * Displays a countdown timer for quiz sessions with:
 * - Visual countdown in MM:SS format
 * - Enhanced warning thresholds (green > 60s, yellow > 30s, red < 30s)
 * - Haptic feedback at warning thresholds
 * - Visual state changes (normal, warning, critical, timeout)
 * - Pause/resume functionality with persistence
 * - Timer state persistence across app sessions
 * - Auto-submit on timer expiration
 * - App backgrounding/foregrounding handling
 * - Automatic cleanup on unmount
 */

import React, { useEffect, useState, useRef, useCallback, memo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ViewStyle,
  AppState,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  Colors,
  Typography,
  Spacing,
  BorderRadius,
  Shadows,
} from '@/styles/theme';

interface QuizTimerProps {
  /** Total duration in seconds */
  duration: number;
  /** Callback when timer reaches zero */
  onTimeout: () => void;
  /** Callback when warning thresholds are reached */
  onWarning?: (percentage: number, remainingSeconds: number) => void;
  /** Whether the timer is paused */
  isPaused?: boolean;
  /** Custom container style */
  style?: ViewStyle;
  /** Whether to show haptic feedback */
  enableHaptics?: boolean;
  /** Quiz ID for persistence (optional) */
  quizId?: string;
  /** Whether quiz is completed (for cleanup) */
  quizCompleted?: boolean;
}

type TimerState = 'normal' | 'warning' | 'critical' | 'timeout';

interface WarningThreshold {
  percentage: number;
  triggered: boolean;
}

interface PersistedTimerState {
  remainingSeconds: number;
  duration: number;
  isPaused: boolean;
  lastUpdated: number;
  isExpired?: boolean;
}

const TIMER_STORAGE_PREFIX = 'quiz_timer_';

const QuizTimerComponent: React.FC<QuizTimerProps> = ({
  duration,
  onTimeout,
  onWarning,
  isPaused = false,
  style,
  enableHaptics = true,
  quizId,
  quizCompleted = false,
}) => {
  const insets = useSafeAreaInsets();

  // Timer state
  const [remainingSeconds, setRemainingSeconds] = useState(duration);
  const [timerState, setTimerState] = useState<TimerState>('normal');
  const [isTimerExpired, setIsTimerExpired] = useState(false);

  // App state tracking for background handling
  const appStateRef = useRef(AppState.currentState);
  const backgroundTimeRef = useRef<number>(0);

  // Warning tracking (enhanced thresholds at 60s and 30s)
  const warningThresholds = useRef<WarningThreshold[]>([
    { percentage: 60, triggered: false }, // Yellow warning at 60 seconds
    { percentage: 30, triggered: false }, // Red critical at 30 seconds
  ]);

  // Timer ref for cleanup
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  // Persist state ref to prevent unnecessary updates
  const persistenceTimerRef = useRef<NodeJS.Timeout | null>(null);

  // ==========================================================================
  // PERSISTENCE FUNCTIONS
  // ==========================================================================

  // Save timer state to AsyncStorage
  const saveTimerState = useCallback(async (remaining: number, paused: boolean, expired: boolean = false) => {
    if (!quizId) return;

    try {
      const stateToSave: PersistedTimerState = {
        remainingSeconds: remaining,
        duration,
        isPaused: paused,
        lastUpdated: Date.now(),
        isExpired: expired,
      };

      const key = `${TIMER_STORAGE_PREFIX}${quizId}`;
      await AsyncStorage.setItem(key, JSON.stringify(stateToSave));
    } catch (error) {
      console.warn('[QuizTimer] Failed to save timer state:', error);
    }
  }, [quizId, duration]);

  // Load timer state from AsyncStorage
  const loadTimerState = useCallback(async () => {
    if (!quizId) return null;

    try {
      const key = `${TIMER_STORAGE_PREFIX}${quizId}`;
      const data = await AsyncStorage.getItem(key);

      if (!data) return null;

      const savedState = JSON.parse(data) as PersistedTimerState;

      // Validate the saved state
      if (
        typeof savedState.remainingSeconds !== 'number' ||
        typeof savedState.isPaused !== 'boolean' ||
        savedState.duration !== duration
      ) {
        console.warn('[QuizTimer] Invalid timer state, using defaults');
        return null;
      }

      return savedState;
    } catch (error) {
      console.warn('[QuizTimer] Failed to load timer state:', error);
      return null;
    }
  }, [quizId, duration]);

  // Clear timer state from AsyncStorage
  const clearTimerState = useCallback(async () => {
    if (!quizId) return;

    try {
      const key = `${TIMER_STORAGE_PREFIX}${quizId}`;
      await AsyncStorage.removeItem(key);
    } catch (error) {
      console.warn('[QuizTimer] Failed to clear timer state:', error);
    }
  }, [quizId]);

  // Calculate timer state based on remaining time (enhanced thresholds)
  const getTimerState = useCallback((remaining: number): TimerState => {
    if (remaining <= 0) return 'timeout';
    if (remaining < 30) return 'critical';  // Red: < 30 seconds
    if (remaining < 60) return 'warning';   // Yellow: < 60 seconds
    return 'normal';                         // Green: >= 60 seconds
  }, []);

  // Format time as MM:SS
  const formatTime = useCallback((seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  }, []);

  // Trigger haptic feedback
  const triggerHapticFeedback = useCallback(async (type: 'warning' | 'critical' | 'timeout') => {
    if (!enableHaptics) return;

    try {
      switch (type) {
        case 'warning':
          await Haptics.notificationAsync(
            Haptics.NotificationFeedbackType.Warning
          );
          break;
        case 'critical':
          await Haptics.notificationAsync(
            Haptics.NotificationFeedbackType.Error
          );
          break;
        case 'timeout':
          await Haptics.impactAsync(
            Haptics.ImpactFeedbackStyle.Heavy
          );
          break;
      }
    } catch (error) {
      console.warn('[QuizTimer] Haptic feedback failed:', error);
    }
  }, [enableHaptics]);

  // Check and trigger warning thresholds (enhanced for time-based warnings)
  const checkWarnings = useCallback((remaining: number) => {
    warningThresholds.current.forEach((threshold) => {
      if (!threshold.triggered && remaining <= threshold.percentage) {
        threshold.triggered = true;

        // Calculate percentage for callback
        const percentage = Math.round((remaining / duration) * 100);

        // Call warning callback
        onWarning?.(percentage, remaining);

        // Trigger haptic feedback (critical for 30s, warning for 60s)
        const hapticType = threshold.percentage <= 30 ? 'critical' : 'warning';
        triggerHapticFeedback(hapticType);
      }
    });
  }, [duration, onWarning, triggerHapticFeedback]);

  // Main timer effect
  useEffect(() => {
    // Skip if paused or duration is invalid
    if (isPaused || duration <= 0 || remainingSeconds <= 0 || isTimerExpired) {
      return;
    }

    // Set up interval
    timerRef.current = setInterval(() => {
      setRemainingSeconds((prev) => {
        const newRemaining = prev - 1;

        // Check warnings
        checkWarnings(newRemaining);

        // Update timer state
        const newState = getTimerState(newRemaining);
        setTimerState(newState);

        // Handle timeout
        if (newRemaining <= 0) {
          setIsTimerExpired(true);
          triggerHapticFeedback('timeout');
          onTimeout();

          // Persist expired state
          saveTimerState(0, isPaused, true);

          return 0;
        }

        // Save state periodically (every 5 seconds)
        if (newRemaining % 5 === 0) {
          saveTimerState(newRemaining, isPaused, false);
        }

        return newRemaining;
      });
    }, 1000);

    // Cleanup
    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [isPaused, duration, remainingSeconds, checkWarnings, getTimerState, onTimeout, triggerHapticFeedback, saveTimerState, isTimerExpired]);

  // Handle immediate timeout if duration is 0
  useEffect(() => {
    if (duration === 0) {
      setRemainingSeconds(0);
      setTimerState('timeout');
      setIsTimerExpired(true);
      onTimeout();
      saveTimerState(0, isPaused, true);
    }
  }, [duration, isPaused, onTimeout, saveTimerState]);

  // Load persisted state on mount
  useEffect(() => {
    const initializeTimer = async () => {
      const savedState = await loadTimerState();

      if (savedState && !savedState.isExpired) {
        // Calculate time elapsed since last update
        const timeElapsed = Math.floor((Date.now() - savedState.lastUpdated) / 1000);
        const adjustedRemaining = Math.max(0, savedState.remainingSeconds - timeElapsed);

        setRemainingSeconds(adjustedRemaining);
        setTimerState(getTimerState(adjustedRemaining));

        // If timer expired while app was closed
        if (adjustedRemaining === 0 && !savedState.isPaused) {
          setIsTimerExpired(true);
          onTimeout();
          await saveTimerState(0, savedState.isPaused, true);
        } else if (savedState.isPaused) {
          // Timer was paused, restore paused state
          await saveTimerState(adjustedRemaining, savedState.isPaused, false);
        }
      }
    };

    initializeTimer();
  }, []); // Run only on mount

  // Save state when pause changes
  useEffect(() => {
    if (quizId) {
      saveTimerState(remainingSeconds, isPaused, isTimerExpired);
    }
  }, [isPaused, remainingSeconds, isTimerExpired, quizId, saveTimerState]);

  // Clear state when quiz is completed
  useEffect(() => {
    if (quizCompleted && quizId) {
      clearTimerState();
    }
  }, [quizCompleted, quizId, clearTimerState]);

  // Handle app state changes (background/foreground)
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextAppState) => {
      if (appStateRef.current.match(/inactive|background/) && nextAppState === 'active') {
        // App coming back from background
        const timeInBackground = Date.now() - backgroundTimeRef.current;
        const secondsInBackground = Math.floor(timeInBackground / 1000);

        if (secondsInBackground > 0 && !isPaused && !isTimerExpired) {
          const adjustedRemaining = Math.max(0, remainingSeconds - secondsInBackground);

          setRemainingSeconds(adjustedRemaining);
          setTimerState(getTimerState(adjustedRemaining));

          if (adjustedRemaining === 0) {
            setIsTimerExpired(true);
            onTimeout();
            saveTimerState(0, isPaused, true);
          } else {
            saveTimerState(adjustedRemaining, isPaused, false);
          }
        }
      } else if (nextAppState.match(/inactive|background/)) {
        // App going to background
        backgroundTimeRef.current = Date.now();
        // Save current state before going to background
        saveTimerState(remainingSeconds, isPaused, isTimerExpired);
      }

      appStateRef.current = nextAppState;
    });

    return () => {
      subscription.remove();
    };
  }, [isPaused, isTimerExpired, remainingSeconds, onTimeout, saveTimerState, getTimerState]);

  // Get styling based on timer state (enhanced color-coded warnings)
  const getStateColors = () => {
    switch (timerState) {
      case 'normal':
        // Green: >= 60 seconds remaining
        return {
          backgroundColor: '#10B981',
          textColor: '#FFFFFF',
          borderColor: '#059669',
          iconName: 'time-outline' as const,
        };
      case 'warning':
        // Yellow: 30-59 seconds remaining
        return {
          backgroundColor: '#FEF3E7',
          textColor: '#D97706',
          borderColor: '#FED7AA',
          iconName: 'warning-outline' as const,
        };
      case 'critical':
        // Red: < 30 seconds remaining
        return {
          backgroundColor: '#FEE2E2',
          textColor: '#DC2626',
          borderColor: '#FECACA',
          iconName: 'alert-circle-outline' as const,
        };
      case 'timeout':
        // Dark Red: Timer expired
        return {
          backgroundColor: '#FEE2E2',
          textColor: '#DC2626',
          borderColor: '#DC2626',
          iconName: 'close-circle-outline' as const,
        };
      default:
        return {
          backgroundColor: '#10B981',
          textColor: '#FFFFFF',
          borderColor: '#059669',
          iconName: 'time-outline' as const,
        };
    }
  };

  const stateColors = getStateColors();

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      // Save final state on unmount if not completed
      if (!quizCompleted && quizId && !isTimerExpired) {
        saveTimerState(remainingSeconds, isPaused, false);
      }

      // Clear persistence timer
      if (persistenceTimerRef.current) {
        clearTimeout(persistenceTimerRef.current);
      }
    };
  }, [quizCompleted, quizId, isTimerExpired, remainingSeconds, isPaused, saveTimerState]);

  return (
    <View
      testID="timer-container"
      style={[
        styles.container,
        {
          backgroundColor: stateColors.backgroundColor,
          borderColor: stateColors.borderColor,
        },
        style,
      ]}
      accessible={true}
      accessibilityLabel={`${formatTime(remainingSeconds)} remaining${timerState === 'critical' ? '. Low time warning!' : timerState === 'timeout' ? '. Time expired!' : ''}`}
      accessibilityHint={`Quiz timer. ${timerState === 'critical' ? 'Time is running low.' : timerState === 'warning' ? 'Warning: less than 1 minute remaining.' : 'Time remaining.'}`}
      accessibilityRole="timer"
      accessibilityLiveRegion={timerState === 'critical' || timerState === 'timeout' ? 'assertive' : 'polite'}
      accessibilityValue={{
        min: 0,
        max: duration,
        now: remainingSeconds,
      }}
    >
      <Ionicons
        name={stateColors.iconName}
        size={20}
        color={stateColors.textColor}
        accessible={false}
      />

      <Text
        style={[
          styles.timeText,
          {
            color: stateColors.textColor,
          },
        ]}
        accessible={false}
      >
        {formatTime(remainingSeconds)}
      </Text>

      {timerState === 'critical' && (
        <View
          style={styles.pulseIndicator}
          accessible={true}
          accessibilityLabel="Critical time warning"
          accessibilityRole="alert"
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.pill,
    borderWidth: 2,
    shadowColor: 'rgba(0, 0, 0, 0.1)',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 1,
    shadowRadius: 4,
    elevation: 2,
  },
  timeText: {
    fontFamily: 'Urbanist_700Bold',
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: 0.5,
    minWidth: 50,
    textAlign: 'center',
  },
  pulseIndicator: {
    position: 'absolute',
    right: Spacing.md,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.error,
    shadowColor: Colors.error,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 4,
    elevation: 3,
  },
});

// Memoized component to prevent unnecessary re-renders
export const QuizTimer = memo(QuizTimerComponent, (prevProps, nextProps) => {
  // Custom comparison for fine-grained control
  return (
    prevProps.duration === nextProps.duration &&
    prevProps.isPaused === nextProps.isPaused &&
    prevProps.quizCompleted === nextProps.quizCompleted &&
    prevProps.enableHaptics === nextProps.enableHaptics &&
    prevProps.quizId === nextProps.quizId
  );
});
