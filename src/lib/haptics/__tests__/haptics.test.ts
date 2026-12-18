/**
 * The semantic haptics API: it must respect the user's off switch, the quiet
 * flag (Olivia talking), web, and the rate limit — and never throw.
 */
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as ExpoHaptics from 'expo-haptics';
import {
  haptic,
  Haptics,
  HAPTIC_SETTINGS_KEY,
  applyHapticSettings,
  isHapticsEnabled,
  refreshHapticSettings,
  setHapticsEnabled,
  setHapticsQuiet,
  subscribeHapticsEnabled,
  __resetHapticsForTests,
} from '@/lib/haptics';

const impact = ExpoHaptics.impactAsync as jest.Mock;
const notify = ExpoHaptics.notificationAsync as jest.Mock;
const selection = ExpoHaptics.selectionAsync as jest.Mock;
const getItem = AsyncStorage.getItem as jest.Mock;
const setItem = AsyncStorage.setItem as jest.Mock;

const fired = () => impact.mock.calls.length + notify.mock.calls.length + selection.mock.calls.length;

let nowMs = 1_000_000;
const advance = (ms: number) => {
  nowMs += ms;
  jest.advanceTimersByTime(ms);
};

beforeEach(() => {
  jest.useFakeTimers();
  nowMs += 60_000;
  jest.spyOn(Date, 'now').mockImplementation(() => nowMs);
  [impact, notify, selection, getItem, setItem].forEach((m) => m.mockReset());
  impact.mockResolvedValue(undefined);
  notify.mockResolvedValue(undefined);
  selection.mockResolvedValue(undefined);
  getItem.mockResolvedValue(null);
  setItem.mockResolvedValue(undefined);
  (Platform as any).OS = 'ios';
  __resetHapticsForTests();
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('semantic vocabulary', () => {
  it('maps each name to its feel', () => {
    haptic.tap();
    expect(impact).toHaveBeenLastCalledWith('light');
    advance(200);
    haptic.select();
    expect(selection).toHaveBeenCalledTimes(1);
    advance(200);
    haptic.correct();
    expect(notify).toHaveBeenLastCalledWith('success');
    advance(200);
    haptic.wrong();
    expect(notify).toHaveBeenLastCalledWith('error');
    advance(200);
    haptic.warning();
    expect(notify).toHaveBeenLastCalledWith('warning');
    advance(200);
    haptic.error();
    expect(notify).toHaveBeenLastCalledWith('error');
  });

  it('celebrate plays medium, light, heavy in order', () => {
    haptic.celebrate();
    expect(impact.mock.calls.map((c) => c[0])).toEqual(['medium']);
    advance(100);
    advance(120);
    expect(impact.mock.calls.map((c) => c[0])).toEqual(['medium', 'light', 'heavy']);
  });

  it('success is an impact followed by the success notification', () => {
    haptic.success();
    expect(impact).toHaveBeenCalledWith('medium');
    expect(notify).not.toHaveBeenCalled();
    advance(120);
    expect(notify).toHaveBeenCalledWith('success');
  });

  it('result: good score gets success, a weak one a single soft thud', () => {
    haptic.result(35);
    advance(500);
    expect(impact).toHaveBeenCalledTimes(1);
    expect(notify).not.toHaveBeenCalled();
    haptic.result(85);
    advance(500);
    expect(notify).toHaveBeenCalledWith('success');
  });
});

describe('off switch', () => {
  it('is silent when the saved setting says disabled', async () => {
    getItem.mockResolvedValue(JSON.stringify({ enabled: false }));
    await refreshHapticSettings();
    expect(getItem).toHaveBeenCalledWith(HAPTIC_SETTINGS_KEY);
    expect(isHapticsEnabled()).toBe(false);

    haptic.tap();
    haptic.celebrate();
    haptic.success();
    advance(1000);
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    expect(fired()).toBe(0);
  });

  it('treats reduceMotion as off, like the settings hook does', () => {
    applyHapticSettings({ enabled: true, reduceMotion: true });
    haptic.tap();
    expect(fired()).toBe(0);
  });

  it('updates live, persists into the existing setting and notifies listeners', async () => {
    getItem.mockResolvedValue(JSON.stringify({ enabled: true, intensity: 'heavy' }));
    const listener = jest.fn();
    subscribeHapticsEnabled(listener);

    await setHapticsEnabled(false);
    expect(listener).toHaveBeenLastCalledWith(false);
    expect(setItem).toHaveBeenCalledWith(
      HAPTIC_SETTINGS_KEY,
      JSON.stringify({ enabled: false, intensity: 'heavy' })
    );
    haptic.tap();
    expect(fired()).toBe(0);

    applyHapticSettings({ enabled: true });
    expect(listener).toHaveBeenLastCalledWith(true);
    haptic.tap();
    expect(fired()).toBe(1);
  });

  it('reads the saved setting by itself on first use', async () => {
    getItem.mockResolvedValue(JSON.stringify({ enabled: false }));
    haptic.tap(); // default-on until the read lands
    await Promise.resolve();
    await Promise.resolve();
    advance(500);
    haptic.tap();
    expect(fired()).toBe(1);
    expect(getItem).toHaveBeenCalledTimes(1);
  });
});

describe('quiet flag and web', () => {
  it('nothing fires while quiet, and a running pattern is cut short', async () => {
    haptic.celebrate();
    expect(impact).toHaveBeenCalledTimes(1);
    setHapticsQuiet(true);
    advance(1000);
    expect(impact).toHaveBeenCalledTimes(1);

    haptic.tap();
    haptic.correct();
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    expect(fired()).toBe(1);

    setHapticsQuiet(false);
    haptic.tap();
    expect(fired()).toBe(2);
  });

  it('is a no-op on web', () => {
    (Platform as any).OS = 'web';
    haptic.tap();
    haptic.celebrate();
    advance(1000);
    expect(fired()).toBe(0);
  });
});

describe('rate limit', () => {
  it('two taps in the same instant buzz once', () => {
    haptic.tap();
    haptic.tap();
    advance(10);
    haptic.select();
    expect(fired()).toBe(1);
    advance(100);
    haptic.tap();
    expect(fired()).toBe(2);
  });

  it('a stronger haptic may follow a tap at once (button tap, then correct)', () => {
    haptic.tap();
    haptic.correct();
    expect(impact).toHaveBeenCalledTimes(1);
    expect(notify).toHaveBeenCalledWith('success');
    // ...but not the other way round
    haptic.tap();
    expect(impact).toHaveBeenCalledTimes(1);
  });

  it('a direct expo-style call right after a semantic one is absorbed', async () => {
    haptic.tap();
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    expect(impact).toHaveBeenCalledTimes(1);
    advance(100);
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    expect(impact).toHaveBeenCalledTimes(2);
  });

  it('hammering tap cannot buzz continuously', () => {
    for (let i = 0; i < 100; i += 1) {
      haptic.tap();
      advance(20); // 2 s of a tap every 20 ms
    }
    // gap-limited (70 ms) AND capped at 12 per 1.5 s window
    expect(fired()).toBeLessThanOrEqual(24);
    expect(fired()).toBeGreaterThan(0);
  });

  it('tick is throttled and countUp schedules only a handful', () => {
    for (let i = 0; i < 30; i += 1) {
      haptic.tick();
      advance(16); // every frame for ~0.5 s
    }
    expect(selection.mock.calls.length).toBeLessThanOrEqual(6);
    advance(3000);
    selection.mockClear();
    haptic.countUp(600);
    advance(2000);
    expect(selection.mock.calls.length).toBeGreaterThanOrEqual(2);
    expect(selection.mock.calls.length).toBeLessThanOrEqual(8);
  });

  it('nothing lighter interrupts a celebration', () => {
    haptic.celebrate();
    advance(50);
    haptic.tap();
    haptic.success();
    advance(400);
    expect(impact.mock.calls.map((c) => c[0])).toEqual(['medium', 'light', 'heavy']);
    expect(notify).not.toHaveBeenCalled();
  });
});

describe('never throws', () => {
  it('swallows sync throws and rejections from the native module', async () => {
    impact.mockImplementation(() => {
      throw new Error('no engine');
    });
    notify.mockRejectedValue(new Error('nope'));
    selection.mockRejectedValue(new Error('nope'));
    getItem.mockRejectedValue(new Error('storage down'));

    expect(() => {
      haptic.tap();
      advance(200);
      haptic.select();
      advance(200);
      haptic.correct();
      advance(200);
      haptic.wrong();
      advance(200);
      haptic.success();
      advance(400);
      haptic.celebrate();
      advance(400);
      haptic.warning();
      advance(200);
      haptic.error();
      advance(200);
      haptic.tick();
      haptic.countUp(300);
      haptic.result(NaN);
      advance(1000);
    }).not.toThrow();

    await expect(Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)).resolves.toBeUndefined();
    await expect(
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error)
    ).resolves.toBeUndefined();
    await expect(refreshHapticSettings()).resolves.toBeUndefined();
    await expect(setHapticsEnabled(true)).resolves.toBeUndefined();
  });

  it('android uses the system constants when the module has them, else falls back', () => {
    (Platform as any).OS = 'android';
    (Platform as any).Version = 34;
    haptic.tap(); // jest's expo-haptics mock has no performAndroidHapticsAsync → impact fallback
    expect(impact).toHaveBeenCalledWith('light');

    const perform = jest.fn().mockResolvedValue(undefined);
    jest.isolateModules(() => {
      /* eslint-disable @typescript-eslint/no-require-imports */
      const rn = require('react-native');
      rn.Platform.OS = 'android';
      rn.Platform.Version = 34;
      const expo = require('expo-haptics');
      expo.performAndroidHapticsAsync = perform;
      expo.AndroidHaptics = { Context_Click: 'context-click', Confirm: 'confirm' };
      const fresh = require('@/lib/haptics');
      /* eslint-enable @typescript-eslint/no-require-imports */
      fresh.haptic.tap();
      fresh.haptic.correct();
    });
    expect(perform.mock.calls.map((c) => c[0])).toEqual(['context-click', 'confirm']);
  });
});
