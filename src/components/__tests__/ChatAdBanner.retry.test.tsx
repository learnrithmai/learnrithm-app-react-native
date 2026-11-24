/**
 * ChatAdBanner — ad failure/retry state machine.
 *
 * The Hola placement runs in a WebView, so "the ad failed to load" here is the
 * WebView's own load-failure surface (onError) plus the no-fill grace timer —
 * this app has no AdMob/AdEventType chain (there is no expo-ads-admob
 * dependency; `react-native-webview` is the ads module being mocked below).
 *
 * Contract locked by these tests:
 *  - a WebView load error remounts the page (fresh page = fresh auction)
 *  - no fill within the grace window also retries before giving up
 *  - retries are bounded (MAX_LOAD_RETRIES) — after the last one the slot
 *    collapses to minVisibleHeight and no further WebView mounts happen
 *  - a creative that already rendered (sawFill) is never restarted
 */
import React from 'react';
import { render, act } from '@testing-library/react-native';

// Captures each WebView MOUNT's props (not re-renders); the name must start
// with "mock" so the jest.mock factory is allowed to close over it.
const mockWebViewMounts: Array<Record<string, any>> = [];

jest.mock('react-native-webview', () => {
  const React = require('react');
  const MockWebView = (props: Record<string, any>) => {
    const firstRender = React.useRef(true);
    if (firstRender.current) {
      firstRender.current = false;
      mockWebViewMounts.push(props);
    }
    return React.createElement('View', { testID: props.testID });
  };
  return { WebView: MockWebView };
});

jest.mock('@/context/AuthContext', () => ({
  useAuth: () => ({ isPro: false }),
}));

jest.mock('@/services/remoteConfig', () => ({
  remoteConfig: { initialize: jest.fn().mockResolvedValue(undefined) },
  areAdsEnabled: () => true,
  areAndroidAdsEnabled: () => true,
}));

jest.mock('@/lib/api/adIntentService', () => ({
  fetchAdIntent: jest.fn().mockResolvedValue(null),
  adMessagesFingerprint: () => 'test',
}));

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn() }),
}));

import ChatAdBanner from '@/components/ChatAdBanner';

const MSGS = [{ role: 'user' as const, content: 'Learnrithm study app' }];

/** Latest mounted WebView's testID ('ad-webview' or 'ad-webview-retry-N'). */
const currentTestId = () =>
  mockWebViewMounts[mockWebViewMounts.length - 1].testID as string;

/** Flatten a (possibly array) RN style into one object; null/undefined safe. */
const flattenStyle = (style: any): Record<string, any> =>
  Array.isArray(style)
    ? Object.assign({}, ...style.map((s) => flattenStyle(s)).filter(Boolean))
    : (style ?? {});

/** Depth-first search of the render tree for the node with the given testID. */
const findByTestId = (node: any, id: string): any => {
  if (!node) return null;
  if (node.props?.testID === id) return node;
  for (const child of node.children ?? []) {
    const hit = findByTestId(child, id);
    if (hit) return hit;
  }
  return null;
};

/** Fixed-height wrapper View that hosts the WebView (its parent in the tree). */
const wrapperOf = (tree: any) => {
  const target = findByTestId(tree, currentTestId());
  return (tree.children as any[]).find((c) =>
    JSON.stringify(c).includes(target?.props?.testID),
  );
};

const fireLoadError = () =>
  act(() => {
    mockWebViewMounts[mockWebViewMounts.length - 1].onError({
      nativeEvent: { description: 'net::ERR_FAILED' },
    });
  });

/** One no-fill grace window (component constant is 6s). */
const expireGraceWindow = () => act(() => jest.advanceTimersByTime(6_000));

describe('ChatAdBanner — intent gating (conversation-less surfaces)', () => {
  it('never calls /ads/intent when no real chatId exists (dock screens)', async () => {
    const { fetchAdIntent } = require('@/lib/api/adIntentService');
    render(<ChatAdBanner messages={MSGS} adaptive />);
    await act(async () => { await Promise.resolve(); });
    expect(fetchAdIntent).not.toHaveBeenCalled();
  });

  it('calls /ads/intent when a real chatId exists (AI-helper)', async () => {
    const { fetchAdIntent } = require('@/lib/api/adIntentService');
    render(<ChatAdBanner messages={MSGS} adaptive chatId="chat-real-1" />);
    await act(async () => { await Promise.resolve(); });
    expect(fetchAdIntent).toHaveBeenCalled();
  });
});

describe('ChatAdBanner — ad failure/retry state machine', () => {
  beforeEach(() => {
    mockWebViewMounts.length = 0;
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.clearAllTimers();
    jest.useRealTimers();
  });

  it('retries (remounts the WebView) when the ad page fails to load', () => {
    const { queryByTestId } = render(<ChatAdBanner messages={MSGS} adaptive={false} />);

    expect(queryByTestId('ad-webview')).toBeTruthy();
    expect(mockWebViewMounts).toHaveLength(1);

    fireLoadError();

    // The WebView was remounted with a fresh page/auction.
    expect(queryByTestId('ad-webview-retry-1')).toBeTruthy();
    expect(mockWebViewMounts).toHaveLength(2);
  });

  it('caps retries at MAX_LOAD_RETRIES and stops mounting new WebViews', () => {
    const { queryByTestId } = render(<ChatAdBanner messages={MSGS} adaptive={false} />);

    // First failure -> retry 1, second -> retry 2 (the cap), third is a no-op.
    fireLoadError();
    expect(queryByTestId('ad-webview-retry-1')).toBeTruthy();
    fireLoadError();
    expect(queryByTestId('ad-webview-retry-2')).toBeTruthy();
    fireLoadError();

    expect(queryByTestId('ad-webview-retry-3')).toBeNull();
    expect(queryByTestId('ad-webview-retry-2')).toBeTruthy();
    // 1 initial mount + 2 retries — the third error must not remount anything.
    expect(mockWebViewMounts).toHaveLength(3);
  });

  it('collapses the slot once the final no-fill grace window expires', () => {
    const { queryByTestId, toJSON } = render(
      <ChatAdBanner messages={MSGS} adaptive={false} minVisibleHeight={0} />,
    );

    // No creative ever reports a height: each grace window consumes one attempt.
    expireGraceWindow();
    expect(currentTestId()).toBe('ad-webview-retry-1');
    expireGraceWindow();
    expect(currentTestId()).toBe('ad-webview-retry-2');
    expireGraceWindow();

    // Retries exhausted -> the dead slot collapses (height 0, no fresh mounts).
    expect(queryByTestId('ad-webview-retry-3')).toBeNull();
    const wrapper = wrapperOf(toJSON());
    expect(flattenStyle(wrapper.props.style).height).toBe(0);
    expect(mockWebViewMounts).toHaveLength(3);
  });

  it('does not restart the auction once a creative has rendered', () => {
    render(<ChatAdBanner messages={MSGS} adaptive={false} />);

    // A creative reports a real height (>= MIN_CREATIVE_HEIGHT) -> sawFill.
    act(() => {
      mockWebViewMounts[0].onMessage({
        nativeEvent: { data: JSON.stringify({ type: 'tpc_size', height: 250 }) },
      });
    });

    fireLoadError();

    // sawFill set -> the late error must not remount/re-bid over live inventory.
    expect(mockWebViewMounts).toHaveLength(1);
    expect(currentTestId()).toBe('ad-webview');
  });

  it('clamps a reported creative height to maxAdHeight', () => {
    const { toJSON } = render(
      <ChatAdBanner messages={MSGS} adaptive={false} maxAdHeight={150} />,
    );

    // A taller-than-cap creative reports 300 — the dock asked for ≤150 so the
    // bracketed wizard screen keeps its CTA visible (auth layout squeeze fix).
    act(() => {
      mockWebViewMounts[0].onMessage({
        nativeEvent: { data: JSON.stringify({ type: 'tpc_size', height: 300 }) },
      });
    });

    const wrapper = wrapperOf(toJSON());
    expect(flattenStyle(wrapper.props.style).height).toBe(150);
  });

  it('ignores maxAdHeight when the report is below it (no inflation, no fight with MIN_CREATIVE_HEIGHT)', () => {
    const { toJSON } = render(
      <ChatAdBanner messages={MSGS} adaptive={false} maxAdHeight={150} />,
    );

    act(() => {
      mockWebViewMounts[0].onMessage({
        nativeEvent: { data: JSON.stringify({ type: 'tpc_size', height: 120 }) },
      });
    });

    const wrapper = wrapperOf(toJSON());
    expect(flattenStyle(wrapper.props.style).height).toBe(120);
  });
});
