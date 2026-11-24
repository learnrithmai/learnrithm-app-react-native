/**
 * When the conversation moves on, ChatAdBanner asks for a new ad context but
 * keeps the current ad on screen until it arrives — and keeps it if the
 * refresh fails. It used to blank the banner on every refresh.
 */
import React from 'react';
import { render, act } from '@testing-library/react-native';

const mockWebViewHtml: string[] = [];
jest.mock('react-native-webview', () => {
  const ReactLocal = require('react');
  const { View } = require('react-native');
  return {
    WebView: (props: { source?: { html?: string } }) => {
      mockWebViewHtml.push(props.source?.html ?? '');
      return ReactLocal.createElement(View, { testID: 'ad-webview' });
    },
  };
});
jest.mock('@/context/AuthContext', () => ({
  useAuth: () => ({ isPro: false }),
}));
jest.mock('@/services/remoteConfig', () => ({
  remoteConfig: { initialize: jest.fn().mockResolvedValue(undefined) },
  areAdsEnabled: () => true,
  areAndroidAdsEnabled: () => true,
}));
jest.mock('expo-router', () => ({ useRouter: () => ({ push: jest.fn() }) }));

const mockFetchAdIntent = jest.fn();
jest.mock('@/lib/api/adIntentService', () => ({
  fetchAdIntent: (...args: unknown[]) => mockFetchAdIntent(...args),
  adMessagesFingerprint: (messages: { content: string }[]) => messages.map((m) => m.content).join('|'),
}));

import ChatAdBanner from '@/components/ChatAdBanner';

const flush = () => act(async () => { await Promise.resolve(); await Promise.resolve(); });

describe('ChatAdBanner — refreshing the ad context', () => {
  beforeEach(() => {
    mockFetchAdIntent.mockReset();
    mockWebViewHtml.length = 0;
  });

  it('keeps the current ad while a new context resolves, and when the refresh fails', async () => {
    mockFetchAdIntent.mockResolvedValueOnce({ role: 'user', content: 'Can you explain mitosis?' });
    const first = [{ role: 'user' as const, content: 'what is mitosis' }];
    const view = render(<ChatAdBanner messages={first} />);
    await flush();
    expect(view.queryByTestId('ad-webview')).not.toBeNull();
    expect(mockWebViewHtml[mockWebViewHtml.length - 1]).toContain('Can you explain mitosis?');

    // Same number of turns, different content: must still be seen as a change.
    let resolveSecond: (v: unknown) => void = () => {};
    mockFetchAdIntent.mockReturnValueOnce(new Promise((r) => { resolveSecond = r; }));
    const second = [{ role: 'user' as const, content: 'now explain meiosis' }];
    view.rerender(<ChatAdBanner messages={second} />);
    await flush();
    expect(mockFetchAdIntent).toHaveBeenCalledTimes(2);
    // Still showing the first ad while the second context is on its way.
    expect(view.queryByTestId('ad-webview')).not.toBeNull();

    // The refresh fails (null): the first ad's context is kept.
    await act(async () => { resolveSecond(null); });
    await flush();
    expect(view.queryByTestId('ad-webview')).not.toBeNull();
    expect(mockWebViewHtml[mockWebViewHtml.length - 1]).toContain('Can you explain mitosis?');
  });
});
