/**
 * useOtaUpdate — JS-driven OTA gate state machine.
 *
 * Contract locked by these tests (replaces the native fallbackToCacheTimeout
 * blocking window, which cannot show progress):
 *  - no update available        → children immediately (phase 'none')
 *  - download completes         → reloadAsync fires, phase 'reloading'
 *  - still downloading at 15s   → keep waiting IF progress is actively moving
 *  - stalled (no movement) 15s  → proceed into the app (apply next launch)
 *  - hard cap 30s               → proceed unconditionally
 *  - reload failure             → proceed (never trap the user)
 *  - check failure (network)    → proceed silently
 *
 * expo-updates is mocked at the SDK 57 API surface: check/fetch/reload fns +
 * the official useUpdates() hook (mutable mockUpdatesState drives progress).
 */
import React from 'react';
import { Text } from 'react-native';

// RNTL v13's auto-cleanup afterEach hangs under this file's fake-timer regime
// (its act() flush never settles). Disable it and unmount manually in our own
// afterEach, AFTER real timers are restored.
process.env.RNTL_NO_AUTO_CLEANUP = '1';
const { act, render } = require('@testing-library/react-native');

const checkForUpdateAsync = jest.fn();
const fetchUpdateAsync = jest.fn();
const reloadAsync = jest.fn();

// Name must start with "mock" for the jest.mock factory to close over it.
const mockUpdatesState = {
  isUpdateAvailable: false,
  isUpdatePending: false,
  isDownloading: false,
  downloadProgress: undefined as number | undefined,
};

jest.mock('expo-updates', () => ({
  __esModule: true,
  useUpdates: () => mockUpdatesState,
  checkForUpdateAsync: (...args: unknown[]) => checkForUpdateAsync(...args),
  fetchUpdateAsync: (...args: unknown[]) => fetchUpdateAsync(...args),
  reloadAsync: (...args: unknown[]) => reloadAsync(...args),
}));

jest.mock('@/styles/theme', () => ({
  Colors: {
    background: { primary: '#fff' },
    text: { primary: '#000', secondary: '#444' },
    ui: { divider: '#ddd' },
    primary: '#2065d1',
  },
  Spacing: { xs: 4, sm: 8, md: 16, lg: 24 },
}));

import { useOtaUpdate, OtaUpdateGate } from '@/components/updates/useOtaUpdate';

const AVAILABLE = { isAvailable: true, manifest: {} };

// renderHook proved to hang RNTL v13's cleanup under fake timers — consume the
// hook through a harness rendered with plain `render` instead (the pattern the
// ChatAdBanner tests already use in this repo).
let state: ReturnType<typeof useOtaUpdate> | undefined;
function Harness() {
  state = useOtaUpdate();
  return null;
}
const renderOta = () => {
  const api = render(<Harness />);
  renderOtaMounted.push(api);
  return api;
};

/** Report download movement to the state machine (fresh ratio = bytes flowing). */
const setProgress = (ratio: number, downloading = true) => {
  mockUpdatesState.isDownloading = downloading;
  mockUpdatesState.downloadProgress = ratio;
};

/** Flush pending promises (check/fetch resolution) without advancing time. */
const flushPromises = () => act(async () => { await Promise.resolve(); });

beforeEach(() => {
  jest.useFakeTimers();
  reloadAsync.mockResolvedValue(undefined);
  fetchUpdateAsync.mockResolvedValue({});
  mockUpdatesState.isUpdateAvailable = false;
  mockUpdatesState.isUpdatePending = false;
  mockUpdatesState.isDownloading = false;
  mockUpdatesState.downloadProgress = undefined;
});
afterEach(() => {
  const mounted = renderOtaMounted.pop();
  jest.clearAllTimers();
  jest.useRealTimers();
  mounted?.unmount();
  jest.clearAllMocks();
});

// Track live renders so afterEach can unmount them manually.
const renderOtaMounted: Array<{ unmount: () => void }> = [];

describe('useOtaUpdate state machine', () => {
  it('proceeds immediately when no update is available', async () => {
    checkForUpdateAsync.mockResolvedValue({ isAvailable: false });
    renderOta();
    await flushPromises();
    expect(state!.phase).toBe('none');
    expect(reloadAsync).not.toHaveBeenCalled();
  });

  it('reloads as soon as the download completes inside the base window', async () => {
    checkForUpdateAsync.mockResolvedValue(AVAILABLE);
    fetchUpdateAsync.mockImplementation(
      () => new Promise((res) => setTimeout(res, 3000)),
    );
    renderOta();
    await flushPromises();
    expect(state!.phase).toBe('downloading');

    act(() => { jest.advanceTimersByTime(3000); });
    await flushPromises();
    setProgress(1, false); // download done — machine reports full ratio

    expect(state!.phase).toBe('reloading');
    expect(reloadAsync).toHaveBeenCalledTimes(1);
  });

  it('keeps waiting past the base window while progress is actively moving', async () => {
    checkForUpdateAsync.mockResolvedValue(AVAILABLE);
    fetchUpdateAsync.mockImplementation(
      () => new Promise((res) => setTimeout(res, 20000)),
    );
    renderOta();
    await flushPromises();

    // ratio moving right up to the base deadline
    act(() => { jest.advanceTimersByTime(14000); });
    setProgress(0.6);
    await flushPromises();
    act(() => { jest.advanceTimersByTime(1000); }); // t=15s
    await flushPromises();
    expect(state!.phase).toBe('downloading'); // NOT stalled-out

    // still moving at the deadline but completing at 20s
    act(() => { jest.advanceTimersByTime(5000); }); // t=20s
    await flushPromises();
    expect(state!.phase).toBe('reloading');
    expect(reloadAsync).toHaveBeenCalledTimes(1);
  });

  it('proceeds at the base window when the download has stalled', async () => {
    checkForUpdateAsync.mockResolvedValue(AVAILABLE);
    fetchUpdateAsync.mockImplementation(() => new Promise(() => { /* never */ }));
    renderOta();
    await flushPromises();

    // one early movement, then silence for >5s before the base deadline
    act(() => { jest.advanceTimersByTime(1000); });
    setProgress(0.1);
    await flushPromises();
    act(() => { jest.advanceTimersByTime(14000); }); // t=15s, nothing since t=1s
    await flushPromises();

    expect(state!.phase).toBe('proceeded');
    expect(reloadAsync).not.toHaveBeenCalled();
  });

  it('proceeds at the hard cap even while progress is moving', async () => {
    checkForUpdateAsync.mockResolvedValue(AVAILABLE);
    fetchUpdateAsync.mockImplementation(() => new Promise(() => { /* never */ }));
    renderOta();
    await flushPromises();

    act(() => { jest.advanceTimersByTime(25000); });
    setProgress(0.8); // fresh movement at t=25s
    await flushPromises();
    act(() => { jest.advanceTimersByTime(5000); }); // t=30s hard cap
    await flushPromises();

    expect(state!.phase).toBe('proceeded');
  });

  it('proceeds instead of trapping the user when reloadAsync fails', async () => {
    checkForUpdateAsync.mockResolvedValue(AVAILABLE);
    reloadAsync.mockRejectedValue(new Error('reload failed'));
    renderOta();
    await flushPromises();

    expect(state!.phase).toBe('proceeded');
  });

  it('proceeds silently when the update check itself fails', async () => {
    checkForUpdateAsync.mockRejectedValue(new Error('offline'));
    renderOta();
    await flushPromises();
    expect(state!.phase).toBe('none');
  });
});

describe('OtaUpdateGate rendering', () => {
  it('shows children while checking and once proceeded; the progress screen while downloading', async () => {
    checkForUpdateAsync.mockResolvedValue(AVAILABLE);
    fetchUpdateAsync.mockImplementation(() => new Promise(() => { /* never */ }));

    const { getByText, queryByText } = render(
      <OtaUpdateGate>
        <Text>APP CONTENT</Text>
      </OtaUpdateGate>,
    );
    renderOtaMounted.push({ unmount: () => {} });
    await flushPromises();

    // downloading → progress screen replaces app content
    expect(getByText(/Getting the latest/i)).toBeTruthy();
    expect(queryByText('APP CONTENT')).toBeNull();

    // stall past the base window → app content returns
    act(() => { jest.advanceTimersByTime(15000); });
    await flushPromises();
    expect(getByText('APP CONTENT')).toBeTruthy();
  });
});
