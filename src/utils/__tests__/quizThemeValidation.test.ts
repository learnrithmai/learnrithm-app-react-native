/**
 * Quiz Theme Validation Utility Tests
 *
 * TDD tests for theme validation functions
 */

import {
  isValidHexColor,
  isValidRgbaColor,
  isValidColor,
  isValidRgbValue,
  isValidOpacity,
  isValidBlurValue,
  validateThemeColors,
  validateThemeAppearance,
  validateThemeBackground,
  getBrightness,
  isDarkColor,
  isLightColor,
  generateDarkVariant,
  validateThemeCustomization,
} from '../quizThemeValidation';
import { QuizThemeColors, QuizThemeAppearance, QuizThemeBackground } from '@/types/quizTheme';

describe('Quiz Theme Validation Utility', () => {
  describe('Color Format Validation', () => {
    describe('isValidHexColor', () => {
      it('should accept valid 6-digit hex colors', () => {
        expect(isValidHexColor('#FFFFFF')).toBe(true);
        expect(isValidHexColor('#000000')).toBe(true);
        expect(isValidHexColor('#0E5F9F')).toBe(true);
        expect(isValidHexColor('#abc123')).toBe(true);
      });

      it('should accept valid 3-digit hex colors', () => {
        expect(isValidHexColor('#FFF')).toBe(true);
        expect(isValidHexColor('#000')).toBe(true);
        expect(isValidHexColor('#abc')).toBe(true);
      });

      it('should reject invalid hex colors', () => {
        expect(isValidHexColor('FFFFFF')).toBe(false); // Missing #
        expect(isValidHexColor('#GGGGGG')).toBe(false); // Invalid characters
        expect(isValidHexColor('#FFFF')).toBe(false); // Wrong length
        expect(isValidHexColor('#')).toBe(false); // Just hash
        expect(isValidHexColor('')).toBe(false); // Empty string
      });
    });

    describe('isValidRgbaColor', () => {
      it('should accept valid rgb colors', () => {
        expect(isValidRgbaColor('rgb(255, 255, 255)')).toBe(true);
        expect(isValidRgbaColor('rgb(0, 0, 0)')).toBe(true);
        expect(isValidRgbaColor('rgb(14, 95, 159)')).toBe(true);
      });

      it('should accept valid rgba colors', () => {
        expect(isValidRgbaColor('rgba(255, 255, 255, 0.5)')).toBe(true);
        expect(isValidRgbaColor('rgba(0, 0, 0, 1)')).toBe(true);
        expect(isValidRgbaColor('rgba(14, 95, 159, 0.8)')).toBe(true);
      });

      it('should reject invalid rgba colors', () => {
        expect(isValidRgbaColor('rgba(255, 255, 255)')).toBe(false); // Missing alpha
        expect(isValidRgbaColor('rgb(255, 255, 255, 0.5)')).toBe(false); // Wrong format
        expect(isValidRgbaColor('rgba(300, 255, 255, 0.5)')).toBe(false); // Invalid RGB value (but regex accepts it)
        expect(isValidRgbaColor('')).toBe(false); // Empty string
      });
    });

    describe('isValidColor', () => {
      it('should accept hex colors', () => {
        expect(isValidColor('#FFFFFF')).toBe(true);
        expect(isValidColor('#0E5F9F')).toBe(true);
      });

      it('should accept rgba colors', () => {
        expect(isValidColor('rgb(255, 255, 255)')).toBe(true);
        expect(isValidColor('rgba(255, 255, 255, 0.5)')).toBe(true);
      });

      it('should reject invalid colors', () => {
        expect(isValidColor('invalid')).toBe(false);
        expect(isValidColor('')).toBe(false);
        expect(isValidColor('#GGGGGG')).toBe(false);
      });
    });
  });

  describe('Value Validation', () => {
    describe('isValidRgbValue', () => {
      it('should accept valid RGB values', () => {
        expect(isValidRgbValue(0)).toBe(true);
        expect(isValidRgbValue(255)).toBe(true);
        expect(isValidRgbValue(128)).toBe(true);
      });

      it('should reject invalid RGB values', () => {
        expect(isValidRgbValue(-1)).toBe(false);
        expect(isValidRgbValue(256)).toBe(false);
        expect(isValidRgbValue(1000)).toBe(false);
      });
    });

    describe('isValidOpacity', () => {
      it('should accept valid opacity values', () => {
        expect(isValidOpacity(0)).toBe(true);
        expect(isValidOpacity(0.5)).toBe(true);
        expect(isValidOpacity(1)).toBe(true);
      });

      it('should reject invalid opacity values', () => {
        expect(isValidOpacity(-0.1)).toBe(false);
        expect(isValidOpacity(1.1)).toBe(false);
        expect(isValidOpacity(2)).toBe(false);
      });
    });

    describe('isValidBlurValue', () => {
      it('should accept valid blur values', () => {
        expect(isValidBlurValue(0)).toBe(true);
        expect(isValidBlurValue(50)).toBe(true);
        expect(isValidBlurValue(100)).toBe(true);
      });

      it('should reject invalid blur values', () => {
        expect(isValidBlurValue(-1)).toBe(false);
        expect(isValidBlurValue(101)).toBe(false);
        expect(isValidBlurValue(200)).toBe(false);
      });
    });
  });

  describe('Theme Colors Validation', () => {
    it('should validate complete color set', () => {
      const colors: Partial<QuizThemeColors> = {
        primary: '#0E5F9F',
        primaryLight: '#E8F2FF',
        primaryDark: '#0A3A5F',
        secondary: '#22C55E',
        correct: '#22C55E',
        incorrect: '#EF4444',
        background: '#FDF8F0',
        backgroundSecondary: '#FFFFFF',
        cardBackground: '#FFFFFF',
        textPrimary: '#1A1A1A',
        textSecondary: '#6B7280',
        textInverse: '#FFFFFF',
        buttonPrimary: '#0E5F9F',
        buttonPrimaryText: '#FFFFFF',
        buttonSecondary: '#22C55E',
        buttonSecondaryText: '#FFFFFF',
        buttonDisabled: '#E5E7EB',
        buttonDisabledText: '#A8B5C4',
      };

      const result = validateThemeColors(colors);
      expect(result.valid).toBe(true);
      expect(result.errors).toEqual([]);
    });

    it('should detect missing required colors', () => {
      const colors: Partial<QuizThemeColors> = {
        primary: '#0E5F9F',
      };

      const result = validateThemeColors(colors);
      expect(result.valid).toBe(false);
      expect(result.errors.length).toBeGreaterThan(0);
      expect(result.errors.some(error => error.includes('Missing required color'))).toBe(true);
    });

    it('should detect invalid color formats', () => {
      const colors: Partial<QuizThemeColors> = {
        primary: 'invalid-color',
        primaryLight: '#E8F2FF',
        primaryDark: '#0A3A5F',
        secondary: '#22C55E',
        correct: '#22C55E',
        incorrect: '#EF4444',
        background: '#FDF8F0',
        backgroundSecondary: '#FFFFFF',
        cardBackground: '#FFFFFF',
        textPrimary: '#1A1A1A',
        textSecondary: '#6B7280',
        textInverse: '#FFFFFF',
        buttonPrimary: '#0E5F9F',
        buttonPrimaryText: '#FFFFFF',
        buttonSecondary: '#22C55E',
        buttonSecondaryText: '#FFFFFF',
        buttonDisabled: '#E5E7EB',
        buttonDisabledText: '#A8B5C4',
      };

      const result = validateThemeColors(colors);
      expect(result.valid).toBe(false);
      expect(result.errors.some(error => error.includes('Invalid color format'))).toBe(true);
    });

    it('should warn about low contrast', () => {
      const colors: Partial<QuizThemeColors> = {
        primary: '#0E5F9F',
        primaryLight: '#E8F2FF',
        primaryDark: '#0A3A5F',
        secondary: '#22C55E',
        correct: '#22C55E',
        incorrect: '#EF4444',
        background: '#F0F0F0', // Light gray background
        backgroundSecondary: '#FFFFFF',
        cardBackground: '#FFFFFF',
        textPrimary: '#E0E0E0', // Light gray text - low contrast
        textSecondary: '#6B7280',
        textInverse: '#FFFFFF',
        buttonPrimary: '#0E5F9F',
        buttonPrimaryText: '#FFFFFF',
        buttonSecondary: '#22C55E',
        buttonSecondaryText: '#FFFFFF',
        buttonDisabled: '#E5E7EB',
        buttonDisabledText: '#A8B5C4',
      };

      const result = validateThemeColors(colors);
      expect(result.warnings.some(warning => warning.includes('Low contrast'))).toBe(true);
    });
  });

  describe('Theme Appearance Validation', () => {
    it('should validate complete appearance settings', () => {
      const appearance: Partial<QuizThemeAppearance> = {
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
      };

      const result = validateThemeAppearance(appearance);
      expect(result.valid).toBe(true);
      expect(result.errors).toEqual([]);
    });

    it('should detect negative border radius values', () => {
      const appearance: Partial<QuizThemeAppearance> = {
        borderRadius: {
          sm: -8,
          md: 12,
          lg: 16,
          xl: 24,
          pill: 1000,
        },
      };

      const result = validateThemeAppearance(appearance);
      expect(result.valid).toBe(false);
      expect(result.errors.some(error => error.includes('must be positive'))).toBe(true);
    });

    it('should detect font sizes that are too small', () => {
      const appearance: Partial<QuizThemeAppearance> = {
        typography: {
          questionFontSize: 4, // Too small
          answerFontSize: 16,
          buttonFontSize: 18,
        },
      };

      const result = validateThemeAppearance(appearance);
      expect(result.valid).toBe(false);
      expect(result.errors.some(error => error.includes('must be at least 8px'))).toBe(true);
    });

    it('should warn about very large font sizes', () => {
      const appearance: Partial<QuizThemeAppearance> = {
        typography: {
          questionFontSize: 50, // Very large
          answerFontSize: 16,
          buttonFontSize: 18,
        },
      };

      const result = validateThemeAppearance(appearance);
      expect(result.valid).toBe(true);
      expect(result.warnings.some(warning => warning.includes('very large'))).toBe(true);
    });

    it('should detect invalid shadow intensity', () => {
      const appearance: Partial<QuizThemeAppearance> = {
        shadows: {
          enabled: true,
          intensity: 'invalid' as any,
        },
      };

      const result = validateThemeAppearance(appearance);
      expect(result.valid).toBe(false);
      expect(result.errors.some(error => error.includes('must be subtle, medium, or strong'))).toBe(true);
    });
  });

  describe('Theme Background Validation', () => {
    it('should validate solid background', () => {
      const background: QuizThemeBackground = {
        type: 'solid',
        value: '#FDF8F0',
        opacity: 1,
      };

      const result = validateThemeBackground(background);
      expect(result.valid).toBe(true);
      expect(result.errors).toEqual([]);
    });

    it('should validate gradient background', () => {
      const background: QuizThemeBackground = {
        type: 'gradient',
        value: 'gradient',
        gradientColors: ['#0E5F9F', '#22C55E'],
        gradientDirection: 'vertical',
        opacity: 0.8,
      };

      const result = validateThemeBackground(background);
      expect(result.valid).toBe(true);
      expect(result.errors).toEqual([]);
    });

    it('should validate image background', () => {
      const background: QuizThemeBackground = {
        type: 'image',
        value: 'https://example.com/background.jpg',
        opacity: 0.5,
        blur: 10,
      };

      const result = validateThemeBackground(background);
      expect(result.valid).toBe(true);
      expect(result.errors).toEqual([]);
    });

    it('should detect invalid background type', () => {
      const background: QuizThemeBackground = {
        type: 'invalid' as any,
        value: '#FDF8F0',
      };

      const result = validateThemeBackground(background);
      expect(result.valid).toBe(false);
      expect(result.errors.some(error => error.includes('must be solid, gradient, or image'))).toBe(true);
    });

    it('should detect insufficient gradient colors', () => {
      const background: QuizThemeBackground = {
        type: 'gradient',
        value: 'gradient',
        gradientColors: ['#0E5F9F'], // Only one color
      };

      const result = validateThemeBackground(background);
      expect(result.valid).toBe(false);
      expect(result.errors.some(error => error.includes('at least 2 colors'))).toBe(true);
    });

    it('should detect invalid opacity', () => {
      const background: QuizThemeBackground = {
        type: 'solid',
        value: '#FDF8F0',
        opacity: 1.5, // Invalid
      };

      const result = validateThemeBackground(background);
      expect(result.valid).toBe(false);
      expect(result.errors.some(error => error.includes('must be between 0 and 1'))).toBe(true);
    });

    it('should detect invalid blur value', () => {
      const background: QuizThemeBackground = {
        type: 'image',
        value: 'https://example.com/background.jpg',
        blur: 150, // Invalid
      };

      const result = validateThemeBackground(background);
      expect(result.valid).toBe(false);
      expect(result.errors.some(error => error.includes('must be between 0 and 100'))).toBe(true);
    });
  });

  describe('Color Brightness Utilities', () => {
    describe('getBrightness', () => {
      it('should return brightness for white color', () => {
        expect(getBrightness('#FFFFFF')).toBe(255);
      });

      it('should return brightness for black color', () => {
        expect(getBrightness('#000000')).toBe(0);
      });

      it('should return intermediate brightness', () => {
        const brightness = getBrightness('#808080');
        expect(brightness).toBeGreaterThan(0);
        expect(brightness).toBeLessThan(255);
      });

      it('should handle invalid hex colors', () => {
        expect(getBrightness('invalid')).toBe(128); // Default middle brightness
      });
    });

    describe('isDarkColor', () => {
      it('should identify black as dark', () => {
        expect(isDarkColor('#000000')).toBe(true);
      });

      it('should identify dark blue as dark', () => {
        expect(isDarkColor('#0A0A3A')).toBe(true);
      });

      it('should identify white as not dark', () => {
        expect(isDarkColor('#FFFFFF')).toBe(false);
      });

      it('should identify light colors as not dark', () => {
        expect(isDarkColor('#F0F0F0')).toBe(false);
      });
    });

    describe('isLightColor', () => {
      it('should identify white as light', () => {
        expect(isLightColor('#FFFFFF')).toBe(true);
      });

      it('should identify light gray as light', () => {
        expect(isLightColor('#E0E0E0')).toBe(true);
      });

      it('should identify black as not light', () => {
        expect(isLightColor('#000000')).toBe(false);
      });

      it('should identify dark colors as not light', () => {
        expect(isLightColor('#1A1A1A')).toBe(false);
      });
    });

    describe('generateDarkVariant', () => {
      it('should darken light colors', () => {
        const lightColor = '#F0F0F0';
        const darkVariant = generateDarkVariant(lightColor);
        expect(getBrightness(darkVariant)).toBeLessThan(getBrightness(lightColor));
      });

      it('should lighten dark colors', () => {
        const darkColor = '#1A1A1A';
        const lightVariant = generateDarkVariant(darkColor);
        expect(getBrightness(lightVariant)).toBeGreaterThan(getBrightness(darkColor));
      });

      it('should return original color if invalid', () => {
        expect(generateDarkVariant('invalid')).toBe('invalid');
      });

      it('should maintain hex format', () => {
        expect(generateDarkVariant('#FFFFFF')).toMatch(/^#[0-9A-Fa-f]{6}$/);
      });
    });
  });

  describe('Complete Theme Validation', () => {
    it('should validate complete theme customization', () => {
      const customization = {
        colors: {
          primary: '#0E5F9F',
          buttonPrimary: '#0E5F9F',
        } as Partial<QuizThemeColors>,
        appearance: {
          typography: {
            questionFontSize: 20,
            answerFontSize: 16,
            buttonFontSize: 18,
          },
        } as Partial<QuizThemeAppearance>,
        background: {
          type: 'solid' as const,
          value: '#FDF8F0',
        },
      };

      const result = validateThemeCustomization(customization);
      expect(result.valid).toBe(true);
    });

    it('should collect all errors from multiple sections', () => {
      const customization = {
        colors: {
          primary: 'invalid',
        } as Partial<QuizThemeColors>,
        appearance: {
          borderRadius: {
            sm: -8,
            md: 12,
            lg: 16,
            xl: 24,
            pill: 1000,
          },
        } as Partial<QuizThemeAppearance>,
        background: {
          type: 'invalid' as any,
          value: '#FDF8F0',
        },
      };

      const result = validateThemeCustomization(customization);
      expect(result.valid).toBe(false);
      expect(result.errors.length).toBeGreaterThan(0);
    });

    it('should collect all warnings from multiple sections', () => {
      const customization = {
        colors: {
          primary: '#0E5F9F',
          buttonPrimary: '#0E5F9F',
          background: '#F0F0F0',
          textPrimary: '#E0E0E0',
          textSecondary: '#6B7280',
          textInverse: '#FFFFFF',
          backgroundSecondary: '#FFFFFF',
          cardBackground: '#FFFFFF',
          correct: '#22C55E',
          incorrect: '#EF4444',
          primaryLight: '#E8F2FF',
          primaryDark: '#0A3A5F',
          secondary: '#22C55E',
          buttonPrimaryText: '#FFFFFF',
          buttonSecondary: '#22C55E',
          buttonSecondaryText: '#FFFFFF',
          buttonDisabled: '#E5E7EB',
          buttonDisabledText: '#A8B5C4',
        } as Partial<QuizThemeColors>,
        appearance: {
          typography: {
            questionFontSize: 50,
            answerFontSize: 16,
            buttonFontSize: 18,
          },
        } as Partial<QuizThemeAppearance>,
      };

      const result = validateThemeCustomization(customization);
      expect(result.warnings.length).toBeGreaterThan(0);
    });
  });
});