/**
 * Hola + Koah pair: both networks get a slot; when one has no ad, the other
 * takes its cell; when Koah has nothing, a second Hola auction runs; Pro
 * users get neither.
 */
import React from 'react';
import { act, render } from '@testing-library/react-native';

let mockIsPro = false;
jest.mock('@/context/AuthContext', () => ({ useAuth: () => ({ isPro: mockIsPro, user: null }) }));
jest.mock('@/services/remoteConfig', () => ({
  remoteConfig: { initialize: jest.fn().mockResolvedValue(undefined) },
  areAdsEnabled: () => true,
  areAndroidAdsEnabled: () => true,
}));
jest.mock('@/lib/api/adIntentService', () => ({
  fetchAdIntent: jest.fn().mockResolvedValue(null),
  adMessagesFingerprint: () => 'test',
}));
jest.mock('@/lib/ads/adsConsent', () => ({ useAdsConsent: () => null }));
jest.mock('react-native-webview', () => {
  const React = require('react');
  return { WebView: () => React.createElement('View', { testID: 'ad-webview' }) };
});
jest.mock('expo-router', () => ({ useRouter: () => ({ push: jest.fn() }) }));
jest.mock('@/lib/ads/koah', () => ({ koahClient: {} }));

// Koah stand-in that reports whatever the test decides.
const koahEvents: ((e: { kind: string }) => void)[] = [];
jest.mock('koah-react-native', () => {
  const React = require('react');
  const actual = jest.requireActual('../../../__mocks__/koah-react-native.js');
  return {
    ...actual,
    KoahTextAdComponent: ({ onEvent, cacheKey }: { onEvent: (e: { kind: string }) => void; cacheKey: string }) => {
      koahEvents.push(onEvent);
      return React.createElement('View', { testID: `koah-${cacheKey.endsWith('-b') ? 'b' : 'a'}` });
    },
  };
});

import ChatAdBanner from '@/components/ChatAdBanner';

const MSGS = [{ role: 'user' as const, content: 'How do enzymes work?' }];

beforeEach(() => {
  koahEvents.length = 0;
  mockIsPro = false;
});

describe('ChatAdBanner pair (Hola + Koah)', () => {
  it('shows one Hola slot and one Koah slot', () => {
    const r = render(<ChatAdBanner messages={MSGS} compact />);
    expect(r.getByTestId('ad-pair')).toBeTruthy();
    expect(r.getAllByTestId('ad-webview')).toHaveLength(1);
    expect(r.getByTestId('koah-a')).toBeTruthy();
  });

  it('Koah takes the Hola cell when Hola comes back empty', () => {
    jest.useFakeTimers();
    const r = render(<ChatAdBanner messages={MSGS} compact />);
    act(() => {
      jest.advanceTimersByTime(7000); // Hola grace window, no fill, no retries
    });
    expect(r.queryByTestId('ad-webview')).toBeNull();
    expect(r.getByTestId('koah-a')).toBeTruthy();
    expect(r.getByTestId('koah-b')).toBeTruthy();
    r.unmount();
    jest.clearAllTimers();
    jest.useRealTimers();
  });

  it('a second Hola auction takes the Koah cell when Koah has no ad', () => {
    const r = render(<ChatAdBanner messages={MSGS} compact />);
    act(() => koahEvents[0]({ kind: 'noAdFill' }));
    expect(r.queryByTestId('koah-a')).toBeNull();
    expect(r.getAllByTestId('ad-webview')).toHaveLength(2);
  });

  it('an all-empty spot bids again after 30s, at most twice', () => {
    jest.useFakeTimers();
    const r = render(<ChatAdBanner messages={MSGS} compact />);
    const koahNoFill = () => act(() => koahEvents[koahEvents.length - 1]({ kind: 'noAdFill' }));
    for (let round = 0; round < 3; round++) {
      koahNoFill(); // Koah empty -> second Hola auction in its cell
      act(() => {
        jest.advanceTimersByTime(7000); // both Hola auctions come back empty
      });
      expect(r.queryByTestId('ad-webview')).toBeNull();
      act(() => {
        jest.advanceTimersByTime(30000);
      });
      // Rounds 0 and 1 start a fresh pair; after the second retry nothing more.
      if (round < 2) expect(r.getAllByTestId('ad-webview')).toHaveLength(1);
      else expect(r.queryByTestId('ad-webview')).toBeNull();
    }
    r.unmount();
    jest.clearAllTimers();
    jest.useRealTimers();
  });

  it('pair={false} is the single Hola banner', () => {
    const r = render(<ChatAdBanner messages={MSGS} compact pair={false} />);
    expect(r.queryByTestId('ad-pair')).toBeNull();
    expect(r.getAllByTestId('ad-webview')).toHaveLength(1);
  });

  it('Pro users get no ads at all', () => {
    mockIsPro = true;
    const r = render(<ChatAdBanner messages={MSGS} compact />);
    expect(r.toJSON()).toBeNull();
  });
});
