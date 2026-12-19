/**
 * Quiz Vibration Manager Tests
 *
 * Tests vibration functionality including:
 * - Settings management
 * - Pattern triggering
 * - Event-based vibrations
 * - Custom patterns
 */

import {
  QuizVibrationManager,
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
import type { VibrationSettings, VibrationPattern, VibrationEvent } from '@/types/quizVibration';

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
import { __resetHapticsForTests, applyHapticSettings } from '@/lib/haptics';

describe('QuizVibrationManager', () => {
  let manager: QuizVibrationManager;

  beforeEach(() => {
    jest.clearAllMocks();
    // The app-wide haptics gate reads its own on/off setting from AsyncStorage.
    // This suite's getItem mock answers every key with quiz-vibration JSON, so
    // pin the gate to "on" instead of letting it read that.
    __resetHapticsForTests();
    applyHapticSettings({ enabled: true });
    manager = getVibrationManager();
  });

  describe('Settings Management', () => {
    test('should load default settings when no settings are stored', async () => {
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(null);

      await manager.loadSettings();

      const settings = manager.getSettings();
      expect(settings.enabled).toBe(true);
      expect(settings.intensity).toBe('medium');
      expect(settings.patterns.correctAnswer).toBe('success');
      expect(settings.patterns.wrongAnswer).toBe('error');
    });

    test('should save and load settings', async () => {
      const customSettings: VibrationSettings = {
        enabled: false,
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

      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(JSON.stringify(customSettings));
      (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);

      await manager.saveSettings(customSettings);
      await manager.loadSettings();

      const loadedSettings = manager.getSettings();
      expect(loadedSettings.enabled).toBe(false);
      expect(loadedSettings.intensity).toBe('heavy');
      expect(loadedSettings.patterns.correctAnswer).toBe('double_tap');
    });

    test('should update settings partially', async () => {
      (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);

      await manager.updateSettings({ enabled: false });

      const settings = manager.getSettings();
      expect(settings.enabled).toBe(false);
      expect(settings.intensity).toBe('medium'); // Should remain unchanged
    });

    test('should reset settings to defaults', async () => {
      (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);

      await manager.resetSettings();

      const settings = manager.getSettings();
      expect(settings.enabled).toBe(true);
      expect(settings.intensity).toBe('medium');
      expect(settings.patterns.correctAnswer).toBe('success');
    });
  });

  describe('Vibration Control', () => {
    test('should enable/disable vibration', async () => {
      (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);

      await manager.setEnabled(false);
      expect(manager.isVibrationEnabled()).toBe(false);

      await manager.setEnabled(true);
      expect(manager.isVibrationEnabled()).toBe(true);
    });

    test('should set vibration intensity', async () => {
      (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);

      await manager.setIntensity('heavy');
      expect(manager.getSettings().intensity).toBe('heavy');
    });
  });

  describe('Pattern Vibration', () => {
    test('should vibrate with light pattern', async () => {
      await manager.vibrate('light');

      expect(Haptics.impactAsync).toHaveBeenCalledWith(Haptics.ImpactFeedbackStyle.Light);
    });

    test('should vibrate with medium pattern', async () => {
      await manager.vibrate('medium');

      expect(Haptics.impactAsync).toHaveBeenCalledWith(Haptics.ImpactFeedbackStyle.Medium);
    });

    test('should vibrate with heavy pattern', async () => {
      await manager.vibrate('heavy');

      expect(Haptics.impactAsync).toHaveBeenCalledWith(Haptics.ImpactFeedbackStyle.Heavy);
    });

    test('should vibrate with success pattern', async () => {
      await manager.vibrate('success');

      expect(Haptics.notificationAsync).toHaveBeenCalledWith(Haptics.NotificationFeedbackType.Success);
    });

    test('should vibrate with error pattern', async () => {
      await manager.vibrate('error');

      expect(Haptics.notificationAsync).toHaveBeenCalledWith(Haptics.NotificationFeedbackType.Error);
    });

    test('should vibrate with warning pattern', async () => {
      await manager.vibrate('warning');

      expect(Haptics.notificationAsync).toHaveBeenCalledWith(Haptics.NotificationFeedbackType.Warning);
    });

    test('should vibrate with double tap pattern', async () => {
      await manager.vibrate('double_tap');

      expect(Haptics.impactAsync).toHaveBeenCalledWith(Haptics.ImpactFeedbackStyle.Medium);
      expect(Haptics.impactAsync).toHaveBeenCalledTimes(2); // Double tap = 2 calls
    });
  });

  describe('Event-Based Vibration', () => {
    test('should trigger correct answer vibration', async () => {
      const event: VibrationEvent = {
        type: 'answer',
        data: { isCorrect: true },
      };

      await manager.triggerVibration(event);

      expect(Haptics.notificationAsync).toHaveBeenCalledWith(Haptics.NotificationFeedbackType.Success);
    });

    test('should trigger wrong answer vibration', async () => {
      const event: VibrationEvent = {
        type: 'answer',
        data: { isCorrect: false },
      };

      await manager.triggerVibration(event);

      expect(Haptics.notificationAsync).toHaveBeenCalledWith(Haptics.NotificationFeedbackType.Error);
    });

    test('should trigger streak vibration', async () => {
      const event: VibrationEvent = {
        type: 'streak',
        data: { streak: 5 },
      };

      await manager.triggerVibration(event);

      expect(Haptics.impactAsync).toHaveBeenCalledWith(Haptics.ImpactFeedbackStyle.Medium);
    });

    test('should trigger completion vibration', async () => {
      const event: VibrationEvent = {
        type: 'completion',
      };

      await manager.triggerVibration(event);

      expect(Haptics.impactAsync).toHaveBeenCalledWith(Haptics.ImpactFeedbackStyle.Heavy);
    });

    test('should trigger warning vibration', async () => {
      const event: VibrationEvent = {
        type: 'warning',
        data: { timeRemaining: 10 },
      };

      await manager.triggerVibration(event);

      expect(Haptics.notificationAsync).toHaveBeenCalledWith(Haptics.NotificationFeedbackType.Warning);
    });

    test('should trigger selection vibration', async () => {
      const event: VibrationEvent = {
        type: 'selection',
      };

      await manager.triggerVibration(event);

      expect(Haptics.impactAsync).toHaveBeenCalledWith(Haptics.ImpactFeedbackStyle.Light);
    });
  });

  describe('Disabled State', () => {
    test('should not vibrate when disabled', async () => {
      (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);

      await manager.setEnabled(false);
      await manager.vibrate('medium');

      expect(Haptics.impactAsync).not.toHaveBeenCalled();
    });

    test('should not trigger event vibrations when disabled', async () => {
      (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);

      await manager.setEnabled(false);

      const event: VibrationEvent = {
        type: 'answer',
        data: { isCorrect: true },
      };

      await manager.triggerVibration(event);

      expect(Haptics.notificationAsync).not.toHaveBeenCalled();
    });
  });

  describe('Custom Patterns', () => {
    test('should vibrate with custom intervals', async () => {
      // Mock setTimeout to speed up test
      jest.spyOn(global, 'setTimeout').mockImplementation((cb: any) => cb() as any);

      const customConfig = {
        pattern: 'custom' as VibrationPattern,
        intensity: 'heavy' as 'light' | 'medium' | 'heavy',
        intervals: [100, 200, 100],
      };

      await manager.vibrateCustom(customConfig);

      expect(Haptics.impactAsync).toHaveBeenCalledWith(Haptics.ImpactFeedbackStyle.Heavy);
      expect(Haptics.impactAsync).toHaveBeenCalledTimes(3);

      // Restore setTimeout
      (global.setTimeout as any).mockRestore();
    });
  });
});

describe('Convenience Functions', () => {
  let manager: QuizVibrationManager;

  beforeEach(async () => {
    jest.clearAllMocks();
    manager = getVibrationManager();
    // Initialize with default settings
    (AsyncStorage.getItem as jest.Mock).mockResolvedValue(null);
    await manager.loadSettings();
  });

  test('vibrateAnswer should trigger correct vibration', async () => {
    await vibrateAnswer(true);

    expect(Haptics.notificationAsync).toHaveBeenCalledWith(Haptics.NotificationFeedbackType.Success);
  });

  test('vibrateAnswer should trigger error vibration for wrong answer', async () => {
    await vibrateAnswer(false);

    expect(Haptics.notificationAsync).toHaveBeenCalledWith(Haptics.NotificationFeedbackType.Error);
  });

  test('vibrateStreak should trigger streak vibration', async () => {
    await vibrateStreak(5);

    expect(Haptics.impactAsync).toHaveBeenCalledWith(Haptics.ImpactFeedbackStyle.Medium);
  });

  test('vibrateCompletion should trigger completion vibration', async () => {
    await vibrateCompletion();

    expect(Haptics.impactAsync).toHaveBeenCalledWith(Haptics.ImpactFeedbackStyle.Heavy);
  });

  test('vibrateWarning should trigger warning vibration', async () => {
    await vibrateWarning(10);

    expect(Haptics.notificationAsync).toHaveBeenCalledWith(Haptics.NotificationFeedbackType.Warning);
  });

  test('vibrateSelection should trigger selection vibration', async () => {
    await vibrateSelection();

    expect(Haptics.impactAsync).toHaveBeenCalledWith(Haptics.ImpactFeedbackStyle.Light);
  });
});

describe('Settings Storage Functions', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('loadVibrationSettings should load settings from manager', async () => {
    (AsyncStorage.getItem as jest.Mock).mockResolvedValue(
      JSON.stringify({
        enabled: true,
        intensity: 'heavy',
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

    const settings = await loadVibrationSettings();

    expect(settings.intensity).toBe('heavy');
    expect(settings.patterns.streak).toBe('double_tap');
  });

  test('saveVibrationSettings should save settings via manager', async () => {
    (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);

    const settings: VibrationSettings = {
      enabled: false,
      intensity: 'light',
      patterns: {
        correctAnswer: 'heavy',
        wrongAnswer: 'heavy',
        streak: 'triple_tap',
        completion: 'triple_tap',
        selection: 'medium',
        warning: 'warning',
      },
    };

    await saveVibrationSettings(settings);

    expect(AsyncStorage.setItem).toHaveBeenCalledWith(
      'quiz_vibration_settings',
      JSON.stringify(settings)
    );
  });

  test('updateVibrationSettings should update settings via manager', async () => {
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
    (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);

    await updateVibrationSettings({ intensity: 'heavy' });

    expect(AsyncStorage.setItem).toHaveBeenCalled();
  });

  test('resetVibrationSettings should reset to defaults', async () => {
    (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);

    await resetVibrationSettings();

    expect(AsyncStorage.setItem).toHaveBeenCalled();
  });
});