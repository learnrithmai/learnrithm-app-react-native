/**
 * LanguageContext - Multi-language support for quiz app
 * Provides language switching, persistence, and RTL detection
 */

import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { I18nextProvider } from 'react-i18next';
import AsyncStorage from '@react-native-async-storage/async-storage';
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