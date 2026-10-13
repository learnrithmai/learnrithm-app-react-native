/**
 * subscribeToCustomerInfo tests (BUG-022).
 *
 * The dashboard's Pro prompt re-evaluation depends on this helper: it must
 * register a customerInfo listener with the RevenueCat SDK, forward updates
 * to the callback, and cleanly unsubscribe via the exact same listener
 * reference (RN Purchases v10 removes by reference, not by token).
 */

jest.mock('react-native-purchases', () => ({
  __esModule: true,
  default: {
    addCustomerInfoUpdateListener: jest.fn(),
    removeCustomerInfoUpdateListener: jest.fn(),
    getCustomerInfo: jest.fn(),
  },
  LOG_LEVEL: { VERBOSE: 'VERBOSE', DEBUG: 'DEBUG', INFO: 'INFO', WARN: 'WARN', ERROR: 'ERROR' },
}));

jest.mock('@/services/firebaseAnalytics', () => ({
  logPurchaseEvent: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('@/services/appsflyer', () => ({
  appsFlyerService: {
    getAppsFlyerUID: jest.fn().mockResolvedValue(null),
    logSubscription: jest.fn().mockResolvedValue(undefined),
    logPurchase: jest.fn().mockResolvedValue(undefined),
  },
}));

jest.mock('@/services/usageLimitNotifications', () => ({
  sendProUpgradeNotification: jest.fn().mockResolvedValue(undefined),
}));

import Purchases from 'react-native-purchases';
import { subscribeToCustomerInfo, getSubscriptionStatus } from '@/services/revenuecat';

const mockAddListener = Purchases.addCustomerInfoUpdateListener as jest.Mock;
const mockRemoveListener = Purchases.removeCustomerInfoUpdateListener as jest.Mock;
const mockGetCustomerInfo = Purchases.getCustomerInfo as jest.Mock;

const proCustomerInfo = {
  entitlements: { active: { pro: { productIdentifier: 'learnrithm_yearly' } } },
} as any;

const freeCustomerInfo = { entitlements: { active: {} } } as any;

beforeEach(() => {
  jest.clearAllMocks();
});

describe('subscribeToCustomerInfo (BUG-022)', () => {
  it('registers a listener with the RevenueCat SDK and returns an unsubscribe fn', () => {
    mockAddListener.mockImplementation(() => {});

    const unsubscribe = subscribeToCustomerInfo(jest.fn());

    expect(mockAddListener).toHaveBeenCalledTimes(1);
    expect(typeof unsubscribe).toBe('function');
  });

  it('forwards customer info updates to the callback', () => {
    let capturedListener: ((info: any) => void) | null = null;
    mockAddListener.mockImplementation((listener: any) => {
      capturedListener = listener;
    });

    const callback = jest.fn();
    subscribeToCustomerInfo(callback);

    expect(capturedListener).not.toBeNull();
    capturedListener!(proCustomerInfo);
    capturedListener!(freeCustomerInfo);

    expect(callback).toHaveBeenCalledTimes(2);
    expect(callback).toHaveBeenNthCalledWith(1, proCustomerInfo);
    expect(callback).toHaveBeenNthCalledWith(2, freeCustomerInfo);
  });

  it('unsubscribes by passing the SAME listener reference to removeCustomerInfoUpdateListener', () => {
    let capturedListener: ((info: any) => void) | null = null;
    mockAddListener.mockImplementation((listener: any) => {
      capturedListener = listener;
    });
    mockRemoveListener.mockImplementation(() => true);

    const unsubscribe = subscribeToCustomerInfo(jest.fn());
    unsubscribe();

    expect(mockRemoveListener).toHaveBeenCalledTimes(1);
    expect(mockRemoveListener).toHaveBeenCalledWith(capturedListener);
  });

  it('is idempotent-safe: a second unsubscribe call does not remove a different listener', () => {
    let capturedListener: ((info: any) => void) | null = null;
    mockAddListener.mockImplementation((listener: any) => {
      capturedListener = listener;
    });

    const unsubscribe = subscribeToCustomerInfo(jest.fn());
    unsubscribe();
    unsubscribe();

    expect(mockRemoveListener).toHaveBeenCalledTimes(2);
    expect(mockRemoveListener).toHaveBeenNthCalledWith(2, capturedListener);
  });

  it('a throwing callback does not break SDK dispatch or unsubscription', () => {
    let capturedListener: ((info: any) => void) | null = null;
    mockAddListener.mockImplementation((listener: any) => {
      capturedListener = listener;
    });

    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
    subscribeToCustomerInfo(() => {
      throw new Error('callback blew up');
    });

    expect(() => capturedListener!(proCustomerInfo)).not.toThrow();
    expect(consoleError).toHaveBeenCalled();

    mockRemoveListener.mockImplementation(() => true);
    const unsub = subscribeToCustomerInfo(() => {
      throw new Error('still broken');
    });
    expect(() => unsub()).not.toThrow();
    consoleError.mockRestore();
  });

  it('returns a no-op unsubscribe (and does not throw) when the SDK rejects the subscription', () => {
    mockAddListener.mockImplementation(() => {
      throw new Error('not configured');
    });
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});

    const unsubscribe = subscribeToCustomerInfo(jest.fn());

    expect(() => unsubscribe()).not.toThrow();
    expect(mockRemoveListener).not.toHaveBeenCalled();
    consoleError.mockRestore();
  });
});

describe('getSubscriptionStatus entitlement check (BUG-022)', () => {
  it('reports isPro=true when the configured entitlement is active', async () => {
    mockGetCustomerInfo.mockResolvedValue(proCustomerInfo);

    const { isPro } = await getSubscriptionStatus();

    expect(isPro).toBe(true);
  });

  it('reports isPro=false when no entitlement is active', async () => {
    mockGetCustomerInfo.mockResolvedValue(freeCustomerInfo);

    const { isPro } = await getSubscriptionStatus();

    expect(isPro).toBe(false);
  });

  it('fails safe to isPro=false when the SDK errors', async () => {
    mockGetCustomerInfo.mockRejectedValue(new Error('SDK unavailable'));
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});

    const { isPro } = await getSubscriptionStatus();

    expect(isPro).toBe(false);
    consoleError.mockRestore();
  });
});
