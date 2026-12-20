/**
 * Firebase Remote Config per-network switches: feature_ads_hola and
 * feature_ads_koah turn either ad network off without a release.
 */
import React from 'react';
import { render } from '@testing-library/react-native';

let mockHola = true;
let mockKoah = true;

jest.mock('@/context/AuthContext', () => ({ useAuth: () => ({ isPro: false }) }));
jest.mock('@/services/remoteConfig', () => ({
  remoteConfig: { initialize: jest.fn().mockResolvedValue(undefined) },
  areAdsEnabled: () => true,
  areAndroidAdsEnabled: () => true,
  isHolaEnabled: () => mockHola,
  isKoahEnabled: () => mockKoah,
}));
jest.mock('@/lib/api/adIntentService', () => ({
  fetchAdIntent: jest.fn().mockResolvedValue(null),
  adMessagesFingerprint: () => 'test',
}));
jest.mock('react-native-webview', () => {
  const React = require('react');
  return { WebView: () => React.createElement('View', { testID: 'ad-webview' }) };
});
jest.mock('expo-router', () => ({ useRouter: () => ({ push: jest.fn() }) }));
jest.mock('@/lib/ads/koah', () => ({ koahClient: {} }));
jest.mock('@/components/KoahFallbackSlot', () => {
  const React = require('react');
  return { __esModule: true, default: () => React.createElement('View', { testID: 'koah-slot' }) };
});

import ChatAdBanner from '@/components/ChatAdBanner';

const MSGS = [{ role: 'user' as const, content: 'Learnrithm study app' }];

describe('ChatAdBanner — per-network Remote Config switches', () => {
  it('Hola off, Koah on: only the Koah slot renders (no Hola WebView)', () => {
    mockHola = false;
    mockKoah = true;
    const { queryByTestId } = render(<ChatAdBanner messages={MSGS} adaptive={false} />);
    expect(queryByTestId('ad-webview')).toBeNull();
    expect(queryByTestId('koah-slot')).toBeTruthy();
  });

  it('both off: nothing renders', () => {
    mockHola = false;
    mockKoah = false;
    const { toJSON } = render(<ChatAdBanner messages={MSGS} adaptive={false} />);
    expect(toJSON()).toBeNull();
  });

  it('Koah off: the Hola banner renders alone', () => {
    mockHola = true;
    mockKoah = false;
    const { queryByTestId } = render(<ChatAdBanner messages={MSGS} adaptive={false} />);
    expect(queryByTestId('ad-webview')).toBeTruthy();
    expect(queryByTestId('koah-slot')).toBeNull();
  });
});
