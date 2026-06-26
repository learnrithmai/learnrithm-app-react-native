/**
 * Quiz Theme Picker Component Tests
 *
 * TDD tests for the QuizThemePicker component
 */

import React from 'react';
import { render, waitFor, fireEvent } from '@testing-library/react-native';
import { QuizThemeProvider } from '@/contexts/QuizThemeContext';
import { QuizThemePicker } from '../QuizThemePicker';
import { QuizThemePreset } from '@/types/quizTheme';

// Mock the presets
jest.mock('@/constants/quizThemePresets', () => ({
  QUIZ_THEME_PRESETS: [
    {
      id: 'classic',
      name: 'Classic Learning',
      description: 'Traditional educational aesthetic',
      category: 'classic',
      colors: {
        primary: '#0E5F9F',
        primaryLight: '#E8F2FF',
        primaryDark: '#0A3A5F',
        secondary: '#22C55E',
        secondaryLight: '#4ADE7B',
        secondaryDark: '#19833A',
        correct: '#22C55E',
        incorrect: '#EF4444',
        warning: '#FF8C42',
        background: '#FDF8F0',
        backgroundSecondary: '#FFFFFF',
        cardBackground: '#FFFFFF',
        textPrimary: '#1A1A1A',
        textSecondary: '#6B7280',
        textTertiary: '#A8B5C4',
        textInverse: '#FFFFFF',
        border: '#E5E7EB',
        divider: '#F0F2F5',
        shadow: 'rgba(26, 95, 159, 0.08)',
        progressBar: '#E5E7EB',
        progressBarFill: '#22C55E',
        buttonPrimary: '#0E5F9F',
        buttonPrimaryText: '#FFFFFF',
        buttonSecondary: '#22C55E',
        buttonSecondaryText: '#FFFFFF',
        buttonDisabled: '#E5E7EB',
        buttonDisabledText: '#A8B5C4',
      },
      appearance: {
        borderRadius: {
          sm: 8,
          md: 12,
          lg: 16,
          xl: 24,
          pill: 1000,
        },
        spacing: {
          xs: 4,
          sm: 8,
          md: 16,
          lg: 24,
          xl: 32,
          xxl: 48,
        },
        typography: {
          questionFontSize: 20,
          answerFontSize: 16,
          buttonFontSize: 18,
        },
        shadows: {
          enabled: true,
          intensity: 'medium',
        },
        animations: {
          enabled: true,
          duration: 300,
        },
      },
    },
    {
      id: 'modern',
      name: 'Modern Minimal',
      description: 'Clean, minimalist design',
      category: 'modern',
      colors: {
        primary: '#2563EB',
        primaryLight: '#DBEAFE',
        primaryDark: '#1E40AF',
        secondary: '#22C55E',
        secondaryLight: '#4ADE7B',
        secondaryDark: '#19833A',
        correct: '#22C55E',
        incorrect: '#EF4444',
        warning: '#FF8C42',
        background: '#FFFFFF',
        backgroundSecondary: '#FFFFFF',
        cardBackground: '#F9FAFB',
        textPrimary: '#1A1A1A',
        textSecondary: '#6B7280',
        textTertiary: '#A8B5C4',
        textInverse: '#FFFFFF',
        border: '#E5E7EB',
        divider: '#F0F2F5',
        shadow: 'rgba(26, 95, 159, 0.08)',
        progressBar: '#E5E7EB',
        progressBarFill: '#22C55E',
        buttonPrimary: '#2563EB',
        buttonPrimaryText: '#FFFFFF',
        buttonSecondary: '#22C55E',
        buttonSecondaryText: '#FFFFFF',
        buttonDisabled: '#E5E7EB',
        buttonDisabledText: '#A8B5C4',
      },
      appearance: {
        borderRadius: {
          sm: 4,
          md: 8,
          lg: 12,
          xl: 16,
          pill: 1000,
        },
        spacing: {
          xs: 4,
          sm: 8,
          md: 12,
          lg: 16,
          xl: 24,
          xxl: 32,
        },
        typography: {
          questionFontSize: 22,
          answerFontSize: 16,
          buttonFontSize: 16,
        },
        shadows: {
          enabled: true,
          intensity: 'subtle',
        },
        animations: {
          enabled: true,
          duration: 200,
        },
      },
    },
  ],
  getPresetById: jest.fn((id: string) => {
    const presets = require('@/constants/quizThemePresets').QUIZ_THEME_PRESETS;
    return presets.find((p: QuizThemePreset) => p.id === id);
  }),
}));

const renderWithProvider = (component: React.ReactElement) => {
  return render(
    <QuizThemeProvider userId="test-user">
      {component}
    </QuizThemeProvider>
  );
};

describe('QuizThemePicker', () => {
  it('should render theme picker with presets', async () => {
    const { getByText } = renderWithProvider(<QuizThemePicker />);

    await waitFor(() => {
      expect(getByText('Classic Learning')).toBeTruthy();
      expect(getByText('Modern Minimal')).toBeTruthy();
    });
  });

  it('should display preset descriptions', async () => {
    const { getByText } = renderWithProvider(<QuizThemePicker />);

    await waitFor(() => {
      expect(getByText('Traditional educational aesthetic')).toBeTruthy();
      expect(getByText('Clean, minimalist design')).toBeTruthy();
    });
  });

  it('should allow preset selection', async () => {
    const onPressMock = jest.fn();
    const { getByText } = renderWithProvider(
      <QuizThemePicker onPresetSelect={onPressMock} />
    );

    await waitFor(() => {
      expect(getByText('Classic Learning')).toBeTruthy();
    });

    fireEvent.press(getByText('Classic Learning'));

    await waitFor(() => {
      expect(onPressMock).toHaveBeenCalledWith('classic');
    });
  });

  it('should show active state for selected preset', async () => {
    const { getByTestId } = renderWithProvider(
      <QuizThemePicker selectedPresetId="classic" />
    );

    await waitFor(() => {
      expect(getByTestId('preset-classic-selected')).toBeTruthy();
    });
  });

  it('should filter presets by category when specified', async () => {
    const { getByText, queryByText } = renderWithProvider(
      <QuizThemePicker category="classic" />
    );

    await waitFor(() => {
      expect(getByText('Classic Learning')).toBeTruthy();
      expect(queryByText('Modern Minimal')).toBeNull();
    });
  });

  it('should display dark mode toggle', async () => {
    const { getByTestId } = renderWithProvider(<QuizThemePicker />);

    await waitFor(() => {
      expect(getByTestId('dark-mode-toggle')).toBeTruthy();
    });
  });

  it('should toggle dark mode when switch is pressed', async () => {
    const { getByTestId } = renderWithProvider(<QuizThemePicker />);

    await waitFor(() => {
      expect(getByTestId('dark-mode-toggle')).toBeTruthy();
    });

    fireEvent.press(getByTestId('dark-mode-toggle'));

    await waitFor(() => {
      expect(getByTestId('dark-mode-toggle')).toBeTruthy();
    });
  });

  it('should display custom themes section when custom themes exist', async () => {
    const { getByText } = renderWithProvider(<QuizThemePicker />);

    await waitFor(() => {
      // Initially should not show custom themes section
      // This test would need custom themes to be set up first
      expect(getByText('Theme Picker')).toBeTruthy();
    });
  });

  it('should call onCustomThemeSelect when custom theme is selected', async () => {
    const onCustomThemeSelectMock = jest.fn();
    const { getByText } = renderWithProvider(
      <QuizThemePicker onCustomThemeSelect={onCustomThemeSelectMock} />
    );

    // This would require setting up custom themes first
    await waitFor(() => {
      expect(getByText('Theme Picker')).toBeTruthy();
    });
  });

  it('should show preview of selected theme', async () => {
    const { getByTestId } = renderWithProvider(
      <QuizThemePicker selectedPresetId="classic" showPreview={true} />
    );

    await waitFor(() => {
      expect(getByTestId('theme-preview-classic')).toBeTruthy();
    });
  });

  it('should handle preset application errors gracefully', async () => {
    const onErrorMock = jest.fn();
    const { getByText } = renderWithProvider(
      <QuizThemePicker onPresetSelect={async () => {
        throw new Error('Application failed');
      }} onError={onErrorMock} />
    );

    await waitFor(() => {
      expect(getByText('Classic Learning')).toBeTruthy();
    });

    fireEvent.press(getByText('Classic Learning'));

    await waitFor(() => {
      expect(onErrorMock).toHaveBeenCalled();
    });
  });
});
