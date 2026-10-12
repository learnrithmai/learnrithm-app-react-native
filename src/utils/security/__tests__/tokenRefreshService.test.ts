/**
 * BUG-007 — tokenRefreshService latent-trap tests
 *
 * This service is currently unused (refresh flows through authService), but it
 * shipped two traps that would reintroduce "logged out at random" the moment
 * someone wires it in:
 *   1. isTokenExpiredOrExpiring() read AsyncStorage WITHOUT `await` — it always
 *      returned false, so proactive refresh never fired.
 *   2. A refresh that failed 3 times for ANY reason (including being offline)
 *      cleared the session. Now only definitive server rejections (401/403)
 *      can clear tokens or dispatch the forced-logout handler.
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
    removeItem: jest.fn(),
    multiRemove: jest.fn((keys: string[]) => {
      keys.forEach((k) => store.delete(k));
      return Promise.resolve();
    }),
    clear: jest.fn(),
  };
  return { __esModule: true, default: impl, ...impl };
});

const mockPost = jest.fn();
const mockAxios = jest.fn();
jest.mock('axios', () => {
  const create = jest.fn(() => ({ post: (...args: any[]) => mockPost(...args) }));
  const axiosFn: any = (...args: any[]) => mockAxios(...args);
  axiosFn.create = create;
  return { __esModule: true, default: axiosFn };
});

import AsyncStorage from '@react-native-async-storage/async-storage';
// NOTE: the module's DEFAULT export is the TokenRefreshService CLASS; the
// shared instance is a named export.
import { tokenRefreshService } from '../../security/tokenRefreshService';

const TOKEN_KEYS = ['auth_access_token', 'auth_refresh_token', 'auth_token_expires', 'auth_user_data'];

const resetState = () => {
  (tokenRefreshService as any).state = {
    isRefreshing: false,
    refreshPromise: null,
    failedAttempts: 0,
    lastFailedAttempt: 0,
    lastRefreshWasDefinitive: false,
  };
};

beforeEach(() => {
  jest.clearAllMocks();
  resetState();
});

describe('isTokenExpiredOrExpiring', () => {
  it('awaits AsyncStorage and returns true inside the 5-minute buffer', async () => {
    const inOneMinute = new Date(Date.now() + 60 * 1000).toISOString();
    (AsyncStorage.getItem as jest.Mock).mockResolvedValue(inOneMinute);

    await expect(tokenRefreshService.isTokenExpiredOrExpiring()).resolves.toBe(true);
  });

  it('returns false when the token is comfortably valid', async () => {
    const inThirtyMinutes = new Date(Date.now() + 30 * 60 * 1000).toISOString();
    (AsyncStorage.getItem as jest.Mock).mockResolvedValue(inThirtyMinutes);

    await expect(tokenRefreshService.isTokenExpiredOrExpiring()).resolves.toBe(false);
  });

  it('returns false when no expiry is stored', async () => {
    (AsyncStorage.getItem as jest.Mock).mockResolvedValue(null);

    await expect(tokenRefreshService.isTokenExpiredOrExpiring()).resolves.toBe(false);
  });

  it('supports the legacy epoch-millis format', async () => {
    (AsyncStorage.getItem as jest.Mock).mockResolvedValue(String(Date.now() + 60 * 1000));

    await expect(tokenRefreshService.isTokenExpiredOrExpiring()).resolves.toBe(true);
  });
});

describe('refresh failure policy', () => {
  it('never clears tokens when refresh fails for network reasons', async () => {
    (AsyncStorage.getItem as jest.Mock).mockResolvedValue('stored-refresh');
    mockPost.mockRejectedValue(new Error('Network Error'));

    for (let i = 0; i < 3; i++) {
      await expect(tokenRefreshService.refreshAccessToken()).resolves.toBeNull();
    }

    expect(AsyncStorage.multiRemove).not.toHaveBeenCalled();
  });

  it('clears tokens only after repeated DEFINITIVE rejections (401)', async () => {
    (AsyncStorage.getItem as jest.Mock).mockResolvedValue('stored-refresh');
    mockPost.mockRejectedValue({ response: { status: 401, data: {} } });

    await tokenRefreshService.refreshAccessToken();
    expect(AsyncStorage.multiRemove).not.toHaveBeenCalled();

    await tokenRefreshService.refreshAccessToken();
    expect(AsyncStorage.multiRemove).not.toHaveBeenCalled();

    await tokenRefreshService.refreshAccessToken();
    expect(AsyncStorage.multiRemove).toHaveBeenCalledWith(TOKEN_KEYS);
  });

  it('handle401Error preserves the session on a transient refresh failure', async () => {
    (AsyncStorage.getItem as jest.Mock).mockResolvedValue('stored-refresh');
    mockPost.mockRejectedValue(new Error('Network Error'));
    const globalHandler = jest.fn();
    (global as any).handleAuthError = globalHandler;

    const originalError: any = new Error('Request failed');
    originalError.config = { url: '/courses', headers: {} };

    await expect(
      tokenRefreshService.handle401Error(originalError, originalError.config)
    ).rejects.toBe(originalError);

    expect(AsyncStorage.multiRemove).not.toHaveBeenCalled();
    expect(globalHandler).not.toHaveBeenCalled();

    delete (global as any).handleAuthError;
  });

  it('handle401Error clears the session + dispatches the handler on a definitive rejection', async () => {
    (AsyncStorage.getItem as jest.Mock).mockResolvedValue('stored-refresh');
    mockPost.mockRejectedValue({ response: { status: 401, data: {} } });
    const globalHandler = jest.fn();
    (global as any).handleAuthError = globalHandler;

    const originalError: any = new Error('Request failed');
    originalError.config = { url: '/courses', headers: {} };

    await expect(
      tokenRefreshService.handle401Error(originalError, originalError.config)
    ).rejects.toBe(originalError);

    expect(AsyncStorage.multiRemove).toHaveBeenCalledWith(TOKEN_KEYS);
    expect(globalHandler).toHaveBeenCalledTimes(1);

    delete (global as any).handleAuthError;
  });

  it('retries the original request with the new token after a successful refresh', async () => {
    (AsyncStorage.getItem as jest.Mock).mockResolvedValue('stored-refresh');
    mockPost.mockResolvedValue({
      data: { access: { token: 'fresh-access', expiresIn: 3600 }, refresh: { token: 'fresh-refresh' } },
    });
    mockAxios.mockResolvedValue({ data: { ok: true } });

    const originalError: any = new Error('Request failed');
    originalError.config = { url: '/courses', headers: { Authorization: 'Bearer old' } };

    const result = await tokenRefreshService.handle401Error(originalError, originalError.config);

    expect(result.data).toEqual({ ok: true });
    expect(mockAxios).toHaveBeenCalledTimes(1);
    expect(mockAxios.mock.calls[0][0].headers.Authorization).toBe('Bearer fresh-access');
    expect(AsyncStorage.multiRemove).not.toHaveBeenCalled();
  });
});
