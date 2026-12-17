/**
 * Gamified Onboarding Context
 *
 * Manages the state for the gamified 10-screen onboarding flow.
 * Separate from traditional OnboardingContext to maintain clean separation.
 * Collects personalization metadata (optional) vs core user fields (required).
 */

import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ONBOARDING_STORAGE_KEYS } from '@/constants/onboarding';

/**
 * Gamified onboarding data structure
 * These are personalization preferences stored as metadata, not core user fields
 */
export interface GamifiedOnboardingData {
  // Screen 1 - Grade & Confidence
  gradeLevel: string;  // "struggling", "average", "pretty-good", "top-of-class"

  // Screen 2 - Study Level
  studyLevel: string;  // "secondary-school", "university", "professional-exam", "language-skill", "primary-school", "something-else"

  // Screen 3 - Subject
  subject: string;  // User's chosen subject/topic

  // Screen 3 - What they want to learn, and why (free text, required)
  learningGoal: string;

  // Screen 4 - Pain Points
  painPoints: string[];  // Multi-selected pain points

  // Screen 6 - Daily Goal
  dailyGoalMinutes: number;  // 5, 10, 20, or 30+ minutes

  // Screen 8 - Name
  name: string;  // User's display name
}

/**
 * Initial empty state for gamified onboarding
 */
const initialGamifiedData: GamifiedOnboardingData = {
  gradeLevel: '',
  studyLevel: '',
  subject: '',
  learningGoal: '',
  painPoints: [],
  dailyGoalMinutes: 10,
  name: '',
};

/**
 * Result of the onboarding sample mini-quiz (Screen 5).
 * Set when the user finishes the 3-question value moment;
 * read later in the flow (e.g. Screen 10) to tailor messaging.
 *
 * `correct` is a score (number of questions answered correctly) out of `total`
 * (the number of questions presented), not a boolean.
 */
export interface OnboardingSampleResult {
  subject: string;
  correct: number;
  total: number;
}

/**
 * XP System State
 */
interface XPState {
  totalXP: number;
  screenXP: { [key: number]: number }; // XP earned per screen
  streak: number; // Consecutive days (starts at 1)
}

/**
 * Context type definition
 */
interface GamifiedOnboardingContextType {
  // Data
  data: GamifiedOnboardingData;
  xpState: XPState;
  currentScreen: number;
  totalScreens: number;
  sampleResult: OnboardingSampleResult | null;

  // Actions
  updateData: (key: keyof GamifiedOnboardingData, value: any) => void;
  updateMultipleData: (updates: Partial<GamifiedOnboardingData>) => void;
  addXP: (amount: number) => void;
  setCurrentScreen: (screen: number) => void;
  setSampleResult: (result: OnboardingSampleResult | null) => void;
  completeScreen: (screen: number) => void;
  resetGamifiedOnboarding: () => void;
}

// Create context with undefined default value
const GamifiedOnboardingContext = createContext<GamifiedOnboardingContextType | undefined>(undefined);

/**
 * Provider component for gamified onboarding context
 */
export const GamifiedOnboardingProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [data, setData] = useState<GamifiedOnboardingData>(initialGamifiedData);
  const [xpState, setXpState] = useState<XPState>({
    totalXP: 0,
    screenXP: {},
    streak: 1,
  });
  const [currentScreen, setCurrentScreen] = useState(1);
  const [sampleResult, setSampleResult] = useState<OnboardingSampleResult | null>(null);
  const totalScreens = 10;

  // Load saved gamified onboarding data from AsyncStorage on mount
  useEffect(() => {
    const loadSavedData = async () => {
      try {
        const savedDataString = await AsyncStorage.getItem(ONBOARDING_STORAGE_KEYS.ONBOARDING_DATA);
        if (savedDataString) {
          const savedData = JSON.parse(savedDataString);
          setData(savedData);
          // Restore sampleResult alongside the other onboarding data, if present.
          if (savedData.sampleResult) {
            setSampleResult(savedData.sampleResult);
          }
        }

        // Resume support: if onboarding already completed (the complete flag
        // is set), clear the saved screen so the next onboarding run starts
        // fresh from Screen 1. Otherwise restore the last screen the user
        // reached, clamped to the valid 1..totalScreens range.
        const completeFlag = await AsyncStorage.getItem(
          ONBOARDING_STORAGE_KEYS.ONBOARDING_COMPLETE
        );
        if (completeFlag === 'true') {
          await AsyncStorage.removeItem(ONBOARDING_STORAGE_KEYS.ONBOARDING_SCREEN);
        } else {
          const savedScreenString = await AsyncStorage.getItem(
            ONBOARDING_STORAGE_KEYS.ONBOARDING_SCREEN
          );
          const savedScreen = Number.parseInt(savedScreenString ?? '', 10);
          if (!Number.isNaN(savedScreen)) {
            setCurrentScreen(Math.min(Math.max(savedScreen, 1), totalScreens));
          }
        }
      } catch (error) {
        console.error('[GamifiedOnboarding] Failed to load saved data:', error);
      }
    };

    loadSavedData();
  }, []);

  // Persist onboarding data + sampleResult so they survive provider remounts
  // (e.g. through the signup step). Without this, the subject entered on
  // Screen 3 is lost before Screen 10 → "your subject" + fallback roadmap.
  useEffect(() => {
    AsyncStorage.setItem(
      ONBOARDING_STORAGE_KEYS.ONBOARDING_DATA,
      JSON.stringify({ ...data, sampleResult })
    ).catch((error) =>
      console.error('[GamifiedOnboarding] Failed to save data:', error)
    );
  }, [data, sampleResult]);

  /**
   * Update a single field in the onboarding data
   */
  const updateData = (key: keyof GamifiedOnboardingData, value: any) => {
    setData(prev => ({ ...prev, [key]: value }));
  };

  /**
   * Update multiple fields at once
   */
  const updateMultipleData = (updates: Partial<GamifiedOnboardingData>) => {
    setData(prev => ({ ...prev, ...updates }));
  };

  /**
   * Add XP to total and track per-screen earnings
   */
  const addXP = (amount: number) => {
    setXpState(prev => ({
      totalXP: prev.totalXP + amount,
      screenXP: {
        ...prev.screenXP,
        [currentScreen]: amount,
      },
      streak: prev.streak,
    }));
  };

  /**
   * Set the current screen and persist it so a mid-onboarding app restart
   * resumes at this point (see the mount effect above).
   */
  const goToScreen = (screen: number) => {
    setCurrentScreen(screen);
    AsyncStorage.setItem(ONBOARDING_STORAGE_KEYS.ONBOARDING_SCREEN, String(screen)).catch(
      (error) => console.error('[GamifiedOnboarding] Failed to save current screen:', error)
    );
  };

  /**
   * Mark a screen as completed and move to next
   */
  const completeScreen = (screen: number) => {
    goToScreen(screen + 1);
  };

  /**
   * Reset all state to initial values
   */
  const resetGamifiedOnboarding = () => {
    setData(initialGamifiedData);
    setXpState({
      totalXP: 0,
      screenXP: {},
      streak: 1,
    });
    setCurrentScreen(1);
    setSampleResult(null);
    // A reset means onboarding starts over — clear the persisted screen too.
    AsyncStorage.removeItem(ONBOARDING_STORAGE_KEYS.ONBOARDING_SCREEN).catch((error) =>
      console.error('[GamifiedOnboarding] Failed to clear saved screen:', error)
    );
  };

  const value: GamifiedOnboardingContextType = {
    data,
    xpState,
    currentScreen,
    totalScreens,
    sampleResult,
    updateData,
    updateMultipleData,
    addXP,
    setCurrentScreen: goToScreen,
    setSampleResult,
    completeScreen,
    resetGamifiedOnboarding,
  };

  return (
    <GamifiedOnboardingContext.Provider value={value}>
      {children}
    </GamifiedOnboardingContext.Provider>
  );
};

/**
 * Hook to use the gamified onboarding context
 * Throws an error if used outside of GamifiedOnboardingProvider
 */
export const useGamifiedOnboarding = (): GamifiedOnboardingContextType => {
  const context = useContext(GamifiedOnboardingContext);

  if (!context) {
    throw new Error('useGamifiedOnboarding must be used within a GamifiedOnboardingProvider');
  }

  return context;
};