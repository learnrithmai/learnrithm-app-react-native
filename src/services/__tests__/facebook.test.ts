/**
 * Facebook SDK Service Test Suite
 *
 * Validates initialization, ATT-driven advertiser-tracking sync, and
 * user-ID linkage. Mirrors the appsflyer.test.ts mock pattern.
 *
 * Usage: npm run test -- facebook.test.ts
 */

import { facebookService } from '../facebook';

// Mock react-native-fbsdk-next
const mockInitializeSDK = jest.fn();
// Rest-parameter signature: the factory below spreads args into the mock,
// which ts-jest otherwise rejects with TS2556.
const mockSetAdvertiserTrackingEnabled = jest.fn((..._args: unknown[]) =>
  Promise.resolve(true)
);
const mockSetUserID = jest.fn();

jest.mock('react-native-fbsdk-next', () => ({
  Settings: {
    initializeSDK: (...args: unknown[]) => mockInitializeSDK(...args),
    setAdvertiserTrackingEnabled: (...args: unknown[]) =>
      mockSetAdvertiserTrackingEnabled(...args),
  },
  AppEventsLogger: {
    setUserID: (...args: unknown[]) => mockSetUserID(...args),
  },
}));

// Mock the ATT service (dependency of the ATE sync)
const mockGetStatus = jest.fn();
jest.mock('../att', () => ({
  attService: {
    getStatus: (...args: unknown[]) => mockGetStatus(...args),
  },
}));

// Mock react-native Platform with a mutable OS
const mockPlatform = { OS: 'ios' as string };
jest.mock('react-native', () => ({
  Platform: mockPlatform,
}));

describe('FacebookService', () => {
  let service: typeof facebookService;

  beforeEach(() => {
    jest.clearAllMocks();
    jest.resetModules();
    mockPlatform.OS = 'ios';

    service = require('../facebook').facebookService;
    (service as any).isInitialized = false;
    (service as any).initPromise = null;
  });

  describe('initialize', () => {
    it('initializes the SDK and reports ready', async () => {
      mockGetStatus.mockResolvedValue('granted');

      const result = await service.initialize();

      expect(result).toBe(true);
      expect(mockInitializeSDK).toHaveBeenCalledTimes(1);
      expect(service.isReady()).toBe(true);
    });

    it('syncs ATE from ATT status during initialization', async () => {
      mockGetStatus.mockResolvedValue('granted');

      await service.initialize();

      expect(mockGetStatus).toHaveBeenCalledTimes(1);
      expect(mockSetAdvertiserTrackingEnabled).toHaveBeenCalledWith(true);
    });

    it('returns false when initializeSDK throws', async () => {
      // ImplementationOnce (NOT Implementation): clearAllMocks does not reset
      // mockImplementation, and a sticky throw contaminates later tests.
      mockInitializeSDK.mockImplementationOnce(() => {
        throw new Error('native failure');
      });
      mockGetStatus.mockResolvedValue('undetermined');

      const result = await service.initialize();

      expect(result).toBe(false);
      expect(service.isReady()).toBe(false);
    });

    it('does not initialize twice', async () => {
      mockGetStatus.mockResolvedValue('undetermined');

      await service.initialize();
      await service.initialize();

      expect(mockInitializeSDK).toHaveBeenCalledTimes(1);
    });
  });

  describe('syncAdvertiserTrackingFromATT', () => {
    it.each([
      ['granted', true],
      ['denied', false],
    ] as const)('sets ATE to %s when ATT is %s', async (status, expected) => {
      mockGetStatus.mockResolvedValue(status);

      await service.syncAdvertiserTrackingFromATT();

      expect(mockSetAdvertiserTrackingEnabled).toHaveBeenCalledWith(expected);
    });

    it('makes no ATE call when ATT is undetermined (prompt not yet shown)', async () => {
      mockGetStatus.mockResolvedValue('undetermined');

      await service.syncAdvertiserTrackingFromATT();

      expect(mockSetAdvertiserTrackingEnabled).not.toHaveBeenCalled();
    });

    it('is a no-op on Android (no ATT concept; ATE stays Meta-default true)', async () => {
      mockPlatform.OS = 'android';
      mockGetStatus.mockResolvedValue('granted');

      await service.syncAdvertiserTrackingFromATT();

      expect(mockGetStatus).not.toHaveBeenCalled();
      expect(mockSetAdvertiserTrackingEnabled).not.toHaveBeenCalled();
    });

    it('swallows ATT read failures', async () => {
      mockGetStatus.mockRejectedValue(new Error('ATT unavailable'));

      await expect(service.syncAdvertiserTrackingFromATT()).resolves.toBeUndefined();
      expect(mockSetAdvertiserTrackingEnabled).not.toHaveBeenCalled();
    });
  });

  describe('setUserId / clearUserId', () => {
    it('sets the user id via AppEventsLogger.setUserID', async () => {
      mockGetStatus.mockResolvedValue('undetermined');
      await service.initialize();

      await service.setUserId('user-abc-123');

      expect(mockSetUserID).toHaveBeenCalledWith('user-abc-123');
    });

    it('clears the user id with setUserID(null) — clearUserID is deprecated in v13', async () => {
      mockGetStatus.mockResolvedValue('undetermined');
      await service.initialize();

      await service.clearUserId();

      expect(mockSetUserID).toHaveBeenCalledWith(null);
    });

    it('waits for pending initialization before setting the user id', async () => {
      mockGetStatus.mockResolvedValue('undetermined');

      // Start init but do NOT await — simulate the cold-start auto-login race
      const initCall = service.initialize();
      await service.setUserId('user-race-1');
      await initCall;

      expect(mockSetUserID).toHaveBeenCalledWith('user-race-1');
    });

    it('attempts the call even when never initialized (initPromise null)', async () => {
      // initPromise is null → waitForInit returns immediately → call proceeds.
      // (The real 5s-timeout path — init still in flight after 5s — is not
      // unit-tested; it needs a never-resolving initializeSDK mock.)
      await service.setUserId('user-late-1');

      expect(mockSetUserID).toHaveBeenCalledWith('user-late-1');
    });

    it('swallows setUserID failures', async () => {
      mockGetStatus.mockResolvedValue('undetermined');
      await service.initialize();
      mockSetUserID.mockImplementation(() => {
        throw new Error('logger failure');
      });

      await expect(service.setUserId('user-x')).resolves.toBeUndefined();
    });
  });

  describe('module-level helpers', () => {
    it('initializeFacebook / syncFacebookAdvertiserTracking / set / clear call through', async () => {
      mockGetStatus.mockResolvedValue('granted');
      const mod = require('../facebook');

      await mod.initializeFacebook();
      await mod.syncFacebookAdvertiserTracking();
      await mod.setFacebookUserId('helper-user');
      await mod.clearFacebookUserId();

      expect(mockInitializeSDK).toHaveBeenCalledTimes(1);
      expect(mockSetAdvertiserTrackingEnabled).toHaveBeenCalledWith(true);
      expect(mockSetUserID).toHaveBeenLastCalledWith(null);
    });
  });
});
