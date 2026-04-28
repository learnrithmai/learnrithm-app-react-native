/**
 * Onboarding Context
 *
 * Manages the state for the entire onboarding flow.
 * Provides form data persistence across all signup steps.
 *
 * Features:
 * - Centralized form state management
 * - Individual field updates
 * - Reset functionality for starting over
 * - Social auth pre-fill support
 */

import React, { createContext, useContext, useState, ReactNode } from 'react';
import { Country } from '@/constants/countries';

/**
 * Onboarding form state structure
 */
export interface OnboardingState {
  // Basic info
  name: string;
  email: string;
  password: string;

  // Demographics
  age: string;
  country: Country | null;

  // Role and institution
  whoAreYou: string;
  institutionName: string;

  // Discovery
  howDidYouHear: string;
  referralCode: string;

  // Auth method tracking
  authMethod: 'email' | 'apple' | 'google' | null;

  // OAuth data (for Apple private email flow)
  oauthProvider: string | null;
  oauthAppleId: string | null;
  oauthName: string | null;
  oauthAccessToken: string | null;
  oauthRefreshToken: string | null;

  // Progress tracking
  currentStep: number;
  totalSteps: number;
}

/**
 * Initial empty state for onboarding
 */
const initialState: OnboardingState = {
  name: '',
  email: '',
  password: '',
  age: '',
  country: null,
  whoAreYou: '',
  institutionName: '',
  howDidYouHear: '',
  referralCode: '',
  authMethod: null,
  oauthProvider: null,
  oauthAppleId: null,
  oauthName: null,
  oauthAccessToken: null,
  oauthRefreshToken: null,
  currentStep: 1,
  totalSteps: 7,
};

/**
 * Context type definition
 */
interface OnboardingContextType {
  state: OnboardingState;
  update: (key: keyof OnboardingState, value: any) => void;
  updateMultiple: (updates: Partial<OnboardingState>) => void;
  reset: () => void;
  setAuthMethod: (method: 'email' | 'apple' | 'google') => void;
}

// Create context with undefined default value
const OnboardingContext = createContext<OnboardingContextType | undefined>(undefined);

/**
 * Provider component for onboarding context
 */
export const OnboardingProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [state, setState] = useState<OnboardingState>(initialState);

  /**
   * Update a single field in the onboarding state
   */
  const update = (key: keyof OnboardingState, value: any) => {
    setState(prev => ({ ...prev, [key]: value }));
  };

  /**
   * Update multiple fields at once (useful for social auth pre-fill)
   */
  const updateMultiple = (updates: Partial<OnboardingState>) => {
    setState(prev => ({ ...prev, ...updates }));
  };

  /**
   * Reset all state to initial values
   */
  const reset = () => {
    setState(initialState);
  };

  /**
   * Set the authentication method
   */
  const setAuthMethod = (method: 'email' | 'apple' | 'google') => {
    setState(prev => ({ ...prev, authMethod: method }));
  };

  const value: OnboardingContextType = {
    state,
    update,
    updateMultiple,
    reset,
    setAuthMethod,
  };

  return (
    <OnboardingContext.Provider value={value}>
      {children}
    </OnboardingContext.Provider>
  );
};

/**
 * Hook to use the onboarding context
 * Throws an error if used outside of OnboardingProvider
 */
export const useOnboarding = (): OnboardingContextType => {
  const context = useContext(OnboardingContext);

  if (!context) {
    throw new Error('useOnboarding must be used within an OnboardingProvider');
  }

  return context;
};
