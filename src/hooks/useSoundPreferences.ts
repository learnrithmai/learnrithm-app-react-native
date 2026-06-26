/**
 * Sound Preferences Hook
 *
 * Convenience hook for managing user sound preferences with automatic
 * persistence and integration with the sound settings context.
 */

import { useState, useEffect, useCallback } from 'react';
import { useSoundSettings } from '@/context/SoundSettingsContext';
import type { SoundSettings, SoundEffectType } from '@/types/quizSoundEffects';

export interface UseSoundPreferencesReturn {
  // Current settings
  settings: SoundSettings;
  isMuted: boolean;
  volume: number;
  hapticsEnabled: boolean;

  // Individual sound preferences
  correctSoundEnabled: boolean;
  incorrectSoundEnabled: boolean;
  completionSoundEnabled: boolean;
  streakSoundEnabled: boolean;

  // Actions
  toggleMute: () => Promise<void>;
  setVolume: (volume: number) => Promise<void>;
  toggleHaptics: () => Promise<void>;
  toggleCorrectSound: () => Promise<void>;
  toggleIncorrectSound: () => Promise<void>;
  toggleCompletionSound: () => Promise<void>;
  toggleStreakSound: () => Promise<void>;
  resetAllSettings: () => Promise<void>;

  // Quick actions
  enableAllSounds: () => Promise<void>;
  disableAllSounds: () => Promise<void>;
  enableSound: (sound: keyof SoundSettings) => Promise<void>;
  disableSound: (sound: keyof SoundSettings) => Promise<void>;

  // Playback
  playSound: (type: SoundEffectType) => Promise<void>;

  // State
  isLoading: boolean;
  isPlayingSound: boolean;
}

export const useSoundPreferences = (): UseSoundPreferencesReturn => {
  const {
    settings,
    isLoading,
    updateSettings,
    resetSettings,
    toggleMute,
    setVolume: contextSetVolume,
    playSound: contextPlaySound,
    isMuted,
  } = useSoundSettings();

  const [isPlayingSound, setIsPlayingSound] = useState(false);

  // Individual sound preferences
  const correctSoundEnabled = settings.correctSoundEnabled;
  const incorrectSoundEnabled = settings.incorrectSoundEnabled;
  const completionSoundEnabled = settings.completionSoundEnabled;
  const streakSoundEnabled = settings.streakSoundEnabled;

  // Toggle haptics
  const toggleHaptics = useCallback(async () => {
    await updateSettings({ hapticsEnabled: !settings.hapticsEnabled });
  }, [settings.hapticsEnabled, updateSettings]);

  // Toggle correct sound
  const toggleCorrectSound = useCallback(async () => {
    await updateSettings({ correctSoundEnabled: !settings.correctSoundEnabled });
  }, [settings.correctSoundEnabled, updateSettings]);

  // Toggle incorrect sound
  const toggleIncorrectSound = useCallback(async () => {
    await updateSettings({ incorrectSoundEnabled: !settings.incorrectSoundEnabled });
  }, [settings.incorrectSoundEnabled, updateSettings]);

  // Toggle completion sound
  const toggleCompletionSound = useCallback(async () => {
    await updateSettings({ completionSoundEnabled: !settings.completionSoundEnabled });
  }, [settings.completionSoundEnabled, updateSettings]);

  // Toggle streak sound
  const toggleStreakSound = useCallback(async () => {
    await updateSettings({ streakSoundEnabled: !settings.streakSoundEnabled });
  }, [settings.streakSoundEnabled, updateSettings]);

  // Reset all settings
  const resetAllSettings = useCallback(async () => {
    await resetSettings();
  }, [resetSettings]);

  // Enable all sounds
  const enableAllSounds = useCallback(async () => {
    await updateSettings({
      soundsEnabled: true,
      hapticsEnabled: true,
      correctSoundEnabled: true,
      incorrectSoundEnabled: true,
      completionSoundEnabled: true,
      streakSoundEnabled: true,
    });
  }, [updateSettings]);

  // Disable all sounds
  const disableAllSounds = useCallback(async () => {
    await updateSettings({
      soundsEnabled: false,
      hapticsEnabled: false,
      correctSoundEnabled: false,
      incorrectSoundEnabled: false,
      completionSoundEnabled: false,
      streakSoundEnabled: false,
    });
  }, [updateSettings]);

  // Enable specific sound
  const enableSound = useCallback(async (sound: keyof SoundSettings) => {
    await updateSettings({ [sound]: true } as Partial<SoundSettings>);
  }, [updateSettings]);

  // Disable specific sound
  const disableSound = useCallback(async (sound: keyof SoundSettings) => {
    await updateSettings({ [sound]: false } as Partial<SoundSettings>);
  }, [updateSettings]);

  // Play sound with loading state
  const playSound = useCallback(async (type: SoundEffectType) => {
    setIsPlayingSound(true);
    try {
      await contextPlaySound(type);
    } finally {
      setIsPlayingSound(false);
    }
  }, [contextPlaySound]);

  return {
    // Current settings
    settings,
    isMuted,
    volume: settings.masterVolume,
    hapticsEnabled: settings.hapticsEnabled,

    // Individual sound preferences
    correctSoundEnabled,
    incorrectSoundEnabled,
    completionSoundEnabled,
    streakSoundEnabled,

    // Actions
    toggleMute,
    setVolume: contextSetVolume,
    toggleHaptics,
    toggleCorrectSound,
    toggleIncorrectSound,
    toggleCompletionSound,
    toggleStreakSound,
    resetAllSettings,

    // Quick actions
    enableAllSounds,
    disableAllSounds,
    enableSound,
    disableSound,

    // Playback
    playSound,

    // State
    isLoading,
    isPlayingSound,
  };
};

/**
 * Hook for simplified sound control (mute/unmute only)
 */
export const useSimpleSoundControl = () => {
  const { isMuted, toggleMute, volume } = useSoundPreferences();

  return {
    isMuted,
    toggleMute,
    volume,
  };
};

/**
 * Hook for quiz-specific sound controls
 */
export const useQuizSoundControls = () => {
  const {
    correctSoundEnabled,
    incorrectSoundEnabled,
    completionSoundEnabled,
    streakSoundEnabled,
    toggleCorrectSound,
    toggleIncorrectSound,
    toggleCompletionSound,
    toggleStreakSound,
    enableAllSounds,
    disableAllSounds,
  } = useSoundPreferences();

  return {
    correctSoundEnabled,
    incorrectSoundEnabled,
    completionSoundEnabled,
    streakSoundEnabled,
    toggleCorrectSound,
    toggleIncorrectSound,
    toggleCompletionSound,
    toggleStreakSound,
    enableAllSounds,
    disableAllSounds,
  };
};