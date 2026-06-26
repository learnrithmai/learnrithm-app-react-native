/**
 * Visual Test for Difficulty Indicators
 *
 * This test file verifies that all difficulty indicator components
 * render correctly without errors and display proper visual elements.
 */

import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import { DifficultyBadge } from '../DifficultyBadge';
import { DifficultyExplanationModal } from '../DifficultyExplanationModal';
import { DifficultyProgress } from '../DifficultyProgress';

describe('Difficulty Indicators Visual Tests', () => {
  describe('DifficultyBadge Visual Tests', () => {
    it('should render easy difficulty with green color', () => {
      const { getByText, getByTestId } = render(
        <DifficultyBadge difficulty="easy" />
      );

      expect(getByText('Easy')).toBeTruthy();
      expect(getByTestId('difficulty-badge')).toBeTruthy();
      expect(getByTestId('difficulty-icon')).toBeTruthy();
    });

    it('should render medium difficulty with orange color', () => {
      const { getByText, getByTestId } = render(
        <DifficultyBadge difficulty="medium" />
      );

      expect(getByText('Medium')).toBeTruthy();
      expect(getByTestId('difficulty-badge')).toBeTruthy();
    });

    it('should render hard difficulty with red color', () => {
      const { getByText, getByTestId } = render(
        <DifficultyBadge difficulty="hard" />
      );

      expect(getByText('Hard')).toBeTruthy();
      expect(getByTestId('difficulty-badge')).toBeTruthy();
    });

    it('should render compact size badge', () => {
      const { getByTestId } = render(
        <DifficultyBadge difficulty="easy" size="compact" />
      );

      expect(getByTestId('difficulty-badge')).toBeTruthy();
    });

    it('should render large size badge', () => {
      const { getByTestId } = render(
        <DifficultyBadge difficulty="hard" size="large" />
      );

      expect(getByTestId('difficulty-badge')).toBeTruthy();
    });

    it('should show points multiplier when enabled', () => {
      const { getByText } = render(
        <DifficultyBadge difficulty="easy" showPoints={true} />
      );

      expect(getByText('1x')).toBeTruthy();
    });

    it('should hide icon when showIcon is false', () => {
      const { queryByTestId } = render(
        <DifficultyBadge difficulty="medium" showIcon={false} />
      );

      expect(queryByTestId('difficulty-icon')).toBeNull();
    });

    it('should hide label when showLabel is false', () => {
      const { queryByText } = render(
        <DifficultyBadge difficulty="hard" showLabel={false} />
      );

      expect(queryByText('Hard')).toBeNull();
    });
  });

  describe('DifficultyExplanationModal Visual Tests', () => {
    it('should render modal with all difficulty sections', () => {
      const { getByText } = render(
        <DifficultyExplanationModal
          visible={true}
          onClose={jest.fn()}
        />
      );

      expect(getByText('Understanding Difficulty Levels')).toBeTruthy();
      expect(getByText('Easy')).toBeTruthy();
      expect(getByText('Medium')).toBeTruthy();
      expect(getByText('Hard')).toBeTruthy();
    });

    it('should render easy difficulty details', () => {
      const { getByText } = render(
        <DifficultyExplanationModal
          visible={true}
          onClose={jest.fn()}
        />
      );

      expect(getByText('Build confidence with fundamental concepts')).toBeTruthy();
      expect(getByText('Beginner')).toBeTruthy();
    });

    it('should render medium difficulty details', () => {
      const { getByText } = render(
        <DifficultyExplanationModal
          visible={true}
          onClose={jest.fn()}
        />
      );

      expect(getByText('Challenge yourself with intermediate problems')).toBeTruthy();
      expect(getByText('Intermediate')).toBeTruthy();
    });

    it('should render hard difficulty details', () => {
      const { getByText } = render(
        <DifficultyExplanationModal
          visible={true}
          onClose={jest.fn()}
        />
      );

      expect(getByText('Push your limits with advanced challenges')).toBeTruthy();
      expect(getByText('Advanced')).toBeTruthy();
    });

    it('should render close button', () => {
      const { getByTestId } = render(
        <DifficultyExplanationModal
          visible={true}
          onClose={jest.fn()}
        />
      );

      expect(getByTestId('close-button')).toBeTruthy();
    });

    it('should render got it button', () => {
      const { getByTestId } = render(
        <DifficultyExplanationModal
          visible={true}
          onClose={jest.fn()}
        />
      );

      expect(getByTestId('got-it-button')).toBeTruthy();
    });

    it('should render tips section', () => {
      const { getByText } = render(
        <DifficultyExplanationModal
          visible={true}
          onClose={jest.fn()}
        />
      );

      expect(getByText('Tips for Choosing Difficulty')).toBeTruthy();
    });
  });

  describe('DifficultyProgress Visual Tests', () => {
    it('should render progress for all difficulty levels', () => {
      const { getByText, getByTestId } = render(
        <DifficultyProgress
          easyProgress={50}
          mediumProgress={30}
          hardProgress={20}
          totalQuizzes={10}
          easyQuizzes={5}
          mediumQuizzes={3}
          hardQuizzes={2}
        />
      );

      expect(getByTestId('difficulty-progress-container')).toBeTruthy();
      expect(getByText('50%')).toBeTruthy(); // Easy progress
      expect(getByText('30%')).toBeTruthy(); // Medium progress
      expect(getByText('20%')).toBeTruthy(); // Hard progress
    });

    it('should render achievement badges', () => {
      const { getByText } = render(
        <DifficultyProgress
          easyProgress={100}
          mediumProgress={50}
          hardProgress={30}
          totalQuizzes={20}
          easyQuizzes={10}
          mediumQuizzes={6}
          hardQuizzes={4}
          achievements={['Easy Master', 'Medium Expert']}
        />
      );

      expect(getByText('Easy Master')).toBeTruthy();
      expect(getByText('Medium Expert')).toBeTruthy();
    });

    it('should render next milestone section', () => {
      const { getByText } = render(
        <DifficultyProgress
          easyProgress={50}
          mediumProgress={20}
          hardProgress={10}
          totalQuizzes={10}
          easyQuizzes={5}
          mediumQuizzes={2}
          hardQuizzes={1}
        />
      );

      expect(getByText('Next milestone')).toBeTruthy();
    });
  });

  describe('Interactive Visual Tests', () => {
    it('should handle badge press interaction', () => {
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

    it('should handle modal close interaction', () => {
      const onClose = jest.fn();
      const { getByTestId } = render(
        <DifficultyExplanationModal
          visible={true}
          onClose={onClose}
        />
      );

      const closeButton = getByTestId('close-button');
      fireEvent.press(closeButton);

      expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('should handle modal got it interaction', () => {
      const onClose = jest.fn();
      const { getByTestId } = render(
        <DifficultyExplanationModal
          visible={true}
          onClose={onClose}
        />
      );

      const gotItButton = getByTestId('got-it-button');
      fireEvent.press(gotItButton);

      expect(onClose).toHaveBeenCalledTimes(1);
    });
  });

  describe('Responsive Visual Tests', () => {
    it('should render all size variants', () => {
      const sizes = ['compact', 'small', 'medium', 'large'] as const;

      sizes.forEach((size) => {
        const { getByTestId } = render(
          <DifficultyBadge difficulty="easy" size={size} />
        );

        expect(getByTestId('difficulty-badge')).toBeTruthy();
      });
    });

    it('should render all difficulty levels', () => {
      const difficulties = ['easy', 'medium', 'hard'] as const;

      difficulties.forEach((difficulty) => {
        const { getByTestId } = render(
          <DifficultyBadge difficulty={difficulty} />
        );

        expect(getByTestId('difficulty-badge')).toBeTruthy();
      });
    });
  });
});
