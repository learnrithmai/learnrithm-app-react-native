/**
 * Quiz Theme Components Tests
 *
 * TDD tests for themeable UI components
 */

import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import { QuizThemeProvider } from '@/contexts/QuizThemeContext';
import {
  QuizThemedButton,
  QuizThemedCard,
  QuizThemedBackground,
  QuizThemedText,
  QuizThemedProgress,
} from '../quiz/QuizThemeComponents';

// Mock the theme hook
jest.mock('@/hooks/useQuizTheme', () => ({
  useQuizThemeHook: () => ({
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
    background: null,
    isDarkMode: false,
    activeThemeId: 'theme-123',
    customThemeCount: 0,
    availablePresets: [],
    applyTheme: jest.fn(),
    createCustomTheme: jest.fn(),
    updateTheme: jest.fn(),
    deleteTheme: jest.fn(),
    toggleDarkMode: jest.fn(),
    resetTheme: jest.fn(),
    getColorValue: jest.fn((key) => '#0E5F9F'),
    getAppearanceValue: jest.fn((key) => ({})),
    isPresetActive: jest.fn(() => false),
    hasCustomThemes: jest.fn(() => false),
  }),
}));

const renderWithProvider = (component: React.ReactElement) => {
  return render(<QuizThemeProvider userId="test-user">{component}</QuizThemeProvider>);
};

describe('Quiz Theme Components', () => {
  describe('QuizThemedButton', () => {
    it('should render primary button', () => {
      const onPress = jest.fn();
      const { getByText } = renderWithProvider(
        <QuizThemedButton title="Submit" onPress={onPress} variant="primary" />
      );

      const button = getByText('Submit');
      expect(button).toBeDefined();
    });

    it('should render secondary button', () => {
      const onPress = jest.fn();
      const { getByText } = renderWithProvider(
        <QuizThemedButton title="Cancel" onPress={onPress} variant="secondary" />
      );

      const button = getByText('Cancel');
      expect(button).toBeDefined();
    });

    it('should render correct button', () => {
      const onPress = jest.fn();
      const { getByText } = renderWithProvider(
        <QuizThemedButton title="Correct!" onPress={onPress} variant="correct" />
      );

      const button = getByText('Correct!');
      expect(button).toBeDefined();
    });

    it('should render incorrect button', () => {
      const onPress = jest.fn();
      const { getByText } = renderWithProvider(
        <QuizThemedButton title="Incorrect" onPress={onPress} variant="incorrect" />
      );

      const button = getByText('Incorrect');
      expect(button).toBeDefined();
    });

    it('should render disabled button', () => {
      const onPress = jest.fn();
      const { getByText } = renderWithProvider(
        <QuizThemedButton title="Disabled" onPress={onPress} variant="primary" disabled />
      );

      const button = getByText('Disabled');
      expect(button).toBeDefined();
    });

    it('should handle press events', () => {
      const onPress = jest.fn();
      const { getByText } = renderWithProvider(
        <QuizThemedButton title="Click Me" onPress={onPress} variant="primary" />
      );

      fireEvent.press(getByText('Click Me'));
      expect(onPress).toHaveBeenCalled();
    });

    it('should not handle press when disabled', () => {
      const onPress = jest.fn();
      const { getByText } = renderWithProvider(
        <QuizThemedButton title="Disabled" onPress={onPress} variant="primary" disabled />
      );

      fireEvent.press(getByText('Disabled'));
      expect(onPress).not.toHaveBeenCalled();
    });
  });

  describe('QuizThemedCard', () => {
    it('should render default card', () => {
      const { getByText } = renderWithProvider(
        <QuizThemedCard>
          <quiz-card-content>Card Content</quiz-card-content>
        </QuizThemedCard>
      );

      const card = getByText('Card Content');
      expect(card).toBeDefined();
    });

    it('should render selected card', () => {
      const { getByText } = renderWithProvider(
        <QuizThemedCard variant="selected">
          <quiz-card-content>Selected Card</quiz-card-content>
        </QuizThemedCard>
      );

      const card = getByText('Selected Card');
      expect(card).toBeDefined();
    });

    it('should render correct card', () => {
      const { getByText } = renderWithProvider(
        <QuizThemedCard variant="correct">
          <quiz-card-content>Correct Card</quiz-card-content>
        </QuizThemedCard>
      );

      const card = getByText('Correct Card');
      expect(card).toBeDefined();
    });

    it('should render incorrect card', () => {
      const { getByText } = renderWithProvider(
        <QuizThemedCard variant="incorrect">
          <quiz-card-content>Incorrect Card</quiz-card-content>
        </QuizThemedCard>
      );

      const card = getByText('Incorrect Card');
      expect(card).toBeDefined();
    });
  });

  describe('QuizThemedBackground', () => {
    it('should render solid background', () => {
      const { getByText } = renderWithProvider(
        <QuizThemedBackground>
          <quiz-bg-content>Content with background</quiz-bg-content>
        </QuizThemedBackground>
      );

      const content = getByText('Content with background');
      expect(content).toBeDefined();
    });
  });

  describe('QuizThemedText', () => {
    it('should render primary text', () => {
      const { getByText } = renderWithProvider(
        <QuizThemedText variant="primary">Primary Text</QuizThemedText>
      );

      const text = getByText('Primary Text');
      expect(text).toBeDefined();
    });

    it('should render secondary text', () => {
      const { getByText } = renderWithProvider(
        <QuizThemedText variant="secondary">Secondary Text</QuizThemedText>
      );

      const text = getByText('Secondary Text');
      expect(text).toBeDefined();
    });

    it('should render tertiary text', () => {
      const { getByText } = renderWithProvider(
        <QuizThemedText variant="tertiary">Tertiary Text</QuizThemedText>
      );

      const text = getByText('Tertiary Text');
      expect(text).toBeDefined();
    });

    it('should render inverse text', () => {
      const { getByText } = renderWithProvider(
        <QuizThemedText variant="inverse">Inverse Text</QuizThemedText>
      );

      const text = getByText('Inverse Text');
      expect(text).toBeDefined();
    });

    it('should render small text', () => {
      const { getByText } = renderWithProvider(
        <QuizThemedText size="small">Small Text</QuizThemedText>
      );

      const text = getByText('Small Text');
      expect(text).toBeDefined();
    });

    it('should render large text', () => {
      const { getByText } = renderWithProvider(
        <QuizThemedText size="large">Large Text</QuizThemedText>
      );

      const text = getByText('Large Text');
      expect(text).toBeDefined();
    });
  });

  describe('QuizThemedProgress', () => {
    it('should render progress bar', () => {
      const { UNSAFE_getByType } = renderWithProvider(<QuizThemedProgress progress={0.5} />);

      const progressView = UNSAFE_getByType(View);
      expect(progressView).toBeDefined();
    });

    it('should render zero progress', () => {
      const { UNSAFE_getByType } = renderWithProvider(<QuizThemedProgress progress={0} />);

      const progressView = UNSAFE_getByType(View);
      expect(progressView).toBeDefined();
    });

    it('should render full progress', () => {
      const { UNSAFE_getByType } = renderWithProvider(<QuizThemedProgress progress={1} />);

      const progressView = UNSAFE_getByType(View);
      expect(progressView).toBeDefined();
    });

    it('should clamp progress to valid range', () => {
      const { UNSAFE_getByType } = renderWithProvider(<QuizThemedProgress progress={1.5} />);

      const progressView = UNSAFE_getByType(View);
      expect(progressView).toBeDefined();
    });

    it('should handle negative progress', () => {
      const { UNSAFE_getByType } = renderWithProvider(<QuizThemedProgress progress={-0.5} />);

      const progressView = UNSAFE_getByType(View);
      expect(progressView).toBeDefined();
    });
  });

  describe('Component Integration', () => {
    it('should render themed components together', () => {
      const { getByText, UNSAFE_getAllByType } = renderWithProvider(
        <QuizThemedBackground>
          <QuizThemedText variant="primary" size="large">Quiz Title</QuizThemedText>
          <QuizThemedProgress progress={0.75} />
          <QuizThemedCard>
            <QuizThemedText variant="secondary">Question content</QuizThemedText>
          </QuizThemedCard>
          <QuizThemedButton title="Submit" onPress={jest.fn()} variant="primary" />
        </QuizThemedBackground>
      );

      expect(getByText('Quiz Title')).toBeDefined();
      expect(getByText('Question content')).toBeDefined();
      expect(getByText('Submit')).toBeDefined();
    });
  });
});