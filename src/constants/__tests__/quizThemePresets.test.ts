/**
 * Quiz Theme Presets Tests
 *
 * TDD tests for theme preset definitions and utilities
 */

import {
  CLASSIC_PRESET,
  MODERN_PRESET,
  PLAYFUL_PRESET,
  VIBRANT_PRESET,
  DARK_MODE_PRESET,
  MINIMAL_PRESET,
  QUIZ_THEME_PRESETS,
  getPresetById,
  getPresetsByCategory,
  getPresetIds,
} from '../quizThemePresets';

describe('Quiz Theme Presets', () => {
  describe('Individual Presets', () => {
    it('should have valid classic preset', () => {
      expect(CLASSIC_PRESET.id).toBe('classic');
      expect(CLASSIC_PRESET.name).toBeDefined();
      expect(CLASSIC_PRESET.category).toBe('classic');
      expect(CLASSIC_PRESET.colors).toBeDefined();
      expect(CLASSIC_PRESET.appearance).toBeDefined();
    });

    it('should have valid modern preset', () => {
      expect(MODERN_PRESET.id).toBe('modern');
      expect(MODERN_PRESET.category).toBe('modern');
      expect(MODERN_PRESET.appearance.borderRadius.sm).toBe(4);
    });

    it('should have valid playful preset', () => {
      expect(PLAYFUL_PRESET.id).toBe('playful');
      expect(PLAYFUL_PRESET.category).toBe('playful');
      expect(PLAYFUL_PRESET.colors.primary).toBe('#8B5CF6');
    });

    it('should have valid vibrant preset', () => {
      expect(VIBRANT_PRESET.id).toBe('vibrant');
      expect(VIBRANT_PRESET.category).toBe('vibrant');
      expect(VIBRANT_PRESET.colors.primary).toBe('#FF5722');
    });

    it('should have valid dark mode preset', () => {
      expect(DARK_MODE_PRESET.id).toBe('dark-mode');
      expect(DARK_MODE_PRESET.colors.background).toBe('#111827');
      expect(DARK_MODE_PRESET.colors.textPrimary).toBe('#F9FAFB');
    });

    it('should have valid minimal preset', () => {
      expect(MINIMAL_PRESET.id).toBe('minimal');
      expect(MINIMAL_PRESET.category).toBe('minimal');
      expect(MINIMAL_PRESET.appearance.shadows.enabled).toBe(false);
    });
  });

  describe('Preset Properties', () => {
    it('should all have unique IDs', () => {
      const ids = QUIZ_THEME_PRESETS.map(p => p.id);
      const uniqueIds = new Set(ids);
      expect(uniqueIds.size).toBe(QUIZ_THEME_PRESETS.length);
    });

    it('should all have required fields', () => {
      QUIZ_THEME_PRESETS.forEach(preset => {
        expect(preset.id).toBeDefined();
        expect(preset.name).toBeDefined();
        expect(preset.description).toBeDefined();
        expect(preset.colors).toBeDefined();
        expect(preset.appearance).toBeDefined();
        expect(preset.category).toBeDefined();
      });
    });

    it('should have valid color formats', () => {
      QUIZ_THEME_PRESETS.forEach(preset => {
        const hexColorRegex = /^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/;
        const rgbaRegex = /^rgba?\(\d+,\s*\d+,\s*\d+[^)]*\)$/;

        Object.values(preset.colors).forEach(color => {
          const isValid = hexColorRegex.test(color) || rgbaRegex.test(color);
          expect(isValid).toBe(true);
        });
      });
    });

    it('should have valid appearance settings', () => {
      QUIZ_THEME_PRESETS.forEach(preset => {
        const { borderRadius, spacing, typography, shadows, animations } = preset.appearance;

        // Check border radius values are positive
        Object.values(borderRadius).forEach(value => {
          expect(value).toBeGreaterThan(0);
        });

        // Check spacing values are positive
        Object.values(spacing).forEach(value => {
          expect(value).toBeGreaterThan(0);
        });

        // Check typography sizes are reasonable
        expect(typography.questionFontSize).toBeGreaterThan(0);
        expect(typography.answerFontSize).toBeGreaterThan(0);
        expect(typography.buttonFontSize).toBeGreaterThan(0);

        // Check shadows and animations
        expect(typeof shadows.enabled).toBe('boolean');
        expect(['subtle', 'medium', 'strong']).toContain(shadows.intensity);
        expect(typeof animations.enabled).toBe('boolean');
        expect(animations.duration).toBeGreaterThan(0);
      });
    });
  });

  describe('Utility Functions', () => {
    describe('getPresetById', () => {
      it('should return correct preset by ID', () => {
        const preset = getPresetById('classic');
        expect(preset).toBe(CLASSIC_PRESET);
      });

      it('should return undefined for non-existent ID', () => {
        const preset = getPresetById('non-existent');
        expect(preset).toBeUndefined();
      });

      it('should find all presets by their IDs', () => {
        QUIZ_THEME_PRESETS.forEach(preset => {
          const found = getPresetById(preset.id);
          expect(found).toBe(preset);
        });
      });
    });

    describe('getPresetsByCategory', () => {
      it('should return all classic presets', () => {
        const classicPresets = getPresetsByCategory('classic');
        expect(classicPresets.length).toBeGreaterThan(0);
        classicPresets.forEach(preset => {
          expect(preset.category).toBe('classic');
        });
      });

      it('should return all modern presets', () => {
        const modernPresets = getPresetsByCategory('modern');
        expect(modernPresets.length).toBeGreaterThan(0);
        modernPresets.forEach(preset => {
          expect(preset.category).toBe('modern');
        });
      });

      it('should return all playful presets', () => {
        const playfulPresets = getPresetsByCategory('playful');
        expect(playfulPresets.length).toBeGreaterThan(0);
        playfulPresets.forEach(preset => {
          expect(preset.category).toBe('playful');
        });
      });

      it('should return all vibrant presets', () => {
        const vibrantPresets = getPresetsByCategory('vibrant');
        expect(vibrantPresets.length).toBeGreaterThan(0);
        vibrantPresets.forEach(preset => {
          expect(preset.category).toBe('vibrant');
        });
      });

      it('should return all minimal presets', () => {
        const minimalPresets = getPresetsByCategory('minimal');
        expect(minimalPresets.length).toBeGreaterThan(0);
        minimalPresets.forEach(preset => {
          expect(preset.category).toBe('minimal');
        });
      });

      it('should return empty array for non-existent category', () => {
        const presets = getPresetsByCategory('non-existent' as any);
        expect(presets).toEqual([]);
      });
    });

    describe('getPresetIds', () => {
      it('should return all preset IDs', () => {
        const ids = getPresetIds();
        expect(ids).toHaveLength(QUIZ_THEME_PRESETS.length);
        expect(ids).toContain('classic');
        expect(ids).toContain('modern');
        expect(ids).toContain('playful');
      });

      it('should return unique IDs', () => {
        const ids = getPresetIds();
        const uniqueIds = new Set(ids);
        expect(uniqueIds.size).toBe(ids.length);
      });
    });
  });

  describe('Theme Diversity', () => {
    it('should have different primary colors across presets', () => {
      const primaryColors = QUIZ_THEME_PRESETS.map(p => p.colors.primary);
      const uniqueColors = new Set(primaryColors);
      expect(uniqueColors.size).toBeGreaterThan(1);
    });

    it('should have different background colors across presets', () => {
      const backgroundColors = QUIZ_THEME_PRESETS.map(p => p.colors.background);
      const uniqueColors = new Set(backgroundColors);
      expect(uniqueColors.size).toBeGreaterThan(1);
    });

    it('should have different corner radius styles', () => {
      const cornerStyles = QUIZ_THEME_PRESETS.map(p => p.appearance.borderRadius.md);
      const uniqueStyles = new Set(cornerStyles);
      expect(uniqueStyles.size).toBeGreaterThan(1);
    });
  });
});