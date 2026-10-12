/**
 * Zoho SalesIQ integration tests (BUG-001 / BUG-009 quick wins).
 *
 * Verifies the init config that shapes the support widget:
 *   - SDK launcher hidden (our custom pill in ZohoChatBubble is the launcher)
 *   - the SDK chat window titled "Customer Support" (BUG-009 kill shot)
 *   - iOS theme color, platform key selection, idempotent init
 *   - SUPPORT_WIDGET config shape (label + a11y strings used by the pill)
 *   - guards: null module (web / SDK missing) never throws to callers
 *
 * Usage: npm run test -- zohoSalesIQ.test.ts
 */

// Platform + SDK availability are switchable per test (factories re-run after
// jest.resetModules(); both flags are read inside the mock factories).
let mockPlatformOS = 'ios';
let mockSdkUnavailable = false;

jest.mock('react-native', () => ({
  Platform: {
    OS: mockPlatformOS,
    select: (obj: Record<string, unknown>) => obj[mockPlatformOS] ?? obj.default,
  },
  StyleSheet: {
    create: (s: unknown) => s,
    hairlineWidth: 1,
    flatten: (s: unknown) => s,
    compose: (...styles: unknown[]) => styles.flat(),
  },
}));

jest.mock('@react-native-zohosalesiq/mobilisten', () => {
  if (mockSdkUnavailable) {
    // Simulates Expo Go / a dev-client build predating the native dependency:
    // the runtime require inside the service throws.
    throw new Error('not linked (Expo Go / old dev client)');
  }
  return {
    ZohoSalesIQ: {
      initialize: jest.fn(() => Promise.resolve()),
      registerVisitor: jest.fn(),
      openChat: jest.fn(),
      setChatTitle: jest.fn(),
      setConversationListTitle: jest.fn(),
      setThemeColorforiOS: jest.fn(),
      Launcher: {
        show: jest.fn(),
        VisibilityMode: {
          ALWAYS: 'LAUNCHER_VISIBILITY_MODE_ALWAYS',
          NEVER: 'LAUNCHER_VISIBILITY_MODE_NEVER',
          WHEN_ACTIVE_CHAT: 'LAUNCHER_VISIBILITY_MODE_WHEN_ACTIVE_CHAT',
        },
      },
    },
  };
});

jest.mock('@react-native-zohosalesiq/mobilisten/lib/commons/utils', () => ({
  default: { setPageTitle: jest.fn() },
}));

const NEVER_MODE = 'LAUNCHER_VISIBILITY_MODE_NEVER';

function loadSdkMock() {
  return require('@react-native-zohosalesiq/mobilisten').ZohoSalesIQ as {
    initialize: jest.Mock;
    registerVisitor: jest.Mock;
    openChat: jest.Mock;
    setChatTitle: jest.Mock;
    setConversationListTitle: jest.Mock;
    setThemeColorforiOS: jest.Mock;
    Launcher: { show: jest.Mock; VisibilityMode: Record<string, string> };
  };
}

function loadService() {
  return require('../zohoSalesIQ') as typeof import('../zohoSalesIQ');
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.resetModules();
  mockPlatformOS = 'ios';
  mockSdkUnavailable = false;
  delete process.env.EXPO_PUBLIC_ZOHO_SALESIQ_APP_KEY;
  delete process.env.EXPO_PUBLIC_ZOHO_SALESIQ_ANDROID_ACCESS_KEY;
  delete process.env.EXPO_PUBLIC_ZOHO_SALESIQ_IOS_ACCESS_KEY;
});

describe('SUPPORT_WIDGET config (BUG-001/009 policy)', () => {
  it('labels the launcher unambiguously as support (BUG-009)', () => {
    const { SUPPORT_WIDGET } = loadService();
    expect(SUPPORT_WIDGET.launcherLabel).toBe('Support');
    expect(SUPPORT_WIDGET.launcherA11yLabel.toLowerCase()).toContain('support');
    expect(SUPPORT_WIDGET.launcherA11yHint.toLowerCase()).toContain('support team');
    expect(SUPPORT_WIDGET.dismissA11yLabel.toLowerCase()).toContain('support');
  });

  it('titles the SDK chat UI as customer support, not a brand/bot name', () => {
    const { SUPPORT_WIDGET } = loadService();
    expect(SUPPORT_WIDGET.chatWindowTitle).toBe('Customer Support');
    expect(SUPPORT_WIDGET.conversationListTitle).toBe('Customer Support');
    expect(SUPPORT_WIDGET.chatWindowTitle.toLowerCase()).not.toContain('ai');
  });
});

describe('initZohoSalesIQ', () => {
  it('initializes with the iOS keys, hides the native launcher and titles the chat UI', async () => {
    mockPlatformOS = 'ios';
    const service = loadService();
    const sdk = loadSdkMock();

    const mod = await service.initZohoSalesIQ();

    expect(mod).not.toBeNull();
    expect(sdk.initialize).toHaveBeenCalledTimes(1);
    const config = sdk.initialize.mock.calls[0][0];
    expect(config.appKey).toBeTruthy();
    expect(config.accessKey).toMatch(/^LaW9PVw3fhi0/); // iOS-specific access key

    // BUG-001: native launcher never renders — our pill replaces it.
    expect(sdk.Launcher.show).toHaveBeenCalledWith(NEVER_MODE);

    // BUG-009: the opened chat window says "Customer Support".
    expect(sdk.setChatTitle).toHaveBeenCalledWith('Customer Support');
    expect(sdk.setConversationListTitle).toHaveBeenCalledWith('Customer Support');

    // iOS-only theming.
    expect(sdk.setThemeColorforiOS).toHaveBeenCalledWith('#0269E0');
  });

  it('initializes with the Android keys and skips iOS theming on Android', async () => {
    mockPlatformOS = 'android';
    const service = loadService();
    const sdk = loadSdkMock();

    await service.initZohoSalesIQ();

    const config = sdk.initialize.mock.calls[0][0];
    expect(config.accessKey).toMatch(/^LaW9PVw3fhj/); // Android-specific access key
    expect(sdk.setThemeColorforiOS).not.toHaveBeenCalled();
  });

  it('prefers env-var keys over the baked-in defaults', async () => {
    process.env.EXPO_PUBLIC_ZOHO_SALESIQ_APP_KEY = 'env-app-key';
    process.env.EXPO_PUBLIC_ZOHO_SALESIQ_IOS_ACCESS_KEY = 'env-ios-key';
    mockPlatformOS = 'ios';
    const service = loadService();
    const sdk = loadSdkMock();

    await service.initZohoSalesIQ();

    expect(sdk.initialize).toHaveBeenCalledWith({ appKey: 'env-app-key', accessKey: 'env-ios-key' });
  });

  it('is idempotent — concurrent callers share one init attempt', async () => {
    const service = loadService();
    const sdk = loadSdkMock();

    const [a, b, c] = await Promise.all([
      service.initZohoSalesIQ(),
      service.initZohoSalesIQ(),
      service.initZohoSalesIQ(),
    ]);

    expect(a).toBe(b);
    expect(b).toBe(c);
    expect(sdk.initialize).toHaveBeenCalledTimes(1);
    expect(sdk.Launcher.show).toHaveBeenCalledTimes(1);
    expect(sdk.setChatTitle).toHaveBeenCalledTimes(1);
  });

  it('resolves to null (and never throws) when the native SDK is unavailable', async () => {
    mockSdkUnavailable = true;
    jest.resetModules();
    const service = loadService();

    await expect(service.initZohoSalesIQ()).resolves.toBeNull();
    // Cached failure: repeat calls still resolve null, still no throw.
    await expect(service.initZohoSalesIQ()).resolves.toBeNull();
  });
});

describe('visitor + chat helpers', () => {
  it('registers the visitor with name/email when available', async () => {
    const service = loadService();
    const sdk = loadSdkMock();
    await service.initZohoSalesIQ();

    await service.setZohoSalesIQVisitor({ id: 'u1', name: 'Ada', email: 'ada@x.io' });

    expect(sdk.registerVisitor).toHaveBeenCalledWith('u1', { name: 'Ada', email: 'ada@x.io' });
  });

  it('passes undefined (not null) for missing visitor fields', async () => {
    const service = loadService();
    const sdk = loadSdkMock();
    await service.initZohoSalesIQ();

    await service.setZohoSalesIQVisitor({ id: 'u2', name: null, email: null });

    expect(sdk.registerVisitor).toHaveBeenCalledWith('u2', { name: undefined, email: undefined });
  });

  it('openZohoSalesIQChat opens the SDK chat window', async () => {
    const service = loadService();
    const sdk = loadSdkMock();
    await service.initZohoSalesIQ();

    await service.openZohoSalesIQChat();

    expect(sdk.openChat).toHaveBeenCalledTimes(1);
  });

  it('no-ops (does not throw) on web/SDK-missing for chat + visitor calls', async () => {
    mockSdkUnavailable = true;
    jest.resetModules();
    const service = loadService();

    await expect(service.openZohoSalesIQChat()).resolves.toBeUndefined();
    await expect(
      service.setZohoSalesIQVisitor({ id: 'u3', name: 'X', email: null })
    ).resolves.toBeUndefined();
  });

  it('setZohoPageTitle forwards the screen title to the SDK bridge', async () => {
    const service = loadService();
    await service.initZohoSalesIQ();
    const utils = require('@react-native-zohosalesiq/mobilisten/lib/commons/utils').default as {
      setPageTitle: jest.Mock;
    };

    await service.setZohoPageTitle('Dashboard');

    expect(utils.setPageTitle).toHaveBeenCalledWith('Dashboard');
  });

  it('setZohoPageTitle ignores empty titles without touching the bridge', async () => {
    const service = loadService();
    await service.initZohoSalesIQ();
    const utils = require('@react-native-zohosalesiq/mobilisten/lib/commons/utils').default as {
      setPageTitle: jest.Mock;
    };

    await service.setZohoPageTitle('');

    expect(utils.setPageTitle).not.toHaveBeenCalled();
  });
});
