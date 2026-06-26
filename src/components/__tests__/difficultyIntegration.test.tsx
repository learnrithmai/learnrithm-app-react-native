/**
 * Simple Integration Test for Difficulty Indicators
 *
 * Basic test to verify difficulty indicators work in the quiz screen
 */

import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import { DifficultyBadge } from '../DifficultyBadge';
import { DifficultyExplanationModal } from '../DifficultyExplanationModal';

describe('Difficulty Indicators Basic Integration', () => {
  it('should render difficulty badge with correct difficulty', () => {
    const { getByText, getByTestId } = render(
      <DifficultyBadge difficulty="medium" />
    );

    expect(getByText('Medium')).toBeTruthy();
    expect(getByTestId('difficulty-badge')).toBeTruthy();
  });

  it('should show interactive badge that can be pressed', () => {
    const onPress = jest.fn();
    const { getByTestId } = render(
      <DifficultyBadge
        difficulty="easy"
        interactive={true}
        onPress={onPress}
      />
    );

    const badge = getByTestId('difficulty-badge');
    fireEvent.press(badge);

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('should render difficulty explanation modal', () => {
    const onClose = jest.fn();
    const { getByText, getByTestId } = render(
      <DifficultyExplanationModal
        visible={true}
        onClose={onClose}
      />
    );

    expect(getByText('Understanding Difficulty Levels')).toBeTruthy();
    expect(getByTestId('difficulty-explanation-modal')).toBeTruthy();
  });

  it('should close modal when close button pressed', () => {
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

  it('should show points multiplier when enabled', () => {
    const { getByText } = render(
      <DifficultyBadge
        difficulty="hard"
        showPoints={true}
      />
    );

    expect(getByText('2x')).toBeTruthy();
  });
});
