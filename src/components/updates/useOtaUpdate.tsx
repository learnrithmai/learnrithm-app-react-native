/**
 * OtaUpdate controller + React gate — JS-driven OTA update screen.
 *
 * Replaces the native fallbackToCacheTimeout blocking window, which held the
 * launch on a STATIC splash where no progress could be shown. Now: the app
 * starts on the current bundle, and when a newer EAS Update exists the gate
 * swaps in a live progress screen (real download ratio from useUpdates())
 * and reloads the moment the download lands.
 *
 * Wait policy (user-facing promise: never trap the user):
 *  - reload as soon as the download completes — even well past the base window
 *  - base window 15s: if the download has STALLED (≥5s without movement),
 *    proceed into the app; the update applies on next launch
 *  - hard cap 30s: proceed unconditionally, even mid-download
 *  - any failure (check, fetch, reload) → proceed silently
 *
 * The wait policy lives in createOtaController — a React-free, fully unit-
 * testable state machine (see __tests__/useOtaUpdate.test.tsx). The React
 * layer below is a thin adapter: useOtaUpdate drives the controller with the
 * real expo-updates APIs, and OtaUpdateGate renders the progress screen.
 *
 * Skipped in __DEV__ and on web. The gate mounts once at the root layout.
 *
 * NOTE (fingerprint): flipping app.json's fallbackToCacheTimeout to 0 so this
 * screen fully owns the wait is NATIVE config — it takes effect on the next
 * store build (v1.0.7+), not via OTA. Current binaries still block up to 5s
 * natively before JS (and this screen) can run.
 */
import React, { useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import * as Updates from 'expo-updates';
import { Colors, Spacing } from '@/styles/theme';

export const BASE_WAIT_MS = 15_000;
export const HARD_CAP_MS = 30_000;
/** No byte movement for this long ⇒ the download is stalled (dead network). */
const STALL_MS = 5_000;

// ── Pure controller (no React — unit-tested directly) ──────────────────────
export type OtaPhase = 'checking' | 'downloading' | 'reloading' | 'proceeded' | 'none';

export interface OtaControllerDeps {
  checkForUpdate: () => Promise<{ isAvailable?: boolean } | null>;
  fetchUpdate: () => Promise<unknown>;
  reload: () => Promise<unknown>;
  /** report phase transitions (excluding 'none' pre-check silence) */
  onPhase: (phase: OtaPhase) => void;
  onProgress?: (ratio: number) => void;
  setTimer: (fn: () => void, ms: number) => unknown;
  clearTimer: (t: unknown) => void;
  now: () => number;
}

export interface OtaController {
  start: () => void;
  stop: () => void;
  /** feed the machine's download ratio (drives the stall detector) */
  reportProgress: (ratio: number) => void;
}

export function createOtaController(deps: OtaControllerDeps): OtaController {
  let cancelled = false;
  let proceeding = false;
  let baseTimer: unknown;
  let capTimer: unknown;
  let lastProgressAt = 0;

  const proceed = () => {
    if (!proceeding && !cancelled) {
      proceeding = true;
      deps.onPhase('proceeded');
    }
  };

  return {
    start() {
      lastProgressAt = deps.now();
      // Base deadline: bail only if the download has stalled; an active
      // download keeps the gate up until it completes or the hard cap.
      baseTimer = deps.setTimer(() => {
        if (deps.now() - lastProgressAt >= STALL_MS) proceed();
      }, BASE_WAIT_MS);
      capTimer = deps.setTimer(proceed, HARD_CAP_MS);

      void (async () => {
        try {
          const check = await deps.checkForUpdate();
          if (cancelled) return;
          if (!check?.isAvailable) {
            deps.onPhase('none');
            deps.clearTimer(baseTimer);
            deps.clearTimer(capTimer);
            return;
          }
          deps.onPhase('downloading');
          lastProgressAt = deps.now();
          await deps.fetchUpdate();
          if (cancelled) return;
          deps.onPhase('reloading');
          try {
            await deps.reload();
          } catch {
            proceed(); // reload failed — don't trap the user behind the screen
          }
        } catch {
          // check/fetch failed (offline, server hiccup) — proceed silently;
          // expo-updates retries the check on the next launch.
          if (!cancelled) {
            deps.onPhase('none');
            deps.clearTimer(baseTimer);
            deps.clearTimer(capTimer);
          }
        }
      })();
    },
    stop() {
      cancelled = true;
      deps.clearTimer(baseTimer);
      deps.clearTimer(capTimer);
    },
    reportProgress(ratio: number) {
      lastProgressAt = deps.now();
      deps.onProgress?.(ratio);
    },
  };
}

const isDev = typeof __DEV__ !== 'undefined' && __DEV__;

// ── React adapter ───────────────────────────────────────────────────────────
export function useOtaUpdate(): { phase: OtaPhase; ratio: number } {
  const [phase, setPhase] = useState<OtaPhase>('checking');
  const [ratio, setRatio] = useState(0);
  // The official hook subscribes to the native state machine; our explicit
  // check+fetch calls below drive it, and downloadProgress mirrors reality.
  const { isDownloading, downloadProgress } = Updates.useUpdates();
  const controllerRef = useRef<OtaController | null>(null);

  // Feed the controller whenever the machine reports fresh progress.
  useEffect(() => {
    if (isDownloading && typeof downloadProgress === 'number') {
      controllerRef.current?.reportProgress(downloadProgress);
      setRatio(downloadProgress);
    }
  }, [isDownloading, downloadProgress]);

  useEffect(() => {
    if (isDev || Platform.OS === 'web') {
      setPhase('none');
      return;
    }
    const controller = createOtaController({
      checkForUpdate: Updates.checkForUpdateAsync as never,
      fetchUpdate: Updates.fetchUpdateAsync as never,
      reload: Updates.reloadAsync as never,
      onPhase: setPhase,
      setTimer: (fn, ms) => setTimeout(fn, ms),
      clearTimer: (t) => clearTimeout(t as never),
      now: () => Date.now(),
    });
    controllerRef.current = controller;
    controller.start();
    return () => {
      controllerRef.current = null;
      controller.stop();
    };
  }, []);

  return { phase, ratio };
}

/** Root-layout gate: swaps app content for the progress screen while an
 *  update is downloading/reloading; children render untouched otherwise. */
export function OtaUpdateGate({ children }: { children: React.ReactNode }) {
  const { phase, ratio } = useOtaUpdate();
  if (phase === 'downloading' || phase === 'reloading') {
    return <UpdateProgressScreen ratio={ratio} reloading={phase === 'reloading'} />;
  }
  // 'checking' is sub-second — render children rather than flicker a screen.
  return <>{children}</>;
}

function UpdateProgressScreen({ ratio, reloading }: { ratio: number; reloading: boolean }) {
  const pct = Math.min(100, Math.round(ratio * 100));

  return (
    <View style={styles.screen}>
      <Text style={styles.title}>
        {reloading ? 'Restarting with your update…' : 'Getting the latest experience…'}
      </Text>
      <View style={styles.barTrack}>
        <View style={[styles.barFill, { width: `${pct}%` }]} />
      </View>
      <Text style={styles.meta}>
        {reloading ? 'Almost done' : pct > 0 ? `${pct}%` : 'Preparing…'}
      </Text>
      <Text style={styles.note}>Your learning progress is always safe.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.background.primary,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.lg,
  },
  title: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.text.primary,
    marginBottom: Spacing.md,
    textAlign: 'center',
  },
  barTrack: {
    width: '78%',
    height: 8,
    borderRadius: 1000,
    backgroundColor: Colors.ui.divider,
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    borderRadius: 1000,
    backgroundColor: Colors.primary,
  },
  meta: {
    marginTop: Spacing.sm,
    fontSize: 12,
    color: Colors.text.secondary,
  },
  note: {
    marginTop: Spacing.lg,
    fontSize: 12,
    color: Colors.text.secondary,
    opacity: 0.7,
    textAlign: 'center',
  },
});
