/**
 * useQuizVibration Hook
 *
 * React hook for managing vibration feedback in quiz components.
 * Provides convenient functions for triggering different vibration patterns.
 */

import { useState, useEffect } from 'react';
import {
  getVibrationManager,
  vibrateAnswer,
  vibrateStreak,
  vibrateCompletion,
  vibrateWarning,
  vibrateSelection,
  loadVibrationSettings,
  saveVibrationSettings,
  updateVibrationSettings,
  resetVibrationSettings,
} from '@/utils/quizVibrationManager';
import type { VibrationSettings, VibrationPattern } from '@/types/quizVibration';

export function useQuizVibration() {
  const [settings, setSettings] = useState<VibrationSettings>({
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
  });
  const [isLoading, setIsLoading] = useState(true);

  // Load settings on mount
  useEffect(() => {
    const loadSettings = async () => {
      try {
        const loadedSettings = await loadVibrationSettings();
        setSettings(loadedSettings);
      } catch (error) {
        console.error('[useQuizVibration] Failed to load settings:', error);
      } finally {
        setIsLoading(false);
      }
    };

    loadSettings();
  }, []);

  // Trigger answer vibration
  const triggerAnswerVibration = async (isCorrect: boolean) => {
    if (!settings.enabled) return;
    await vibrateAnswer(isCorrect);
  };

  // Trigger streak vibration
  const triggerStreakVibration = async (streak: number) => {
    if (!settings.enabled) return;
    await vibrateStreak(streak);
  };

  // Trigger completion vibration
  const triggerCompletionVibration = async () => {
    if (!settings.enabled) return;
    await vibrateCompletion();
  };

  // Trigger warning vibration
  const triggerWarningVibration = async (timeRemaining: number) => {
    if (!settings.enabled) return;
    await vibrateWarning(timeRemaining);
  };

  // Trigger selection vibration
  const triggerSelectionVibration = async () => {
    if (!settings.enabled) return;
    await vibrateSelection();
  };

  // Update settings
  const updateSettings = async (updates: Partial<VibrationSettings>) => {
    try {
      const newSettings = { ...settings, ...updates };
      await saveVibrationSettings(newSettings);
      setSettings(newSettings);
    } catch (error) {
      console.error('[useQuizVibration] Failed to update settings:', error);
      throw error;
    }
  };

  // Toggle vibration enabled state
  const toggleEnabled = async () => {
    try {
      const newSettings = { ...settings, enabled: !settings.enabled };
      await saveVibrationSettings(newSettings);
      setSettings(newSettings);
    } catch (error) {
      console.error('[useQuizVibration] Failed to toggle enabled:', error);
      throw error;
    }
  };

  // Set vibration intensity
  const setIntensity = async (intensity: 'light' | 'medium' | 'heavy') => {
    try {
      const newSettings = { ...settings, intensity };
      await saveVibrationSettings(newSettings);
      setSettings(newSettings);
    } catch (error) {
      console.error('[useQuizVibration] Failed to set intensity:', error);
      throw error;
    }
  };

  // Set vibration pattern for specific event
  const setPattern = async (
    event: keyof VibrationSettings['patterns'],
    pattern: VibrationPattern
  ) => {
    try {
      const newSettings = {
        ...settings,
        patterns: {
          ...settings.patterns,
          [event]: pattern,
        },
      };
      await saveVibrationSettings(newSettings);
      setSettings(newSettings);
    } catch (error) {
      console.error('[useQuizVibration] Failed to set pattern:', error);
      throw error;
    }
  };

  // Reset settings to defaults
  const resetSettings = async () => {
    try {
      await resetVibrationSettings();
      const defaultSettings: VibrationSettings = {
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
      };
      setSettings(defaultSettings);
    } catch (error) {
      console.error('[useQuizVibration] Failed to reset settings:', error);
      throw error;
    }
  };

  // Test current vibration pattern
  const testVibration = async (pattern?: VibrationPattern) => {
    if (!settings.enabled) return;
    const manager = getVibrationManager();
    if (pattern) {
      await manager.vibrate(pattern);
    } else {
      // Test default medium vibration
      await manager.vibrate('medium');
    }
  };

  return {
    settings,
    isLoading,
    triggerAnswerVibration,
    triggerStreakVibration,
    triggerCompletionVibration,
    triggerWarningVibration,
    triggerSelectionVibration,
    updateSettings,
    toggleEnabled,
    setIntensity,
    setPattern,
    resetSettings,
    testVibration,
    isEnabled: settings.enabled,
    intensity: settings.intensity,
  };
}