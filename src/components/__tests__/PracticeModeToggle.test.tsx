/**
 * PracticeModeToggle Component Tests
 *
 * TDD tests for practice mode toggle component
 */

import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import { PracticeModeToggle } from '../PracticeModeToggle';

describe('PracticeModeToggle', () => {
  const mockOnToggle = jest.fn();

  beforeEach(() => {
    mockOnToggle.mockClear();
  });

  describe('rendering', () => {
    it('should render correctly when disabled', () => {
      const { getByText, getByRole } = render(
        <PracticeModeToggle
          isEnabled={false}
          onToggle={mockOnToggle}
        />
      );

      expect(getByText('Practice Mode')).toBeTruthy();
      expect(getByText('Turn on to practice without pressure')).toBeTruthy();

      const switchElement = getByRole('switch');
      expect(switchElement.props.accessibilityState.checked).toBe(false);
    });

    it('should render correctly when enabled', () => {
      const { getByText, getByRole } = render(
        <PracticeModeToggle
          isEnabled={true}
          onToggle={mockOnToggle}
        />
      );

      expect(getByText('Practice Mode')).toBeTruthy();
      expect(getByText('No scores, no time limits')).toBeTruthy();

      const switchElement = getByRole('switch');
      expect(switchElement.props.accessibilityState.checked).toBe(true);
    });

    it('should render feature badges when enabled', () => {
      const { getByText } = render(
        <PracticeModeToggle
          isEnabled={true}
          onToggle={mockOnToggle}
        />
      );

      expect(getByText('Untimed')).toBeTruthy();
      expect(getByText('No scoring')).toBeTruthy();
      expect(getByText('Instant feedback')).toBeTruthy();
    });

    it('should not render feature badges when disabled', () => {
      const { queryByText } = render(
        <PracticeModeToggle
          isEnabled={false}
          onToggle={mockOnToggle}
        />
      );

      expect(queryByText('Untimed')).toBeNull();
      expect(queryByText('No scoring')).toBeNull();
      expect(queryByText('Instant feedback')).toBeNull();
    });

    it('should not render description when showDescription is false', () => {
      const { queryByText } = render(
        <PracticeModeToggle
          isEnabled={false}
          onToggle={mockOnToggle}
          showDescription={false}
        />
      );

      expect(queryByText('Turn on to practice without pressure')).toBeNull();
    });
  });

  describe('interaction', () => {
    it('should call onToggle with true when disabled switch is pressed', () => {
      const { getByRole } = render(
        <PracticeModeToggle
          isEnabled={false}
          onToggle={mockOnToggle}
        />
      );

      const switchElement = getByRole('switch');
      fireEvent.press(switchElement);

      expect(mockOnToggle).toHaveBeenCalledWith(true);
      expect(mockOnToggle).toHaveBeenCalledTimes(1);
    });

    it('should call onToggle with false when enabled switch is pressed', () => {
      const { getByRole } = render(
        <PracticeModeToggle
          isEnabled={true}
          onToggle={mockOnToggle}
        />
      );

      const switchElement = getByRole('switch');
      fireEvent.press(switchElement);

      expect(mockOnToggle).toHaveBeenCalledWith(false);
      expect(mockOnToggle).toHaveBeenCalledTimes(1);
    });

    it('should handle multiple toggles', () => {
      const { getByRole, rerender } = render(
        <PracticeModeToggle
          isEnabled={false}
          onToggle={mockOnToggle}
        />
      );

      const switchElement = getByRole('switch');

      // First toggle
      fireEvent.press(switchElement);
      expect(mockOnToggle).toHaveBeenCalledWith(true);

      // Re-render with enabled state
      rerender(
        <PracticeModeToggle
          isEnabled={true}
          onToggle={mockOnToggle}
        />
      );

      // Second toggle
      fireEvent.press(switchElement);
      expect(mockOnToggle).toHaveBeenCalledWith(false);
    });
  });

  describe('accessibility', () => {
    it('should have correct accessibility role', () => {
      const { getByRole } = render(
        <PracticeModeToggle
          isEnabled={false}
          onToggle={mockOnToggle}
        />
      );

      expect(getByRole('switch')).toBeTruthy();
    });

    it('should have correct accessibility state when disabled', () => {
      const { getByRole } = render(
        <PracticeModeToggle
          isEnabled={false}
          onToggle={mockOnToggle}
        />
      );

      const switchElement = getByRole('switch');
      expect(switchElement.props.accessibilityState.checked).toBe(false);
    });

    it('should have correct accessibility state when enabled', () => {
      const { getByRole } = render(
        <PracticeModeToggle
          isEnabled={true}
          onToggle={mockOnToggle}
        />
      );

      const switchElement = getByRole('switch');
      expect(switchElement.props.accessibilityState.checked).toBe(true);
    });

    it('should have accessibility label', () => {
      const { getByRole } = render(
        <PracticeModeToggle
          isEnabled={false}
          onToggle={mockOnToggle}
        />
      );

      const switchElement = getByRole('switch');
      expect(switchElement.props.accessibilityLabel).toContain('Practice mode');
    });

    it('should update accessibility label based on state', () => {
      const { getByRole, rerender } = render(
        <PracticeModeToggle
          isEnabled={false}
          onToggle={mockOnToggle}
        />
      );

      let switchElement = getByRole('switch');
      expect(switchElement.props.accessibilityLabel).toContain('disabled');

      rerender(
        <PracticeModeToggle
          isEnabled={true}
          onToggle={mockOnToggle}
        />
      );

      switchElement = getByRole('switch');
      expect(switchElement.props.accessibilityLabel).toContain('enabled');
    });

    it('should have accessibility hint when description is shown', () => {
      const { getByRole } = render(
        <PracticeModeToggle
          isEnabled={false}
          onToggle={mockOnToggle}
          showDescription={true}
        />
      );

      const switchElement = getByRole('switch');
      expect(switchElement.props.accessibilityHint).toContain('practice');
    });

    it('should not have accessibility hint when description is hidden', () => {
      const { getByRole } = render(
        <PracticeModeToggle
          isEnabled={false}
          onToggle={mockOnToggle}
          showDescription={false}
        />
      );

      const switchElement = getByRole('switch');
      expect(switchElement.props.accessibilityHint).toBeUndefined();
    });
  });

  describe('size variants', () => {
    it('should render small size correctly', () => {
      const { getByRole } = render(
        <PracticeModeToggle
          isEnabled={false}
          onToggle={mockOnToggle}
          size="small"
        />
      );

      const switchElement = getByRole('switch');
      expect(switchElement.props.style.width).toBeLessThan(50);
    });

    it('should render medium size correctly', () => {
      const { getByRole } = render(
        <PracticeModeToggle
          isEnabled={false}
          onToggle={mockOnToggle}
          size="medium"
        />
      );

      const switchElement = getByRole('switch');
      expect(switchElement.props.style.width).toBeGreaterThan(45);
      expect(switchElement.props.style.width).toBeLessThan(60);
    });

    it('should render large size correctly', () => {
      const { getByRole } = render(
        <PracticeModeToggle
          isEnabled={false}
          onToggle={mockOnToggle}
          size="large"
        />
      );

      const switchElement = getByRole('switch');
      expect(switchElement.props.style.width).toBeGreaterThan(55);
    });
  });

  describe('custom styling', () => {
    it('should apply custom container style', () => {
      const customStyle = { marginTop: 20 };
      const { getByTestId } = render(
        <PracticeModeToggle
          isEnabled={false}
          onToggle={mockOnToggle}
          containerStyle={customStyle}
          testID="practice-toggle"
        />
      );

      const container = getByTestId('practice-toggle');
      expect(container.props.style).toContain(customStyle);
    });

    it('should apply custom label style', () => {
      const customStyle = { color: 'red' };
      const { getByText } = render(
        <PracticeModeToggle
          isEnabled={false}
          onToggle={mockOnToggle}
          labelStyle={customStyle}
        />
      );

      const label = getByText('Practice Mode');
      expect(label.props.style).toContain(customStyle);
    });
  });

  describe('feature items', () => {
    it('should render all feature items', () => {
      const { getByText } = render(
        <PracticeModeToggle
          isEnabled={true}
          onToggle={mockOnToggle}
        />
      );

      expect(getByText('Untimed')).toBeTruthy();
      expect(getByText('No scoring')).toBeTruthy();
      expect(getByText('Instant feedback')).toBeTruthy();
    });

    it('should render feature icons', () => {
      const { UNSAFE_getByType } = render(
        <PracticeModeToggle
          isEnabled={true}
          onToggle={mockOnToggle}
        />
      );

      // Check for Ionicons presence in feature items
      const icons = UNSAFE_getByType('Ionicons');
      expect(icons.length).toBeGreaterThan(0);
    });
  });
});
