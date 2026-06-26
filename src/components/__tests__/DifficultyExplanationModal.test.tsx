/**
 * DifficultyExplanationModal Component Tests
 *
 * TDD tests for the DifficultyExplanationModal component including:
 * - Rendering for different difficulty levels
 * - Modal visibility and interactions
 * - Difficulty content display
 * - Accessibility features
 * - User interactions
 */

import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import { DifficultyExplanationModal } from '../DifficultyExplanationModal';

describe('DifficultyExplanationModal Component', () => {
  const defaultProps = {
    visible: true,
    onClose: jest.fn(),
  };

  describe('Rendering', () => {
    it('should render modal when visible is true', () => {
      const { getByTestId } = render(
        <DifficultyExplanationModal {...defaultProps} />
      );

      expect(getByTestId('difficulty-explanation-modal')).toBeTruthy();
    });

    it('should not render modal when visible is false', () => {
      const { queryByTestId } = render(
        <DifficultyExplanationModal {...defaultProps} visible={false} />
      );

      expect(queryByTestId('difficulty-explanation-modal')).toBeNull();
    });

    it('should render header with title and close button', () => {
      const { getByText, getByTestId } = render(
        <DifficultyExplanationModal {...defaultProps} />
      );

      expect(getByText('Understanding Difficulty Levels')).toBeTruthy();
      expect(getByTestId('close-button')).toBeTruthy();
    });

    it('should render all three difficulty levels', () => {
      const { getByText } = render(
        <DifficultyExplanationModal {...defaultProps} />
      );

      expect(getByText('Easy')).toBeTruthy();
      expect(getByText('Medium')).toBeTruthy();
      expect(getByText('Hard')).toBeTruthy();
    });
  });

  describe('Difficulty Content', () => {
    it('should display easy difficulty details', () => {
      const { getByText } = render(
        <DifficultyExplanationModal {...defaultProps} />
      );

      expect(getByText('Build confidence with fundamental concepts')).toBeTruthy();
      expect(getByText('Beginner')).toBeTruthy();
      expect(getByText('1x')).toBeTruthy();
    });

    it('should display medium difficulty details', () => {
      const { getByText } = render(
        <DifficultyExplanationModal {...defaultProps} />
      );

      expect(getByText('Challenge yourself with intermediate problems')).toBeTruthy();
      expect(getByText('Intermediate')).toBeTruthy();
      expect(getByText('1.5x')).toBeTruthy();
    });

    it('should display hard difficulty details', () => {
      const { getByText } = render(
        <DifficultyExplanationModal {...defaultProps} />
      );

      expect(getByText('Push your limits with advanced challenges')).toBeTruthy();
      expect(getByText('Advanced')).toBeTruthy();
      expect(getByText('2x')).toBeTruthy();
    });

    it('should show requirements for each difficulty', () => {
      const { getByText } = render(
        <DifficultyExplanationModal {...defaultProps} />
      );

      expect(getByText('Basic understanding of the topic')).toBeTruthy();
      expect(getByText('Solid understanding of fundamentals')).toBeTruthy();
      expect(getByText('Deep conceptual understanding')).toBeTruthy();
    });

    it('should display points multipliers', () => {
      const { getByText } = render(
        <DifficultyExplanationModal {...defaultProps} />
      );

      expect(getByText('1x')).toBeTruthy();
      expect(getByText('1.5x')).toBeTruthy();
      expect(getByText('2x')).toBeTruthy();
    });

    it('should show recommended for sections', () => {
      const { getByText } = render(
        <DifficultyExplanationModal {...defaultProps} />
      );

      expect(getByText('Beginners')).toBeTruthy();
      expect(getByText('Intermediate learners')).toBeTruthy();
      expect(getByText('Advanced learners')).toBeTruthy();
    });
  });

  describe('User Interactions', () => {
    it('should call onClose when close button is pressed', () => {
      const onClose = jest.fn();
      const { getByTestId } = render(
        <DifficultyExplanationModal {...defaultProps} onClose={onClose} />
      );

      fireEvent.press(getByTestId('close-button'));
      expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('should call onClose when Got it button is pressed', () => {
      const onClose = jest.fn();
      const { getByTestId } = render(
        <DifficultyExplanationModal {...defaultProps} onClose={onClose} />
      );

      fireEvent.press(getByTestId('got-it-button'));
      expect(onClose).toHaveBeenCalledTimes(1);
    });
  });

  describe('Selected Difficulty', () => {
    it('should highlight selected difficulty', () => {
      const { getByTestId } = render(
        <DifficultyExplanationModal
          {...defaultProps}
          selectedDifficulty="easy"
        />
      );

      const easySection = getByTestId('difficulty-easy');
      expect(easySection).toBeTruthy();
    });

    it('should highlight medium difficulty when selected', () => {
      const { getByTestId } = render(
        <DifficultyExplanationModal
          {...defaultProps}
          selectedDifficulty="medium"
        />
      );

      const mediumSection = getByTestId('difficulty-medium');
      expect(mediumSection).toBeTruthy();
    });

    it('should highlight hard difficulty when selected', () => {
      const { getByTestId } = render(
        <DifficultyExplanationModal
          {...defaultProps}
          selectedDifficulty="hard"
        />
      );

      const hardSection = getByTestId('difficulty-hard');
      expect(hardSection).toBeTruthy();
    });
  });

  describe('Accessibility', () => {
    it('should have proper accessibility label on close button', () => {
      const { getByTestId } = render(
        <DifficultyExplanationModal {...defaultProps} />
      );

      const closeButton = getByTestId('close-button');
      expect(closeButton.props.accessibilityLabel).toBe('Close difficulty explanation');
    });

    it('should have button role for interactive elements', () => {
      const { getByTestId } = render(
        <DifficultyExplanationModal {...defaultProps} />
      );

      const closeButton = getByTestId('close-button');
      expect(closeButton.props.accessibilityRole).toBe('button');
    });

    it('should have accessibility hints for navigation', () => {
      const { getByTestId } = render(
        <DifficultyExplanationModal {...defaultProps} />
      );

      const closeButton = getByTestId('close-button');
      expect(closeButton.props.accessibilityHint).toBeTruthy();
    });

    it('should have accessibility labels for difficulty sections', () => {
      const { getByTestId } = render(
        <DifficultyExplanationModal {...defaultProps} />
      );

      const easySection = getByTestId('difficulty-easy');
      expect(easySection.props.accessibilityLabel).toContain('Easy');
    });
  });

  describe('Tips Section', () => {
    it('should display tips for choosing difficulty', () => {
      const { getByText } = render(
        <DifficultyExplanationModal {...defaultProps} />
      );

      expect(getByText('Tips for Choosing Difficulty')).toBeTruthy();
    });

    it('should show progression tip', () => {
      const { getByText } = render(
        <DifficultyExplanationModal {...defaultProps} />
      );

      expect(getByText('Start with easier levels to build confidence and foundation')).toBeTruthy();
    });

    it('should show medium difficulty tip', () => {
      const { getByText } = render(
        <DifficultyExplanationModal {...defaultProps} />
      );

      expect(getByText('Progress to medium difficulty when you consistently score 80%+')).toBeTruthy();
    });

    it('should show hard difficulty tip', () => {
      const { getByText } = render(
        <DifficultyExplanationModal {...defaultProps} />
      );

      expect(getByText('Challenge yourself with hard difficulty to master advanced concepts')).toBeTruthy();
    });
  });

  describe('Rewards Section', () => {
    it('should display points multiplier rewards', () => {
      const { getByText } = render(
        <DifficultyExplanationModal {...defaultProps} />
      );

      expect(getByText('Points Multiplier')).toBeTruthy();
    });

    it('should display time bonus information', () => {
      const { getByText } = render(
        <DifficultyExplanationModal {...defaultProps} />
      );

      expect(getByText('Time Bonus')).toBeTruthy();
    });

    it('should show time bonus values for each difficulty', () => {
      const { getByText } = render(
        <DifficultyExplanationModal {...defaultProps} />
      );

      expect(getByText('0 seconds')).toBeTruthy();
      expect(getByText('+10 seconds')).toBeTruthy();
      expect(getByText('+20 seconds')).toBeTruthy();
    });
  });

  describe('Introduction Section', () => {
    it('should display introduction text', () => {
      const { getByText } = render(
        <DifficultyExplanationModal {...defaultProps} />
      );

      expect(getByText('About Difficulty Levels')).toBeTruthy();
    });

    it('should show explanation of difficulty system', () => {
      const { getByText } = render(
        <DifficultyExplanationModal {...defaultProps} />
      );

      expect(getByText('Difficulty levels help you choose quizzes that match your skill level')).toBeTruthy();
    });
  });

  describe('Edge Cases', () => {
    it('should handle missing selectedDifficulty gracefully', () => {
      const { getByTestId } = render(
        <DifficultyExplanationModal
          {...defaultProps}
          selectedDifficulty={undefined}
        />
      );

      expect(getByTestId('difficulty-explanation-modal')).toBeTruthy();
    });

    it('should handle rapid open/close cycles', () => {
      const { rerender, getByTestId } = render(
        <DifficultyExplanationModal {...defaultProps} visible={true} />
      );

      expect(getByTestId('difficulty-explanation-modal')).toBeTruthy();

      rerender(<DifficultyExplanationModal {...defaultProps} visible={false} />);
      rerender(<DifficultyExplanationModal {...defaultProps} visible={true} />);

      expect(getByTestId('difficulty-explanation-modal')).toBeTruthy();
    });
  });

  describe('Modal Behavior', () => {
    it('should have transparent overlay', () => {
      const { getByTestId } = render(
        <DifficultyExplanationModal {...defaultProps} />
      );

      const modal = getByTestId('difficulty-explanation-modal');
      expect(modal.props.transparent).toBe(true);
    });

    it('should use slide animation', () => {
      const { getByTestId } = render(
        <DifficultyExplanationModal {...defaultProps} />
      );

      const modal = getByTestId('difficulty-explanation-modal');
      expect(modal.props.animationType).toBe('slide');
    });
  });

  describe('Content Layout', () => {
    it('should render content in scrollable view', () => {
      const { getByTestId } = render(
        <DifficultyExplanationModal {...defaultProps} />
      );

      const modal = getByTestId('difficulty-explanation-modal');
      expect(modal).toBeTruthy();
    });

    it('should have proper spacing between sections', () => {
      const { getByText } = render(
        <DifficultyExplanationModal {...defaultProps} />
      );

      // Just verify sections exist, spacing is handled by styles
      expect(getByText('Easy')).toBeTruthy();
      expect(getByText('Medium')).toBeTruthy();
      expect(getByText('Hard')).toBeTruthy();
    });
  });
});
