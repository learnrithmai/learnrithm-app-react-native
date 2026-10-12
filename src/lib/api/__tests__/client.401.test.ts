/**
 * BUG-007 — API client 401 recovery tests
 *
 * Covers the interceptor contract that fixed "Android: logged out at random":
 *   1. a data-endpoint 401 triggers ONE silent refresh + a retry (no logout)
 *   2. parallel 401s share a single refresh (single-flight)
 *   3. a TRANSIENT refresh failure (offline / 5xx) preserves the session
 *   4. only a DEFINITIVE refresh rejection ('invalid') clears auth + dispatches
 *      the global forced-logout handler — and only ONCE per burst
 *   5. /auth/* and AI endpoints keep their legacy 401 behaviour
 */

jest.mock('@react-native-async-storage/async-storage', () => {
  const store = new Map<string, string>();
  const impl = {
    getItem: jest.fn((key: string) =>
      Promise.resolve(store.has(key) ? (store.get(key) as string) : null)
    ),
    setItem: jest.fn((key: string, value: string) => {
      store.set(key, value);
      return Promise.resolve();
    }),
    removeItem: jest.fn((key: string) => {
      store.delete(key);
      return Promise.resolve();
    }),
    multiRemove: jest.fn((keys: string[]) => {
      keys.forEach((k) => store.delete(k));
      return Promise.resolve();
    }),
    multiGet: jest.fn(),
    multiSet: jest.fn(),
    clear: jest.fn(),
    getAllKeys: jest.fn(() => Promise.resolve(Array.from(store.keys()))),
  };
  return { __esModule: true, default: impl, ...impl };
});

jest.mock('../../../services/analytics', () => ({
  logEvent: jest.fn(() => Promise.resolve()),
}));

jest.mock('../../../services/performanceMonitoring', () => ({
  performanceMonitoringService: {
    startPerformanceMetric: jest.fn(() => 'metric-1'),
    endPerformanceMetric: jest.fn(),
  },
}));

jest.mock('../../../services/apiRetryService', () => ({
  apiRetryService: { executeWithRetry: jest.fn() },
}));

jest.mock('../../../services/offlineRequestQueue', () => ({
  offlineRequestQueue: { enqueue: jest.fn() },
}));

const mockRefreshDetailed = jest.fn();
jest.mock('../authService', () => ({
  __esModule: true,
  authService: { refreshTokensDetailed: (...args: any[]) => mockRefreshDetailed(...args) },
  default: { refreshTokensDetailed: (...args: any[]) => mockRefreshDetailed(...args) },
}));

import AsyncStorage from '@react-native-async-storage/async-storage';
import apiClient, { __resetAuthRecoveryStateForTests } from '../client';

const mockAdapter = jest.fn();
const requestLog: any[] = [];

const ok = (data: any, config: any) => ({
  data,
  status: 200,
  statusText: 'OK',
  headers: {},
  config,
});

const fail = (status: number, data: any, config: any) => {
  const err: any = new Error(`Request failed with status code ${status}`);
  err.isAxiosError = true;
  err.config = config;
  err.response = { data, status, statusText: 'Error', headers: {}, config };
  return Promise.reject(err);
};

const authKeys = [
  'auth_access_token',
  'auth_refresh_token',
  'auth_user_data',
  'auth_token_expires',
];

const globalHandler = jest.fn();

beforeEach(() => {
  jest.clearAllMocks();
  requestLog.length = 0;
  __resetAuthRecoveryStateForTests();
  (apiClient.defaults as any).adapter = mockAdapter;
  (global as any).handleAuthError = globalHandler;

  mockAdapter.mockImplementation((config: any) => {
    requestLog.push({ url: config.url, method: config.method });
    if (config.url === '/protected/data') {
      return fail(401, { error: 'jwt expired' }, config);
    }
    if (config.url === '/recovers-after-refresh') {
      const hits = requestLog.filter((r) => r.url === '/recovers-after-refresh').length;
      return hits === 1
        ? fail(401, { error: 'jwt expired' }, config)
        : Promise.resolve(ok({ fine: true }, config));
    }
    if (config.url === '/never-recovers') {
      return fail(401, { error: 'session revoked' }, config);
    }
    if (config.url === '/ai/generate') {
      return fail(401, { error: 'ai quota' }, config);
    }
    if (config.url === '/auth/login') {
      return fail(401, { error: 'bad credentials' }, config);
    }
    return Promise.resolve(ok({}, config));
  });

  (AsyncStorage as any).multiRemove.mockClear();
  (AsyncStorage as any).setItem.mockClear();
});

afterEach(() => {
  delete (global as any).handleAuthError;
  (AsyncStorage as any).removeItem('auth_access_token');
  (AsyncStorage as any).removeItem('auth_refresh_token');
});

/** A signed-in session — required for definitive-logout tests: anonymous 401s
 *  must NEVER log out (there's nothing to clear and nobody to navigate). */
const seedSession = () => {
  (AsyncStorage as any).setItem('auth_access_token', 'tok');
  (AsyncStorage as any).setItem('auth_refresh_token', 'rft');
};

describe('client 401 interceptor (BUG-007)', () => {
  it('refreshes and retries once when refresh succeeds — session preserved, no logout', async () => {
    mockRefreshDetailed.mockResolvedValue({ outcome: 'refreshed', tokens: {} });

    const response = await apiClient.get('/recovers-after-refresh');

    expect(response.data).toEqual({ fine: true });
    expect(mockRefreshDetailed).toHaveBeenCalledTimes(1);
    expect(AsyncStorage.multiRemove).not.toHaveBeenCalled();
    expect(globalHandler).not.toHaveBeenCalled();
    // original + retried
    expect(requestLog.filter((r) => r.url === '/recovers-after-refresh')).toHaveLength(2);
  });

  it('single-flights parallel 401s into ONE refresh and ONE retry each', async () => {
    mockRefreshDetailed.mockResolvedValue({ outcome: 'refreshed', tokens: {} });

    const [a, b, c] = await Promise.all([
      apiClient.get('/recovers-after-refresh'),
      apiClient.get('/recovers-after-refresh'),
      apiClient.get('/recovers-after-refresh'),
    ]);

    expect(a.data).toEqual({ fine: true });
    expect(b.data).toEqual({ fine: true });
    expect(c.data).toEqual({ fine: true });
    // three failing requests, one shared refresh
    expect(mockRefreshDetailed).toHaveBeenCalledTimes(1);
    expect(globalHandler).not.toHaveBeenCalled();
  });

  it('does NOT log out when the refresh fails transiently (network error)', async () => {
    mockRefreshDetailed.mockResolvedValue({ outcome: 'transient', tokens: null });

    await expect(apiClient.get('/protected/data')).rejects.toMatchObject({
      response: { status: 401 },
    });

    expect(AsyncStorage.multiRemove).not.toHaveBeenCalled();
    expect(globalHandler).not.toHaveBeenCalled();
  });

  it('does NOT log out when the refresh endpoint 5xx-s', async () => {
    mockRefreshDetailed.mockResolvedValue({ outcome: 'transient', tokens: null });

    await expect(apiClient.get('/protected/data')).rejects.toBeTruthy();

    expect(AsyncStorage.multiRemove).not.toHaveBeenCalled();
    expect(globalHandler).not.toHaveBeenCalled();
  });

  it('logs out ONCE when refresh is definitively rejected, even with parallel 401s', async () => {
    seedSession(); // signed-in user: definitive rejection clears the session
    mockRefreshDetailed.mockResolvedValue({ outcome: 'invalid', tokens: null });

    await Promise.allSettled([
      apiClient.get('/never-recovers'),
      apiClient.get('/never-recovers'),
      apiClient.get('/never-recovers'),
    ]);

    expect(AsyncStorage.multiRemove).toHaveBeenCalledWith(authKeys);
    // serialized: one forced logout per burst, not one per 401
    expect(globalHandler).toHaveBeenCalledTimes(1);
  });

  it('logs out when a request is retried after refresh and STILL gets 401', async () => {
    seedSession(); // signed-in user
    // first 401 → refresh succeeds → retry → 401 again → definitive
    mockRefreshDetailed.mockResolvedValue({ outcome: 'refreshed', tokens: {} });

    await expect(apiClient.get('/protected/data')).rejects.toMatchObject({
      response: { status: 401 },
    });

    expect(mockRefreshDetailed).toHaveBeenCalledTimes(1);
    expect(AsyncStorage.multiRemove).toHaveBeenCalledWith(authKeys);
    expect(globalHandler).toHaveBeenCalledTimes(1);
    // retried exactly once, no infinite loop
    expect(requestLog.filter((r) => r.url === '/protected/data')).toHaveLength(2);
  });

  it('never logs out an ANONYMOUS user on a 401 (pre-login public endpoints)', async () => {
    // no seedSession — fresh/pre-login device (the Get Started /ads/intent case)
    mockRefreshDetailed.mockResolvedValue({ outcome: 'invalid', tokens: null });

    await Promise.allSettled([
      apiClient.get('/never-recovers'),
      apiClient.get('/ads/intent'),
    ]);

    expect(AsyncStorage.multiRemove).not.toHaveBeenCalled();
    expect(globalHandler).not.toHaveBeenCalled();
  });

  it('keeps the AI-endpoint exemption: no logout, no refresh attempt', async () => {
    mockRefreshDetailed.mockResolvedValue({ outcome: 'refreshed', tokens: {} });

    await expect(apiClient.get('/ai/generate')).rejects.toMatchObject({
      response: { status: 401 },
    });

    expect(mockRefreshDetailed).not.toHaveBeenCalled();
    expect(AsyncStorage.multiRemove).not.toHaveBeenCalled();
    expect(globalHandler).not.toHaveBeenCalled();
  });

  it('treats a 401 from an /auth/ endpoint as definitive (legacy behaviour)', async () => {
    seedSession(); // retrying login with a stale session present
    await expect(apiClient.post('/auth/login', {})).rejects.toBeTruthy();

    expect(mockRefreshDetailed).not.toHaveBeenCalled();
    expect(AsyncStorage.multiRemove).toHaveBeenCalledWith(authKeys);
    expect(globalHandler).toHaveBeenCalledTimes(1);
  });

  it('network-level failures (no response) never touch the session', async () => {
    mockAdapter.mockImplementation((config: any) => {
      requestLog.push({ url: config.url });
      const err: any = new Error('Network Error');
      err.isAxiosError = true;
      err.config = config;
      return Promise.reject(err);
    });

    await expect(apiClient.get('/protected/data')).rejects.toBeTruthy();

    expect(mockRefreshDetailed).not.toHaveBeenCalled();
    expect(AsyncStorage.multiRemove).not.toHaveBeenCalled();
    expect(globalHandler).not.toHaveBeenCalled();
  });
});
