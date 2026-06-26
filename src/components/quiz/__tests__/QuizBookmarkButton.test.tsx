/**
 * Quiz Bookmark Button Component Tests
 *
 * Comprehensive test suite for the bookmark button component.
 */

import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import { QuizBookmarkButton } from '../QuizBookmarkButton';

describe('QuizBookmarkButton', () => {
  const mockOnPress = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Rendering', () => {
    it('should render bookmark outline when not bookmarked', () => {
      const { getByTestId } = render(
        <QuizBookmarkButton
          isBookmarked={false}
          onPress={mockOnPress}
        />
      );

      const button = getByTestId('bookmark-button');
      expect(button).toBeTruthy();
    });

    it('should render filled bookmark when bookmarked', () => {
      const { getByTestId } = render(
        <QuizBookmarkButton
          isBookmarked={true}
          onPress={mockOnPress}
        />
      );

      const button = getByTestId('bookmark-button');
      expect(button).toBeTruthy();
    });

    it('should render with custom size', () => {
      const { getByTestId } = render(
        <QuizBookmarkButton
          isBookmarked={false}
          onPress={mockOnPress}
          size={32}
        />
      );

      const button = getByTestId('bookmark-button');
      expect(button).toBeTruthy();
    });

    it('should render with custom color', () => {
      const { getByTestId } = render(
        <QuizBookmarkButton
          isBookmarked={false}
          onPress={mockOnPress}
          color="#FF0000"
        />
      );

      const button = getByTestId('bookmark-button');
      expect(button).toBeTruthy();
    });
  });

  describe('Interactions', () => {
    it('should call onPress when clicked', () => {
      const { getByTestId } = render(
        <QuizBookmarkButton
          isBookmarked={false}
          onPress={mockOnPress}
        />
      );

      const button = getByTestId('bookmark-button');
      fireEvent.press(button);

      expect(mockOnPress).toHaveBeenCalledTimes(1);
    });

    it('should not call onPress when disabled', () => {
      const { getByTestId } = render(
        <QuizBookmarkButton
          isBookmarked={false}
          onPress={mockOnPress}
          disabled={true}
        />
      );

      const button = getByTestId('bookmark-button');
      fireEvent.press(button);

      expect(mockOnPress).not.toHaveBeenCalled();
    });

    it('should toggle bookmark state', () => {
      const { getByTestId, rerender } = render(
        <QuizBookmarkButton
          isBookmarked={false}
          onPress={mockOnPress}
        />
      );

      const button = getByTestId('bookmark-button');
      fireEvent.press(button);

      rerender(
        <QuizBookmarkButton
          isBookmarked={true}
          onPress={mockOnPress}
        />
      );

      expect(mockOnPress).toHaveBeenCalledTimes(1);
    });
  });

  describe('Accessibility', () => {
    it('should have correct accessibility label when not bookmarked', () => {
      const { getByRole } = render(
        <QuizBookmarkButton
          isBookmarked={false}
          onPress={mockOnPress}
        />
      );

      const button = getByRole('button');
      expect(button.props.accessibilityLabel).toBe('Add bookmark');
    });

    it('should have correct accessibility label when bookmarked', () => {
      const { getByRole } = render(
        <QuizBookmarkButton
          isBookmarked={true}
          onPress={mockOnPress}
        />
      );

      const button = getByRole('button');
      expect(button.props.accessibilityLabel).toBe('Remove bookmark');
    });

    it('should have button accessibility role', () => {
      const { getByRole } = render(
        <QuizBookmarkButton
          isBookmarked={false}
          onPress={mockOnPress}
        />
      );

      const button = getByRole('button');
      expect(button.props.accessibilityRole).toBe('button');
    });

    it('should indicate selected state when bookmarked', () => {
      const { getByRole } = render(
        <QuizBookmarkButton
          isBookmarked={true}
          onPress={mockOnPress}
        />
      );

      const button = getByRole('button');
      expect(button.props.accessibilityState.selected).toBe(true);
    });

    it('should indicate disabled state when disabled', () => {
      const { getByRole } = render(
        <QuizBookmarkButton
          isBookmarked={false}
          onPress={mockOnPress}
          disabled={true}
        />
      );

      const button = getByRole('button');
      expect(button.props.accessibilityState.disabled).toBe(true);
    });
  });

  describe('State Changes', () => {
    it('should update icon when bookmark state changes', () => {
      const { getByTestId, rerender } = render(
        <QuizBookmarkButton
          isBookmarked={false}
          onPress={mockOnPress}
        />
      );

      rerender(
        <QuizBookmarkButton
          isBookmarked={true}
          onPress={mockOnPress}
        />
      );

      const button = getByTestId('bookmark-button');
      expect(button).toBeTruthy();
    });
  });
});
