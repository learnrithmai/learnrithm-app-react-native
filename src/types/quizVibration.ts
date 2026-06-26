/**
 * Quiz Vibration Types
 *
 * Defines vibration patterns, preferences, and interfaces for haptic feedback
 */

export type VibrationPattern =
  | 'light'           // Gentle tap for selection
  | 'medium'          // Standard feedback
  | 'heavy'           // Strong feedback for important actions
  | 'success'         // Correct answer celebration
  | 'error'           // Wrong answer feedback
  | 'warning'         // Time running out
  | 'streak'          // Streak achievement
  | 'completion'      // Quiz completion
  | 'double_tap'     // Double tap pattern
  | 'triple_tap'     // Triple tap pattern
  | 'custom';        // Custom pattern

export interface VibrationPatternConfig {
  pattern: VibrationPattern;
  intensity?: 'light' | 'medium' | 'heavy';
  duration?: number;
  intervals?: number[];
}

export interface VibrationSettings {
  enabled: boolean;
  intensity: 'light' | 'medium' | 'heavy';
  patterns: {
    correctAnswer: VibrationPattern;
    wrongAnswer: VibrationPattern;
    streak: VibrationPattern;
    completion: VibrationPattern;
    selection: VibrationPattern;
    warning: VibrationPattern;
  };
  customPatterns?: Record<string, VibrationPatternConfig>;
}

export interface VibrationEvent {
  type: 'answer' | 'streak' | 'completion' | 'warning' | 'selection';
  data?: {
    isCorrect?: boolean;
    streak?: number;
    timeRemaining?: number;
  };
}