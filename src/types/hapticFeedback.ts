/**
 * Haptic Feedback Types
 *
 * Type definitions for the comprehensive haptic feedback system
 */

export type HapticIntensity = 'light' | 'medium' | 'heavy';
export type HapticPattern = 'single' | 'double' | 'triple' | 'custom';
export type HapticNotificationType = 'success' | 'warning' | 'error';
export type HapticSelectionStyle = 'light' | 'medium';

export interface HapticSettings {
  enabled: boolean;
  intensity: HapticIntensity;
  reduceMotion: boolean;
}

export interface HapticPatternConfig {
  pattern: HapticPattern;
  customDelays?: number[];
  intensity?: HapticIntensity;
}

export interface HapticEventConfig {
  type: 'impact' | 'selection' | 'notification' | 'pattern';
  intensity?: HapticIntensity;
  notificationType?: HapticNotificationType;
  pattern?: HapticPattern;
  customDelays?: number[];
}

export type HapticEventType =
  | 'buttonPress'
  | 'cardPress'
  | 'toggle'
  | 'success'
  | 'warning'
  | 'error'
  | 'achievement'
  | 'tabChange'
  | 'scrollBoundary'
  | 'longPress'
  | 'refresh'
  | 'delete';

export interface HapticEventMapping {
  [key: string]: HapticEventConfig;
}

// Default event mappings
export const DEFAULT_HAPTIC_EVENTS: HapticEventMapping = {
  buttonPress: {
    type: 'impact',
    intensity: 'light',
  },
  cardPress: {
    type: 'impact',
    intensity: 'medium',
  },
  toggle: {
    type: 'selection',
    intensity: 'light',
  },
  success: {
    type: 'notification',
    notificationType: 'success',
  },
  warning: {
    type: 'notification',
    notificationType: 'warning',
  },
  error: {
    type: 'notification',
    notificationType: 'error',
  },
  achievement: {
    type: 'pattern',
    pattern: 'custom',
    customDelays: [200],
    intensity: 'heavy',
  },
  tabChange: {
    type: 'selection',
    intensity: 'light',
  },
  scrollBoundary: {
    type: 'impact',
    intensity: 'light',
  },
  longPress: {
    type: 'pattern',
    pattern: 'custom',
    customDelays: [100],
    intensity: 'medium',
  },
  refresh: {
    type: 'impact',
    intensity: 'medium',
  },
  delete: {
    type: 'impact',
    intensity: 'heavy',
  },
};