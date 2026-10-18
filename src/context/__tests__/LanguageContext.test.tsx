/**
 * Tests for LanguageContext
 * Test-driven development for language switching and persistence
 */

import React, { ReactNode } from 'react';
import { render, renderHook, act, waitFor } from '@testing-library/react-native';
import { LanguageProvider, useLanguage, useLanguageContext } from '../LanguageContext';
import AsyncStorage from '@react-native-async-storage/async-storage';
import apiClient from '@/lib/api/client';

// Mock AsyncStorage
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
}));

// Mock the API client (profile sync) — never hit the network in tests.
jest.mock('@/lib/api/client', () => ({
  __esModule: true,
  default: { post: jest.fn(() => Promise.resolve({ data: {} })) },
}));

// Mock i18n
// NOTE: the mock must export everything LanguageContext imports — a missing
// export (e.g. changeLanguage/getCurrentLanguage/i18n) made 9 of these tests
// fail with "TypeError: changeLanguage is not a function" (pre-existing).
jest.mock('@/i18n/i18n.config', () => {
  // Track the active language so getCurrentLanguage reflects init/change.
  let activeLanguage = 'en';
  const SUPPORTED = ['en', 'fr', 'es', 'ar'];
  return {
    initI18n: jest.fn((savedLanguage?: string) => {
      activeLanguage =
        savedLanguage && SUPPORTED.includes(savedLanguage) ? savedLanguage : 'en';
      return Promise.resolve();
    }),
    getSupportedLanguages: jest.fn(() => [
      { code: 'en', name: 'English', nativeName: 'English', isRTL: false },
      { code: 'fr', name: 'French', nativeName: 'Français', isRTL: false },
      { code: 'es', name: 'Spanish', nativeName: 'Español', isRTL: false },
      { code: 'ar', name: 'Arabic', nativeName: 'العربية', isRTL: true },
    ]),
    isLanguageRTL: jest.fn((lang: string) => lang === 'ar'),
    getFallbackLanguage: jest.fn((lang?: string) => lang && SUPPORTED.includes(lang) ? lang : 'en'),
    changeLanguage: jest.fn((languageCode: string) => {
      activeLanguage = languageCode;
      return Promise.resolve();
    }),
    getCurrentLanguage: jest.fn(() => activeLanguage),
    getQuizTranslations: jest.fn(() => ({})),
    i18n: {
      t: jest.fn((key: string) => key),
      language: 'en',
    },
  };
});

describe('LanguageContext', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (AsyncStorage.getItem as jest.Mock).mockResolvedValue(null);
    (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);
  });

  const wrapper = ({ children }: { children: ReactNode }) => (
    <LanguageProvider>{children}</LanguageProvider>
  );

  describe('useLanguage hook', () => {
    it('should provide current language state', async () => {
      const { result } = renderHook(() => useLanguage(), { wrapper });

      await waitFor(() => {
        expect(result.current).toBeDefined();
        expect(result.current.currentLanguage).toBeDefined();
      });
    });

    it('should provide supported languages', async () => {
      const { result } = renderHook(() => useLanguage(), { wrapper });

      await waitFor(() => {
        expect(result.current.supportedLanguages).toBeDefined();
        expect(result.current.supportedLanguages).toHaveLength(4);
      });
    });

    it('should provide isRTL function', async () => {
      const { result } = renderHook(() => useLanguage(), { wrapper });

      await waitFor(() => {
        expect(typeof result.current.isRTL).toBe('function');
      });
    });

    it('should provide changeLanguage function', async () => {
      const { result } = renderHook(() => useLanguage(), { wrapper });

      await waitFor(() => {
        expect(typeof result.current.changeLanguage).toBe('function');
      });
    });

    it('should provide t translation function', async () => {
      const { result } = renderHook(() => useLanguage(), { wrapper });

      await waitFor(() => {
        expect(typeof result.current.t).toBe('function');
      });
    });
  });

  describe('useLanguageContext hook', () => {
    it('should provide same interface as useLanguage', async () => {
      const { result } = renderHook(() => useLanguageContext(), { wrapper });

      await waitFor(() => {
        expect(result.current).toBeDefined();
        expect(result.current.currentLanguage).toBeDefined();
        expect(result.current.supportedLanguages).toBeDefined();
        expect(result.current.changeLanguage).toBeDefined();
        expect(result.current.t).toBeDefined();
      });
    });
  });

  describe('Language initialization', () => {
    it('should initialize with default language', async () => {
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(null);

      const { result } = renderHook(() => useLanguage(), { wrapper });

      await waitFor(() => {
        expect(result.current.currentLanguage).toBe('en');
      });
    });

    it('should load saved language from storage', async () => {
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue('fr');

      const { result } = renderHook(() => useLanguage(), { wrapper });

      await waitFor(() => {
        expect(result.current.currentLanguage).toBe('fr');
      });

      expect(AsyncStorage.getItem).toHaveBeenCalledWith('app_language');
    });

    it('should fallback to English for invalid saved language', async () => {
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue('invalid-lang');

      const { result } = renderHook(() => useLanguage(), { wrapper });

      await waitFor(() => {
        expect(result.current.currentLanguage).toBe('en');
      });
    });
  });

  describe('Language switching', () => {
    it('should change language to French', async () => {
      const { result } = renderHook(() => useLanguage(), { wrapper });

      await waitFor(() => {
        expect(result.current.currentLanguage).toBe('en');
      });

      await act(async () => {
        await result.current.changeLanguage('fr');
      });

      await waitFor(() => {
        expect(result.current.currentLanguage).toBe('fr');
      });

      expect(AsyncStorage.setItem).toHaveBeenCalledWith('app_language', 'fr');
    });

    it('should change language to Spanish', async () => {
      const { result } = renderHook(() => useLanguage(), { wrapper });

      await waitFor(() => {
        expect(result.current.currentLanguage).toBe('en');
      });

      await act(async () => {
        await result.current.changeLanguage('es');
      });

      await waitFor(() => {
        expect(result.current.currentLanguage).toBe('es');
      });

      expect(AsyncStorage.setItem).toHaveBeenCalledWith('app_language', 'es');
    });

    it('should change language to Arabic', async () => {
      const { result } = renderHook(() => useLanguage(), { wrapper });

      await waitFor(() => {
        expect(result.current.currentLanguage).toBe('en');
      });

      await act(async () => {
        await result.current.changeLanguage('ar');
      });

      await waitFor(() => {
        expect(result.current.currentLanguage).toBe('ar');
      });

      expect(AsyncStorage.setItem).toHaveBeenCalledWith('app_language', 'ar');
    });

    it('should persist language change to AsyncStorage', async () => {
      const { result } = renderHook(() => useLanguage(), { wrapper });

      await waitFor(() => {
        expect(result.current.currentLanguage).toBe('en');
      });

      await act(async () => {
        await result.current.changeLanguage('fr');
      });

      await waitFor(() => {
        expect(AsyncStorage.setItem).toHaveBeenCalledWith('app_language', 'fr');
      });
    });

    it('should not change language for unsupported language code', async () => {
      const { result } = renderHook(() => useLanguage(), { wrapper });

      await waitFor(() => {
        expect(result.current.currentLanguage).toBe('en');
      });

      await act(async () => {
        await result.current.changeLanguage('de');
      });

      await waitFor(() => {
        expect(result.current.currentLanguage).toBe('en');
      });

      expect(AsyncStorage.setItem).not.toHaveBeenCalled();
    });
  });

  describe('Profile sync (BUG A1)', () => {
    it('syncs the language choice to the backend profile after a change', async () => {
      (AsyncStorage.getItem as jest.Mock).mockImplementation((key: string) => {
        if (key === 'auth_user_data') {
          return Promise.resolve(JSON.stringify({ id: 'user-1', email: 'a@b.c' }));
        }
        return Promise.resolve(null);
      });

      const { result } = renderHook(() => useLanguage(), { wrapper });

      await waitFor(() => {
        expect(result.current.currentLanguage).toBe('en');
      });

      await act(async () => {
        await result.current.changeLanguage('fr');
      });

      await waitFor(() => {
        expect(apiClient.post).toHaveBeenCalledWith('/user/update-language', {
          id: 'user-1',
          language: 'French',
        });
      });
    });

    it('does not sync when signed out (no stored user)', async () => {
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(null);

      const { result } = renderHook(() => useLanguage(), { wrapper });

      await waitFor(() => {
        expect(result.current.currentLanguage).toBe('en');
      });

      await act(async () => {
        await result.current.changeLanguage('fr');
      });

      await waitFor(() => {
        expect(AsyncStorage.setItem).toHaveBeenCalledWith('app_language', 'fr');
      });
      expect(apiClient.post).not.toHaveBeenCalled();
    });

    it('does not sync for an invalid language code', async () => {
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(
        JSON.stringify({ id: 'user-1' })
      );

      const { result } = renderHook(() => useLanguage(), { wrapper });

      await waitFor(() => {
        expect(result.current.currentLanguage).toBe('en');
      });

      await act(async () => {
        await result.current.changeLanguage('de');
      });

      expect(apiClient.post).not.toHaveBeenCalled();
    });
  });

  describe('RTL detection', () => {
    it('should return true for Arabic', async () => {
      const { result } = renderHook(() => useLanguage(), { wrapper });

      await waitFor(() => {
        expect(result.current.currentLanguage).toBe('en');
      });

      await act(async () => {
        await result.current.changeLanguage('ar');
      });

      await waitFor(() => {
        expect(result.current.isRTL('ar')).toBe(true);
        expect(result.current.isRTL()).toBe(true);
      });
    });

    it('should return false for LTR languages', async () => {
      const { result } = renderHook(() => useLanguage(), { wrapper });

      await waitFor(() => {
        expect(result.current.currentLanguage).toBe('en');
      });

      await act(async () => {
        await result.current.changeLanguage('fr');
      });

      await waitFor(() => {
        expect(result.current.isRTL('fr')).toBe(false);
        expect(result.current.isRTL()).toBe(false);
      });
    });

    it('should detect RTL for current language', async () => {
      const { result } = renderHook(() => useLanguage(), { wrapper });

      await waitFor(() => {
        expect(result.current.currentLanguage).toBe('en');
      });

      // LTR by default
      expect(result.current.isRTL()).toBe(false);

      await act(async () => {
        await result.current.changeLanguage('ar');
      });

      // RTL after switching to Arabic
      await waitFor(() => {
        expect(result.current.isRTL()).toBe(true);
      });
    });
  });

  describe('Translation function', () => {
    it('should provide translation function', async () => {
      const { result } = renderHook(() => useLanguage(), { wrapper });

      await waitFor(() => {
        expect(typeof result.current.t).toBe('function');
      });

      const translation = result.current.t('quizTaking.question');
      expect(typeof translation).toBe('string');
    });

    it('should return key for missing translation', async () => {
      const { result } = renderHook(() => useLanguage(), { wrapper });

      await waitFor(() => {
        expect(typeof result.current.t).toBe('function');
      });

      const translation = result.current.t('nonexistent.key');
      expect(translation).toBe('nonexistent.key');
    });
  });

  describe('Supported languages', () => {
    it('should provide all supported languages', async () => {
      const { result } = renderHook(() => useLanguage(), { wrapper });

      await waitFor(() => {
        expect(result.current.supportedLanguages).toHaveLength(4);
      });

      const languages = result.current.supportedLanguages;
      expect(languages).toContainEqual(
        expect.objectContaining({ code: 'en', name: 'English', isRTL: false })
      );
      expect(languages).toContainEqual(
        expect.objectContaining({ code: 'fr', name: 'French', isRTL: false })
      );
      expect(languages).toContainEqual(
        expect.objectContaining({ code: 'es', name: 'Spanish', isRTL: false })
      );
      expect(languages).toContainEqual(
        expect.objectContaining({ code: 'ar', name: 'Arabic', isRTL: true })
      );
    });
  });

  describe('Error handling', () => {
    it('should handle AsyncStorage errors gracefully', async () => {
      (AsyncStorage.getItem as jest.Mock).mockRejectedValue(new Error('Storage error'));

      const { result } = renderHook(() => useLanguage(), { wrapper });

      await waitFor(() => {
        expect(result.current.currentLanguage).toBe('en');
      });
    });

    it('should handle language change errors gracefully', async () => {
      (AsyncStorage.setItem as jest.Mock).mockRejectedValue(new Error('Storage error'));

      const { result } = renderHook(() => useLanguage(), { wrapper });

      await waitFor(() => {
        expect(result.current.currentLanguage).toBe('en');
      });

      await act(async () => {
        try {
          await result.current.changeLanguage('fr');
        } catch (error) {
          // Error is expected
        }
      });
    });
  });
});

describe('LanguageContext integration', () => {
  // This describe sits outside the main one, so it needs its own reset —
  // otherwise the setItem rejection staged by the "Error handling" tests
  // leaks into it.
  beforeEach(() => {
    (AsyncStorage.getItem as jest.Mock).mockResolvedValue(null);
    (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);
  });

  it('should provide context to multiple consumers', async () => {
    // Two consumers must live under ONE provider to share state — separate
    // renderHook calls each mount their own provider and can never see each
    // other's changes (this test previously died on the missing i18n mock
    // before ever exercising propagation).
    const captured: Array<ReturnType<typeof useLanguage>> = [];
    const Consumer: React.FC = () => {
      captured.push(useLanguage());
      return null;
    };

    render(
      <LanguageProvider>
        <Consumer />
        <Consumer />
      </LanguageProvider>
    );

    await waitFor(() => {
      expect(captured.length).toBeGreaterThanOrEqual(2);
      expect(captured[0].currentLanguage).toBe('en');
    });

    await act(async () => {
      await captured[0].changeLanguage('fr');
    });

    await waitFor(() => {
      expect(captured[captured.length - 1].currentLanguage).toBe('fr');
    });
  });
});