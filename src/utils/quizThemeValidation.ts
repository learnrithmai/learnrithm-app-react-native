/**
 * Quiz Theme Validation Utility
 *
 * Validates theme configurations including color formats,
 * appearance settings, and theme consistency
 */

import { QuizThemeColors, QuizThemeAppearance, QuizThemeBackground, QuizThemeValidationResult } from '@/types/quizTheme';

/**
 * Validate hex color format
 */
export const isValidHexColor = (color: string): boolean => {
  const hexRegex = /^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/;
  return hexRegex.test(color);
};

/**
 * Validate RGBA color format
 */
export const isValidRgbaColor = (color: string): boolean => {
  const rgbaRegex = /^rgba?\(\d+,\s*\d+,\s*\d+(?:,\s*[\d.]+)?\)$/;
  return rgbaRegex.test(color);
};

/**
 * Validate any color format (hex or rgba)
 */
export const isValidColor = (color: string): boolean => {
  return isValidHexColor(color) || isValidRgbaColor(color);
};

/**
 * Validate color value between 0-255 for RGB
 */
export const isValidRgbValue = (value: number): boolean => {
  return value >= 0 && value <= 255;
};

/**
 * Validate opacity value between 0-1
 */
export const isValidOpacity = (opacity: number): boolean => {
  return opacity >= 0 && opacity <= 1;
};

/**
 * Validate blur value between 0-100
 */
export const isValidBlurValue = (blur: number): boolean => {
  return blur >= 0 && blur <= 100;
};

/**
 * Validate quiz theme colors
 */
export const validateThemeColors = (colors: Partial<QuizThemeColors>): QuizThemeValidationResult => {
  const errors: string[] = [];
  const warnings: string[] = [];

  // Required color fields with validation
  const requiredColors: (keyof QuizThemeColors)[] = [
    'primary',
    'primaryLight',
    'primaryDark',
    'secondary',
    'correct',
    'incorrect',
    'background',
    'backgroundSecondary',
    'cardBackground',
    'textPrimary',
    'textSecondary',
    'textInverse',
    'buttonPrimary',
    'buttonPrimaryText',
    'buttonSecondary',
    'buttonSecondaryText',
    'buttonDisabled',
    'buttonDisabledText',
  ];

  // Check required colors
  requiredColors.forEach(colorKey => {
    if (!colors[colorKey]) {
      errors.push(`Missing required color: ${colorKey}`);
    } else if (!isValidColor(colors[colorKey]!)) {
      errors.push(`Invalid color format for ${colorKey}: ${colors[colorKey]}`);
    }
  });

  // Optional colors with validation
  const optionalColors: (keyof QuizThemeColors)[] = [
    'secondaryLight',
    'secondaryDark',
    'warning',
    'textTertiary',
    'border',
    'divider',
    'shadow',
    'progressBar',
    'progressBarFill',
  ];

  optionalColors.forEach(colorKey => {
    if (colors[colorKey] && !isValidColor(colors[colorKey]!)) {
      errors.push(`Invalid color format for ${colorKey}: ${colors[colorKey]}`);
    }
  });

  // Warnings for contrast ratios (simplified check)
  if (colors.textPrimary && colors.background) {
    // This is a simplified check - real implementation would use WCAG contrast calculation
    const textBrightness = getBrightness(colors.textPrimary);
    const bgBrightness = getBrightness(colors.background);

    if (Math.abs(textBrightness - bgBrightness) < 50) {
      warnings.push('Low contrast between textPrimary and background may affect readability');
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
};

/**
 * Validate quiz theme appearance
 */
export const validateThemeAppearance = (appearance: Partial<QuizThemeAppearance>): QuizThemeValidationResult => {
  const errors: string[] = [];
  const warnings: string[] = [];

  // Validate border radius
  if (appearance.borderRadius) {
    const { sm, md, lg, xl, pill } = appearance.borderRadius;

    if (sm !== undefined && sm < 0) errors.push('Border radius sm must be positive');
    if (md !== undefined && md < 0) errors.push('Border radius md must be positive');
    if (lg !== undefined && lg < 0) errors.push('Border radius lg must be positive');
    if (xl !== undefined && xl < 0) errors.push('Border radius xl must be positive');
    if (pill !== undefined && pill < 0) errors.push('Border radius pill must be positive');

    // Logical consistency check
    if (sm !== undefined && md !== undefined && sm > md) {
      warnings.push('Border radius sm is larger than md, which may be unusual');
    }
  }

  // Validate spacing
  if (appearance.spacing) {
    const { xs, sm, md, lg, xl, xxl } = appearance.spacing;

    if (xs !== undefined && xs < 0) errors.push('Spacing xs must be positive');
    if (sm !== undefined && sm < 0) errors.push('Spacing sm must be positive');
    if (md !== undefined && md < 0) errors.push('Spacing md must be positive');
    if (lg !== undefined && lg < 0) errors.push('Spacing lg must be positive');
    if (xl !== undefined && xl < 0) errors.push('Spacing xl must be positive');
    if (xxl !== undefined && xxl < 0) errors.push('Spacing xxl must be positive');

    // Logical consistency check
    if (xs !== undefined && sm !== undefined && xs > sm) {
      warnings.push('Spacing xs is larger than sm, which may be unusual');
    }
  }

  // Validate typography
  if (appearance.typography) {
    const { questionFontSize, answerFontSize, buttonFontSize } = appearance.typography;

    if (questionFontSize !== undefined && questionFontSize < 8) {
      errors.push('Question font size must be at least 8px');
    }
    if (questionFontSize !== undefined && questionFontSize > 48) {
      warnings.push('Question font size is very large, may affect layout');
    }

    if (answerFontSize !== undefined && answerFontSize < 8) {
      errors.push('Answer font size must be at least 8px');
    }
    if (answerFontSize !== undefined && answerFontSize > 32) {
      warnings.push('Answer font size is very large, may affect layout');
    }

    if (buttonFontSize !== undefined && buttonFontSize < 8) {
      errors.push('Button font size must be at least 8px');
    }
    if (buttonFontSize !== undefined && buttonFontSize > 32) {
      warnings.push('Button font size is very large, may affect layout');
    }

    // Logical consistency check
    if (questionFontSize && answerFontSize && questionFontSize < answerFontSize) {
      warnings.push('Question font size is smaller than answer font size, which may be unusual');
    }
  }

  // Validate shadows
  if (appearance.shadows) {
    const { enabled, intensity } = appearance.shadows;

    if (enabled !== undefined && typeof enabled !== 'boolean') {
      errors.push('Shadows enabled must be a boolean');
    }

    if (intensity !== undefined && !['subtle', 'medium', 'strong'].includes(intensity)) {
      errors.push('Shadow intensity must be subtle, medium, or strong');
    }
  }

  // Validate animations
  if (appearance.animations) {
    const { enabled, duration } = appearance.animations;

    if (enabled !== undefined && typeof enabled !== 'boolean') {
      errors.push('Animations enabled must be a boolean');
    }

    if (duration !== undefined && duration < 0) {
      errors.push('Animation duration must be positive');
    }
    if (duration !== undefined && duration > 2000) {
      warnings.push('Animation duration is very long, may feel sluggish');
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
};

/**
 * Validate quiz theme background
 */
export const validateThemeBackground = (background: QuizThemeBackground): QuizThemeValidationResult => {
  const errors: string[] = [];
  const warnings: string[] = [];

  // Validate background type
  if (!['solid', 'gradient', 'image'].includes(background.type)) {
    errors.push('Background type must be solid, gradient, or image');
  }

  // Validate value based on type
  if (background.type === 'solid' && !isValidColor(background.value)) {
    errors.push('Solid background must be a valid color');
  }

  if (background.type === 'gradient') {
    if (!background.gradientColors || background.gradientColors.length < 2) {
      errors.push('Gradient background must have at least 2 colors');
    } else {
      background.gradientColors!.forEach((color, index) => {
        if (!isValidColor(color)) {
          errors.push(`Invalid gradient color at index ${index}: ${color}`);
        }
      });
    }

    if (background.gradientDirection && !['vertical', 'horizontal', 'diagonal'].includes(background.gradientDirection)) {
      errors.push('Gradient direction must be vertical, horizontal, or diagonal');
    }
  }

  if (background.type === 'image') {
    // Basic URL validation for image
    const urlRegex = /^(https?:\/\/|data:image\/|file:\/\/\/).+/;
    if (!urlRegex.test(background.value)) {
      warnings.push('Image background value should be a valid URL or data URI');
    }
  }

  // Validate opacity
  if (background.opacity !== undefined && !isValidOpacity(background.opacity)) {
    errors.push('Background opacity must be between 0 and 1');
  }

  // Validate blur
  if (background.blur !== undefined && !isValidBlurValue(background.blur)) {
    errors.push('Background blur must be between 0 and 100');
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
};

/**
 * Get perceived brightness of a color (0-255)
 */
export const getBrightness = (hexColor: string): number => {
  if (!isValidHexColor(hexColor)) {
    return 128; // Default to middle brightness
  }

  const hex = hexColor.replace('#', '');
  const r = parseInt(hex.substr(0, 2), 16);
  const g = parseInt(hex.substr(2, 2), 16);
  const b = parseInt(hex.substr(4, 2), 16);

  return (r * 299 + g * 587 + b * 114) / 1000;
};

/**
 * Check if a color is dark
 */
export const isDarkColor = (hexColor: string): boolean => {
  return getBrightness(hexColor) < 128;
};

/**
 * Check if a color is light
 */
export const isLightColor = (hexColor: string): boolean => {
  return getBrightness(hexColor) >= 128;
};

/**
 * Generate dark mode variant of a color
 */
export const generateDarkVariant = (hexColor: string): string => {
  if (!isValidHexColor(hexColor)) {
    return hexColor;
  }

  const brightness = getBrightness(hexColor);
  const factor = brightness < 128 ? 1.3 : 0.7; // Lighten dark colors, darken light colors

  const hex = hexColor.replace('#', '');
  const r = Math.min(255, Math.max(0, Math.floor(parseInt(hex.substr(0, 2), 16) * factor)));
  const g = Math.min(255, Math.max(0, Math.floor(parseInt(hex.substr(2, 2), 16) * factor)));
  const b = Math.min(255, Math.max(0, Math.floor(parseInt(hex.substr(4, 2), 16) * factor)));

  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
};

/**
 * Validate complete theme customization
 */
export const validateThemeCustomization = (customization: {
  colors?: Partial<QuizThemeColors>;
  appearance?: Partial<QuizThemeAppearance>;
  background?: QuizThemeBackground;
}): QuizThemeValidationResult => {
  const allErrors: string[] = [];
  const allWarnings: string[] = [];

  if (customization.colors) {
    const colorValidation = validateThemeColors(customization.colors);
    allErrors.push(...colorValidation.errors);
    allWarnings.push(...colorValidation.warnings);
  }

  if (customization.appearance) {
    const appearanceValidation = validateThemeAppearance(customization.appearance);
    allErrors.push(...appearanceValidation.errors);
    allWarnings.push(...appearanceValidation.warnings);
  }

  if (customization.background) {
    const backgroundValidation = validateThemeBackground(customization.background);
    allErrors.push(...backgroundValidation.errors);
    allWarnings.push(...backgroundValidation.warnings);
  }

  return {
    valid: allErrors.length === 0,
    errors: allErrors,
    warnings: allWarnings,
  };
};