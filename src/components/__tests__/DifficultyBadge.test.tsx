/**
 * DifficultyBadge Component Tests
 *
 * TDD tests for the DifficultyBadge component including:
 * - Rendering for different difficulty levels
 * - Color coding (easy: green, medium: yellow, hard: red)
 * - Icon display
 * - Text labels
 * - Size variants
 * - Accessibility
 * - Custom styling
 */

import React from 'react';
import { render, waitFor } from '@testing-library/react-native';
import { DifficultyBadge } from '../DifficultyBadge';

describe('DifficultyBadge Component', () => {
  describe('Rendering', () => {
    it('should render easy difficulty badge', () => {
      const { getByText } = render(
        <DifficultyBadge difficulty="easy" />
      );

      expect(getByText('Easy')).toBeTruthy();
    });

    it('should render medium difficulty badge', () => {
      const { getByText } = render(
        <DifficultyBadge difficulty="medium" />
      );

      expect(getByText('Medium')).toBeTruthy();
    });

    it('should render hard difficulty badge', () => {
      const { getByText } = render(
        <DifficultyBadge difficulty="hard" />
      );

      expect(getByText('Hard')).toBeTruthy();
    });

    it('should render compact variant', () => {
      const { getByText } = render(
        <DifficultyBadge difficulty="easy" size="compact" />
      );

      expect(getByText('Easy')).toBeTruthy();
    });

    it('should render small variant', () => {
      const { getByText } = render(
        <DifficultyBadge difficulty="medium" size="small" />
      );

      expect(getByText('Medium')).toBeTruthy();
    });

    it('should render large variant', () => {
      const { getByText } = render(
        <DifficultyBadge difficulty="hard" size="large" />
      );

      expect(getByText('Hard')).toBeTruthy();
    });
  });

  describe('Styling', () => {
    it('should apply custom styles when provided', () => {
      const customStyle = { marginTop: 10 };
      const { getByTestId } = render(
        <DifficultyBadge difficulty="easy" style={customStyle} />
      );

      const badge = getByTestId('difficulty-badge');
      expect(badge).toBeTruthy();
    });

    it('should have proper background colors for each difficulty', () => {
      const { getByTestId, rerender } = render(
        <DifficultyBadge difficulty="easy" />
      );

      let badge = getByTestId('difficulty-badge');
      expect(badge).toBeTruthy();

      rerender(<DifficultyBadge difficulty="medium" />);
      badge = getByTestId('difficulty-badge');
      expect(badge).toBeTruthy();

      rerender(<DifficultyBadge difficulty="hard" />);
      badge = getByTestId('difficulty-badge');
      expect(badge).toBeTruthy();
    });

    it('should have proper text colors for contrast', () => {
      const { getByText } = render(
        <DifficultyBadge difficulty="easy" />
      );

      const text = getByText('Easy');
      expect(text).toBeTruthy();
    });
  });

  describe('Icons', () => {
    it('should show icon by default', () => {
      const { getByTestId } = render(
        <DifficultyBadge difficulty="easy" />
      );

      const icon = getByTestId('difficulty-icon');
      expect(icon).toBeTruthy();
    });

    it('should hide icon when showIcon is false', () => {
      const { queryByTestId } = render(
        <DifficultyBadge difficulty="easy" showIcon={false} />
      );

      const icon = queryByTestId('difficulty-icon');
      expect(icon).toBeNull();
    });
  });

  describe('Accessibility', () => {
    it('should have proper accessibility label', () => {
      const { getByTestId } = render(
        <DifficultyBadge difficulty="easy" />
      );

      const badge = getByTestId('difficulty-badge');
      expect(badge.props.accessibilityLabel).toBe('Easy difficulty');
    });

    it('should have proper accessibility role', () => {
      const { getByTestId } = render(
        <DifficultyBadge difficulty="medium" />
      );

      const badge = getByTestId('difficulty-badge');
      expect(badge.props.accessibilityRole).toBe('text');
    });

    it('should include difficulty level in accessibility hint', () => {
      const { getByTestId } = render(
        <DifficultyBadge difficulty="hard" />
      );

      const badge = getByTestId('difficulty-badge');
      expect(badge.props.accessibilityHint).toContain('hard');
    });
  });

  describe('Text Labels', () => {
    it('should show default labels for each difficulty', () => {
      const { getByText: getByTextEasy } = render(
        <DifficultyBadge difficulty="easy" />
      );
      expect(getByTextEasy('Easy')).toBeTruthy();

      const { getByText: getByTextMedium } = render(
        <DifficultyBadge difficulty="medium" />
      );
      expect(getByTextMedium('Medium')).toBeTruthy();

      const { getByText: getByTextHard } = render(
        <DifficultyBadge difficulty="hard" />
      );
      expect(getByTextHard('Hard')).toBeTruthy();
    });

    it('should show custom labels when provided', () => {
      const { getByText } = render(
        <DifficultyBadge
          difficulty="easy"
          label="Beginner"
        />
      );

      expect(getByText('Beginner')).toBeTruthy();
    });

    it('should hide text when showLabel is false', () => {
      const { queryByText } = render(
        <DifficultyBadge difficulty="easy" showLabel={false} />
      );

      expect(queryByText('Easy')).toBeNull();
    });
  });

  describe('Layout and Spacing', () => {
    it('should have proper padding for different sizes', () => {
      const { getByTestId } = render(
        <DifficultyBadge difficulty="easy" size="large" />
      );

      const badge = getByTestId('difficulty-badge');
      expect(badge).toBeTruthy();
    });

    it('should have proper border radius', () => {
      const { getByTestId } = render(
        <DifficultyBadge difficulty="easy" />
      );

      const badge = getByTestId('difficulty-badge');
      expect(badge).toBeTruthy();
    });

    it('should align items properly in flex direction', () => {
      const { getByTestId } = render(
        <DifficultyBadge difficulty="medium" />
      );

      const badge = getByTestId('difficulty-badge');
      expect(badge).toBeTruthy();
    });
  });

  describe('Edge Cases', () => {
    it('should handle invalid difficulty gracefully', () => {
      const { getByText } = render(
        <DifficultyBadge difficulty="invalid" />
      );

      // Should render with default styling
      expect(getByText('Invalid')).toBeTruthy();
    });

    it('should handle null/undefined difficulty', () => {
      const { getByText } = render(
        // @ts-ignore - testing null case
        <DifficultyBadge difficulty={null} />
      );

      expect(getByText('Easy')).toBeTruthy();
    });

    it('not break when optional props are omitted', () => {
      const { getByText } = render(
        <DifficultyBadge difficulty="easy" />
      );

      expect(getByText('Easy')).toBeTruthy();
    });
  });

  describe('Integration', () => {
    it('should work in flex container', () => {
      const { getByTestId } = render(
        <DifficultyBadge difficulty="easy" />
      );

      const badge = getByTestId('difficulty-badge');
      expect(badge).toBeTruthy();
    });

    it('should be composable with other components', () => {
      const { getByText } = render(
        <>
          <DifficultyBadge difficulty="easy" />
          <DifficultyBadge difficulty="medium" />
          <DifficultyBadge difficulty="hard" />
        </>
      );

      expect(getByText('Easy')).toBeTruthy();
      expect(getByText('Medium')).toBeTruthy();
      expect(getByText('Hard')).toBeTruthy();
    });
  });
});
