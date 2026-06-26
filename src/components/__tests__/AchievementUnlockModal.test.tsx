/**
 * Achievement Unlock Modal Component Tests
 *
 * Tests for the achievement unlock celebration modal
 */

import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import AchievementUnlockModal from '../AchievementUnlockModal';

import { AchievementUnlockEvent } from '@/types/quizGamification';

describe('AchievementUnlockModal', () => {
  const mockAchievement: AchievementUnlockEvent = {
    achievement: {
      id: 'perfect-score',
      title: 'Perfectionist',
      description: 'Get 100% on a quiz',
      icon: '💯',
      category: 'performance',
      rarity: 'rare',
      unlocked: true,
      unlockedAt: '2024-01-01T00:00:00.000Z',
      progress: {
        current: 1,
        required: 1,
        percentage: 100,
      },
      rewards: [
        { type: 'xp', amount: 50, id: 'xp-50', name: '50 XP' },
        { type: 'badge', id: 'perfect-badge', name: 'Perfect Badge' },
      ],
    },
    unlockedAt: '2024-01-01T00:00:00.000Z',
    xpEarned: 50,
    celebrationShown: false,
  };

  it('should render achievement details', () => {
    const { getByText } = render(
      <AchievementUnlockModal
        visible={true}
        achievement={mockAchievement}
        onClose={() => {}}
      />
    );

    expect(getByText('Perfectionist')).toBeTruthy();
    expect(getByText('Get 100% on a quiz')).toBeTruthy();
  });

  it('should display achievement icon', () => {
    const { getByText } = render(
      <AchievementUnlockModal
        visible={true}
        achievement={mockAchievement}
        onClose={() => {}}
      />
    );

    expect(getByText('💯')).toBeTruthy();
  });

  it('should show XP reward', () => {
    const { getByText } = render(
      <AchievementUnlockModal
        visible={true}
        achievement={mockAchievement}
        onClose={() => {}}
      />
    );

    expect(getByText('+50 XP')).toBeTruthy();
  });

  it('should display rarity badge', () => {
    const { getByText } = render(
      <AchievementUnlockModal
        visible={true}
        achievement={mockAchievement}
        onClose={() => {}}
      />
    );

    expect(getByText('RARE')).toBeTruthy();
  });

  it('should call onClose when close button is pressed', () => {
    const onClose = jest.fn();
    const { getByTestId } = render(
      <AchievementUnlockModal
        visible={true}
        achievement={mockAchievement}
        onClose={onClose}
      />
    );

    fireEvent.press(getByTestId('close-modal'));
    expect(onClose).toHaveBeenCalled();
  });

  it('should auto-close after timeout', async () => {
    const onClose = jest.fn();
    const { getByTestId } = render(
      <AchievementUnlockModal
        visible={true}
        achievement={mockAchievement}
        onClose={onClose}
        autoClose={true}
        autoCloseDelay={2000}
      />
    );

    await waitFor(() => {
      expect(onClose).toHaveBeenCalled();
    }, { timeout: 3000 });
  });

  it('should handle multiple achievements queue', () => {
    const mockAchievements = [mockAchievement, mockAchievement];

    const { getByText } = render(
      <AchievementUnlockModal
        visible={true}
        achievement={mockAchievement}
        achievementsQueue={mockAchievements}
        onClose={() => {}}
      />
    );

    expect(getByText('2 achievements unlocked!')).toBeTruthy();
  });

  it('should show different colors for different rarities', () => {
    const legendaryAchievement = {
      ...mockAchievement,
      achievement: {
        ...mockAchievement.achievement,
        rarity: 'legendary' as const,
      },
    };

    const { getByTestId } = render(
      <AchievementUnlockModal
        visible={true}
        achievement={legendaryAchievement}
        onClose={() => {}}
      />
    );

    const rarityBadge = getByTestId('rarity-badge');
    expect(rarityBadge.props.style).toContainEqual({ color: '#F59E0B' });
  });

  it('should display all rewards', () => {
    const { getByText } = render(
      <AchievementUnlockModal
        visible={true}
        achievement={mockAchievement}
        onClose={() => {}}
      />
    );

    expect(getByText('+50 XP')).toBeTruthy();
    expect(getByText('Perfect Badge')).toBeTruthy();
  });
});
