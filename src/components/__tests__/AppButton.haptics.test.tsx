/**
 * AppButton buzzes exactly once per press through the semantic API, can opt
 * out, and stays silent when it is disabled / loading.
 */
import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import AppButton from '@/components/AppButton';
import { haptic } from '@/lib/haptics';

jest.mock('@/lib/haptics', () => ({
  haptic: { tap: jest.fn() },
}));

const tap = haptic.tap as jest.Mock;

beforeEach(() => tap.mockClear());

describe('AppButton haptics', () => {
  it('fires haptic.tap once, before the handler', () => {
    const order: string[] = [];
    tap.mockImplementation(() => order.push('tap'));
    const onPress = jest.fn(() => order.push('press'));
    const { getByTestId } = render(<AppButton title="Continue" onPress={onPress} testID="btn" />);

    fireEvent.press(getByTestId('btn'));

    expect(tap).toHaveBeenCalledTimes(1);
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(order).toEqual(['tap', 'press']);
  });

  it('haptics={false} opts out but still presses', () => {
    const onPress = jest.fn();
    const { getByTestId } = render(
      <AppButton title="Continue" onPress={onPress} testID="btn" haptics={false} />
    );
    fireEvent.press(getByTestId('btn'));
    expect(tap).not.toHaveBeenCalled();
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('a disabled or loading button neither buzzes nor presses', () => {
    const onPress = jest.fn();
    const { getByTestId, rerender } = render(
      <AppButton title="Continue" onPress={onPress} testID="btn" disabled />
    );
    fireEvent.press(getByTestId('btn'));
    rerender(<AppButton title="Continue" onPress={onPress} testID="btn" loading />);
    fireEvent.press(getByTestId('btn'));
    expect(tap).not.toHaveBeenCalled();
    expect(onPress).not.toHaveBeenCalled();
  });
});
