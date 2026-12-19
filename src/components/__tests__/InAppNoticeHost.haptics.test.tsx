/**
 * The in-app banner arrives with a soft selection tick, and copying a chat
 * message gives a tap — both through the semantic haptics API.
 */
import React from 'react';
import { render, act } from '@testing-library/react-native';
import InAppNoticeHost from '@/components/InAppNoticeHost';
import { copyMessage } from '@/components/chat/CopyMessage';
import { showInAppNotice } from '@/services/inAppNotice';
import { haptic } from '@/lib/haptics';

jest.mock('@/lib/haptics', () => ({
  haptic: { tap: jest.fn(), select: jest.fn() },
}));
jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn(() => Promise.resolve(true)) }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: 'Ionicons' }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
beforeEach(() => {
  jest.clearAllMocks();
  // The global react-native mock has no Animated.Value#interpolate.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Animated } = require('react-native');
  Animated.Value = function Value(this: any) {
    this.setValue = jest.fn();
    this.interpolate = jest.fn(() => 0);
  };
  Animated.timing = () => ({ start: jest.fn() });
});

it('a notice appearing ticks once; none on mount', () => {
  const host = render(<InAppNoticeHost />);
  expect(haptic.select).not.toHaveBeenCalled();
  act(() => {
    showInAppNotice({ title: 'Course ready', kind: 'course_ready' });
  });
  expect(haptic.select).toHaveBeenCalledTimes(1);
  expect(haptic.tap).not.toHaveBeenCalled();
  host.unmount(); // clears the auto-hide timer
});

it('copying a chat message taps', async () => {
  await copyMessage('2 + 2 = 4');
  expect(haptic.tap).toHaveBeenCalledTimes(1);
});
