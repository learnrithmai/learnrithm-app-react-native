/**
 * LanguageContext - Multi-language support for quiz app
 * Provides language switching, persistence, and RTL detection
 */

import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { I18nextProvider } from 'react-i18next';
import AsyncStorage from '@react-native-async-storage/async-storage';
import apiClient from '@/lib/api/client';
import {
  initI18n,
  getSupportedLanguages,
  isLanguageRTL as checkIsRTL,
  changeLanguage as i18nChangeLanguage,
  getCurrentLanguage,
  getQuizTranslations,
  SupportedLanguage,
  i18n,
} from '@/i18n/i18n.config';

interface LanguageContextType {
  currentLanguage: string;
  supportedLanguages: SupportedLanguage[];
  isRTL: (languageCode?: string) => boolean;
  changeLanguage: (languageCode: string) => Promise<void>;
  t: (key: string, params?: Record<string, string | number>) => string;
  isLoading: boolean;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

const LANGUAGE_STORAGE_KEY = 'app_language';

/**
 * Locale-code → human-readable name matching the format the web settings
 * control stores on the backend profile (`user.language`). The backend's
 * attachUserLanguage middleware feeds this value into AI prompts.
 */
const LANGUAGE_DISPLAY_NAMES: Record<string, string> = {
  en: 'English',
  fr: 'French',
  es: 'Spanish',
  ar: 'Arabic',
};

/**
 * Fire-and-forget sync of the language choice to the backend profile
 * (POST /user/update-language), so AI answers (chat, quizzes, lessons)
 * follow the same language on every platform (BUG A1). Never blocks or
 * fails the local switch: signed-out users and network errors are silently
 * skipped — the local preference still applies.
 */
const syncLanguageToProfile = async (languageCode: string): Promise<void> => {
  try {
    const userDataRaw = await AsyncStorage.getItem('auth_user_data');
    if (!userDataRaw) return; // signed out — nothing to sync
    const userData = JSON.parse(userDataRaw);
    if (!userData?.id) return;

    await apiClient.post('/user/update-language', {
      id: userData.id,
      language: LANGUAGE_DISPLAY_NAMES[languageCode] || languageCode,
    });
  } catch (error) {
    console.warn('Failed to sync language preference to profile:', error);
  }
};

interface LanguageProviderProps {
  children: ReactNode;
}

/**
 * LanguageProvider - Manages app language state and i18n integration
 */
export const LanguageProvider: React.FC<LanguageProviderProps> = ({ children }) => {
  const [currentLanguage, setCurrentLanguage] = useState<string>('en');
  const [isLoading, setIsLoading] = useState(true);

  // Initialize language on mount
  useEffect(() => {
    const initializeLanguage = async () => {
      try {
        setIsLoading(true);

        // Load saved language preference
        const savedLanguage = await AsyncStorage.getItem(LANGUAGE_STORAGE_KEY);

        // Initialize i18n with saved or device language
        await initI18n(savedLanguage || undefined);

        // Set current language
        const initializedLanguage = getCurrentLanguage();
        setCurrentLanguage(initializedLanguage);
      } catch (error) {
        console.error('Failed to initialize language:', error);

        // Fallback to English
        await initI18n('en');
        setCurrentLanguage('en');
      } finally {
        setIsLoading(false);
      }
    };

    initializeLanguage();
  }, []);

  /**
   * Change app language and persist preference
   */
  const changeLanguageHandler = async (languageCode: string): Promise<void> => {
    try {
      // Validate language code
      const languages = getSupportedLanguages();
      const isValidLanguage = languages.some(lang => lang.code === languageCode);

      if (!isValidLanguage) {
        console.warn(`Invalid language code: ${languageCode}`);
        return;
      }

      // Change language in i18n
      await i18nChangeLanguage(languageCode);

      // Update local state
      setCurrentLanguage(languageCode);

      // Persist preference
      await AsyncStorage.setItem(LANGUAGE_STORAGE_KEY, languageCode);

      // Sync to the backend profile (non-blocking; AI answers follow it)
      void syncLanguageToProfile(languageCode);
    } catch (error) {
      console.error('Failed to change language:', error);
      throw error;
    }
  };

  /**
   * Check if a language is RTL (optionally check specific language)
   */
  const isRTL = (languageCode?: string): boolean => {
    return checkIsRTL(languageCode || currentLanguage);
  };

  /**
   * Translation function wrapper
   */
  const translate = (key: string, params?: Record<string, string | number>): string => {
    try {
      return i18n.t(key, params);
    } catch (error) {
      console.warn(`Translation error for key: ${key}`, error);
      return key; // Return key as fallback
    }
  };

  const contextValue: LanguageContextType = {
    currentLanguage,
    supportedLanguages: getSupportedLanguages(),
    isRTL,
    changeLanguage: changeLanguageHandler,
    t: translate,
    isLoading,
  };

  return (
    <I18nextProvider i18n={i18n}>
      <LanguageContext.Provider value={contextValue}>
        {children}
      </LanguageContext.Provider>
    </I18nextProvider>
  );
};

/**
 * useLanguage hook - Access language context
 * Throws error if used outside LanguageProvider
 */
export const useLanguage = (): LanguageContextType => {
  const context = useContext(LanguageContext);
  if (context === undefined) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return context;
};

/**
 * useLanguageContext hook - Alias for useLanguage for consistency
 */
export const useLanguageContext = useLanguage;