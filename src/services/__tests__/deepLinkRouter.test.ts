/**
 * Tests for the OneLink → in-app route bridge. The Jerry assignment emails
 * link to onelink.to/eja4uz?deep_link_value=learnrithm://assignments/<id> —
 * attribution worked but the payload was dropped: the appsflyer service's
 * deepLink/conversion listeners were never registered by anyone, so tapping
 * the link just opened the app at home.
 */

// Functional in-memory AsyncStorage (the global jest.setup mock is inert stubs)
const store = new Map<string, string>();
jest.mock('@react-native-async-storage/async-storage', () => {
  const impl = {
    getItem: jest.fn(async (k: string) => store.get(k) ?? null),
    setItem: jest.fn(async (k: string, v: string) => void store.set(k, v)),
    removeItem: jest.fn(async (k: string) => void store.delete(k)),
    clear: jest.fn(async () => void store.clear()),
  };
  return { ...impl, default: impl };
});

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), replace: jest.fn() },
}));

const mockPush = require('expo-router').router.push as jest.Mock;
const AsyncStorage = require('@react-native-async-storage/async-storage').default;

type Handler = (data: any) => void;

const appsflyer = require('../appsflyer').appsFlyerService;
let deepLinkHandler: Handler | null = null;
let conversionHandler: Handler | null = null;

jest.mock('../appsflyer', () => ({
  appsFlyerService: {
    onDeepLink: jest.fn((cb: Handler) => {
      deepLinkHandler = cb;
    }),
    onConversionData: jest.fn((cb: Handler) => {
      conversionHandler = cb;
    }),
  },
}));

describe('deepLinkRouter — payload parsing', () => {
  let mod: typeof import('../deepLinkRouter');

  beforeAll(() => {
    mod = require('../deepLinkRouter');
  });

  beforeEach(() => {
    jest.clearAllMocks();
    AsyncStorage.clear();
  });

  it('extracts deep_link_value from a UDL payload', () => {
    expect(mod.parseDeepLinkPayload({ deep_link_value: 'learnrithm://assignments/abc123' })).toBe(
      'learnrithm://assignments/abc123',
    );
  });

  it('falls back to af_dp when deep_link_value is absent', () => {
    expect(mod.parseDeepLinkPayload({ af_dp: 'learnrithm://assignments/xyz' })).toBe(
      'learnrithm://assignments/xyz',
    );
  });

  it('reads nested data objects and JSON strings', () => {
    expect(mod.parseDeepLinkPayload({ data: { deep_link_value: 'learnrithm://assignments/n1' } })).toBe(
      'learnrithm://assignments/n1',
    );
    expect(
      mod.parseDeepLinkPayload({ data: JSON.stringify({ deep_link_value: 'learnrithm://assignments/n2' }) }),
    ).toBe('learnrithm://assignments/n2');
  });

  it('returns null for garbage / unrelated payloads', () => {
    expect(mod.parseDeepLinkPayload({ foo: 'bar' })).toBeNull();
    expect(mod.parseDeepLinkPayload(null)).toBeNull();
    expect(mod.parseDeepLinkPayload({ deep_link_value: 42 })).toBeNull();
  });

  it('maps learnrithm:// URIs to in-app routes (keeping query strings)', () => {
    expect(mod.mapToRoute('learnrithm://assignments/abc')).toBe('/assignments/abc');
    expect(mod.mapToRoute('learnrithm://assignments/abc?from=email')).toBe('/assignments/abc?from=email');
    expect(mod.mapToRoute('learnrithm://courses')).toBe('/courses');
  });

  it('refuses foreign schemes and garbage routes', () => {
    expect(mod.mapToRoute('https://evil.example/assignments/x')).toBeNull();
    expect(mod.mapToRoute('not-a-uri')).toBeNull();
    expect(mod.mapToRoute('')).toBeNull();
  });
});

describe('deepLinkRouter — attachment + navigation', () => {
  let mod: typeof import('../deepLinkRouter');

  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();
    AsyncStorage.clear();
    deepLinkHandler = null;
    conversionHandler = null;
    jest.isolateModules(() => {
      mod = require('../deepLinkRouter');
    });
    mod.attachAppsFlyerDeepLinkRouting();
  });

  afterEach(() => {
    jest.useRealTimers();
    mod?.resetForTests();
  });

  it('registers both AppsFlyer listeners exactly once', () => {
    expect(appsflyer.onDeepLink).toHaveBeenCalledTimes(1);
    expect(appsflyer.onConversionData).toHaveBeenCalledTimes(1);
    mod.attachAppsFlyerDeepLinkRouting();
    expect(appsflyer.onDeepLink).toHaveBeenCalledTimes(1); // idempotent
  });

  it('navigates when authenticated (token present)', async () => {
    AsyncStorage.setItem('auth_access_token', 'tok');
    deepLinkHandler!({ deep_link_value: 'learnrithm://assignments/a1' });
    await jest.advanceTimersByTimeAsync(100);
    expect(mockPush).toHaveBeenCalledWith('/assignments/a1');
  });

  it('waits for auth, then navigates when the token lands', async () => {
    deepLinkHandler!({ deep_link_value: 'learnrithm://assignments/a2' });
    await jest.advanceTimersByTimeAsync(5000);
    expect(mockPush).not.toHaveBeenCalled(); // still signed out
    AsyncStorage.setItem('auth_access_token', 'tok');
    await jest.advanceTimersByTimeAsync(5000);
    expect(mockPush).toHaveBeenCalledWith('/assignments/a2');
  }, 20000);

  it('navigates deferred links only on first launch', async () => {
    AsyncStorage.setItem('auth_access_token', 'tok');
    conversionHandler!({ is_first_launch: true, data: { deep_link_value: 'learnrithm://assignments/def' } });
    await jest.advanceTimersByTimeAsync(100);
    expect(mockPush).toHaveBeenCalledWith('/assignments/def');

    mockPush.mockClear();
    conversionHandler!({ is_first_launch: false, data: { deep_link_value: 'learnrithm://assignments/nope' } });
    await jest.advanceTimersByTimeAsync(100);
    expect(mockPush).not.toHaveBeenCalled();
  });

  it('never navigates to the same target twice', async () => {
    AsyncStorage.setItem('auth_access_token', 'tok');
    deepLinkHandler!({ deep_link_value: 'learnrithm://assignments/dup' });
    conversionHandler!({ is_first_launch: true, data: { deep_link_value: 'learnrithm://assignments/dup' } });
    await jest.advanceTimersByTimeAsync(200);
    expect(mockPush).toHaveBeenCalledTimes(1);
  });

  it('ignores payloads without a mappable route', async () => {
    AsyncStorage.setItem('auth_access_token', 'tok');
    deepLinkHandler!({ deep_link_value: 'https://evil.example/x' });
    await jest.advanceTimersByTimeAsync(100);
    expect(mockPush).not.toHaveBeenCalled();
  });

  it('persists an unreachable target for the next launch, then resumes it', async () => {
    // Click arrives while signed out; sign-up takes longer than the poll window
    deepLinkHandler!({ deep_link_value: 'learnrithm://assignments/slow' });
    await jest.advanceTimersByTimeAsync(40000); // full poll window exhausted
    expect(mockPush).not.toHaveBeenCalled();
    expect(await AsyncStorage.getItem('pending_deep_link_route')).toBe('/assignments/slow');

    // NEXT LAUNCH: fresh module, no handlers fire — attach() resumes the saved route
    jest.isolateModules(() => {
      mod = require('../deepLinkRouter');
    });
    mod.resetForTests();
    mod.attachAppsFlyerDeepLinkRouting();
    await jest.advanceTimersByTimeAsync(40000); // still signed out → re-persists
    expect(mockPush).not.toHaveBeenCalled();

    // THIRD LAUNCH: this time the session exists when the app opens
    AsyncStorage.setItem('auth_access_token', 'tok');
    jest.isolateModules(() => {
      mod = require('../deepLinkRouter');
    });
    mod.resetForTests();
    mod.attachAppsFlyerDeepLinkRouting();
    await jest.advanceTimersByTimeAsync(5000);
    expect(mockPush).toHaveBeenCalledWith('/assignments/slow');
    expect(await AsyncStorage.getItem('pending_deep_link_route')).toBeNull();
  }, 60000);
});

// -------------------------------------------------------------------------
// holdPendingRoute — BUG-023. A cold universal-link / scheme open of
// learnrithm://assignments/<id> mounts the target screen DIRECTLY (it never
// passes through the AppsFlyer listeners), so a signed-out tapper needs a way
// to hand the route to this module: the screen persists it here, and the next
// attach() (post sign-in launch) resumes it exactly like a held OneLink.
// -------------------------------------------------------------------------

describe('deepLinkRouter — holdPendingRoute (BUG-023 handoff)', () => {
  const AsyncStorageMod = require('@react-native-async-storage/async-storage');

  beforeEach(async () => {
    store.clear();
    jest.clearAllMocks();
    jest.useFakeTimers(); // same timer mode as the attachment tests above
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('persists the route under the pending key', async () => {
    const mod = require('../deepLinkRouter');
    await mod.holdPendingRoute('/assignments/abc123');
    expect(AsyncStorageMod.default.setItem).toHaveBeenCalledWith(
      'pending_deep_link_route',
      '/assignments/abc123'
    );
    expect(await AsyncStorage.getItem('pending_deep_link_route')).toBe(
      '/assignments/abc123'
    );
  });

  it('trims the route and ignores blank values', async () => {
    const mod = require('../deepLinkRouter');
    await mod.holdPendingRoute('  /assignments/trim-me  ');
    expect(await AsyncStorage.getItem('pending_deep_link_route')).toBe(
      '/assignments/trim-me'
    );

    await mod.holdPendingRoute('   ');
    await mod.holdPendingRoute('');
    // Blank calls must not have overwritten the stored route.
    expect(await AsyncStorage.getItem('pending_deep_link_route')).toBe(
      '/assignments/trim-me'
    );
  });

  it('never throws when storage write fails', async () => {
    const mod = require('../deepLinkRouter');
    (AsyncStorageMod.default.setItem as jest.Mock).mockRejectedValueOnce(
      new Error('disk full')
    );
    await expect(mod.holdPendingRoute('/assignments/x')).resolves.toBeUndefined();
  });

  it('the held route is consumed by the next launch attach() once a session exists', async () => {
    const mod1 = require('../deepLinkRouter');
    await mod1.holdPendingRoute('/assignments/held-1');

    // NEXT LAUNCH: fresh module, session exists → attach resumes the hold.
    let mod: typeof import('../deepLinkRouter');
    jest.isolateModules(() => {
      mod = require('../deepLinkRouter');
    });
    mod!.resetForTests();
    AsyncStorage.setItem('auth_access_token', 'tok');
    mod!.attachAppsFlyerDeepLinkRouting();
    await jest.advanceTimersByTimeAsync(5000);
    expect(mockPush).toHaveBeenCalledWith('/assignments/held-1');
    expect(await AsyncStorage.getItem('pending_deep_link_route')).toBeNull();
  }, 30000);
});

describe('deepLinkRouter — community redeem links', () => {
  it('keeps the code instead of navigating', async () => {
    jest.resetModules();
    const stashRedeemCode = jest.fn().mockResolvedValue(true);
    const runAppClipHandoff = jest.fn().mockResolvedValue({ status: 'none' });
    jest.doMock('@/lib/appClip/handoff', () => ({ stashRedeemCode, runAppClipHandoff }));
    const listeners: Record<string, (d: unknown) => void> = {};
    jest.doMock('../appsflyer', () => ({
      appsFlyerService: {
        onDeepLink: (cb: (d: unknown) => void) => { listeners.deepLink = cb; },
        onConversionData: (cb: (d: unknown) => void) => { listeners.conversion = cb; },
      },
    }));
    const push = jest.fn();
    jest.doMock('expo-router', () => ({ router: { push } }));
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require('../deepLinkRouter');
    mod.attachAppsFlyerDeepLinkRouting();
    listeners.conversion({ is_first_launch: true, deep_link_value: 'learnrithm://redeem/UNILAG-2026' });
    await new Promise((r) => setTimeout(r, 0));
    expect(stashRedeemCode).toHaveBeenCalledWith('UNILAG-2026', 'deferred-link');
    expect(push).not.toHaveBeenCalled();
  });
});
