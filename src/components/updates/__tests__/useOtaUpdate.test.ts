/**
 * createOtaController — the OTA wait-policy state machine (React-free).
 *
 * Contract locked by these tests (replaces the native fallbackToCacheTimeout
 * blocking window, which cannot show progress):
 *  - no update available        → phase 'none'
 *  - download completes         → reload fires, phase 'reloading'
 *  - still downloading at 15s   → keep waiting IF progress is actively moving
 *  - stalled (no movement) 15s  → proceed into the app (apply next launch)
 *  - hard cap 30s               → proceed unconditionally
 *  - reload failure             → proceed (never trap the user)
 *  - check failure (network)    → proceed silently
 *  - stop() freezes every later transition
 *
 * The controller takes injected timers/clock, so these tests are pure
 * fake-free unit tests — no React, no rendering-library cleanup involved.
 */
import { render } from '@testing-library/react-native';
import { createOtaController, BASE_WAIT_MS, HARD_CAP_MS, type OtaControllerDeps, type OtaPhase } from '@/components/updates/useOtaUpdate';

// File-level mock: the controller tests need NO expo-updates at all, and the
// render smoke test below must not drag the native runtime into jsdom.
jest.mock('expo-updates', () => ({
  useUpdates: () => ({ isDownloading: false, downloadProgress: undefined }),
  checkForUpdateAsync: async () => ({ isAvailable: false }),
  fetchUpdateAsync: async () => ({}),
  reloadAsync: async () => {},
}));

function makeDeps(overrides: Partial<OtaControllerDeps> = {}) {
  const phases: OtaPhase[] = [];
  const ratios: number[] = [];
  const timers = new Map<unknown, { fn: () => void; at: number; id: unknown }>();
  let now = 0;
  const deps: OtaControllerDeps = {
    checkForUpdate: async () => ({ isAvailable: false }),
    fetchUpdate: async () => ({}),
    reload: async () => ({}),
    onPhase: (p) => phases.push(p),
    onProgress: (r) => ratios.push(r),
    setTimer: (fn, ms) => {
      const t = { id: Symbol('timer'), fn, at: now + ms };
      timers.set(t.id, t);
      return t.id;
    },
    clearTimer: (id) => timers.delete(id),
    now: () => now,
    ...overrides,
  };
  /** Advance the fake clock, firing due timers (the base/cap deadlines). */
  const advance = async (ms: number) => {
    now += ms;
    for (const t of [...timers.values()]) {
      if (t.at <= now) {
        timers.delete(t.id);
        t.fn();
      }
    }
  };
  return { deps, phases, ratios, advance };
}

const AVAILABLE = { isAvailable: true, manifest: {} };

describe('createOtaController wait policy', () => {
  it('reports none when no update is available', async () => {
    const { deps, phases, advance } = makeDeps();
    const c = createOtaController(deps);
    c.start();
    await Promise.resolve();
    expect(phases).toContain('none');
    c.stop();
    await advance(BASE_WAIT_MS); // no timers pending → nothing fires
  });

  it('reloads as soon as the download completes inside the base window', async () => {
    let resolveFetch: () => void = () => {};
    const { deps, phases, advance } = makeDeps({
      checkForUpdate: async () => AVAILABLE,
      fetchUpdate: () => new Promise<void>((res) => { resolveFetch = res; }),
    });
    let reloaded = 0;
    const c = createOtaController({ ...deps, reload: async () => { reloaded++; } });
    c.start();
    await Promise.resolve();
    expect(phases).toEqual(['downloading']);

    await advance(3000);
    resolveFetch();
    await Promise.resolve();
    expect(phases).toEqual(['downloading', 'reloading']);
    expect(reloaded).toBe(1);
    c.stop();
  });

  it('keeps waiting past the base window while progress is actively moving', async () => {
    const { deps, phases, advance } = makeDeps({
      checkForUpdate: async () => AVAILABLE,
      fetchUpdate: () => new Promise(() => { /* in-flight past base */ }),
    });
    const c = createOtaController(deps);
    c.start();
    await Promise.resolve();

    // ratio moving right up to the base deadline
    await advance(BASE_WAIT_MS - 1000);
    c.reportProgress(0.6);
    await advance(1000); // base deadline fires: 1s since last movement < stall
    expect(phases).toEqual(['downloading']); // NOT stalled-out

    c.reportProgress(0.7);
    await advance(HARD_CAP_MS - BASE_WAIT_MS); // hard cap → unconditional
    expect(phases[phases.length - 1]).toBe('proceeded');
    c.stop();
  });

  it('proceeds at the base window when the download has stalled', async () => {
    const { deps, phases, advance } = makeDeps({
      checkForUpdate: async () => AVAILABLE,
      fetchUpdate: () => new Promise(() => { /* never */ }),
    });
    const c = createOtaController(deps);
    c.start();
    await Promise.resolve();

    // one early movement, then silence past the base deadline
    await advance(1000);
    c.reportProgress(0.1);
    await advance(BASE_WAIT_MS - 1000);
    expect(phases).toEqual(['downloading', 'proceeded']);
    c.stop();
  });

  it('proceeds at the hard cap even while progress is moving', async () => {
    const { deps, phases, advance } = makeDeps({
      checkForUpdate: async () => AVAILABLE,
      fetchUpdate: () => new Promise(() => { /* never */ }),
    });
    const c = createOtaController(deps);
    c.start();
    await Promise.resolve();

    await advance(25000);
    c.reportProgress(0.8); // fresh movement at t=25s
    await advance(5000); // t=30s hard cap
    expect(phases[phases.length - 1]).toBe('proceeded');
    c.stop();
  });

  it('proceeds instead of trapping the user when reload fails', async () => {
    const { deps, phases } = makeDeps({
      checkForUpdate: async () => AVAILABLE,
      reload: () => Promise.reject(new Error('reload failed')),
    });
    const c = createOtaController(deps);
    c.start();
    await Promise.resolve();
    await new Promise((r) => setTimeout(r, 0)); // rejection lands on a macrotask
    expect(phases).toEqual(['downloading', 'reloading', 'proceeded']);
    c.stop();
  });

  it('proceeds silently when the update check itself fails', async () => {
    const { deps, phases } = makeDeps({
      checkForUpdate: () => Promise.reject(new Error('offline')),
    });
    const c = createOtaController(deps);
    c.start();
    await Promise.resolve();
    expect(phases).toEqual(['none']);
    c.stop();
  });

  it('stop() prevents every later transition', async () => {
    let resolveFetch: () => void = () => {};
    const { deps, phases, advance } = makeDeps({
      checkForUpdate: async () => AVAILABLE,
      fetchUpdate: () => new Promise<void>((res) => { resolveFetch = res; }),
    });
    const c = createOtaController(deps);
    c.start();
    await Promise.resolve();
    c.stop();
    await advance(BASE_WAIT_MS);
    resolveFetch();
    await Promise.resolve();
    expect(phases).toEqual(['downloading']); // frozen at stop
  });
});

describe('React layer (real timers — RNTL fake-timer cleanup hangs this env)', () => {
  it('OtaUpdateGate renders children when the machine is dormant (__DEV__)', () => {
    // require-style render (createElement, no JSX): the global RN mock renders
    // Text as a string host element, so both JSX typing and RNTL text queries
    // are out — the tree string is the assertion surface (repro-proven).
    const React = require('react');
    const { OtaUpdateGate } = require('@/components/updates/useOtaUpdate');
    const { toJSON } = render(
      React.createElement(
        OtaUpdateGate,
        null,
        React.createElement('Text', null, 'CHILDREN OK'),
      ),
    );
    expect(JSON.stringify(toJSON())).toContain('CHILDREN OK');
  });
});
