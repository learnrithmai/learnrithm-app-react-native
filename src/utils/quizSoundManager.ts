/**
 * Quiz Sound Manager
 *
 * Centralized sound effects management for quiz interactions including:
 * - Correct/incorrect answer sounds
 * - Completion celebration sounds
 * - Streak sounds
 * - Haptic feedback integration
 * - Mute/volume controls
 * - Settings persistence
 */

import * as Haptics from 'expo-haptics';
import { Audio } from 'expo-av';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  SoundSettings,
  SoundEffectType,
  HapticPatternType,
  PlaySoundOptions,
} from '@/types/quizSoundEffects';

// Sound asset paths (using inline sound generation for cross-platform compatibility)
const generateTone = (frequency: number, duration: number): string => {
  // For web: use Web Audio API
  if (typeof window !== 'undefined' && window.AudioContext) {
    const ctx = new window.AudioContext();
    const oscillator = ctx.createOscillator();
    const gainNode = ctx.createGain();

    oscillator.connect(gainNode);
    gainNode.connect(ctx.destination);

    oscillator.frequency.value = frequency;
    oscillator.type = 'sine';

    gainNode.gain.setValueAtTime(0.3, ctx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + duration);

    oscillator.start(ctx.currentTime);
    oscillator.stop(ctx.currentTime + duration);

    return 'web-tone';
  }

  // For native: we'll use placeholder - in production, use actual audio files
  return `tone_${frequency}_${duration}`;
};

// Sound configurations
const soundConfigs: Record<SoundEffectType, { frequencies: number[]; duration: number }> = {
  correct: {
    frequencies: [523.25, 659.25, 783.99], // C5, E5, G5 (C major chord)
    duration: 0.3,
  },
  incorrect: {
    frequencies: [196.00, 185.00], // G3, F#3 (descending dissonance)
    duration: 0.25,
  },
  completion: {
    frequencies: [523.25, 659.25, 783.99, 1046.50], // C5, E5, G5, C6 (ascending arpeggio)
    duration: 0.5,
  },
  streak: {
    frequencies: [659.25, 783.99, 880.00], // E5, G5, A5 (ascending)
    duration: 0.2,
  },
  hint: {
    frequencies: [440.00], // A4 (single tone)
    duration: 0.15,
  },
  timeout: {
    frequencies: [330.00, 293.66], // E4, D4 (descending)
    duration: 0.3,
  },
};

// Haptic patterns
const hapticPatterns: Record<SoundEffectType, HapticPatternType | undefined> = {
  correct: 'success',
  incorrect: 'error',
  completion: 'success',
  streak: 'medium',
  hint: 'light',
  timeout: 'warning',
};

// Default settings
const defaultSettings: SoundSettings = {
  soundsEnabled: true,
  hapticsEnabled: true,
  masterVolume: 1.0,
  correctSoundEnabled: true,
  incorrectSoundEnabled: true,
  completionSoundEnabled: true,
  streakSoundEnabled: true,
};

class QuizSoundManagerClass {
  private settings: SoundSettings = { ...defaultSettings };
  private currentSound: SoundEffectType | null = null;
  private isPlaying = false;
  private audioContext: AudioContext | null = null;

  /**
   * Get current sound settings
   */
  getSettings(): SoundSettings {
    return { ...this.settings };
  }

  /**
   * Update sound settings
   */
  updateSettings(updates: Partial<SoundSettings>): void {
    this.settings = { ...this.settings, ...updates };
  }

  /**
   * Reset settings to defaults
   */
  resetSettings(): void {
    this.settings = { ...defaultSettings };
  }

  /**
   * Mute all sounds
   */
  mute(): void {
    this.settings.soundsEnabled = false;
  }

  /**
   * Unmute sounds
   */
  unmute(): void {
    this.settings.soundsEnabled = true;
  }

  /**
   * Set master volume (0-1)
   */
  setVolume(volume: number): void {
    this.settings.masterVolume = Math.max(0, Math.min(1, volume));
  }

  /**
   * Load settings from AsyncStorage
   */
  async loadSettings(): Promise<void> {
    try {
      const savedSettings = await AsyncStorage.getItem('quiz_sound_settings');
      if (savedSettings) {
        this.settings = { ...defaultSettings, ...JSON.parse(savedSettings) };
      }
    } catch (error) {
      console.error('Failed to load sound settings:', error);
      // Keep default settings on error
    }
  }

  /**
   * Save settings to AsyncStorage
   */
  async saveSettings(): Promise<void> {
    try {
      await AsyncStorage.setItem('quiz_sound_settings', JSON.stringify(this.settings));
    } catch (error) {
      console.error('Failed to save sound settings:', error);
    }
  }

  /**
   * Play sound effect
   */
  async playSound(type: SoundEffectType, options: PlaySoundOptions = {}): Promise<void> {
    const {
      hapticOnly = false,
      soundOnly = false,
      forcePlay = false,
      customVolume,
    } = options;

    // Check if specific sound type is enabled
    const soundEnabledKey = `${type}SoundEnabled` as keyof SoundSettings;
    const isSoundEnabled = this.settings.soundsEnabled &&
      (this.settings[soundEnabledKey] !== false);

    if (!isSoundEnabled && !forcePlay) {
      // Still play haptic if enabled and not soundOnly
      if (!soundOnly && this.settings.hapticsEnabled) {
        await this.triggerHapticForSound(type);
      }
      return;
    }

    // Trigger haptic feedback
    if (!soundOnly && this.settings.hapticsEnabled) {
      await this.triggerHapticForSound(type);
    }

    // Play sound if not hapticOnly
    if (!hapticOnly) {
      await this.playAudioSound(type, customVolume);
    }
  }

  /**
   * Play audio sound
   */
  private async playAudioSound(type: SoundEffectType, customVolume?: number): Promise<void> {
    if (this.isPlaying && !this.settings.soundsEnabled) return;

    try {
      this.currentSound = type;
      this.isPlaying = true;

      const config = soundConfigs[type];
      const volume = customVolume !== undefined
        ? customVolume
        : this.settings.masterVolume;

      // Play the sound using Web Audio API for web, or expo-av for native
      if (typeof window !== 'undefined' && window.AudioContext) {
        await this.playWebAudio(config.frequencies, config.duration, volume);
      } else {
        await this.playNativeAudio(config.frequencies, config.duration, volume);
      }

      this.isPlaying = false;
      this.currentSound = null;
    } catch (error) {
      console.error('Error playing sound:', error);
      this.isPlaying = false;
      this.currentSound = null;
    }
  }

  /**
   * Play sound using Web Audio API
   */
  private async playWebAudio(
    frequencies: number[],
    duration: number,
    volume: number
  ): Promise<void> {
    if (!window.AudioContext) return;

    const ctx = new window.AudioContext();

    for (let i = 0; i < frequencies.length; i++) {
      const oscillator = ctx.createOscillator();
      const gainNode = ctx.createGain();

      oscillator.connect(gainNode);
      gainNode.connect(ctx.destination);

      oscillator.frequency.value = frequencies[i];
      oscillator.type = 'sine';

      const noteDuration = duration / frequencies.length;
      const startTime = ctx.currentTime + (i * noteDuration);

      gainNode.gain.setValueAtTime(0, startTime);
      gainNode.gain.linearRampToValueAtTime(volume * 0.3, startTime + 0.01);
      gainNode.gain.exponentialRampToValueAtTime(0.01, startTime + noteDuration);

      oscillator.start(startTime);
      oscillator.stop(startTime + noteDuration);
    }

    // Wait for the sound to finish
    await new Promise(resolve => setTimeout(resolve, duration * 1000));
  }

  /**
   * Play sound using expo-av (native)
   */
  private async playNativeAudio(
    frequencies: number[],
    duration: number,
    volume: number
  ): Promise<void> {
    // For native platforms, we would use actual audio files
    // For now, we'll use expo-av with a placeholder
    // In production, replace with actual sound files

    try {
      // This is a placeholder - in production, load actual audio files
      // const sound = new Audio.Sound();
      // await sound.loadAsync(require('@/assets/sounds/correct.mp3'));
      // await sound.playAsync();

      // Placeholder: just wait for the duration
      await new Promise(resolve => setTimeout(resolve, duration * 1000));
    } catch (error) {
      console.error('Error with native audio:', error);
    }
  }

  /**
   * Trigger haptic feedback
   */
  async triggerHaptic(pattern: HapticPatternType): Promise<void> {
    if (!this.settings.hapticsEnabled) return;

    try {
      switch (pattern) {
        case 'light':
          await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          break;
        case 'medium':
          await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
          break;
        case 'heavy':
          await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
          break;
        case 'success':
          await Haptics.notificationAsync(
            Haptics.NotificationFeedbackType.Success
          );
          break;
        case 'warning':
          await Haptics.notificationAsync(
            Haptics.NotificationFeedbackType.Warning
          );
          break;
        case 'error':
          await Haptics.notificationAsync(
            Haptics.NotificationFeedbackType.Error
          );
          break;
      }
    } catch (error) {
      console.error('Error triggering haptic:', error);
    }
  }

  /**
   * Trigger haptic feedback for a sound type
   */
  private async triggerHapticForSound(type: SoundEffectType): Promise<void> {
    const pattern = hapticPatterns[type];
    if (pattern) {
      await this.triggerHaptic(pattern);
    }
  }

  /**
   * Cleanup resources
   */
  async cleanup(): Promise<void> {
    this.isPlaying = false;
    this.currentSound = null;

    if (this.audioContext) {
      await this.audioContext.close();
      this.audioContext = null;
    }
  }

  /**
   * Get current state
   */
  getState() {
    return {
      isPlaying: this.isPlaying,
      currentSound: this.currentSound,
      settings: this.getSettings(),
    };
  }
}

// Export singleton instance
export const quizSoundManager = new QuizSoundManagerClass();

// Export types
export type { SoundSettings, SoundEffectType, HapticPatternType, PlaySoundOptions };
