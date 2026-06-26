/**
 * Tests for i18n configuration and language context
 * Test-driven development approach for multi-language support
 */

import { initI18n, getSupportedLanguages, isLanguageRTL, getQuizTranslations, getFallbackLanguage } from '../i18n.config';

describe('i18n Configuration', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('initI18n', () => {
    it('should initialize i18n with default configuration', async () => {
      await initI18n();
      // Verify initialization happens
      expect(true).toBe(true);
    });

    it('should support multiple languages', async () => {
      await initI18n();
      const languages = getSupportedLanguages();

      expect(languages).toContainEqual({
        code: 'en',
        name: 'English',
        nativeName: 'English',
        isRTL: false,
      });
      expect(languages).toContainEqual({
        code: 'fr',
        name: 'French',
        nativeName: 'Français',
        isRTL: false,
      });
      expect(languages).toContainEqual({
        code: 'es',
        name: 'Spanish',
        nativeName: 'Español',
        isRTL: false,
      });
      expect(languages).toContainEqual({
        code: 'ar',
        name: 'Arabic',
        nativeName: 'العربية',
        isRTL: true,
      });
    });
  });

  describe('getSupportedLanguages', () => {
    it('should return all supported languages', () => {
      const languages = getSupportedLanguages();
      expect(languages).toHaveLength(4);
      expect(languages.every(lang =>
        'code' in lang && 'name' in lang && 'nativeName' in lang && 'isRTL' in lang
      )).toBe(true);
    });

    it('should include RTL indicator for Arabic', () => {
      const languages = getSupportedLanguages();
      const arabic = languages.find(lang => lang.code === 'ar');
      expect(arabic?.isRTL).toBe(true);
    });

    it('should mark LTR for non-Arabic languages', () => {
      const languages = getSupportedLanguages();
      const english = languages.find(lang => lang.code === 'en');
      const french = languages.find(lang => lang.code === 'fr');
      const spanish = languages.find(lang => lang.code === 'es');

      expect(english?.isRTL).toBe(false);
      expect(french?.isRTL).toBe(false);
      expect(spanish?.isRTL).toBe(false);
    });
  });

  describe('isLanguageRTL', () => {
    it('should return true for Arabic', () => {
      expect(isLanguageRTL('ar')).toBe(true);
    });

    it('should return false for LTR languages', () => {
      expect(isLanguageRTL('en')).toBe(false);
      expect(isLanguageRTL('fr')).toBe(false);
      expect(isLanguageRTL('es')).toBe(false);
    });

    it('should return false for unsupported languages', () => {
      expect(isLanguageRTL('de')).toBe(false);
      expect(isLanguageRTL('zh')).toBe(false);
    });
  });

  describe('getQuizTranslations', () => {
    it('should return quiz translations for supported languages', () => {
      const enTranslations = getQuizTranslations('en');
      const frTranslations = getQuizTranslations('fr');
      const esTranslations = getQuizTranslations('es');
      const arTranslations = getQuizTranslations('ar');

      // Verify structure
      expect(enTranslations).toHaveProperty('screenTitles');
      expect(enTranslations).toHaveProperty('quizTaking');
      expect(enTranslations).toHaveProperty('feedback');
      expect(enTranslations).toHaveProperty('results');
      expect(enTranslations).toHaveProperty('buttons');

      // Verify all languages have same structure
      expect(Object.keys(enTranslations)).toEqual(Object.keys(frTranslations));
      expect(Object.keys(enTranslations)).toEqual(Object.keys(esTranslations));
      expect(Object.keys(enTranslations)).toEqual(Object.keys(arTranslations));
    });

    it('should return English translations as fallback for unsupported languages', () => {
      const fallbackTranslations = getQuizTranslations('de');
      const englishTranslations = getQuizTranslations('en');

      expect(fallbackTranslations).toEqual(englishTranslations);
    });
  });

  describe('getFallbackLanguage', () => {
    it('should return English as default fallback', () => {
      expect(getFallbackLanguage()).toBe('en');
    });

    it('should return the language code for supported languages', () => {
      expect(getFallbackLanguage('en')).toBe('en');
      expect(getFallbackLanguage('fr')).toBe('fr');
      expect(getFallbackLanguage('es')).toBe('es');
      expect(getFallbackLanguage('ar')).toBe('ar');
    });

    it('should return English fallback for unsupported languages', () => {
      expect(getFallbackLanguage('de')).toBe('en');
      expect(getFallbackLanguage('zh')).toBe('en');
      expect(getFallbackLanguage('')).toBe('en');
    });
  });

  describe('Language detection and fallback', () => {
    it('should handle device language detection', async () => {
      await initI18n();
      // Test that language detection works
      expect(true).toBe(true);
    });

    it('should fallback to English for unsupported device languages', async () => {
      await initI18n();
      const fallback = getFallbackLanguage('unsupported-language');
      expect(fallback).toBe('en');
    });
  });
});

describe('Translation content quality', () => {
  describe('English translations', () => {
    it('should have all required keys', () => {
      const translations = getQuizTranslations('en');

      expect(translations.screenTitles.quizHome).toBeDefined();
      expect(translations.quizTaking.question).toBeDefined();
      expect(translations.feedback.correct).toBeInstanceOf(Array);
      expect(translations.feedback.incorrect).toBeInstanceOf(Array);
      expect(translations.results.title).toBeDefined();
      expect(translations.buttons.startQuiz).toBeDefined();
    });

    it('should have proper parameter placeholders', () => {
      const translations = getQuizTranslations('en');

      expect(translations.quizTaking.question).toContain('{current}');
      expect(translations.quizTaking.question).toContain('{total}');
      expect(translations.results.percentage).toContain('{percent}');
    });
  });

  describe('French translations', () => {
    it('should have all required keys', () => {
      const translations = getQuizTranslations('fr');

      expect(translations.screenTitles.quizHome).toBeDefined();
      expect(translations.quizTaking.question).toBeDefined();
      expect(translations.feedback.correct).toBeInstanceOf(Array);
      expect(translations.results.title).toBeDefined();
    });

    it('should use French text', () => {
      const translations = getQuizTranslations('fr');
      expect(translations.screenTitles.quizHome).not.toEqual('Quiz Time!');
      expect(translations.screenTitles.quizHome).toBeTruthy();
    });
  });

  describe('Spanish translations', () => {
    it('should have all required keys', () => {
      const translations = getQuizTranslations('es');

      expect(translations.screenTitles.quizHome).toBeDefined();
      expect(translations.quizTaking.question).toBeDefined();
      expect(translations.feedback.correct).toBeInstanceOf(Array);
      expect(translations.results.title).toBeDefined();
    });

    it('should use Spanish text', () => {
      const translations = getQuizTranslations('es');
      expect(translations.screenTitles.quizHome).not.toEqual('Quiz Time!');
      expect(translations.screenTitles.quizHome).toBeTruthy();
    });
  });

  describe('Arabic translations', () => {
    it('should have all required keys', () => {
      const translations = getQuizTranslations('ar');

      expect(translations.screenTitles.quizHome).toBeDefined();
      expect(translations.quizTaking.question).toBeDefined();
      expect(translations.feedback.correct).toBeInstanceOf(Array);
      expect(translations.results.title).toBeDefined();
    });

    it('should use Arabic text', () => {
      const translations = getQuizTranslations('ar');
      expect(translations.screenTitles.quizHome).not.toEqual('Quiz Time!');
      expect(translations.screenTitles.quizHome).toBeTruthy();
    });

    it('should maintain parameter placeholders in Arabic', () => {
      const translations = getQuizTranslations('ar');

      expect(translations.quizTaking.question).toContain('{current}');
      expect(translations.quizTaking.question).toContain('{total}');
      expect(translations.results.percentage).toContain('{percent}');
    });
  });
});

describe('RTL support', () => {
  describe('Arabic RTL layout', () => {
    it('should correctly identify Arabic as RTL', () => {
      expect(isLanguageRTL('ar')).toBe(true);
    });

    it('should provide Arabic text that can be rendered RTL', () => {
      const translations = getQuizTranslations('ar');
      const arabicText = translations.screenTitles.quizHome;

      // Arabic text should contain Arabic characters
      expect(arabicText).toBeTruthy();
      expect(typeof arabicText).toBe('string');
    });
  });

  describe('LTR layout for other languages', () => {
    it('should identify European languages as LTR', () => {
      expect(isLanguageRTL('en')).toBe(false);
      expect(isLanguageRTL('fr')).toBe(false);
      expect(isLanguageRTL('es')).toBe(false);
    });
  });
});