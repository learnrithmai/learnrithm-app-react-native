/**
 * Pro-subscriber ad gate: a user with isPro=true must never mount the ad
 * WebView (no auction fired at all), while a free user still gets one when
 * the Remote Config switches allow it.
 */
import React from 'react';
import { render } from '@testing-library/react-native';

let mockIsPro = false;

jest.mock('@/context/AuthContext', () => ({
  useAuth: () => ({ isPro: mockIsPro }),
}));

jest.mock('@/services/remoteConfig', () => ({
  remoteConfig: { initialize: jest.fn().mockResolvedValue(undefined) },
  areAdsEnabled: () => true,
  areAndroidAdsEnabled: () => true,
}));

// Mocked out: its import chain (api client → performanceMonitoring) breaks
// under the jest TS transform and the real fetch must never run in tests.
jest.mock('@/lib/api/adIntentService', () => ({
  fetchAdIntent: jest.fn().mockResolvedValue(null),
  adMessagesFingerprint: () => 'test',
}));

jest.mock('react-native-webview', () => {
  const React = require('react');
  return {
    WebView: () => React.createElement('View', { testID: 'ad-webview' }),
  };
});

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn() }),
}));

import ChatAdBanner from '@/components/ChatAdBanner';

const MSGS = [{ role: 'user' as const, content: 'Learnrithm study app' }];

describe('ChatAdBanner — Pro subscriber ad gate', () => {
  it('renders NOTHING for a Pro subscriber (no WebView mounts, no auction)', () => {
    mockIsPro = true;
    const { queryByTestId, toJSON } = render(
      <ChatAdBanner messages={MSGS} adaptive={false} />,
    );
    // The component returns null outright when isPro — empty tree, no WebView.
    expect(queryByTestId('ad-webview')).toBeNull();
    expect(toJSON()).toBeNull();
  });

  it('renders the ad WebView for a free user when ads are enabled', () => {
    mockIsPro = false;
    const { queryByTestId, toJSON } = render(
      <ChatAdBanner messages={MSGS} adaptive={false} />,
    );
    expect(toJSON()).not.toBeNull();
    expect(queryByTestId('ad-webview')).toBeTruthy();
  });

  it('shows the "Upgrade to Pro — see zero ads" strip for free users', () => {
    mockIsPro = false;
    const { queryByTestId } = render(
      <ChatAdBanner messages={MSGS} adaptive={false} />,
    );
    expect(queryByTestId('ad-upgrade-strip')).toBeTruthy();
  });

  it('hides the upgrade strip when showUpgradeNudge is off (top dock)', () => {
    mockIsPro = false;
    const { queryByTestId, queryByTestId: q } = render(
      <ChatAdBanner messages={MSGS} adaptive={false} showUpgradeNudge={false} />,
    );
    expect(q('ad-upgrade-strip')).toBeNull();
    expect(queryByTestId('ad-webview')).toBeTruthy();
  });
});
