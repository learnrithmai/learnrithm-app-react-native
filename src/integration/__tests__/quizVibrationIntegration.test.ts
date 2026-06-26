/**
 * Quiz Vibration Integration Tests
 *
 * Tests vibration integration in quiz flows:
 * - Answer submission vibrations
 * - Streak achievement vibrations
 * - Quiz completion vibrations
 * - Warning vibrations
 * - Settings persistence
 */

import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import { QuizVibrationManager } from '@/utils/quizVibrationManager';
import { useQuizVibration } from '@/hooks/useQuizVibration';
import { loadVibrationSettings, saveVibrationSettings } from '@/utils/quizVibrationManager';
import type { VibrationSettings } from '@/types/quizVibration';

// Mock expo-haptics
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(),
  notificationAsync: jest.fn(),
  ImpactFeedbackStyle: {
    Light: 'light',
    Medium: 'medium',
    Heavy: 'heavy',
  },
  NotificationFeedbackType: {
    Success: 'success',
    Error: 'error',
    Warning: 'warning',
  },
}));

// Mock AsyncStorage
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
}));

import * as Haptics from 'expo-haptics';
import AsyncStorage from '@react-native-async-storage/async-storage';

describe('Quiz Vibration Integration', () => {
  let vibrationManager: QuizVibrationManager;

  beforeEach(() => {
    jest.clearAllMocks();
    vibrationManager = new QuizVibrationManager();
  });

  describe('Answer Submission Flow', () => {
    test('should trigger correct answer vibration on correct submission', async () => {
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(
        JSON.stringify({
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
        })
      );

      await vibrationManager.loadSettings();

      // Simulate correct answer
      await vibrationManager.triggerVibration({
        type: 'answer',
        data: { isCorrect: true },
      });

      expect(Haptics.notificationAsync).toHaveBeenCalledWith(Haptics.NotificationFeedbackType.Success);
    });

    test('should trigger wrong answer vibration on incorrect submission', async () => {
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(
        JSON.stringify({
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
        })
      );

      await vibrationManager.loadSettings();

      // Simulate wrong answer
      await vibrationManager.triggerVibration({
        type: 'answer',
        data: { isCorrect: false },
      });

      expect(Haptics.notificationAsync).toHaveBeenCalledWith(Haptics.NotificationFeedbackType.Error);
    });

    test('should not vibrate when disabled', async () => {
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(
        JSON.stringify({
          enabled: false,
          intensity: 'medium',
          patterns: {
            correctAnswer: 'success',
            wrongAnswer: 'error',
            streak: 'double_tap',
            completion: 'triple_tap',
            selection: 'light',
            warning: 'warning',
          },
        })
      );

      await vibrationManager.loadSettings();

      // Simulate correct answer
      await vibrationManager.triggerVibration({
        type: 'answer',
        data: { isCorrect: true },
      });

      expect(Haptics.notificationAsync).not.toHaveBeenCalled();
    });
  });

  describe('Streak Achievement Flow', () => {
    test('should trigger streak vibration on 3+ streak', async () => {
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(
        JSON.stringify({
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
        })
      );

      await vibrationManager.loadSettings();

      // Simulate streak achievement
      await vibrationManager.triggerVibration({
        type: 'streak',
        data: { streak: 3 },
      });

      expect(Haptics.impactAsync).toHaveBeenCalledWith(Haptics.ImpactFeedbackStyle.Medium);
    });

    test('should use custom streak pattern when configured', async () => {
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(
        JSON.stringify({
          enabled: true,
          intensity: 'heavy',
          patterns: {
            correctAnswer: 'success',
            wrongAnswer: 'error',
            streak: 'triple_tap',
            completion: 'triple_tap',
            selection: 'light',
            warning: 'warning',
          },
        })
      );

      await vibrationManager.loadSettings();

      // Simulate streak achievement
      await vibrationManager.triggerVibration({
        type: 'streak',
        data: { streak: 5 },
      });

      expect(Haptics.impactAsync).toHaveBeenCalledWith(Haptics.ImpactFeedbackStyle.Heavy);
    });
  });

  describe('Quiz Completion Flow', () => {
    test('should trigger completion vibration on quiz finish', async () => {
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(
        JSON.stringify({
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
        })
      );

      await vibrationManager.loadSettings();

      // Simulate quiz completion
      await vibrationManager.triggerVibration({
        type: 'completion',
      });

      expect(Haptics.impactAsync).toHaveBeenCalledWith(Haptics.ImpactFeedbackStyle.Heavy);
    });

    test('should use custom completion pattern when configured', async () => {
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(
        JSON.stringify({
          enabled: true,
          intensity: 'heavy',
          patterns: {
            correctAnswer: 'success',
            wrongAnswer: 'error',
            streak: 'double_tap',
            completion: 'double_tap',
            selection: 'light',
            warning: 'warning',
          },
        })
      );

      await vibrationManager.loadSettings();

      // Simulate quiz completion
      await vibrationManager.triggerVibration({
        type: 'completion',
      });

      expect(Haptics.impactAsync).toHaveBeenCalledWith(Haptics.ImpactFeedbackStyle.Medium);
    });
  });

  describe('Warning Flow', () => {
    test('should trigger warning vibration on time warning', async () => {
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(
        JSON.stringify({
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
        })
      );

      await vibrationManager.loadSettings();

      // Simulate time warning
      await vibrationManager.triggerVibration({
        type: 'warning',
        data: { timeRemaining: 10 },
      });

      expect(Haptics.notificationAsync).toHaveBeenCalledWith(Haptics.NotificationFeedbackType.Warning);
    });
  });

  describe('Selection Flow', () => {
    test('should trigger selection vibration on answer selection', async () => {
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(
        JSON.stringify({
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
        })
      );

      await vibrationManager.loadSettings();

      // Simulate answer selection
      await vibrationManager.triggerVibration({
        type: 'selection',
      });

      expect(Haptics.impactAsync).toHaveBeenCalledWith(Haptics.ImpactFeedbackStyle.Light);
    });
  });

  describe('Settings Persistence', () => {
    test('should save and load vibration settings', async () => {
      const customSettings: VibrationSettings = {
        enabled: true,
        intensity: 'heavy',
        patterns: {
          correctAnswer: 'double_tap',
          wrongAnswer: 'heavy',
          streak: 'triple_tap',
          completion: 'triple_tap',
          selection: 'medium',
          warning: 'warning',
        },
      };

      (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(JSON.stringify(customSettings));

      // Save settings
      await saveVibrationSettings(customSettings);
      expect(AsyncStorage.setItem).toHaveBeenCalledWith(
        'quiz_vibration_settings',
        JSON.stringify(customSettings)
      );

      // Load settings
      const loadedSettings = await loadVibrationSettings();
      expect(loadedSettings.intensity).toBe('heavy');
      expect(loadedSettings.patterns.correctAnswer).toBe('double_tap');
    });

    test('should update individual settings', async () => {
      const initialSettings: VibrationSettings = {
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

      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(JSON.stringify(initialSettings));
      (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);

      await vibrationManager.loadSettings();

      // Update intensity
      await vibrationManager.setIntensity('heavy');

      expect(AsyncStorage.setItem).toHaveBeenCalled();

      const updatedSettings = vibrationManager.getSettings();
      expect(updatedSettings.intensity).toBe('heavy');
      expect(updatedSettings.patterns.correctAnswer).toBe('success'); // Should remain unchanged
    });

    test('should reset settings to defaults', async () => {
      (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);

      await vibrationManager.resetSettings();

      const settings = vibrationManager.getSettings();
      expect(settings.enabled).toBe(true);
      expect(settings.intensity).toBe('medium');
      expect(settings.patterns.correctAnswer).toBe('success');
      expect(settings.patterns.wrongAnswer).toBe('error');
    });
  });

  describe('Vibration Intensity', () => {
    test('should apply intensity to impact vibrations', async () => {
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(
        JSON.stringify({
          enabled: true,
          intensity: 'heavy',
          patterns: {
            correctAnswer: 'light',
            wrongAnswer: 'error',
            streak: 'double_tap',
            completion: 'triple_tap',
            selection: 'light',
            warning: 'warning',
          },
        })
      );

      await vibrationManager.loadSettings();

      // Light pattern with heavy intensity should still use light impact
      await vibrationManager.vibrate('light');

      expect(Haptics.impactAsync).toHaveBeenCalledWith(Haptics.ImpactFeedbackStyle.Light);
    });
  });

  describe('Error Handling', () => {
    test('should handle storage errors gracefully', async () => {
      (AsyncStorage.getItem as jest.Mock).mockRejectedValue(new Error('Storage error'));

      await vibrationManager.loadSettings();

      // Should fall back to defaults
      const settings = vibrationManager.getSettings();
      expect(settings.enabled).toBe(true);
      expect(settings.intensity).toBe('medium');
    });

    test('should handle invalid stored data', async () => {
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue('invalid json');

      await vibrationManager.loadSettings();

      // Should fall back to defaults
      const settings = vibrationManager.getSettings();
      expect(settings.enabled).toBe(true);
      expect(settings.intensity).toBe('medium');
    });

    test('should handle vibration errors gracefully', async () => {
      (Haptics.impactAsync as jest.Mock).mockRejectedValue(new Error('Vibration error'));

      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(
        JSON.stringify({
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
        })
      );

      await vibrationManager.loadSettings();

      // Should not throw
      await expect(vibrationManager.vibrate('light')).resolves.not.toThrow();
    });
  });
});