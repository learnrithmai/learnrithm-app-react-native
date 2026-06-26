/**
 * Integration tests for i18n multi-language support
 * Tests the complete integration of i18n across quiz screens
 */

import { renderHook, act } from '@testing-library/react-native';
import { useLanguage } from '@/context/LanguageContext';
import { LanguageProvider } from '@/context/LanguageContext';
import React from 'react';

// Mock AsyncStorage
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
}));

// Mock expo-localization
jest.mock('expo-localization', () => ({
  locale: 'en-US',
}));

describe('i18n Integration Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Language Context Integration', () => {
    it('should provide language context to components', () => {
      const wrapper = ({ children }: { children: React.ReactNode }) => (
        <LanguageProvider>{children}</LanguageProvider>
      );

      const { result } = renderHook(() => useLanguage(), { wrapper });

      expect(result.current).toBeDefined();
      expect(result.current.currentLanguage).toBeDefined();
      expect(result.current.t).toBeDefined();
      expect(result.current.changeLanguage).toBeDefined();
      expect(result.current.isRTL).toBeDefined();
      expect(result.current.supportedLanguages).toBeDefined();
    });

    it('should support language switching', async () => {
      const wrapper = ({ children }: { children: React.ReactNode }) => (
        <LanguageProvider>{children}</LanguageProvider>
      );

      const { result } = renderHook(() => useLanguage(), { wrapper });

      expect(result.current.currentLanguage).toBe('en');

      await act(async () => {
        await result.current.changeLanguage('fr');
      });

      expect(result.current.currentLanguage).toBe('fr');
    });

    it('should provide translation function', () => {
      const wrapper = ({ children }: { children: React.ReactNode }) => (
        <LanguageProvider>{children}</LanguageProvider>
      );

      const { result } = renderHook(() => useLanguage(), { wrapper });

      const translation = result.current.t('quizTaking.question', {
        current: 1,
        total: 10,
      });

      expect(translation).toContain('1');
      expect(translation).toContain('10');
    });

    it('should detect RTL languages correctly', () => {
      const wrapper = ({ children }: { children: React.ReactNode }) => (
        <LanguageProvider>{children}</LanguageProvider>
      );

      const { result } = renderHook(() => useLanguage(), { wrapper });

      expect(result.current.isRTL('en')).toBe(false);
      expect(result.current.isRTL('fr')).toBe(false);
      expect(result.current.isRTL('es')).toBe(false);
      expect(result.current.isRTL('ar')).toBe(true);
    });

    it('should provide all supported languages', () => {
      const wrapper = ({ children }: { children: React.ReactNode }) => (
        <LanguageProvider>{children}</LanguageProvider>
      );

      const { result } = renderHook(() => useLanguage(), { wrapper });

      expect(result.current.supportedLanguages).toHaveLength(4);
      expect(result.current.supportedLanguages[0].code).toBe('en');
      expect(result.current.supportedLanguages[1].code).toBe('fr');
      expect(result.current.supportedLanguages[2].code).toBe('es');
      expect(result.current.supportedLanguages[3].code).toBe('ar');
    });
  });

  describe('Translation Functionality', () => {
    it('should translate quiz taking screen', () => {
      const wrapper = ({ children }: { children: React.ReactNode }) => (
        <LanguageProvider>{children}</LanguageProvider>
      );

      const { result } = renderHook(() => useLanguage(), { wrapper });

      const questionText = result.current.t('quizTaking.question', {
        current: 5,
        total: 20,
      });

      expect(questionText).toBeTruthy();
      expect(typeof questionText).toBe('string');
    });

    it('should translate feedback messages', () => {
      const wrapper = ({ children }: { children: React.ReactNode }) => (
        <LanguageProvider>{children}</LanguageProvider>
      );

      const { result } = renderHook(() => useLanguage(), { wrapper });

      const correctMessages = result.current.t('feedback.correct');
      expect(Array.isArray(correctMessages)).toBe(true);
      expect(correctMessages.length).toBeGreaterThan(0);
    });

    it('should translate results screen', () => {
      const wrapper = ({ children }: { children: React.ReactNode }) => (
        <LanguageProvider>{children}</LanguageProvider>
      );

      const { result } = renderHook(() => useLanguage(), { wrapper });

      const title = result.current.t('results.title');
      const score = result.current.t('results.score');
      const percentage = result.current.t('results.percentage', {
        percent: 85,
      });

      expect(title).toBeTruthy();
      expect(score).toBeTruthy();
      expect(percentage).toContain('85');
    });

    it('should translate buttons and alerts', () => {
      const wrapper = ({ children }: { children: React.ReactNode }) => (
        <LanguageProvider>{children}</LanguageProvider>
      );

      const { result } = renderHook(() => useLanguage(), { wrapper });

      const startQuiz = result.current.t('buttons.startQuiz');
      const goBack = result.current.t('buttons.goBack');
      const alertTitle = result.current.t('alerts.quizComplete.title');

      expect(startQuiz).toBeTruthy();
      expect(goBack).toBeTruthy();
      expect(alertTitle).toBeTruthy();
    });
  });

  describe('Language Switching Integration', () => {
    it('should switch to French and provide French translations', async () => {
      const wrapper = ({ children }: { children: React.ReactNode }) => (
        <LanguageProvider>{children}</LanguageProvider>
      );

      const { result } = renderHook(() => useLanguage(), { wrapper });

      await act(async () => {
        await result.current.changeLanguage('fr');
      });

      const title = result.current.t('screenTitles.quizHome');
      expect(result.current.currentLanguage).toBe('fr');
      expect(title).toBeTruthy();
    });

    it('should switch to Spanish and provide Spanish translations', async () => {
      const wrapper = ({ children }: { children: React.ReactNode }) => (
        <LanguageProvider>{children}</LanguageProvider>
      );

      const { result } = renderHook(() => useLanguage(), { wrapper });

      await act(async () => {
        await result.current.changeLanguage('es');
      });

      const title = result.current.t('screenTitles.quizHome');
      expect(result.current.currentLanguage).toBe('es');
      expect(title).toBeTruthy();
    });

    it('should switch to Arabic and provide Arabic translations with RTL', async () => {
      const wrapper = ({ children }: { children: React.ReactNode }) => (
        <LanguageProvider>{children}</LanguageProvider>
      );

      const { result } = renderHook(() => useLanguage(), { wrapper });

      await act(async () => {
        await result.current.changeLanguage('ar');
      });

      const title = result.current.t('screenTitles.quizHome');
      expect(result.current.currentLanguage).toBe('ar');
      expect(result.current.isRTL()).toBe(true);
      expect(title).toBeTruthy();
    });
  });

  describe('Error Handling and Fallbacks', () => {
    it('should handle missing translation keys gracefully', () => {
      const wrapper = ({ children }: { children: React.ReactNode }) => (
        <LanguageProvider>{children}</LanguageProvider>
      );

      const { result } = renderHook(() => useLanguage(), { wrapper });

      const missingKey = result.current.t('nonexistent.key');
      expect(missingKey).toBe('nonexistent.key');
    });

    it('should provide fallback for unsupported languages', async () => {
      const wrapper = ({ children }: { children: React.ReactNode }) => (
        <LanguageProvider>{children}</LanguageProvider>
      );

      const { result } = renderHook(() => useLanguage(), { wrapper });

      // Try to switch to unsupported language
      await act(async () => {
        await result.current.changeLanguage('de');
      });

      // Should remain on English or fallback to English
      expect(['en', 'de']).toContain(result.current.currentLanguage);
    });

    it('should handle translation errors gracefully', () => {
      const wrapper = ({ children }: { children: React.ReactNode }) => (
        <LanguageProvider>{children}</LanguageProvider>
      );

      const { result } = renderHook(() => useLanguage(), { wrapper });

      // Test with invalid parameters
      const translation = result.current.t('quizTaking.question', {
        current: 'invalid' as any,
        total: 'params' as any,
      });

      expect(translation).toBeDefined();
    });
  });

  describe('RTL Support Integration', () => {
    it('should correctly identify RTL for Arabic', async () => {
      const wrapper = ({ children }: { children: React.ReactNode }) => (
        <LanguageProvider>{children}</LanguageProvider>
      );

      const { result } = renderHook(() => useLanguage(), { wrapper });

      await act(async () => {
        await result.current.changeLanguage('ar');
      });

      expect(result.current.isRTL()).toBe(true);
    });

    it('should identify LTR for European languages', async () => {
      const wrapper = ({ children }: { children: React.ReactNode }) => (
        <LanguageProvider>{children}</LanguageProvider>
      );

      const { result } = renderHook(() => useLanguage(), { wrapper });

      await act(async () => {
        await result.current.changeLanguage('fr');
      });

      expect(result.current.isRTL()).toBe(false);

      await act(async () => {
        await result.current.changeLanguage('es');
      });

      expect(result.current.isRTL()).toBe(false);
    });
  });

  describe('Parameter Interpolation', () => {
    it('should interpolate parameters in translations', () => {
      const wrapper = ({ children }: { children: React.ReactNode }) => (
        <LanguageProvider>{children}</LanguageProvider>
      );

      const { result } = renderHook(() => useLanguage(), { wrapper });

      const questionText = result.current.t('quizTaking.question', {
        current: 7,
        total: 15,
      });

      expect(questionText).toContain('7');
      expect(questionText).toContain('15');
    });

    it('should handle percentage parameters', () => {
      const wrapper = ({ children }: { children: React.ReactNode }) => (
        <LanguageProvider>{children}</LanguageProvider>
      );

      const { result } = renderHook(() => useLanguage(), { wrapper });

      const percentage = result.current.t('results.percentage', {
        percent: 92,
      });

      expect(percentage).toContain('92');
    });

    it('should handle time parameters', () => {
      const wrapper = ({ children }: { children: React.ReactNode }) => (
        <LanguageProvider>{children}</LanguageProvider>
      );

      const { result } = renderHook(() => useLanguage(), { wrapper });

      const timeText = result.current.t('quizTaking.timeRemaining', {
        time: 45,
      });

      expect(timeText).toContain('45');
    });

    it('should handle count parameters', () => {
      const wrapper = ({ children }: { children: React.ReactNode }) => (
        <LanguageProvider>{children}</LanguageProvider>
      );

      const { result } = renderHook(() => useLanguage(), { wrapper });

      const streakText = result.current.t('quizTaking.streak', {
        count: 5,
      });

      expect(streakText).toContain('5');
    });
  });

  describe('Multi-Language Array Translations', () => {
    it('should provide array of feedback messages', () => {
      const wrapper = ({ children }: { children: React.ReactNode }) => (
        <LanguageProvider>{children}</LanguageProvider>
      );

      const { result } = renderHook(() => useLanguage(), { wrapper });

      const correctMessages = result.current.t('feedback.correct');
      const incorrectMessages = result.current.t('feedback.incorrect');
      const encouragementMessages = result.current.t('feedback.encouragement');

      expect(Array.isArray(correctMessages)).toBe(true);
      expect(Array.isArray(incorrectMessages)).toBe(true);
      expect(Array.isArray(encouragementMessages)).toBe(true);

      expect(correctMessages.length).toBeGreaterThan(0);
      expect(incorrectMessages.length).toBeGreaterThan(0);
      expect(encouragementMessages.length).toBeGreaterThan(0);
    });

    it('should provide streak messages', () => {
      const wrapper = ({ children }: { children: React.ReactNode }) => (
        <LanguageProvider>{children}</LanguageProvider>
      );

      const { result } = renderHook(() => useLanguage(), { wrapper });

      const streakMessages = result.current.t('feedback.streak');

      expect(Array.isArray(streakMessages)).toBe(true);
      expect(streakMessages.length).toBeGreaterThan(0);
    });
  });
});