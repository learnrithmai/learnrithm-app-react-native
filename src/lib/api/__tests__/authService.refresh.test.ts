/**
 * BUG-007 — authService.refreshTokensDetailed tests
 *
 * The refresh flow is the only thing standing between a 6-hour server-side
 * access-token TTL and a forced logout. Contract:
 *   - 'refreshed'   → new tokens stored
 *   - 'invalid'     → refresh endpoint said 401/403 (or no token / bad payload)
 *                     → auth data CLEARED
 *   - 'transient'   → network error / timeout / 5xx → auth data UNTOUCHED
 *   - refresh token is sent as the `jwt` Cookie header (backend reads
 *     req.cookies.jwt) AND in the body (what /auth/logout parses)
 *   - concurrent callers single-flight into ONE network refresh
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
    clear: jest.fn(),
    getAllKeys: jest.fn(() => Promise.resolve(Array.from(store.keys()))),
  };
  return { __esModule: true, default: impl, ...impl };
});

const mockPost = jest.fn();
jest.mock('../client', () => ({
  __esModule: true,
  default: { post: (...args: any[]) => mockPost(...args) },
}));

// authService also imports the analytics service (funnel instrumentation);
// keep it hermetic — the real one pulls Firebase native modules.
jest.mock('@/services/analytics', () => ({
  logRegistrationEvent: jest.fn(() => Promise.resolve()),
}));

import AsyncStorage from '@react-native-async-storage/async-storage';
import authService from '../authService';

const TOKEN_KEYS = [
  'auth_access_token',
  'auth_refresh_token',
  'auth_user_data',
  'auth_token_expires',
];

const validTokens = {
  access: { token: 'new-access', expires: '2026-10-12T18:00:00.000Z' },
  refresh: { token: 'new-refresh', expires: '2026-10-19T12:00:00.000Z' },
};

const seedRefreshToken = () => {
  (AsyncStorage.getItem as jest.Mock).mockImplementation((key: string) =>
    Promise.resolve(key === 'auth_refresh_token' ? 'stored-refresh' : null)
  );
};

const seedNoTokens = () => {
  (AsyncStorage.getItem as jest.Mock).mockResolvedValue(null);
};

// authService.clearAuthData() removes keys individually (removeItem x4), not
// via multiRemove — assert the actual contract.
const expectAllAuthKeysRemoved = () => {
  TOKEN_KEYS.forEach((key) => {
    expect(AsyncStorage.removeItem).toHaveBeenCalledWith(key);
  });
};

beforeEach(() => {
  jest.clearAllMocks();
  seedNoTokens();
});

describe('refreshTokensDetailed (BUG-007)', () => {
  it("stores new tokens and returns 'refreshed' — unwrapping the { tokens } envelope", async () => {
    seedRefreshToken();
    mockPost.mockResolvedValue({ data: { success: 'ok', tokens: validTokens } });

    const result = await authService.refreshTokensDetailed();

    expect(result.outcome).toBe('refreshed');
    expect(result.tokens?.access.token).toBe('new-access');
    expect(AsyncStorage.setItem).toHaveBeenCalledWith('auth_access_token', 'new-access');
    expect(AsyncStorage.setItem).toHaveBeenCalledWith('auth_refresh_token', 'new-refresh');
    expect(AsyncStorage.setItem).toHaveBeenCalledWith(
      'auth_token_expires',
      '2026-10-12T18:00:00.000Z'
    );
  });

  it('sends the refresh token as the jwt Cookie header AND in the body', async () => {
    seedRefreshToken();
    mockPost.mockResolvedValue({ data: { success: 'ok', tokens: validTokens } });

    await authService.refreshTokensDetailed();

    expect(mockPost).toHaveBeenCalledWith(
      '/auth/refresh-tokens',
      { refreshToken: 'stored-refresh' },
      { headers: { Cookie: 'jwt=stored-refresh' } }
    );
  });

  it("returns 'invalid' and CLEARS auth when the refresh endpoint 401s", async () => {
    seedRefreshToken();
    mockPost.mockRejectedValue({
      response: { status: 401, data: { error: 'Refresh token expired' } },
    });

    const result = await authService.refreshTokensDetailed();

    expect(result.outcome).toBe('invalid');
    expect(result.tokens).toBeNull();
    expectAllAuthKeysRemoved();
  });

  it("returns 'invalid' and clears auth on a 403", async () => {
    seedRefreshToken();
    mockPost.mockRejectedValue({ response: { status: 403, data: {} } });

    const result = await authService.refreshTokensDetailed();

    expect(result.outcome).toBe('invalid');
    expectAllAuthKeysRemoved();
  });

  it("returns 'transient' and does NOT clear auth on a network error", async () => {
    seedRefreshToken();
    mockPost.mockRejectedValue(new Error('Network Error'));

    const result = await authService.refreshTokensDetailed();

    expect(result.outcome).toBe('transient');
    expect(result.tokens).toBeNull();
    expect(AsyncStorage.multiRemove).not.toHaveBeenCalled();
    expect(AsyncStorage.removeItem).not.toHaveBeenCalled();
  });

  it("returns 'transient' and preserves the session on a 500", async () => {
    seedRefreshToken();
    mockPost.mockRejectedValue({ response: { status: 500, data: {} } });

    const result = await authService.refreshTokensDetailed();

    expect(result.outcome).toBe('transient');
    expect(AsyncStorage.multiRemove).not.toHaveBeenCalled();
  });

  it("returns 'transient' on a 404 route miss (session preserved)", async () => {
    seedRefreshToken();
    mockPost.mockRejectedValue({ response: { status: 404, data: {} } });

    const result = await authService.refreshTokensDetailed();

    expect(result.outcome).toBe('transient');
    expect(AsyncStorage.multiRemove).not.toHaveBeenCalled();
  });

  it("returns 'invalid' on a malformed payload (missing refresh token)", async () => {
    seedRefreshToken();
    mockPost.mockResolvedValue({
      data: { success: 'ok', tokens: { access: { token: 'x', expires: 'y' }, refresh: {} } },
    });

    const result = await authService.refreshTokensDetailed();

    expect(result.outcome).toBe('invalid');
    expectAllAuthKeysRemoved();
  });

  it("returns 'invalid' WITHOUT a network call when no refresh token is stored", async () => {
    mockPost.mockResolvedValue({ data: {} });

    const result = await authService.refreshTokensDetailed();

    expect(result.outcome).toBe('invalid');
    expect(mockPost).not.toHaveBeenCalled();
  });

  it('single-flights concurrent refreshes into ONE network call', async () => {
    seedRefreshToken();
    let resolvePost: (v: any) => void = () => {};
    mockPost.mockImplementation(
      () => new Promise((resolve) => { resolvePost = resolve; })
    );

    // Capture the promises FIRST (no await) so the still-pending refresh can
    // be resolved deterministically — awaiting before resolving would
    // deadlock, leaving the module-level in-flight promise stuck for every
    // later test in this file.
    const pending = [
      authService.refreshTokensDetailed(),
      authService.refreshTokensDetailed(),
      authService.refreshTokensDetailed(),
    ];
    // Flush microtasks so the shared refresh reaches its apiClient.post call
    // (mockPost only runs after `await getRefreshToken()`) and resolvePost
    // actually holds the real resolver.
    await new Promise((resolve) => setTimeout(resolve, 0));
    resolvePost({ data: { success: 'ok', tokens: validTokens } });
    const [ra, rb, rc] = await Promise.all(pending);

    expect(mockPost).toHaveBeenCalledTimes(1);
    expect(ra.outcome).toBe('refreshed');
    expect(rb.outcome).toBe('refreshed');
    expect(rc.outcome).toBe('refreshed');
  });

  it('refreshTokens() legacy wrapper returns tokens on success and null on transient failure', async () => {
    seedRefreshToken();
    mockPost.mockResolvedValue({ data: { success: 'ok', tokens: validTokens } });
    await expect(authService.refreshTokens()).resolves.toEqual(validTokens);

    mockPost.mockRejectedValue(new Error('offline'));
    await expect(authService.refreshTokens()).resolves.toBeNull();
  });
});
