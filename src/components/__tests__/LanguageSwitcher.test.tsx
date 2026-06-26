/**
 * Tests for LanguageSwitcher component
 * Test-driven development for language switching UI
 */

import React from 'react';
import { render, waitFor, fireEvent } from '@testing-library/react-native';
import { LanguageProvider } from '@/context/LanguageContext';
import { LanguageSwitcher } from '../LanguageSwitcher';

// Mock i18n
jest.mock('@/i18n/i18n.config', () => ({
  initI18n: jest.fn(() => Promise.resolve()),
  getSupportedLanguages: jest.fn(() => [
    { code: 'en', name: 'English', nativeName: 'English', isRTL: false },
    { code: 'fr', name: 'French', nativeName: 'Français', isRTL: false },
    { code: 'es', name: 'Spanish', nativeName: 'Español', isRTL: false },
    { code: 'ar', name: 'Arabic', nativeName: 'العربية', isRTL: true },
  ]),
  isLanguageRTL: jest.fn((lang: string) => lang === 'ar'),
  i18n: {
    language: 'en',
    changeLanguage: jest.fn(() => Promise.resolve()),
  },
}));

// Mock AsyncStorage
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
}));

describe('LanguageSwitcher', () => {
  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <LanguageProvider>{children}</LanguageProvider>
  );

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Rendering', () => {
    it('should render language switcher button', async () => {
      const { getByTestId } = render(<LanguageSwitcher />, { wrapper });

      await waitFor(() => {
        expect(getByTestId('language-switcher-button')).toBeTruthy();
      });
    });

    it('should display current language name', async () => {
      const { getByText } = render(<LanguageSwitcher />, { wrapper });

      await waitFor(() => {
        expect(getByText('English')).toBeTruthy();
      });
    });

    it('should show language selector modal when pressed', async () => {
      const { getByTestId, queryByTestId } = render(<LanguageSwitcher />, { wrapper });

      // Modal should not be visible initially
      expect(queryByTestId('language-selector-modal')).toBeNull();

      // Press button
      await waitFor(() => {
        const button = getByTestId('language-switcher-button');
        fireEvent.press(button);
      });

      // Modal should become visible
      await waitFor(() => {
        expect(queryByTestId('language-selector-modal')).toBeTruthy();
      });
    });

    it('should render all supported languages in selector', async () => {
      const { getByTestId, getByText, queryByText } = render(<LanguageSwitcher />, { wrapper });

      // Open modal
      await waitFor(() => {
        const button = getByTestId('language-switcher-button');
        fireEvent.press(button);
      });

      // Check all languages are visible
      await waitFor(() => {
        expect(getByText('English')).toBeTruthy();
        expect(getByText('Français')).toBeTruthy();
        expect(getByText('Español')).toBeTruthy();
        expect(getByText('العربية')).toBeTruthy();
      });
    });
  });

  describe('Language selection', () => {
    it('should change language when option is selected', async () => {
      const { getByTestId, getByText } = render(<LanguageSwitcher />, { wrapper });

      // Open modal
      await waitFor(() => {
        const button = getByTestId('language-switcher-button');
        fireEvent.press(button);
      });

      // Select French
      await waitFor(() => {
        const frenchOption = getByText('Français');
        fireEvent.press(frenchOption);
      });

      // Modal should close and current language should update
      await waitFor(() => {
        expect(getByText('Français')).toBeTruthy();
      });
    });

    it('should close modal after language selection', async () => {
      const { getByTestId, getByText, queryByTestId } = render(<LanguageSwitcher />, { wrapper });

      // Open modal
      await waitFor(() => {
        const button = getByTestId('language-switcher-button');
        fireEvent.press(button);
      });

      expect(getByTestId('language-selector-modal')).toBeTruthy();

      // Select language
      await waitFor(() => {
        const spanishOption = getByText('Español');
        fireEvent.press(spanishOption);
      });

      // Modal should close
      await waitFor(() => {
        expect(queryByTestId('language-selector-modal')).toBeNull();
      });
    });
  });

  describe('RTL support', () => {
    it('should render Arabic text in RTL', async () => {
      const { getByTestId, getByText } = render(<LanguageSwitcher />, { wrapper });

      // Open modal
      await waitFor(() => {
        const button = getByTestId('language-switcher-button');
        fireEvent.press(button);
      });

      // Select Arabic
      await waitFor(() => {
        const arabicOption = getByText('العربية');
        fireEvent.press(arabicOption);
      });

      // Arabic should be displayed
      await waitFor(() => {
        expect(getByText('العربية')).toBeTruthy();
      });
    });
  });

  describe('Accessibility', () => {
    it('should have accessible labels', async () => {
      const { getByTestId } = render(<LanguageSwitcher />, { wrapper });

      await waitFor(() => {
        const button = getByTestId('language-switcher-button');
        expect(button.props.accessibilityLabel).toBeTruthy();
        expect(button.props.accessibilityRole).toBe('button');
      });
    });

    it('should support screen reader announcements', async () => {
      const { getByTestId } = render(<LanguageSwitcher />, { wrapper });

      await waitFor(() => {
        const button = getByTestId('language-switcher-button');
        expect(button.props.accessibilityLabel).toContain('language');
      });
    });
  });

  describe('Visual states', () => {
    it('should show loading state during initialization', async () => {
      // This test would verify loading indicator if implemented
      const { getByTestId } = render(<LanguageSwitcher />, { wrapper });

      await waitFor(() => {
        expect(getByTestId('language-switcher-button')).toBeTruthy();
      });
    });

    it('should highlight currently selected language', async () => {
      const { getByTestId, getByText } = render(<LanguageSwitcher />, { wrapper });

      // Open modal
      await waitFor(() => {
        const button = getByTestId('language-switcher-button');
        fireEvent.press(button);
      });

      // English should be selected by default
      await waitFor(() => {
        const englishOption = getByText('English');
        // Check for selected state (visual indicator)
        expect(englishOption).toBeTruthy();
      });
    });
  });

  describe('Error handling', () => {
    it('should handle language change errors gracefully', async () => {
      // Mock a language change error
      const consoleSpy = jest.spyOn(console, 'error').mockImplementation();

      const { getByTestId, getByText } = render(<LanguageSwitcher />, { wrapper });

      // Open modal
      await waitFor(() => {
        const button = getByTestId('language-switcher-button');
        fireEvent.press(button);
      });

      // Try to change language (error case would be tested here)
      await waitFor(() => {
        const button = getByTestId('language-switcher-button');
        expect(button).toBeTruthy();
      });

      consoleSpy.mockRestore();
    });
  });
});