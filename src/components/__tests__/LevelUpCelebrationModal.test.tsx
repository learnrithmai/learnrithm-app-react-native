/**
 * Level Up Celebration Modal Component Tests
 *
 * Tests for the level-up celebration modal
 */

import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import LevelUpCelebrationModal from '../LevelUpCelebrationModal';

import { LevelUpCelebration } from '@/types/quizGamification';

describe('LevelUpCelebrationModal', () => {
  const mockLevelUp: LevelUpCelebration = {
    previousLevel: 4,
    newLevel: 5,
    totalXP: 2500,
    xpForNextLevel: 3000,
    progressPercentage: 20,
    rewards: [
      {
        type: 'badge',
        id: 'level-5-badge',
        name: 'Level 5 Badge',
        description: 'Unlocked for reaching level 5',
        rarity: 'common',
      },
    ],
    animationType: 'epic',
    unlockedAtLevel: [],
  };

  it('should render level-up details', () => {
    const { getByText } = render(
      <LevelUpCelebrationModal
        visible={true}
        levelUp={mockLevelUp}
        onClose={() => {}}
      />
    );

    expect(getByText('Level Up!')).toBeTruthy();
    expect(getByText('Level 5')).toBeTruthy();
  });

  it('should display previous level', () => {
    const { getByText } = render(
      <LevelUpCelebrationModal
        visible={true}
        levelUp={mockLevelUp}
        onClose={() => {}}
      />
    );

    expect(getByText('4')).toBeTruthy();
  });

  it('should show new level prominently', () => {
    const { getByText, getByTestId } = render(
      <LevelUpCelebrationModal
        visible={true}
        levelUp={mockLevelUp}
        onClose={() => {}}
      />
    );

    expect(getByText('5')).toBeTruthy();
    expect(getByTestId('new-level-display')).toBeTruthy();
  });

  it('should display XP information', () => {
    const { getByText } = render(
      <LevelUpCelebrationModal
        visible={true}
        levelUp={mockLevelUp}
        onClose={() => {}}
      />
    );

    expect(getByText('2,500 XP')).toBeTruthy();
    expect(getByText('500 XP to next level')).toBeTruthy();
  });

  it('should show level rewards', () => {
    const { getByText } = render(
      <LevelUpCelebrationModal
        visible={true}
        levelUp={mockLevelUp}
        onClose={() => {}}
      />
    );

    expect(getByText('Level 5 Badge')).toBeTruthy();
  });

  it('should call onClose when continue button is pressed', () => {
    const onClose = jest.fn();
    const { getByTestId } = render(
      <LevelUpCelebrationModal
        visible={true}
        levelUp={mockLevelUp}
        onClose={onClose}
      />
    );

    fireEvent.press(getByTestId('continue-button'));
    expect(onClose).toHaveBeenCalled();
  });

  it('should display correct animation type indicator', () => {
    const { getByTestId } = render(
      <LevelUpCelebrationModal
        visible={true}
        levelUp={mockLevelUp}
        onClose={() => {}}
      />
    );

    expect(getByTestId('animation-epic')).toBeTruthy();
  });

  it('should handle epic animation type with special effects', () => {
    const epicLevelUp = {
      ...mockLevelUp,
      newLevel: 10,
      animationType: 'legendary' as const,
    };

    const { getByTestId } = render(
      <LevelUpCelebrationModal
        visible={true}
        levelUp={epicLevelUp}
        onClose={() => {}}
      />
    );

    expect(getByTestId('animation-legendary')).toBeTruthy();
  });

  it('should show progress to next level', () => {
    const { getByText } = render(
      <LevelUpCelebrationModal
        visible={true}
        levelUp={mockLevelUp}
        onClose={() => {}}
      />
    );

    expect(getByText('20%')).toBeTruthy();
  });

  it('should handle empty rewards gracefully', () => {
    const noRewardsLevelUp = {
      ...mockLevelUp,
      rewards: [],
    };

    const { queryByText } = render(
      <LevelUpCelebrationModal
        visible={true}
        levelUp={noRewardsLevelUp}
        onClose={() => {}}
      />
    );

    expect(queryByText('Rewards Unlocked')).toBeNull();
  });

  it('should auto-close after timeout', async () => {
    const onClose = jest.fn();
    render(
      <LevelUpCelebrationModal
        visible={true}
        levelUp={mockLevelUp}
        onClose={onClose}
        autoClose={true}
        autoCloseDelay={2000}
      />
    );

    await waitFor(() => {
      expect(onClose).toHaveBeenCalled();
    }, { timeout: 3000 });
  });
});
