/**
 * Sound Settings Context
 *
 * Global context for managing sound effect settings across the app.
 * Provides easy access to sound preferences without directly using the sound manager.
 */

import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { quizSoundManager } from '@/utils/quizSoundManager';
import type { SoundSettings, SoundEffectType } from '@/types/quizSoundEffects';

interface SoundSettingsContextType {
  settings: SoundSettings;
  isLoading: boolean;
  updateSettings: (updates: Partial<SoundSettings>) => Promise<void>;
  resetSettings: () => Promise<void>;
  toggleMute: () => Promise<void>;
  setVolume: (volume: number) => Promise<void>;
  playSound: (type: SoundEffectType) => Promise<void>;
  isMuted: boolean;
}

const SoundSettingsContext = createContext<SoundSettingsContextType | undefined>(undefined);

interface SoundSettingsProviderProps {
  children: ReactNode;
}

export const SoundSettingsProvider: React.FC<SoundSettingsProviderProps> = ({ children }) => {
  const [settings, setSettings] = useState<SoundSettings>(quizSoundManager.getSettings());
  const [isLoading, setIsLoading] = useState(true);

  // Load settings on mount
  useEffect(() => {
    const loadInitialSettings = async () => {
      setIsLoading(true);
      await quizSoundManager.loadSettings();
      setSettings(quizSoundManager.getSettings());
      setIsLoading(false);
    };

    loadInitialSettings();
  }, []);

  // Update settings
  const updateSettings = async (updates: Partial<SoundSettings>) => {
    quizSoundManager.updateSettings(updates);
    const newSettings = quizSoundManager.getSettings();
    setSettings(newSettings);
    await quizSoundManager.saveSettings();
  };

  // Reset settings to defaults
  const resetSettings = async () => {
    quizSoundManager.resetSettings();
    const newSettings = quizSoundManager.getSettings();
    setSettings(newSettings);
    await quizSoundManager.saveSettings();
  };

  // Toggle mute
  const toggleMute = async () => {
    const newMuteState = !settings.soundsEnabled;
    await updateSettings({ soundsEnabled: newMuteState });
  };

  // Set volume
  const setVolume = async (volume: number) => {
    const clampedVolume = Math.max(0, Math.min(1, volume));
    await updateSettings({ masterVolume: clampedVolume });
  };

  // Play sound
  const playSound = async (type: SoundEffectType) => {
    await quizSoundManager.playSound(type);
  };

  const value: SoundSettingsContextType = {
    settings,
    isLoading,
    updateSettings,
    resetSettings,
    toggleMute,
    setVolume,
    playSound,
    isMuted: !settings.soundsEnabled,
  };

  return (
    <SoundSettingsContext.Provider value={value}>
      {children}
    </SoundSettingsContext.Provider>
  );
};

/**
 * Hook to use sound settings context
 */
export const useSoundSettings = () => {
  const context = useContext(SoundSettingsContext);
  if (!context) {
    throw new Error('useSoundSettings must be used within a SoundSettingsProvider');
  }
  return context;
};

/**
 * HOC to provide sound settings to a component
 */
export const withSoundSettings = <P extends object>(
  Component: React.ComponentType<P>
) => {
  return React.forwardRef<any, P>((props, ref) => {
    const soundSettings = useSoundSettings();
    return <Component {...props} ref={ref} soundSettings={soundSettings} />;
  });
};