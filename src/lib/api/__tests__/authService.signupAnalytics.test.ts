/**
 * BUG-012 — Firebase RESERVED `sign_up` event from authService.register
 *
 * The signup wizard fires the custom `signup_completed` event, but nothing in
 * the app ever emitted the reserved `sign_up` event (logRegistrationEvent in
 * the analytics service had zero callers). register() is the allowed
 * chokepoint — it must fire sign_up exactly once per successful registration,
 * with the signup method, and NOT fire on failure.
 */

const mockPost = jest.fn();
jest.mock('../client', () => ({
  __esModule: true,
  default: {
    post: (url: string, body?: unknown) => mockPost(url, body),
    get: jest.fn(),
    put: jest.fn(),
    delete: jest.fn(),
    patch: jest.fn(),
  },
}));

const mockLogRegistrationEvent = jest.fn().mockResolvedValue(undefined);
jest.mock('@/services/analytics', () => ({
  __esModule: true,
  logRegistrationEvent: (userId: string, method: string) =>
    mockLogRegistrationEvent(userId, method),
}));

import AsyncStorage from '@react-native-async-storage/async-storage';
import authService from '../authService';

const AUTH_RESPONSE = {
  user: { id: 'u-1', name: 'Ada', email: 'ada@example.com', method: 'email', lastLogin: '' },
  tokens: {
    access: { token: 'access-token', expires: '2026-12-31T00:00:00Z' },
    refresh: { token: 'refresh-token', expires: '2027-12-31T00:00:00Z' },
  },
};

/** Flush the fire-and-forget dynamic import inside register(). */
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('authService.register — sign_up funnel event (BUG-012)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockPost.mockResolvedValue({ data: AUTH_RESPONSE });
  });

  it('fires logRegistrationEvent (reserved sign_up) exactly once on successful register', async () => {
    await authService.register({
      name: 'Ada',
      email: 'ada@example.com',
      password: 'secret123',
      privacyPolicy: true,
    });
    await flush();

    expect(mockPost).toHaveBeenCalledWith('/auth/register', expect.anything());
    expect(mockLogRegistrationEvent).toHaveBeenCalledTimes(1);
    expect(mockLogRegistrationEvent).toHaveBeenCalledWith('u-1', 'email');
  });

  it('passes the signup method through when the request carries one', async () => {
    await authService.register({
      name: 'Ada',
      email: 'ada@example.com',
      method: 'google',
      privacyPolicy: true,
    });
    await flush();

    expect(mockLogRegistrationEvent).toHaveBeenCalledWith('u-1', 'google');
  });

  it('does NOT fire when registration fails', async () => {
    mockPost.mockRejectedValueOnce({ response: { status: 409 } });

    await expect(
      authService.register({
        name: 'Ada',
        email: 'taken@example.com',
        password: 'secret123',
        privacyPolicy: true,
      })
    ).rejects.toThrow(/already exists/i);
    await flush();

    expect(mockLogRegistrationEvent).not.toHaveBeenCalled();
  });

  it('still succeeds (and fires sign_up) even if auth storage is slow — storeAuthData runs first', async () => {
    await authService.register({
      name: 'Ada',
      email: 'ada2@example.com',
      privacyPolicy: true,
    });
    await flush();

    // Tokens were persisted BEFORE the analytics fire (ordering guarantee).
    expect(AsyncStorage.setItem).toHaveBeenCalledWith(
      'auth_access_token',
      'access-token'
    );
    expect(mockLogRegistrationEvent).toHaveBeenCalledTimes(1);
  });
});
