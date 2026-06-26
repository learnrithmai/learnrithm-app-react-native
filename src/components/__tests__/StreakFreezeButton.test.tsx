/**
 * Streak Freeze Button Component Tests
 *
 * Comprehensive tests for the streak freeze activation button component
 */

import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import StreakFreezeButton from '../quiz/StreakFreezeButton';
import { StreakFreeze, FreezeInventory, FreezeRarity } from '@/types/quizStreak';

describe('StreakFreezeButton', () => {
  const mockFreeze: StreakFreeze = {
    freezeId: 'freeze-1',
    name: 'Basic Freeze',
    description: 'Protects your streak for 1 wrong answer',
    duration: 1,
    icon: '❄️',
    rarity: 'common',
    cost: 100,
    quantity: 3,
    isActive: false,
    activatedAt: null,
    expiresAt: null,
    cooldown: 0,
    lastUsed: null,
  };

  const mockInventory: FreezeInventory = {
    availableFreezes: [mockFreeze],
    activeFreeze: null,
    totalFreezesEarned: 5,
    totalFreezesUsed: 2,
    lastFreezeReward: Date.now(),
  };

  it('should render freeze button with available freeze', () => {
    const { getByTestId, getByText } = render(
      <StreakFreezeButton
        inventory={mockInventory}
        onActivate={jest.fn()}
      />
    );

    expect(getByTestId('streak-freeze-button')).toBeTruthy();
    expect(getByText('❄️')).toBeTruthy();
    expect(getByText('3')).toBeTruthy(); // quantity
  });

  it('should render freeze button with active freeze', () => {
    const activeInventory: FreezeInventory = {
      ...mockInventory,
      activeFreeze: { ...mockFreeze, isActive: true },
    };

    const { getByTestId, getByText } = render(
      <StreakFreezeButton
        inventory={activeInventory}
        onActivate={jest.fn()}
      />
    );

    expect(getByTestId('streak-freeze-button')).toBeTruthy();
    expect(getByText('Active')).toBeTruthy();
  });

  it('should render disabled button when no freezes available', () => {
    const emptyInventory: FreezeInventory = {
      ...mockInventory,
      availableFreezes: [],
    };

    const { getByTestId } = render(
      <StreakFreezeButton
        inventory={emptyInventory}
        onActivate={jest.fn()}
      />
    );

    const button = getByTestId('streak-freeze-button');
    expect(button.props.disabled).toBe(true);
  });

  it('should call onActivate when pressed', () => {
    const onActivate = jest.fn();
    const { getByTestId } = render(
      <StreakFreezeButton
        inventory={mockInventory}
        onActivate={onActivate}
      />
    );

    fireEvent.press(getByTestId('streak-freeze-button'));
    expect(onActivate).toHaveBeenCalled();
  });

  it('should show freeze rarity indicator', () => {
    const rareFreeze: StreakFreeze = {
      ...mockFreeze,
      rarity: 'rare',
    };

    const rareInventory: FreezeInventory = {
      ...mockInventory,
      availableFreezes: [rareFreeze],
    };

    const { getByTestId } = render(
      <StreakFreezeButton
        inventory={rareInventory}
        onActivate={jest.fn()}
      />
    );

    expect(getByTestId('rarity-indicator-rare')).toBeTruthy();
  });

  it('should display remaining turns when active', () => {
    const activeInventory: FreezeInventory = {
      ...mockInventory,
      activeFreeze: {
        ...mockFreeze,
        isActive: true,
        duration: 2
      },
    };

    const { getByText } = render(
      <StreakFreezeButton
        inventory={activeInventory}
        onActivate={jest.fn()}
      />
    );

    expect(getByText('2 turns')).toBeTruthy();
  });

  it('should render ice/snow themed styling', () => {
    const { getByTestId } = render(
      <StreakFreezeButton
        inventory={mockInventory}
        onActivate={jest.fn()}
      />
    );

    const button = getByTestId('streak-freeze-button');
    expect(button.props.style).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          backgroundColor: expect.any(String),
        }),
      ])
    );
  });

  it('should handle loading state', () => {
    const { getByTestId } = render(
      <StreakFreezeButton
        inventory={mockInventory}
        onActivate={jest.fn()}
        isLoading={true}
      />
    );

    expect(getByTestId('loading-indicator')).toBeTruthy();
  });

  it('should show cooldown timer when on cooldown', () => {
    const cooldownFreeze: StreakFreeze = {
      ...mockFreeze,
      cooldown: 60000,
      lastUsed: Date.now() - 30000,
    };

    const cooldownInventory: FreezeInventory = {
      ...mockInventory,
      availableFreezes: [cooldownFreeze],
    };

    const { getByText } = render(
      <StreakFreezeButton
        inventory={cooldownInventory}
        onActivate={jest.fn()}
      />
    );

    expect(getByText(/30s/)).toBeTruthy();
  });

  it('should handle freeze selection when multiple available', () => {
    const mockFreeze2: StreakFreeze = {
      ...mockFreeze,
      freezeId: 'freeze-2',
      name: 'Premium Freeze',
      rarity: 'epic',
    };

    const multiInventory: FreezeInventory = {
      ...mockInventory,
      availableFreezes: [mockFreeze, mockFreeze2],
    };

    const { getByTestId } = render(
      <StreakFreezeButton
        inventory={multiInventory}
        onActivate={jest.fn()}
        showFreezeSelector={true}
      />
    );

    expect(getByTestId('freeze-selector')).toBeTruthy();
  });

  it('should display total freezes earned in inventory', () => {
    const { getByText } = render(
      <StreakFreezeButton
        inventory={mockInventory}
        onActivate={jest.fn()}
        showStats={true}
      />
    );

    expect(getByText('5 earned')).toBeTruthy();
  });

  it('should not activate when freeze is already active', () => {
    const onActivate = jest.fn();
    const activeInventory: FreezeInventory = {
      ...mockInventory,
      activeFreeze: { ...mockFreeze, isActive: true },
    };

    const { getByTestId } = render(
      <StreakFreezeButton
        inventory={activeInventory}
        onActivate={onActivate}
      />
    );

    fireEvent.press(getByTestId('streak-freeze-button'));
    expect(onActivate).not.toHaveBeenCalled();
  });

  it('should handle freeze with zero quantity', () => {
    const zeroQuantityInventory: FreezeInventory = {
      ...mockInventory,
      availableFreezes: [{ ...mockFreeze, quantity: 0 }],
    };

    const { getByTestId } = render(
      <StreakFreezeButton
        inventory={zeroQuantityInventory}
        onActivate={jest.fn()}
      />
    );

    const button = getByTestId('streak-freeze-button');
    expect(button.props.disabled).toBe(true);
  });

  // Additional comprehensive tests

  it('should render different rarity styles correctly', () => {
    const rarities: FreezeRarity[] = ['common', 'rare', 'epic', 'legendary'];

    rarities.forEach((rarity) => {
      const rarityInventory: FreezeInventory = {
        ...mockInventory,
        availableFreezes: [{ ...mockFreeze, rarity }],
      };

      const { getByTestId } = render(
        <StreakFreezeButton
          inventory={rarityInventory}
          onActivate={jest.fn()}
        />
      );

      const button = getByTestId('streak-freeze-button');
      expect(button).toBeTruthy();
    });
  });

  it('should handle compact mode', () => {
    const { getByText, queryByText } = render(
      <StreakFreezeButton
        inventory={mockInventory}
        onActivate={jest.fn()}
        compact={true}
      />
    );

    // In compact mode, should show quantity number but not full text
    expect(getByText('3')).toBeTruthy();
    expect(queryByText('Activate Freeze')).toBeFalsy();
  });

  it('should show stats when enabled', () => {
    const { getByText } = render(
      <StreakFreezeButton
        inventory={mockInventory}
        onActivate={jest.fn()}
        showStats={true}
      />
    );

    expect(getByText('5 earned')).toBeTruthy();
  });

  it('should not show stats when disabled', () => {
    const { queryByText } = render(
      <StreakFreezeButton
        inventory={mockInventory}
        onActivate={jest.fn()}
        showStats={false}
      />
    );

    expect(queryByText('5 earned')).toBeFalsy();
  });

  it('should handle freeze selector with multiple available', () => {
    const mockFreeze2: StreakFreeze = {
      ...mockFreeze,
      freezeId: 'freeze-2',
      name: 'Premium Freeze',
      rarity: 'rare',
    };

    const multiInventory: FreezeInventory = {
      ...mockInventory,
      availableFreezes: [mockFreeze, mockFreeze2],
    };

    const { getByTestId } = render(
      <StreakFreezeButton
        inventory={multiInventory}
        onActivate={jest.fn()}
        showFreezeSelector={true}
      />
    );

    expect(getByTestId('streak-freeze-button')).toBeTruthy();
  });

  it('should handle loading state', () => {
    const { getByTestId } = render(
      <StreakFreezeButton
        inventory={mockInventory}
        onActivate={jest.fn()}
        isLoading={true}
      />
    );

    expect(getByTestId('loading-indicator')).toBeTruthy();
  });

  it('should apply custom styles', () => {
    const customStyle = { marginTop: 20, backgroundColor: '#f0f0f0' };
    const { getByTestId } = render(
      <StreakFreezeButton
        inventory={mockInventory}
        onActivate={jest.fn()}
        style={customStyle}
      />
    );

    const button = getByTestId('streak-freeze-button');
    expect(button).toBeTruthy();
  });

  it('should handle empty inventory gracefully', () => {
    const emptyInventory: FreezeInventory = {
      ...mockInventory,
      availableFreezes: [],
      totalFreezesEarned: 0,
    };

    const { getByText, getByTestId } = render(
      <StreakFreezeButton
        inventory={emptyInventory}
        onActivate={jest.fn()}
      />
    );

    const button = getByTestId('streak-freeze-button');
    expect(button.props.disabled).toBe(true);
    expect(getByText('No Freezes')).toBeTruthy();
  });

  it('should show cooldown timer correctly', async () => {
    const cooldownFreeze: StreakFreeze = {
      ...mockFreeze,
      cooldown: 10000, // 10 seconds
      lastUsed: Date.now() - 5000, // Used 5 seconds ago
    };

    const cooldownInventory: FreezeInventory = {
      ...mockInventory,
      availableFreezes: [cooldownFreeze],
    };

    const { getByText } = render(
      <StreakFreezeButton
        inventory={cooldownInventory}
        onActivate={jest.fn()}
      />
    );

    // Should show cooldown timer
    await waitFor(() => {
      const cooldownText = getByText(/5s/); // 10 - 5 = 5 seconds remaining
      expect(cooldownText).toBeTruthy();
    });
  });

  it('should not activate when disabled', () => {
    const onActivate = jest.fn();

    const { getByTestId } = render(
      <StreakFreezeButton
        inventory={mockInventory}
        onActivate={onActivate}
        disabled={true}
      />
    );

    const button = getByTestId('streak-freeze-button');
    fireEvent.press(button);

    expect(onActivate).not.toHaveBeenCalled();
  });

  it('should handle multiple freezes in selector modal', () => {
    const freeze1: StreakFreeze = {
      ...mockFreeze,
      freezeId: 'freeze-1',
      name: 'Basic Freeze',
      rarity: 'common',
    };

    const freeze2: StreakFreeze = {
      ...mockFreeze,
      freezeId: 'freeze-2',
      name: 'Rare Freeze',
      rarity: 'rare',
    };

    const freeze3: StreakFreeze = {
      ...mockFreeze,
      freezeId: 'freeze-3',
      name: 'Epic Freeze',
      rarity: 'epic',
    };

    const multiInventory: FreezeInventory = {
      ...mockInventory,
      availableFreezes: [freeze1, freeze2, freeze3],
    };

    const { getByTestId } = render(
      <StreakFreezeButton
        inventory={multiInventory}
        onActivate={jest.fn()}
        showFreezeSelector={true}
      />
    );

    const button = getByTestId('streak-freeze-button');
    fireEvent.press(button);

    // Should open selector modal
    expect(getByTestId('freeze-selector')).toBeTruthy();
  });

  it('should display correct freeze emoji icon', () => {
    const customFreeze: StreakFreeze = {
      ...mockFreeze,
      icon: '❄️',
    };

    const customInventory: FreezeInventory = {
      ...mockInventory,
      availableFreezes: [customFreeze],
    };

    const { getByText } = render(
      <StreakFreezeButton
        inventory={customInventory}
        onActivate={jest.fn()}
      />
    );

    expect(getByText('❄️')).toBeTruthy();
  });

  it('should show active freeze with remaining turns', () => {
    const activeFreeze: StreakFreeze = {
      ...mockFreeze,
      isActive: true,
      duration: 3,
    };

    const activeInventory: FreezeInventory = {
      ...mockInventory,
      activeFreeze,
    };

    const { getByText } = render(
      <StreakFreezeButton
        inventory={activeInventory}
        onActivate={jest.fn()}
      />
    );

    expect(getByText('Freeze Active')).toBeTruthy();
    expect(getByText(/3 turns/)).toBeTruthy();
  });

  it('should handle accessibility labels correctly', () => {
    const { getByLabelText } = render(
      <StreakFreezeButton
        inventory={mockInventory}
        onActivate={jest.fn()}
      />
    );

    expect(getByLabelText(/Activate freeze power-up/i)).toBeTruthy();
  });

  it('should handle accessibility hints correctly', () => {
    const { getByRole } = render(
      <StreakFreezeButton
        inventory={mockInventory}
        onActivate={jest.fn()}
      />
    );

    const button = getByRole('button');
    expect(button).toBeTruthy();
  });
});
