/**
 * Once-only haptic moments: the streak celebration / at-risk warning for a
 * day, and climbing the leaderboard.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { haptic } from '@/lib/haptics';
import { playRankMoment, playStreakMoment } from '@/lib/haptics/moments';

jest.mock('@/lib/haptics', () => ({
  haptic: { celebrate: jest.fn(), warning: jest.fn() },
}));

const store = new Map<string, string>();
const celebrate = haptic.celebrate as jest.Mock;
const warning = haptic.warning as jest.Mock;

beforeEach(() => {
  store.clear();
  celebrate.mockClear();
  warning.mockClear();
  (AsyncStorage.getItem as jest.Mock).mockImplementation((k: string) =>
    Promise.resolve(store.get(k) ?? null)
  );
  (AsyncStorage.setItem as jest.Mock).mockImplementation((k: string, v: string) => {
    store.set(k, v);
    return Promise.resolve();
  });
});

describe('playStreakMoment', () => {
  it('celebrates an extended streak once per day, not on every visit', async () => {
    expect(await playStreakMoment({ streak: 5, activeToday: true, atRisk: false })).toBe('extended');
    expect(await playStreakMoment({ streak: 5, activeToday: true, atRisk: false })).toBe('none');
    expect(celebrate).toHaveBeenCalledTimes(1);
    expect(warning).not.toHaveBeenCalled();
  });

  it('warns (never celebrates) when the streak is at risk', async () => {
    expect(await playStreakMoment({ streak: 5, activeToday: false, atRisk: true })).toBe('at-risk');
    expect(warning).toHaveBeenCalledTimes(1);
    expect(celebrate).not.toHaveBeenCalled();
    // ...then the learner practises: that same day now celebrates.
    expect(await playStreakMoment({ streak: 6, activeToday: true, atRisk: false })).toBe('extended');
    expect(celebrate).toHaveBeenCalledTimes(1);
  });

  it('stays silent for a cold streak and when storage fails', async () => {
    expect(await playStreakMoment({ streak: 0, activeToday: false, atRisk: false })).toBe('none');
    (AsyncStorage.getItem as jest.Mock).mockRejectedValue(new Error('down'));
    expect(await playStreakMoment({ streak: 3, activeToday: true, atRisk: false })).toBe('none');
    expect(celebrate).not.toHaveBeenCalled();
  });
});

describe('playRankMoment', () => {
  it('celebrates only when the rank improves on the last one seen', async () => {
    expect(await playRankMoment(8)).toBe(false); // first sighting: nothing to beat
    expect(await playRankMoment(8)).toBe(false);
    expect(await playRankMoment(5)).toBe(true);
    expect(await playRankMoment(9)).toBe(false); // dropped
    expect(await playRankMoment(null)).toBe(false);
    expect(celebrate).toHaveBeenCalledTimes(1);
  });
});
