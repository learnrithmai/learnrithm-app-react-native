/**
 * Haptics — the app's single, semantic haptic vocabulary.
 *
 *   haptic.tap()        a button / row / card press            (light)
 *   haptic.select()     picking an option, switching a tab     (selection)
 *   haptic.correct()    a right answer
 *   haptic.wrong()      a wrong answer
 *   haptic.success()    lesson / quiz / assignment finished
 *   haptic.celebrate()  streak extended, level up, achievement (medium–light–heavy)
 *   haptic.warning()    streak at risk, time running low
 *   haptic.result(pct)  a score being revealed: success, or a soft thud
 *   haptic.tick()       one step of a number counting up       (throttled)
 *   haptic.countUp(ms)  ticks for as long as a bar / number animates
 *   haptic.error()      something failed
 *
 * Every call is a silent no-op when:
 *   - the user turned haptics off (the existing `haptic_feedback_settings`
 *     AsyncStorage entry: `enabled: false` or `reduceMotion: true`), read once,
 *     cached, and updated live whenever the setting is saved;
 *   - the app runs on web;
 *   - the global quiet flag is set (`setHapticsQuiet(true)` — the tutor screen
 *     holds it while Olivia is talking so a buzz never lands on her voice);
 *   - it would fire too soon after another haptic (rate limit, below).
 *
 * Nothing here ever throws or rejects — a haptic must never break a tap.
 *
 * `Haptics` (also exported) is a drop-in for `import * as Haptics from
 * 'expo-haptics'` that goes through the same gate, so the older call sites
 * honour the off switch and the quiet flag too.
 */
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as ExpoHaptics from 'expo-haptics';

/** Where the user's haptic preference lives (written by useHapticFeedback). */
export const HAPTIC_SETTINGS_KEY = 'haptic_feedback_settings';

/** Two haptics closer than this feel like one buzz — the later one is dropped. */
const MIN_GAP_MS = 70;
/** Count-up ticks are spaced at least this far apart. */
const TICK_GAP_MS = 90;
/** At most this many light haptics (tick / tap / select) per window. */
const BURST_LIMIT = 12;
const BURST_WINDOW_MS = 1500;
/** countUp(): spacing and cap of the ticks it schedules. */
const COUNT_UP_STEP_MS = 110;
const COUNT_UP_MAX_TICKS = 8;
/** A direct expo-haptics call right after a semantic one is the same press. */
const LEGACY_DEDUPE_MS = 50;

// Priorities: a stronger haptic may replace a weaker one inside the gap (a
// button's tap followed at once by correct()), never the other way round.
const P_TICK = 0;
const P_TOUCH = 1;
const P_OUTCOME = 2;
const P_CELEBRATE = 3;

type Listener = (enabled: boolean) => void;

let userEnabled = true;
let reduceMotion = false;
let quiet = false;
let settingsRequested = false;

let lastAt = 0;
let lastPriority = -1;
let lastTickAt = 0;
let patternUntil = 0;
let burst: number[] = [];
let patternTimers: ReturnType<typeof setTimeout>[] = [];
let countUpTimers: ReturnType<typeof setTimeout>[] = [];

const listeners = new Set<Listener>();

const now = (): number => Date.now();

const applyParsed = (value: any) => {
  const nextEnabled = value?.enabled !== false;
  const nextReduce = value?.reduceMotion === true;
  const changed = nextEnabled !== userEnabled || nextReduce !== reduceMotion;
  userEnabled = nextEnabled;
  reduceMotion = nextReduce;
  if (changed) {
    listeners.forEach((listener) => {
      try {
        listener(isHapticsEnabled());
      } catch {
        // a listener must not break the setting
      }
    });
  }
};

/** Re-read the saved preference (also runs once, lazily, on first use). */
export const refreshHapticSettings = async (): Promise<void> => {
  settingsRequested = true;
  try {
    const raw = await AsyncStorage.getItem(HAPTIC_SETTINGS_KEY);
    applyParsed(raw ? JSON.parse(raw) : null);
  } catch {
    // unreadable setting → keep the current (default: on) state
  }
};

const ensureSettings = () => {
  if (settingsRequested) return;
  settingsRequested = true;
  refreshHapticSettings().catch(() => {});
};

/**
 * Push a just-saved preference into the cache so it applies immediately.
 * Called by useHapticFeedback whenever it writes the setting.
 */
export const applyHapticSettings = (
  settings: { enabled?: boolean; reduceMotion?: boolean } | null | undefined
): void => {
  settingsRequested = true;
  applyParsed(settings);
};

/** Turn haptics on/off app-wide and persist it in the existing setting. */
export const setHapticsEnabled = async (enabled: boolean): Promise<void> => {
  settingsRequested = true;
  applyParsed({ enabled, reduceMotion });
  try {
    const raw = await AsyncStorage.getItem(HAPTIC_SETTINGS_KEY);
    const current = raw ? JSON.parse(raw) : {};
    await AsyncStorage.setItem(HAPTIC_SETTINGS_KEY, JSON.stringify({ ...current, enabled }));
  } catch {
    // the in-memory value still applies for this session
  }
};

/** True when the user has not switched haptics off. */
export const isHapticsEnabled = (): boolean => userEnabled && !reduceMotion;

/** Hear about the preference changing (returns an unsubscribe function). */
export const subscribeHapticsEnabled = (listener: Listener): (() => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

const cancelPattern = () => {
  countUpTimers.forEach((timer) => clearTimeout(timer));
  countUpTimers = [];
  patternTimers.forEach((timer) => clearTimeout(timer));
  patternTimers = [];
  patternUntil = 0;
};

/**
 * Global quiet flag. While set, nothing vibrates (and a running pattern is
 * cut short) — used while Olivia's voice session is live.
 */
export const setHapticsQuiet = (value: boolean): void => {
  quiet = !!value;
  if (quiet) cancelPattern();
};

export const isHapticsQuiet = (): boolean => quiet;

const blocked = (): boolean => {
  ensureSettings();
  return Platform.OS === 'web' || quiet || !userEnabled || reduceMotion;
};

/** Rate limiter: may a haptic of this priority fire right now? */
const admit = (priority: number): boolean => {
  const t = now();
  // A multi-step pattern owns the motor until it finishes.
  if (t < patternUntil && priority < P_CELEBRATE) return false;
  if (t - lastAt < MIN_GAP_MS && t >= lastAt && priority <= lastPriority) return false;
  if (priority <= P_TOUCH) {
    burst = burst.filter((at) => t - at < BURST_WINDOW_MS && t >= at);
    if (burst.length >= BURST_LIMIT) return false;
    burst.push(t);
  }
  lastAt = t;
  lastPriority = priority;
  return true;
};

/** Run a native call; swallow both sync throws and rejections. */
const fire = (call: () => Promise<void> | void): void => {
  try {
    const result = call();
    if (result && typeof (result as Promise<void>).catch === 'function') {
      (result as Promise<void>).catch(() => {});
    }
  } catch {
    // no haptic engine / module missing — nothing to do
  }
};

const impact = (style: ExpoHaptics.ImpactFeedbackStyle | undefined) =>
  ExpoHaptics.impactAsync(style);

const notify = (type: ExpoHaptics.NotificationFeedbackType | undefined) =>
  ExpoHaptics.notificationAsync(type);

/**
 * Android: prefer the system's own haptic constants (crisper than a raw
 * vibration, and they follow the phone's touch-feedback setting). Returns
 * false when the installed module / OS level doesn't offer that constant.
 */
const android = (type: ExpoHaptics.AndroidHaptics | undefined, minApi = 0): boolean => {
  if (Platform.OS !== 'android') return false;
  if (!type || typeof ExpoHaptics.performAndroidHapticsAsync !== 'function') return false;
  if (minApi > 0 && Number(Platform.Version) < minApi) return false;
  fire(() => ExpoHaptics.performAndroidHapticsAsync(type));
  return true;
};

const emit = (priority: number, play: () => void): void => {
  try {
    if (blocked() || !admit(priority)) return;
    play();
  } catch {
    // never throw from a haptic
  }
};

/** Play timed steps as one pattern; lower-priority haptics wait it out. */
const pattern = (steps: { at: number; play: () => void }[]): void => {
  cancelPattern();
  const last = steps[steps.length - 1]?.at ?? 0;
  patternUntil = now() + last + MIN_GAP_MS;
  steps.forEach((step) => {
    if (step.at <= 0) {
      step.play();
      return;
    }
    const timer = setTimeout(() => {
      // the user may have gone quiet / switched off mid-pattern
      if (blocked()) return;
      try {
        step.play();
      } catch {
        // ignore
      }
    }, step.at);
    patternTimers.push(timer);
  });
};

const A = ExpoHaptics.AndroidHaptics;
const I = ExpoHaptics.ImpactFeedbackStyle;
const N = ExpoHaptics.NotificationFeedbackType;

export const haptic = {
  /** Button / card / row press. */
  tap(): void {
    emit(P_TOUCH, () => {
      if (!android(A?.Context_Click)) fire(() => impact(I?.Light));
    });
  },

  /** Choosing an option, flipping a tab or a switch. */
  select(): void {
    emit(P_TOUCH, () => {
      if (!android(A?.Clock_Tick)) fire(() => ExpoHaptics.selectionAsync());
    });
  },

  /** Right answer. */
  correct(): void {
    emit(P_OUTCOME, () => {
      if (!android(A?.Confirm, 30)) fire(() => notify(N?.Success));
    });
  },

  /** Wrong answer. */
  wrong(): void {
    emit(P_OUTCOME, () => {
      if (!android(A?.Reject, 30)) fire(() => notify(N?.Error));
    });
  },

  /** Something finished well: lesson done, quiz passed, assignment sent. */
  success(): void {
    emit(P_OUTCOME, () => {
      pattern([
        { at: 0, play: () => fire(() => impact(I?.Medium)) },
        { at: 120, play: () => fire(() => notify(N?.Success)) },
      ]);
    });
  },

  /** The big moments: streak extended, level up, achievement unlocked. */
  celebrate(): void {
    emit(P_CELEBRATE, () => {
      pattern([
        { at: 0, play: () => fire(() => impact(I?.Medium)) },
        { at: 100, play: () => fire(() => impact(I?.Light)) },
        { at: 220, play: () => fire(() => impact(I?.Heavy)) },
      ]);
    });
  },

  /** Heads-up: streak at risk, timer running low. */
  warning(): void {
    emit(P_OUTCOME, () => fire(() => notify(N?.Warning)));
  },

  /**
   * A score appears. A good score (60%+) gets the success pattern; a weaker
   * one gets a single soft thud — acknowledged, not rubbed in.
   */
  result(percent: number): void {
    if (Number.isFinite(percent) && percent >= 60) {
      haptic.success();
      return;
    }
    emit(P_OUTCOME, () => fire(() => impact(I?.Soft ?? I?.Light)));
  },

  /** One step of a count-up (XP, score). Safe to call every frame. */
  tick(): void {
    try {
      const t = now();
      if (t - lastTickAt < TICK_GAP_MS && t >= lastTickAt) return;
      if (blocked() || !admit(P_TICK)) return;
      lastTickAt = t;
      if (!android(A?.Clock_Tick)) fire(() => ExpoHaptics.selectionAsync());
    } catch {
      // never throw from a haptic
    }
  },

  /**
   * Ticks spread over an animation of `durationMs` (an XP bar filling, a
   * score counting up) — a handful at most, each still rate-limited.
   */
  countUp(durationMs: number = 500): void {
    try {
      if (blocked()) return;
      const steps = Math.max(1, Math.min(COUNT_UP_MAX_TICKS, Math.floor(durationMs / COUNT_UP_STEP_MS)));
      countUpTimers.forEach((timer) => clearTimeout(timer));
      countUpTimers = [];
      haptic.tick();
      for (let i = 1; i < steps; i += 1) {
        countUpTimers.push(setTimeout(() => haptic.tick(), i * COUNT_UP_STEP_MS));
      }
    } catch {
      // never throw from a haptic
    }
  },

  /** A failure the user should feel. */
  error(): void {
    emit(P_OUTCOME, () => fire(() => notify(N?.Error)));
  },
};

export type HapticName = keyof typeof haptic;

// ---------------------------------------------------------------------------
// Drop-in for `import * as Haptics from 'expo-haptics'`
// ---------------------------------------------------------------------------

const legacy = <T extends any[]>(call: (...args: T) => Promise<void>) =>
  (...args: T): Promise<void> => {
    try {
      if (blocked()) return Promise.resolve();
      const t = now();
      // The same press already buzzed through the semantic API (AppButton).
      if (t - lastAt < LEGACY_DEDUPE_MS && t >= lastAt) return Promise.resolve();
      if (t < patternUntil) return Promise.resolve();
      const result = call(...args);
      return result && typeof result.then === 'function'
        ? result.then(
            () => undefined,
            () => undefined
          )
        : Promise.resolve();
    } catch {
      return Promise.resolve();
    }
  };

/**
 * Same surface as expo-haptics, behind the off switch / quiet flag / web
 * check, and never rejecting. For call sites not yet on `haptic.*`.
 */
export const Haptics = {
  impactAsync: legacy((style?: ExpoHaptics.ImpactFeedbackStyle) => ExpoHaptics.impactAsync(style)),
  notificationAsync: legacy((type?: ExpoHaptics.NotificationFeedbackType) =>
    ExpoHaptics.notificationAsync(type)
  ),
  selectionAsync: legacy(() => ExpoHaptics.selectionAsync()),
  performAndroidHapticsAsync: legacy((type: ExpoHaptics.AndroidHaptics) =>
    ExpoHaptics.performAndroidHapticsAsync(type)
  ),
  ImpactFeedbackStyle: ExpoHaptics.ImpactFeedbackStyle,
  NotificationFeedbackType: ExpoHaptics.NotificationFeedbackType,
  AndroidHaptics: ExpoHaptics.AndroidHaptics,
};

/** Test-only: put the module back in its just-loaded state. */
export const __resetHapticsForTests = (): void => {
  cancelPattern();
  userEnabled = true;
  reduceMotion = false;
  quiet = false;
  settingsRequested = false;
  lastAt = 0;
  lastPriority = -1;
  lastTickAt = 0;
  burst = [];
  listeners.clear();
};

// Read the saved preference as soon as the app loads, so even the very first
// tap already honours an "off" choice.
try {
  ensureSettings();
} catch {
  // storage not ready — the first haptic retries
}

export default haptic;
