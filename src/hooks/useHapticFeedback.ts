/**
 * Enhanced Haptic Feedback Hook
 *
 * Comprehensive haptic feedback system with:
 * - Intensity levels (light, medium, heavy)
 * - Pattern support (single, double, triple, custom)
 * - Notification types (success, warning, error)
 * - Selection feedback
 * - User preferences support
 * - Accessibility awareness
 * - Platform-specific behavior
 */

import { useCallback, useEffect, useState } from 'react';
import type {
  ImpactFeedbackStyle as ExpoImpactFeedbackStyle,
  NotificationFeedbackType as ExpoNotificationFeedbackType,
} from 'expo-haptics';
import { Haptics, applyHapticSettings, HAPTIC_SETTINGS_KEY } from '@/lib/haptics';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Platform from 'react-native/Libraries/Utilities/Platform';

// Haptic feedback types
export type HapticIntensity = 'light' | 'medium' | 'heavy';
export type HapticPattern = 'single' | 'double' | 'triple' | 'custom';
export type HapticNotificationType = 'success' | 'warning' | 'error';
export type HapticSelectionStyle = 'light' | 'medium';

// Haptic settings interface
export interface HapticSettings {
  enabled: boolean;
  intensity: HapticIntensity;
  reduceMotion: boolean;
}

// Pattern delay configuration (in milliseconds)
const PATTERN_DELAYS = {
  double: 100,
  triple: 100,
};

// Default settings
const DEFAULT_SETTINGS: HapticSettings = {
  enabled: true,
  intensity: 'medium',
  reduceMotion: false,
};


/**
 * Haptic Feedback Hook
 */
export const useHapticFeedback = () => {
  const [settings, setSettings] = useState<HapticSettings>(DEFAULT_SETTINGS);
  const [isLoading, setIsLoading] = useState(true);

  // Load settings on mount
  useEffect(() => {
    loadSettings();
  }, []);

  /**
   * Load haptic settings from AsyncStorage
   */
  const loadSettings = async () => {
    try {
      const savedSettings = await AsyncStorage.getItem(HAPTIC_SETTINGS_KEY);
      if (savedSettings) {
        const parsed = JSON.parse(savedSettings);
        setSettings({ ...DEFAULT_SETTINGS, ...parsed });
        applyHapticSettings(parsed);
      }
    } catch (error) {
      console.error('Failed to load haptic settings:', error);
    } finally {
      setIsLoading(false);
    }
  };

  /**
   * Save haptic settings to AsyncStorage
   */
  const saveSettings = async (newSettings: HapticSettings) => {
    try {
      await AsyncStorage.setItem(HAPTIC_SETTINGS_KEY, JSON.stringify(newSettings));
    } catch (error) {
      console.error('Failed to save haptic settings:', error);
    }
    // Always update local state, even if storage fails
    setSettings(newSettings);
    // ...and the app-wide gate, so the switch takes effect at once everywhere
    applyHapticSettings(newSettings);
  };

  /**
   * Update settings
   */
  const updateSettings = async (updates: Partial<HapticSettings>) => {
    const newSettings = { ...settings, ...updates };
    await saveSettings(newSettings);
  };

  /**
   * Get impact feedback style based on intensity
   */
  const getImpactStyle = (intensity?: HapticIntensity): ExpoImpactFeedbackStyle => {
    const targetIntensity = intensity || settings.intensity;

    switch (targetIntensity) {
      case 'light':
        return Haptics.ImpactFeedbackStyle.Light;
      case 'medium':
        return Haptics.ImpactFeedbackStyle.Medium;
      case 'heavy':
        return Haptics.ImpactFeedbackStyle.Heavy;
      default:
        return Haptics.ImpactFeedbackStyle.Medium;
    }
  };

  /**
   * Trigger impact haptic feedback
   */
  const triggerImpact = useCallback(async (intensity?: HapticIntensity) => {
    if (!settings.enabled || settings.reduceMotion) return;

    try {
      const style = getImpactStyle(intensity);
      await Haptics.impactAsync(style);
    } catch (error) {
      console.error('Haptic impact error:', error);
    }
  }, [settings.enabled, settings.reduceMotion, settings.intensity]);

  /**
   * Trigger selection haptic feedback
   */
  const triggerSelection = useCallback(async (style: HapticSelectionStyle = 'light') => {
    if (!settings.enabled || settings.reduceMotion) return;

    try {
      const selectionStyle = style === 'light'
        ? Haptics.ImpactFeedbackStyle.Light
        : Haptics.ImpactFeedbackStyle.Medium;
      await Haptics.impactAsync(selectionStyle);
    } catch (error) {
      console.error('Haptic selection error:', error);
    }
  }, [settings.enabled, settings.reduceMotion]);

  /**
   * Trigger notification haptic feedback
   */
  const triggerNotification = useCallback(async (type: HapticNotificationType) => {
    if (!settings.enabled || settings.reduceMotion) return;

    try {
      let notificationType: ExpoNotificationFeedbackType;

      switch (type) {
        case 'success':
          notificationType = Haptics.NotificationFeedbackType.Success;
          break;
        case 'warning':
          notificationType = Haptics.NotificationFeedbackType.Warning;
          break;
        case 'error':
          notificationType = Haptics.NotificationFeedbackType.Error;
          break;
        default:
          notificationType = Haptics.NotificationFeedbackType.Success;
      }

      await Haptics.notificationAsync(notificationType);
    } catch (error) {
      console.error('Haptic notification error:', error);
    }
  }, [settings.enabled, settings.reduceMotion]);

  /**
   * Trigger pattern haptic feedback
   */
  const triggerPattern = useCallback(async (pattern: HapticPattern, customDelays?: number[]) => {
    if (!settings.enabled || settings.reduceMotion) return;

    try {
      let delays: number[];

      if (pattern === 'custom' && customDelays) {
        delays = customDelays;
      } else {
        switch (pattern) {
          case 'double':
            delays = [PATTERN_DELAYS.double];
            break;
          case 'triple':
            delays = [PATTERN_DELAYS.triple, PATTERN_DELAYS.triple];
            break;
          default:
            delays = [];
        }
      }

      // Trigger initial impact
      await triggerImpact();

      // Trigger subsequent impacts with delays
      for (const delay of delays) {
        await new Promise(resolve => setTimeout(resolve, delay));
        await triggerImpact();
      }
    } catch (error) {
      console.error('Haptic pattern error:', error);
    }
  }, [settings.enabled, settings.reduceMotion, triggerImpact]);

  /**
   * Button press feedback (light impact)
   */
  const triggerButtonPress = useCallback(async () => {
    await triggerImpact('light');
  }, [triggerImpact]);

  /**
   * Card/selection press feedback (medium impact)
   */
  const triggerCardPress = useCallback(async () => {
    await triggerImpact('medium');
  }, [triggerImpact]);

  /**
   * Toggle/switch feedback (light impact)
   */
  const triggerToggle = useCallback(async () => {
    await triggerSelection('light');
  }, [triggerSelection]);

  /**
   * Success feedback (notification)
   */
  const triggerSuccess = useCallback(async () => {
    await triggerNotification('success');
  }, [triggerNotification]);

  /**
   * Warning feedback (notification)
   */
  const triggerWarning = useCallback(async () => {
    await triggerNotification('warning');
  }, [triggerNotification]);

  /**
   * Error feedback (notification)
   */
  const triggerError = useCallback(async () => {
    await triggerNotification('error');
  }, [triggerNotification]);

  /**
   * Achievement unlock feedback (heavy impact + success)
   */
  const triggerAchievement = useCallback(async () => {
    if (!settings.enabled || settings.reduceMotion) return;

    try {
      await triggerImpact('heavy');
      await new Promise(resolve => setTimeout(resolve, 200));
      await triggerNotification('success');
    } catch (error) {
      console.error('Haptic achievement error:', error);
    }
  }, [settings.enabled, settings.reduceMotion, triggerImpact, triggerNotification]);

  /**
   * Tab change feedback (light impact)
   */
  const triggerTabChange = useCallback(async () => {
    await triggerSelection('light');
  }, [triggerSelection]);

  /**
   * Scroll boundary feedback (light impact)
   */
  const triggerScrollBoundary = useCallback(async () => {
    await triggerImpact('light');
  }, [triggerImpact]);

  /**
   * Long press feedback (medium impact + warning)
   */
  const triggerLongPress = useCallback(async () => {
    if (!settings.enabled || settings.reduceMotion) return;

    try {
      await triggerImpact('medium');
      await new Promise(resolve => setTimeout(resolve, 100));
      await triggerNotification('warning');
    } catch (error) {
      console.error('Haptic long press error:', error);
    }
  }, [settings.enabled, settings.reduceMotion, triggerImpact, triggerNotification]);

  /**
   * Refresh feedback (medium impact)
   */
  const triggerRefresh = useCallback(async () => {
    await triggerImpact('medium');
  }, [triggerImpact]);

  /**
   * Delete/remove feedback (heavy impact)
   */
  const triggerDelete = useCallback(async () => {
    await triggerImpact('heavy');
  }, [triggerImpact]);

  /**
   * Enable/disable haptic feedback
   */
  const setEnabled = useCallback(async (enabled: boolean) => {
    await updateSettings({ enabled });
  }, [updateSettings]);

  /**
   * Set haptic intensity
   */
  const setIntensity = useCallback(async (intensity: HapticIntensity) => {
    await updateSettings({ intensity });
  }, [updateSettings]);

  /**
   * Set reduce motion (accessibility)
   */
  const setReduceMotion = useCallback(async (reduceMotion: boolean) => {
    await updateSettings({ reduceMotion });
  }, [updateSettings]);

  /**
   * Reset settings to defaults
   */
  const resetSettings = useCallback(async () => {
    await saveSettings(DEFAULT_SETTINGS);
  }, [saveSettings]);

  return {
    // Settings
    settings,
    isLoading,

    // Core methods
    triggerImpact,
    triggerSelection,
    triggerNotification,
    triggerPattern,

    // Preset interactions
    triggerButtonPress,
    triggerCardPress,
    triggerToggle,
    triggerSuccess,
    triggerWarning,
    triggerError,
    triggerAchievement,
    triggerTabChange,
    triggerScrollBoundary,
    triggerLongPress,
    triggerRefresh,
    triggerDelete,

    // Settings management
    updateSettings,
    setEnabled,
    setIntensity,
    setReduceMotion,
    resetSettings,
    loadSettings,
  };
};