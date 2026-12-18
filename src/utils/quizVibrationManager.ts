/**
 * Quiz Vibration Manager
 *
 * Centralized vibration feedback system for quiz interactions.
 * Manages vibration patterns, preferences, and provides type-safe APIs.
 */

import type { ImpactFeedbackStyle as ExpoImpactFeedbackStyle } from 'expo-haptics';
import { Haptics } from '@/lib/haptics';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  VibrationPattern,
  VibrationPatternConfig,
  VibrationSettings,
  VibrationEvent,
} from '@/types/quizVibration';

const STORAGE_KEY = 'quiz_vibration_settings';

// Default vibration settings
const DEFAULT_SETTINGS: VibrationSettings = {
  enabled: true,
  intensity: 'medium',
  patterns: {
    correctAnswer: 'success',
    wrongAnswer: 'error',
    streak: 'double_tap',
    completion: 'triple_tap',
    selection: 'light',
    warning: 'warning',
  },
  customPatterns: {},
};

// Vibration pattern implementations
const VIBRATION_PATTERNS: Record<VibrationPattern, () => Promise<void>> = {
  light: async () => {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  },

  medium: async () => {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  },

  heavy: async () => {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
  },

  success: async () => {
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  },

  error: async () => {
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
  },

  warning: async () => {
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
  },

  streak: async () => {
    // Double tap pattern for streaks
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    await new Promise(resolve => setTimeout(resolve, 100));
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
  },

  completion: async () => {
    // Triple tap pattern for completion
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    await new Promise(resolve => setTimeout(resolve, 100));
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    await new Promise(resolve => setTimeout(resolve, 100));
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
  },

  double_tap: async () => {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    await new Promise(resolve => setTimeout(resolve, 100));
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  },

  triple_tap: async () => {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    await new Promise(resolve => setTimeout(resolve, 100));
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    await new Promise(resolve => setTimeout(resolve, 100));
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
  },

  custom: async () => {
    // Custom pattern - default to medium
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  },
};

/**
 * Vibration Manager Class
 */
export class QuizVibrationManager {
  private settings: VibrationSettings = DEFAULT_SETTINGS;
  private isEnabled: boolean = true;

  constructor() {
    this.loadSettings();
  }

  /**
   * Load vibration settings from AsyncStorage
   */
  async loadSettings(): Promise<void> {
    try {
      const data = await AsyncStorage.getItem(STORAGE_KEY);
      if (data) {
        this.settings = JSON.parse(data);
        this.isEnabled = this.settings.enabled;
      }
    } catch (error) {
      console.error('[VibrationManager] Failed to load settings:', error);
      this.settings = DEFAULT_SETTINGS;
      this.isEnabled = true;
    }
  }

  /**
   * Save vibration settings to AsyncStorage
   */
  async saveSettings(settings: VibrationSettings): Promise<void> {
    try {
      this.settings = settings;
      this.isEnabled = settings.enabled;
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch (error) {
      console.error('[VibrationManager] Failed to save settings:', error);
      throw error;
    }
  }

  /**
   * Get current vibration settings
   */
  getSettings(): VibrationSettings {
    return this.settings;
  }

  /**
   * Update vibration settings
   */
  async updateSettings(updates: Partial<VibrationSettings>): Promise<void> {
    const newSettings = {
      ...this.settings,
      ...updates,
      patterns: {
        ...this.settings.patterns,
        ...updates.patterns,
      },
    };
    await this.saveSettings(newSettings);
  }

  /**
   * Enable/disable vibration
   */
  async setEnabled(enabled: boolean): Promise<void> {
    await this.updateSettings({ enabled });
  }

  /**
   * Set vibration intensity
   */
  async setIntensity(intensity: 'light' | 'medium' | 'heavy'): Promise<void> {
    await this.updateSettings({ intensity });
  }

  /**
   * Trigger vibration based on event
   */
  async triggerVibration(event: VibrationEvent): Promise<void> {
    if (!this.isEnabled) {
      return;
    }

    try {
      let pattern: VibrationPattern;

      switch (event.type) {
        case 'answer':
          pattern = event.data?.isCorrect
            ? this.settings.patterns.correctAnswer
            : this.settings.patterns.wrongAnswer;
          break;

        case 'streak':
          pattern = this.settings.patterns.streak;
          break;

        case 'completion':
          pattern = this.settings.patterns.completion;
          break;

        case 'warning':
          pattern = this.settings.patterns.warning;
          break;

        case 'selection':
          pattern = this.settings.patterns.selection;
          break;

        default:
          pattern = 'medium';
      }

      await this.vibrate(pattern);
    } catch (error) {
      console.error('[VibrationManager] Failed to trigger vibration:', error);
    }
  }

  /**
   * Trigger specific vibration pattern
   */
  async vibrate(pattern: VibrationPattern): Promise<void> {
    if (!this.isEnabled) {
      return;
    }

    try {
      const vibrationFunction = VIBRATION_PATTERNS[pattern];
      if (vibrationFunction) {
        await vibrationFunction();
      }
    } catch (error) {
      console.error('[VibrationManager] Failed to vibrate:', error);
    }
  }

  /**
   * Trigger custom vibration pattern
   */
  async vibrateCustom(config: VibrationPatternConfig): Promise<void> {
    if (!this.isEnabled) {
      return;
    }

    try {
      if (config.pattern === 'custom' && config.intervals) {
        // Custom pattern with intervals
        for (let i = 0; i < config.intervals.length; i++) {
          await Haptics.impactAsync(
            this.getIntensityStyle(config.intensity || this.settings.intensity)
          );
          if (i < config.intervals.length - 1) {
            await new Promise(resolve =>
              setTimeout(resolve, config.intervals![i])
            );
          }
        }
      } else {
        await this.vibrate(config.pattern);
      }
    } catch (error) {
      console.error('[VibrationManager] Failed to vibrate custom:', error);
    }
  }

  /**
   * Get Haptics impact style from intensity
   */
  private getIntensityStyle(
    intensity: 'light' | 'medium' | 'heavy'
  ): ExpoImpactFeedbackStyle {
    switch (intensity) {
      case 'light':
        return Haptics.ImpactFeedbackStyle.Light;
      case 'medium':
        return Haptics.ImpactFeedbackStyle.Medium;
      case 'heavy':
        return Haptics.ImpactFeedbackStyle.Heavy;
      default:
        return Haptics.ImpactFeedbackStyle.Medium;
    }
  }

  /**
   * Reset vibration settings to defaults
   */
  async resetSettings(): Promise<void> {
    await this.saveSettings(DEFAULT_SETTINGS);
  }

  /**
   * Check if vibration is enabled
   */
  isVibrationEnabled(): boolean {
    return this.isEnabled;
  }
}

// Singleton instance
let vibrationManagerInstance: QuizVibrationManager | null = null;

/**
 * Get or create vibration manager singleton
 */
export function getVibrationManager(): QuizVibrationManager {
  if (!vibrationManagerInstance) {
    vibrationManagerInstance = new QuizVibrationManager();
  }
  return vibrationManagerInstance;
}

/**
 * Convenience function to trigger answer vibration
 */
export async function vibrateAnswer(isCorrect: boolean): Promise<void> {
  const manager = getVibrationManager();
  await manager.triggerVibration({
    type: 'answer',
    data: { isCorrect },
  });
}

/**
 * Convenience function to trigger streak vibration
 */
export async function vibrateStreak(streak: number): Promise<void> {
  const manager = getVibrationManager();
  await manager.triggerVibration({
    type: 'streak',
    data: { streak },
  });
}

/**
 * Convenience function to trigger completion vibration
 */
export async function vibrateCompletion(): Promise<void> {
  const manager = getVibrationManager();
  await manager.triggerVibration({
    type: 'completion',
  });
}

/**
 * Convenience function to trigger warning vibration
 */
export async function vibrateWarning(timeRemaining: number): Promise<void> {
  const manager = getVibrationManager();
  await manager.triggerVibration({
    type: 'warning',
    data: { timeRemaining },
  });
}

/**
 * Convenience function to trigger selection vibration
 */
export async function vibrateSelection(): Promise<void> {
  const manager = getVibrationManager();
  await manager.triggerVibration({
    type: 'selection',
  });
}

/**
 * Load vibration settings
 */
export async function loadVibrationSettings(): Promise<VibrationSettings> {
  const manager = getVibrationManager();
  return manager.getSettings();
}

/**
 * Save vibration settings
 */
export async function saveVibrationSettings(
  settings: VibrationSettings
): Promise<void> {
  const manager = getVibrationManager();
  await manager.saveSettings(settings);
}

/**
 * Update vibration settings
 */
export async function updateVibrationSettings(
  updates: Partial<VibrationSettings>
): Promise<void> {
  const manager = getVibrationManager();
  await manager.updateSettings(updates);
}

/**
 * Reset vibration settings to defaults
 */
export async function resetVibrationSettings(): Promise<void> {
  const manager = getVibrationManager();
  await manager.resetSettings();
}

export default getVibrationManager;