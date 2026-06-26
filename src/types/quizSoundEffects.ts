/**
 * Quiz Sound Effects Types
 *
 * Defines types for quiz sound effects system including:
 * - Sound effect types (correct, incorrect, completion, etc.)
 * - Volume and mute controls
 * - Haptic feedback patterns
 * - Sound effect configuration
 */

export type SoundEffectType =
  | 'correct'
  | 'incorrect'
  | 'completion'
  | 'streak'
  | 'hint'
  | 'timeout';

export type HapticPatternType =
  | 'light'
  | 'medium'
  | 'heavy'
  | 'success'
  | 'warning'
  | 'error';

export interface SoundEffectConfig {
  type: SoundEffectType;
  soundAsset: any;
  hapticPattern?: HapticPatternType;
  volume?: number;
  enabled?: boolean;
}

export interface SoundSettings {
  soundsEnabled: boolean;
  hapticsEnabled: boolean;
  masterVolume: number;
  correctSoundEnabled: boolean;
  incorrectSoundEnabled: boolean;
  completionSoundEnabled: boolean;
  streakSoundEnabled: boolean;
}

export interface QuizSoundManagerState {
  isPlaying: boolean;
  currentSound: SoundEffectType | null;
  settings: SoundSettings;
}

export interface PlaySoundOptions {
  type: SoundEffectType;
  hapticOnly?: boolean;
  soundOnly?: boolean;
  forcePlay?: boolean;
  customVolume?: number;
}
