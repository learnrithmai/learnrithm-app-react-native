/**
 * Native side of a background Olivia session, behind one small interface:
 *  - iOS: the "Olivia live" Live Activity / Dynamic Island, call audio that
 *    survives backgrounding, and audio-interruption events
 *    (modules/learnrithm-live-activity, LearnrithmLiveActivityModule.swift).
 *  - Android: a `microphone` foreground service with an ongoing notification
 *    (LearnrithmOliviaModule.kt / OliviaSessionService.kt).
 *
 * getOliviaNative() returns null when the running binary has none of this
 * (current store builds, Expo Go, web, tests). The session then behaves
 * exactly as before: it ends when the app is backgrounded.
 */
import { Platform } from 'react-native';
import type { OliviaActivityInfo, OliviaControlAction, OliviaNativeBridge } from './session';

interface Subscription {
  remove(): void;
}

interface IosOliviaModule {
  oliviaBackgroundSupported?(): boolean;
  oliviaConfigureAudio?(speaker: boolean): boolean;
  startOlivia?(sessionId: string, state: IosState): string | null;
  updateOlivia?(state: IosState): Promise<boolean>;
  endOlivia?(state: IosState, dismissAfterSeconds: number): Promise<boolean>;
  oliviaAckControl?(id: string): void;
  addListener(event: string, listener: (payload: any) => void): Subscription;
}

interface AndroidOliviaModule {
  start(topic: string, startedAtMs: number, state: string, minutesLeft: number): boolean;
  isRunning(): boolean;
  update(topic: string, startedAtMs: number, state: string, minutesLeft: number): void;
  stop(): void;
  addListener(event: string, listener: (payload: any) => void): Subscription;
}

interface IosState {
  topic: string;
  startedAt: number;
  state: string;
  minutesLeft: number;
}

/** How long the final "Session ended" state stays on the Lock Screen. */
export const OLIVIA_ENDED_LINGER_SECONDS = 8;

function requireOptional<T>(name: string): T | null {
  try {
    // Lazy so importing this file never touches expo-modules-core.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { requireOptionalNativeModule } = require('expo-modules-core');
    return (requireOptionalNativeModule(name) as T | null) ?? null;
  } catch {
    return null;
  }
}

const toIosState = (info: OliviaActivityInfo): IosState => ({
  topic: info.topic,
  startedAt: Math.round(info.startedAtMs / 1000),
  state: info.state,
  minutesLeft: info.minutesLeft,
});

const isAction = (a: unknown): a is OliviaControlAction =>
  a === 'toggleMute' || a === 'mute' || a === 'unmute' || a === 'end';

function listen(
  mod: { addListener(event: string, listener: (payload: any) => void): Subscription },
  event: string,
  cb: (payload: any) => void
): () => void {
  try {
    const sub = mod.addListener(event, cb);
    return () => sub?.remove?.();
  } catch {
    return () => {};
  }
}

function iosBridge(): OliviaNativeBridge | null {
  const mod = requireOptional<IosOliviaModule>('LearnrithmLiveActivity');
  // Older binaries have the module but not the Olivia functions, or lack the
  // `audio` background mode: without both the app is suspended in the
  // background, so keep the old behaviour.
  if (!mod?.startOlivia || !mod.updateOlivia || !mod.endOlivia || !mod.oliviaBackgroundSupported) return null;
  try {
    if (!mod.oliviaBackgroundSupported()) return null;
  } catch {
    return null;
  }
  const start = (info: OliviaActivityInfo): boolean => {
    try {
      return Boolean(mod.startOlivia!(info.sessionId, toIosState(info)));
    } catch {
      return false;
    }
  };
  return {
    platform: 'ios',
    configureAudio: (speaker) => {
      try {
        return Boolean(mod.oliviaConfigureAudio?.(speaker));
      } catch {
        return false;
      }
    },
    // ActivityKit only starts an activity while the app is in the
    // foreground, so it starts when the session goes live. iOS shows it in
    // the Dynamic Island / on the Lock Screen once the student leaves.
    prepare: start,
    // Re-uses the running activity; null (Live Activities off) = no controls.
    present: start,
    update: (info) => {
      mod.updateOlivia!(toIosState(info)).catch(() => {});
    },
    // Stays up for the whole session (it cannot be restarted from the background).
    dismiss: () => {},
    stop: (info, visible) => {
      mod.endOlivia!(toIosState({ ...info, state: 'ended' }), visible ? OLIVIA_ENDED_LINGER_SECONDS : 0).catch(() => {});
    },
    onControl: (cb) =>
      listen(mod, 'onOliviaControl', (e) => {
        try {
          if (e?.id) mod.oliviaAckControl?.(String(e.id));
        } catch {}
        if (isAction(e?.action)) cb(e.action);
      }),
    onInterruption: (cb) =>
      listen(mod, 'onOliviaInterruption', (e) => {
        if (e?.type === 'began' || e?.type === 'ended') cb({ type: e.type, shouldResume: Boolean(e.shouldResume) });
      }),
  };
}

function androidBridge(): OliviaNativeBridge | null {
  const mod = requireOptional<AndroidOliviaModule>('LearnrithmOlivia');
  if (!mod?.start || !mod.isRunning || !mod.update || !mod.stop) return null;
  const args = (info: OliviaActivityInfo) =>
    [info.topic, info.startedAtMs, info.state === 'ended' ? 'paused' : info.state, info.minutesLeft] as const;
  return {
    platform: 'android',
    configureAudio: () => true,
    // The microphone service must start while the app is visible (Android 14+).
    prepare: (info) => {
      try {
        return Boolean(mod.start(...args(info)));
      } catch {
        return false;
      }
    },
    present: () => {
      try {
        return Boolean(mod.isRunning());
      } catch {
        return false;
      }
    },
    update: (info) => {
      try {
        mod.update(...args(info));
      } catch {}
    },
    // The service stays for the whole session; only the session end stops it.
    dismiss: () => {},
    stop: () => {
      try {
        mod.stop();
      } catch {}
    },
    onControl: (cb) => listen(mod, 'onOliviaControl', (e) => isAction(e?.action) && cb(e.action)),
    onInterruption: (cb) =>
      listen(mod, 'onOliviaInterruption', (e) => {
        if (e?.type === 'began' || e?.type === 'ended') cb({ type: e.type, shouldResume: Boolean(e.shouldResume) });
      }),
  };
}

export function getOliviaNative(): OliviaNativeBridge | null {
  if (Platform.OS === 'ios') return iosBridge();
  if (Platform.OS === 'android') return androidBridge();
  return null;
}
