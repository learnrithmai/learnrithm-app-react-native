/**
 * All-time leaderboard haptics (/leaderboard opens the league; the all-time
 * list is its "All time" tab): climbing the board since the last visit
 * celebrates; pull-to-refresh gives a tap.
 */
import React from 'react';
import { render, waitFor, act } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import LeaderboardScreen from '../leaderboard';
import { haptic } from '@/lib/haptics';
import { quizApi } from '@/lib/api/client';

// The ad slot loads a WebView; screens' own behaviour is what is tested here.
jest.mock('@/components/HolaAdSlot', () => () => null);

jest.mock('@/lib/haptics', () => ({
  haptic: { tap: jest.fn(), celebrate: jest.fn(), select: jest.fn() },
}));

jest.mock('@/lib/api/client', () => ({
  quizApi: { getGlobalLeaderboard: jest.fn() },
}));

const mockBack = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ back: mockBack, push: jest.fn(), replace: jest.fn() }),
  useLocalSearchParams: () => ({ tab: 'all' }),
}));

jest.mock('@/lib/xp/api', () => ({ getLeague: jest.fn(() => new Promise(() => {})) }));
jest.mock('@/components/mascot/Mascot', () => 'Mascot');

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

jest.mock('@expo/vector-icons', () => ({ Ionicons: 'Ionicons' }));

const store = new Map<string, string>();
const board = (myRank: number) => ({
  success: true,
  leaderboard: [
    { rank: 1, userId: 'a', name: 'Ada', xp: 900, currentLevel: 9 },
    { rank: myRank, userId: 'me', name: 'Me', xp: 500, currentLevel: 5, isMe: true },
  ],
});

/** Depth-first search of the rendered tree for a node matching `match`. */
const findNode = (node: any, match: (n: any) => boolean): any => {
  if (!node || typeof node !== 'object') return null;
  if (Array.isArray(node)) {
    for (const child of node) {
      const hit = findNode(child, match);
      if (hit) return hit;
    }
    return null;
  }
  if (match(node)) return node;
  const props = node.props || {};
  for (const key of Object.keys(props)) {
    const value = props[key];
    if (value && typeof value === 'object') {
      const hit = findNode(value, match);
      if (hit) return hit;
    }
  }
  return findNode(node.children, match);
};

beforeEach(() => {
  store.clear();
  jest.clearAllMocks();
  (AsyncStorage.getItem as jest.Mock).mockImplementation((k: string) =>
    Promise.resolve(store.get(k) ?? null)
  );
  (AsyncStorage.setItem as jest.Mock).mockImplementation((k: string, v: string) => {
    store.set(k, v);
    return Promise.resolve();
  });
});

describe('Leaderboard haptics', () => {
  it('celebrates when my rank is better than on the last visit — and only then', async () => {
    (quizApi.getGlobalLeaderboard as jest.Mock).mockResolvedValue(board(7));
    const first = render(<LeaderboardScreen />);
    await waitFor(() => expect(store.get('haptics_leaderboard_rank')).toBe('7'));
    expect(haptic.celebrate).not.toHaveBeenCalled();
    first.unmount();

    (quizApi.getGlobalLeaderboard as jest.Mock).mockResolvedValue(board(4));
    const second = render(<LeaderboardScreen />);
    await waitFor(() => expect(haptic.celebrate).toHaveBeenCalledTimes(1));
    second.unmount();

    render(<LeaderboardScreen />); // same rank again → no second celebration
    await waitFor(() => expect(quizApi.getGlobalLeaderboard).toHaveBeenCalledTimes(3));
    await act(async () => {});
    expect(haptic.celebrate).toHaveBeenCalledTimes(1);
  });

  it('pull-to-refresh taps', async () => {
    (quizApi.getGlobalLeaderboard as jest.Mock).mockResolvedValue(board(3));
    const screen = render(<LeaderboardScreen />);
    await waitFor(() => expect(quizApi.getGlobalLeaderboard).toHaveBeenCalledTimes(1));
    await act(async () => {});

    const refresher = findNode(screen.toJSON(), (n) => typeof n.props?.onRefresh === 'function');
    expect(refresher).toBeTruthy();
    await act(async () => {
      refresher.props.onRefresh();
    });
    expect(haptic.tap).toHaveBeenCalledTimes(1);
    expect(quizApi.getGlobalLeaderboard).toHaveBeenCalledTimes(2);
  });
});
