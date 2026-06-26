/**
 * Quiz Sound Effects Hook
 *
 * Custom hook for integrating quiz sound effects into components
 */

import { useEffect, useCallback } from 'react';
import { quizSoundManager } from '@/utils/quizSoundManager';
import type { SoundSettings, SoundEffectType, HapticPatternType } from '@/types/quizSoundEffects';

export const useQuizSoundEffects = () => {
  // Load settings on mount
  useEffect(() => {
    quizSoundManager.loadSettings();
  }, []);

  /**
   * Play sound effect
   */
  const playSound = useCallback(async (type: SoundEffectType, options = {}) => {
    await quizSoundManager.playSound(type, options);
  }, []);

  /**
   * Trigger haptic feedback only
   */
  const triggerHaptic = useCallback(async (pattern: HapticPatternType) => {
    await quizSoundManager.triggerHaptic(pattern);
  }, []);

  /**
   * Mute all sounds
   */
  const mute = useCallback(() => {
    quizSoundManager.mute();
  }, []);

  /**
   * Unmute sounds
   */
  const unmute = useCallback(() => {
    quizSoundManager.unmute();
  }, []);

  /**
   * Set volume
   */
  const setVolume = useCallback((volume: number) => {
    quizSoundManager.setVolume(volume);
  }, []);

  /**
   * Get current settings
   */
  const getSettings = useCallback(() => {
    return quizSoundManager.getSettings();
  }, []);

  /**
   * Update settings
   */
  const updateSettings = useCallback(async (updates: Partial<SoundSettings>) => {
    quizSoundManager.updateSettings(updates);
    await quizSoundManager.saveSettings();
  }, []);

  /**
   * Play correct answer sound
   */
  const playCorrectSound = useCallback(async () => {
    await playSound('correct');
  }, [playSound]);

  /**
   * Play incorrect answer sound
   */
  const playIncorrectSound = useCallback(async () => {
    await playSound('incorrect');
  }, [playSound]);

  /**
   * Play completion sound
   */
  const playCompletionSound = useCallback(async () => {
    await playSound('completion');
  }, [playSound]);

  /**
   * Play streak sound
   */
  const playStreakSound = useCallback(async () => {
    await playSound('streak');
  }, [playSound]);

  /**
   * Cleanup on unmount
   */
  useEffect(() => {
    return () => {
      quizSoundManager.cleanup();
    };
  }, []);

  return {
    playSound,
    triggerHaptic,
    playCorrectSound,
    playIncorrectSound,
    playCompletionSound,
    playStreakSound,
    mute,
    unmute,
    setVolume,
    getSettings,
    updateSettings,
    getState: quizSoundManager.getState.bind(quizSoundManager),
  };
};
