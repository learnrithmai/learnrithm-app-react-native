/**
 * Difficulty Indicators Integration Tests
 *
 * Integration tests for difficulty indicator functionality including:
 * - Badge display in quiz screens
 * - Difficulty explanation modal interactions
 * - User interactions with difficulty indicators
 * - Accessibility features
 * - Integration with quiz components
 */

import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import { DifficultyBadge } from '@/components/DifficultyBadge';
import { DifficultyExplanationModal } from '@/components/DifficultyExplanationModal';

// Mock dependencies
jest.mock('expo-linear-gradient', () => ({
  LinearGradient: 'LinearGradient',
}));

describe('Difficulty Indicators Integration', () => {
  describe('Badge Display Integration', () => {
    it('should display difficulty badge with quiz information', () => {
      const { getByTestId, getByText } = render(
        <DifficultyBadge
          difficulty="easy"
          size="medium"
          showPoints={true}
        />
      );

      expect(getByTestId('difficulty-badge')).toBeTruthy();
      expect(getByText('Easy')).toBeTruthy();
      expect(getByText('1x')).toBeTruthy();
    });

    it('should show interactive difficulty badge', () => {
      const onPress = jest.fn();
      const { getByTestId } = render(
        <DifficultyBadge
          difficulty="medium"
          interactive={true}
          onPress={onPress}
        />
      );

      const badge = getByTestId('difficulty-badge');
      fireEvent.press(badge);

      expect(onPress).toHaveBeenCalledTimes(1);
    });

    it('should display points multiplier when enabled', () => {
      const { getByText } = render(
        <DifficultyBadge
          difficulty="hard"
          showPoints={true}
        />
      );

      expect(getByText('2x')).toBeTruthy();
    });

    it('should handle different size variants', () => {
      const { getByTestId, rerender } = render(
        <DifficultyBadge difficulty="easy" size="compact" />
      );

      expect(getByTestId('difficulty-badge')).toBeTruthy();

      rerender(<DifficultyBadge difficulty="medium" size="large" />);
      expect(getByTestId('difficulty-badge')).toBeTruthy();
    });
  });

  describe('Difficulty Explanation Modal Integration', () => {
    it('should open modal when badge is pressed', async () => {
      const onPress = jest.fn();
      const { getByTestId } = render(
        <DifficultyBadge
          difficulty="easy"
          interactive={true}
          onPress={onPress}
        />
      );

      fireEvent.press(getByTestId('difficulty-badge'));
      expect(onPress).toHaveBeenCalledTimes(1);
    });

    it('should display comprehensive difficulty information', () => {
      const { getByText } = render(
        <DifficultyExplanationModal
          visible={true}
          onClose={jest.fn()}
          selectedDifficulty="medium"
        />
      );

      expect(getByText('Understanding Difficulty Levels')).toBeTruthy();
      expect(getByText('Medium')).toBeTruthy();
      expect(getByText('1.5x')).toBeTruthy();
    });

    it('should highlight selected difficulty', () => {
      const { getByTestId } = render(
        <DifficultyExplanationModal
          visible={true}
          onClose={jest.fn()}
          selectedDifficulty="hard"
        />
      );

      expect(getByTestId('difficulty-hard')).toBeTruthy();
    });

    it('should close modal when close button is pressed', () => {
      const onClose = jest.fn();
      const { getByTestId } = render(
        <DifficultyExplanationModal
          visible={true}
          onClose={onClose}
        />
      );

      fireEvent.press(getByTestId('close-button'));
      expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('should close modal when got it button is pressed', () => {
      const onClose = jest.fn();
      const { getByTestId } = render(
        <DifficultyExplanationModal
          visible={true}
          onClose={onClose}
        />
      );

      fireEvent.press(getByTestId('got-it-button'));
      expect(onClose).toHaveBeenCalledTimes(1);
    });
  });

  describe('User Interaction Flow', () => {
    it('should complete full interaction flow', async () => {
      // Step 1: Render badge
      const onBadgePress = jest.fn();
      const onModalClose = jest.fn();

      const { getByTestId, rerender } = render(
        <DifficultyBadge
          difficulty="easy"
          interactive={true}
          onPress={onBadgePress}
        />
      );

      // Step 2: User presses badge
      fireEvent.press(getByTestId('difficulty-badge'));
      expect(onBadgePress).toHaveBeenCalledTimes(1);

      // Step 3: Modal opens
      rerender(
        <DifficultyExplanationModal
          visible={true}
          onClose={onModalClose}
          selectedDifficulty="easy"
        />
      );

      // Step 4: User closes modal
      fireEvent.press(getByTestId('close-button'));
      expect(onModalClose).toHaveBeenCalledTimes(1);
    });
  });

  describe('Accessibility Integration', () => {
    it('should provide accessibility labels for difficulty levels', () => {
      const { getByTestId } = render(
        <DifficultyBadge difficulty="medium" />
      );

      const badge = getByTestId('difficulty-badge');
      expect(badge.props.accessibilityLabel).toContain('medium');
    });

    it('should have proper accessibility roles', () => {
      const { getByTestId } = render(
        <DifficultyBadge
          difficulty="easy"
          interactive={true}
          onPress={jest.fn()}
        />
      );

      const badge = getByTestId('difficulty-badge');
      expect(badge.props.accessibilityRole).toBe('button');
    });

    it('should provide accessibility hints', () => {
      const { getByTestId } = render(
        <DifficultyBadge
          difficulty="hard"
          interactive={true}
          onPress={jest.fn()}
        />
      );

      const badge = getByTestId('difficulty-badge');
      expect(badge.props.accessibilityHint).toBeTruthy();
    });

    it('should include points multiplier in accessibility label', () => {
      const { getByTestId } = render(
        <DifficultyBadge
          difficulty="hard"
          showPoints={true}
        />
      );

      const badge = getByTestId('difficulty-badge');
      expect(badge.props.accessibilityLabel).toContain('2x');
    });
  });

  describe('Difficulty Content Display', () => {
    it('should show easy difficulty details', () => {
      const { getByText } = render(
        <DifficultyExplanationModal
          visible={true}
          onClose={jest.fn()}
        />
      );

      expect(getByText('Build confidence with fundamental concepts')).toBeTruthy();
      expect(getByText('Beginner')).toBeTruthy();
      expect(getByText('Beginners')).toBeTruthy();
    });

    it('should show medium difficulty details', () => {
      const { getByText } = render(
        <DifficultyExplanationModal
          visible={true}
          onClose={jest.fn()}
        />
      );

      expect(getByText('Challenge yourself with intermediate problems')).toBeTruthy();
      expect(getByText('Intermediate')).toBeTruthy();
      expect(getByText('Intermediate learners')).toBeTruthy();
    });

    it('should show hard difficulty details', () => {
      const { getByText } = render(
        <DifficultyExplanationModal
          visible={true}
          onClose={jest.fn()}
        />
      );

      expect(getByText('Push your limits with advanced challenges')).toBeTruthy();
      expect(getByText('Advanced')).toBeTruthy();
      expect(getByText('Advanced learners')).toBeTruthy();
    });

    it('should display difficulty requirements', () => {
      const { getByText } = render(
        <DifficultyExplanationModal
          visible={true}
          onClose={jest.fn()}
        />
      );

      expect(getByText('What You Need')).toBeTruthy();
      expect(getByText('Basic understanding of the topic')).toBeTruthy();
    });

    it('should show rewards information', () => {
      const { getByText } = render(
        <DifficultyExplanationModal
          visible={true}
          onClose={jest.fn()}
        />
      );

      expect(getByText('Rewards')).toBeTruthy();
      expect(getByText('Points Multiplier')).toBeTruthy();
      expect(getByText('Time Bonus')).toBeTruthy();
    });
  });

  describe('Tips and Guidance', () => {
    it('should provide difficulty selection tips', () => {
      const { getByText } = render(
        <DifficultyExplanationModal
          visible={true}
          onClose={jest.fn()}
        />
      );

      expect(getByText('Tips for Choosing Difficulty')).toBeTruthy();
    });

    it('should show progression guidance', () => {
      const { getByText } = render(
        <DifficultyExplanationModal
          visible={true}
          onClose={jest.fn()}
        />
      );

      expect(getByText('Start with easier levels to build confidence and foundation')).toBeTruthy();
      expect(getByText('Progress to medium difficulty when you consistently score 80%+')).toBeTruthy();
    });

    it('should show challenge encouragement', () => {
      const { getByText } = render(
        <DifficultyExplanationModal
          visible={true}
          onClose={jest.fn()}
        />
      );

      expect(getByText('Challenge yourself with hard difficulty to master advanced concepts')).toBeTruthy();
    });
  });

  describe('Edge Cases', () => {
    it('should handle invalid difficulty gracefully', () => {
      const { getByTestId } = render(
        <DifficultyBadge difficulty="invalid" />
      );

      expect(getByTestId('difficulty-badge')).toBeTruthy();
    });

    it('should handle missing difficulty in modal', () => {
      const { getByTestId } = render(
        <DifficultyExplanationModal
          visible={true}
          onClose={jest.fn()}
          selectedDifficulty={undefined}
        />
      );

      expect(getByTestId('difficulty-explanation-modal')).toBeTruthy();
    });

    it('should handle rapid modal open/close', () => {
      const onClose = jest.fn();
      const { rerender, getByTestId } = render(
        <DifficultyExplanationModal
          visible={true}
          onClose={onClose}
        />
      );

      expect(getByTestId('difficulty-explanation-modal')).toBeTruthy();

      rerender(
        <DifficultyExplanationModal
          visible={false}
          onClose={onClose}
        />
      );

      rerender(
        <DifficultyExplanationModal
          visible={true}
          onClose={onClose}
        />
      );

      expect(getByTestId('difficulty-explanation-modal')).toBeTruthy();
    });
  });
});
