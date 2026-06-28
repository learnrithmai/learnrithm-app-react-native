/**
 * Quiz Sound Manager Tests
 *
 * TDD tests for quiz sound effects system
 */

import {
  quizSoundManager,
  SoundSettings,
  SoundEffectType,
  HapticPatternType,
} from '../quizSoundManager';

// Mock expo-haptics
jest.mock('expo-haptics', () => ({
  Haptics: {
    impactAsync: jest.fn(),
    notificationAsync: jest.fn(),
    selectionAsync: jest.fn(),
  },
  ImpactFeedbackStyle: {
    Light: 'light',
    Medium: 'medium',
    Heavy: 'heavy',
  },
  NotificationFeedbackType: {
    Success: 'success',
    Warning: 'warning',
    Error: 'error',
  },
}));

import { Haptics, ImpactFeedbackStyle, NotificationFeedbackType } from 'expo-haptics';

describe('quizSoundManager', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    // Reset to default settings
    quizSoundManager.resetSettings();
  });

  afterEach(() => {
    quizSoundManager.cleanup();
  });

  describe('initialization', () => {
    it('should initialize with default settings', () => {
      const settings = quizSoundManager.getSettings();

      expect(settings.soundsEnabled).toBe(true);
      expect(settings.hapticsEnabled).toBe(true);
      expect(settings.masterVolume).toBe(1);
      expect(settings.correctSoundEnabled).toBe(true);
      expect(settings.incorrectSoundEnabled).toBe(true);
      expect(settings.completionSoundEnabled).toBe(true);
      expect(settings.streakSoundEnabled).toBe(true);
    });

    it('should load saved settings from storage', async () => {
      const mockSettings: SoundSettings = {
        soundsEnabled: false,
        hapticsEnabled: false,
        masterVolume: 0.5,
        correctSoundEnabled: true,
        incorrectSoundEnabled: true,
        completionSoundEnabled: true,
        streakSoundEnabled: true,
      };

      // Mock AsyncStorage
      const AsyncStorage = require('@react-native-async-storage/async-storage');
      AsyncStorage.getItem.mockResolvedValueOnce(JSON.stringify(mockSettings));

      await quizSoundManager.loadSettings();

      const settings = quizSoundManager.getSettings();
      expect(settings).toEqual(mockSettings);
    });
  });

  describe('sound playback', () => {
    it('should play correct sound with haptic feedback', async () => {
      await quizSoundManager.playSound('correct');

      expect(Haptics.notificationAsync).toHaveBeenCalledWith(
        NotificationFeedbackType.Success
      );
    });

    it('should play incorrect sound with error haptic', async () => {
      await quizSoundManager.playSound('incorrect');

      expect(Haptics.notificationAsync).toHaveBeenCalledWith(
        NotificationFeedbackType.Error
      );
    });

    it('should play completion sound with success haptic', async () => {
      await quizSoundManager.playSound('completion');

      expect(Haptics.notificationAsync).toHaveBeenCalledWith(
        NotificationFeedbackType.Success
      );
    });

    it('should not play sound when sounds are disabled', async () => {
      quizSoundManager.updateSettings({ soundsEnabled: false });

      await quizSoundManager.playSound('correct');

      // Haptic should still be triggered (it's checked separately)
      expect(Haptics.notificationAsync).toHaveBeenCalledWith(
        NotificationFeedbackType.Success
      );
    });

    it('should not trigger haptic when haptics are disabled', async () => {
      quizSoundManager.updateSettings({ hapticsEnabled: false });

      await quizSoundManager.playSound('correct');

      expect(Haptics.notificationAsync).not.toHaveBeenCalled();
    });

    it('should play sound with custom volume', async () => {
      await quizSoundManager.playSound('correct', { customVolume: 0.5 });

      // Just verify it doesn't throw - custom volume is handled internally
      expect(Haptics.notificationAsync).toHaveBeenCalledWith(
        NotificationFeedbackType.Success
      );
    });

    it('should play haptic only when specified', async () => {
      await quizSoundManager.playSound('correct', { hapticOnly: true });

      expect(Haptics.notificationAsync).toHaveBeenCalled();
    });

    it('should play sound only when specified', async () => {
      await quizSoundManager.playSound('correct', { soundOnly: true });

      // soundOnly skips haptic
      expect(Haptics.notificationAsync).not.toHaveBeenCalled();
    });
  });

  describe('sound settings', () => {
    it('should update individual settings', () => {
      const initialVolume = quizSoundManager.getSettings().masterVolume;
      quizSoundManager.updateSettings({ masterVolume: 0.7 });

      expect(quizSoundManager.getSettings().masterVolume).toBe(0.7);
      expect(quizSoundManager.getSettings().masterVolume).not.toBe(initialVolume);
    });

    it('should update multiple settings at once', () => {
      quizSoundManager.updateSettings({
        soundsEnabled: false,
        masterVolume: 0.5,
        hapticsEnabled: false,
      });

      const settings = quizSoundManager.getSettings();
      expect(settings.soundsEnabled).toBe(false);
      expect(settings.masterVolume).toBe(0.5);
      expect(settings.hapticsEnabled).toBe(false);
    });

    it('should mute all sounds when mute is called', () => {
      quizSoundManager.mute();

      expect(quizSoundManager.getSettings().soundsEnabled).toBe(false);
    });

    it('should unmute when unmute is called', () => {
      quizSoundManager.mute();
      quizSoundManager.unmute();

      expect(quizSoundManager.getSettings().soundsEnabled).toBe(true);
    });

    it('should set volume when setVolume is called', () => {
      quizSoundManager.setVolume(0.8);

      expect(quizSoundManager.getSettings().masterVolume).toBe(0.8);
    });

    it('should clamp volume between 0 and 1', () => {
      quizSoundManager.setVolume(1.5);
      expect(quizSoundManager.getSettings().masterVolume).toBe(1);

      quizSoundManager.setVolume(-0.5);
      expect(quizSoundManager.getSettings().masterVolume).toBe(0);
    });
  });

  describe('haptic feedback', () => {
    it('should trigger light haptic', async () => {
      await quizSoundManager.triggerHaptic('light');

      expect(Haptics.impactAsync).toHaveBeenCalledWith(ImpactFeedbackStyle.Light);
    });

    it('should trigger medium haptic', async () => {
      await quizSoundManager.triggerHaptic('medium');

      expect(Haptics.impactAsync).toHaveBeenCalledWith(ImpactFeedbackStyle.Medium);
    });

    it('should trigger heavy haptic', async () => {
      await quizSoundManager.triggerHaptic('heavy');

      expect(Haptics.impactAsync).toHaveBeenCalledWith(ImpactFeedbackStyle.Heavy);
    });

    it('should trigger success notification haptic', async () => {
      await quizSoundManager.triggerHaptic('success');

      expect(Haptics.notificationAsync).toHaveBeenCalledWith(
        NotificationFeedbackType.Success
      );
    });

    it('should trigger warning notification haptic', async () => {
      await quizSoundManager.triggerHaptic('warning');

      expect(Haptics.notificationAsync).toHaveBeenCalledWith(
        NotificationFeedbackType.Warning
      );
    });

    it('should trigger error notification haptic', async () => {
      await quizSoundManager.triggerHaptic('error');

      expect(Haptics.notificationAsync).toHaveBeenCalledWith(
        NotificationFeedbackType.Error
      );
    });

    it('should not trigger haptic when haptics are disabled', async () => {
      quizSoundManager.updateSettings({ hapticsEnabled: false });

      await quizSoundManager.triggerHaptic('success');

      expect(Haptics.notificationAsync).not.toHaveBeenCalled();
    });
  });

  describe('settings persistence', () => {
    it('should save settings to storage', async () => {
      const AsyncStorage = require('@react-native-async-storage/async-storage');
      AsyncStorage.setItem.mockResolvedValueOnce(undefined);

      const newSettings = {
        soundsEnabled: false,
        masterVolume: 0.6,
      };

      await quizSoundManager.saveSettings();

      expect(AsyncStorage.setItem).toHaveBeenCalledWith(
        'quiz_sound_settings',
        expect.stringContaining('"soundsEnabled":false')
      );
    });

    it('should load settings from storage', async () => {
      const mockSettings: SoundSettings = {
        soundsEnabled: false,
        hapticsEnabled: false,
        masterVolume: 0.4,
        correctSoundEnabled: true,
        incorrectSoundEnabled: false,
        completionSoundEnabled: true,
        streakSoundEnabled: true,
      };

      const AsyncStorage = require('@react-native-async-storage/async-storage');
      AsyncStorage.getItem.mockResolvedValueOnce(JSON.stringify(mockSettings));

      await quizSoundManager.loadSettings();

      expect(quizSoundManager.getSettings()).toEqual(mockSettings);
    });

    it('should use default settings when storage is empty', async () => {
      const AsyncStorage = require('@react-native-async-storage/async-storage');
      AsyncStorage.getItem.mockResolvedValueOnce(null);

      await quizSoundManager.loadSettings();

      expect(quizSoundManager.getSettings().soundsEnabled).toBe(true);
      expect(quizSoundManager.getSettings().masterVolume).toBe(1);
    });
  });

  describe('sound effect types', () => {
    it('should play correct sound when enabled', async () => {
      await quizSoundManager.playSound('correct');

      expect(Haptics.notificationAsync).toHaveBeenCalledWith(
        NotificationFeedbackType.Success
      );
    });

    it('should not play correct sound when disabled', async () => {
      quizSoundManager.updateSettings({ correctSoundEnabled: false });

      await quizSoundManager.playSound('correct');

      // Should still trigger haptic even when sound type is disabled
      expect(Haptics.notificationAsync).toHaveBeenCalledWith(
        NotificationFeedbackType.Success
      );
    });

    it('should play incorrect sound when enabled', async () => {
      await quizSoundManager.playSound('incorrect');

      expect(Haptics.notificationAsync).toHaveBeenCalledWith(
        NotificationFeedbackType.Error
      );
    });

    it('should not play incorrect sound when disabled', async () => {
      quizSoundManager.updateSettings({ incorrectSoundEnabled: false });

      await quizSoundManager.playSound('incorrect');

      // Should still trigger haptic even when sound type is disabled
      expect(Haptics.notificationAsync).toHaveBeenCalledWith(
        NotificationFeedbackType.Error
      );
    });
  });

  describe('cleanup', () => {
    it('should cleanup resources', async () => {
      await quizSoundManager.playSound('correct');
      await quizSoundManager.cleanup();

      // Just verify cleanup doesn't throw
      const state = quizSoundManager.getState();
      expect(state.isPlaying).toBe(false);
    });
  });
});
