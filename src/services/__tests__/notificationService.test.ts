import { registerExpoToken, handleTokenRefresh, retryPendingTokenUpload } from '../notificationService';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Mock AsyncStorage
jest.mock('@react-native-async-storage/async-storage');

// Mock fetch
global.fetch = jest.fn();

// Setup default mocks
beforeAll(() => {
  // Mock multiRemove
  (AsyncStorage.multiRemove as jest.Mock) = jest.fn().mockResolvedValue(undefined);
});

describe('notificationService', () => {
  const STORAGE_KEYS = {
    EXPO_TOKEN: 'expo_token',
    PENDING_TOKEN_UPLOAD: 'pending_token_upload',
    TOKEN_UPLOAD_ERROR: 'token_upload_error',
    AUTH_ACCESS_TOKEN: 'auth_access_token'
  };

  beforeEach(() => {
    jest.clearAllMocks();
    // Set default environment variable
    process.env.EXPO_PUBLIC_API_URL = 'https://api.test.com';
    // Reset all mocks to default resolved values
    (AsyncStorage.getItem as jest.Mock).mockResolvedValue('fake-access-token');
    (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);
    (AsyncStorage.multiRemove as jest.Mock).mockResolvedValue(undefined);
    (global.fetch as jest.Mock).mockReset();
  });

  it('should register Expo token with backend', async () => {
    const mockToken = 'ExponentPushToken[test123]';
    const mockUserId = 'user123';

    (AsyncStorage.getItem as jest.Mock).mockResolvedValue('fake-access-token');
    (global.fetch as jest.Mock).mockResolvedValue({
      ok: true,
      json: async () => ({ success: true, tokenStored: true })
    });

    const result = await registerExpoToken(mockToken, mockUserId);

    expect(result.success).toBe(true);
    expect(global.fetch).toHaveBeenCalledWith(
      expect.stringContaining('/notifications/expo-token'),
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({
          'Content-Type': 'application/json'
        }),
        body: expect.stringContaining(mockToken)
      })
    );
  });

  it('should handle network errors and store pending upload', async () => {
    (AsyncStorage.getItem as jest.Mock).mockResolvedValue('fake-access-token');
    (global.fetch as jest.Mock).mockRejectedValue(new Error('Network error'));

    const result = await registerExpoToken('ExponentPushToken[test123]', 'user123');

    expect(result.success).toBe(false);
    expect(result.hasPendingUpload).toBe(true);
    expect(AsyncStorage.setItem).toHaveBeenCalledWith(
      STORAGE_KEYS.PENDING_TOKEN_UPLOAD,
      expect.any(String)
    );
  });

  it('should handle token refresh with success status', async () => {
    const newToken = 'ExponentPushToken[newtoken123]';

    const result = await handleTokenRefresh(newToken);

    expect(result).toBe(true);
    expect(AsyncStorage.setItem).toHaveBeenCalledWith(
      STORAGE_KEYS.EXPO_TOKEN,
      newToken
    );
  });

  it('should handle token refresh with error', async () => {
    const newToken = 'ExponentPushToken[newtoken123]';
    (AsyncStorage.setItem as jest.Mock).mockRejectedValue(new Error('Storage error'));

    const result = await handleTokenRefresh(newToken);

    expect(result).toBe(false);
  });

  it('should retry pending token uploads', async () => {
    const pendingToken = 'ExponentPushToken[pending123]';
    const userId = 'user123';

    (AsyncStorage.getItem as jest.Mock)
      .mockResolvedValueOnce(pendingToken)
      .mockResolvedValueOnce('fake-access-token');

    (global.fetch as jest.Mock).mockResolvedValue({
      ok: true,
      json: async () => ({ success: true })
    });

    await retryPendingTokenUpload(userId);

    expect(global.fetch).toHaveBeenCalled();
    expect(AsyncStorage.multiRemove).toHaveBeenCalled();
  });

  it('should handle retry with success status', async () => {
    const pendingToken = 'ExponentPushToken[pending123]';
    const userId = 'user123';

    (AsyncStorage.getItem as jest.Mock)
      .mockResolvedValueOnce(pendingToken)
      .mockResolvedValueOnce('fake-access-token');

    (global.fetch as jest.Mock).mockResolvedValue({
      ok: true,
      json: async () => ({ success: true })
    });

    const result = await retryPendingTokenUpload(userId);

    expect(result).toBe(true);
    expect(AsyncStorage.multiRemove).toHaveBeenCalledWith([
      STORAGE_KEYS.PENDING_TOKEN_UPLOAD,
      STORAGE_KEYS.TOKEN_UPLOAD_ERROR
    ]);
  });

  it('should handle retry with failure status', async () => {
    const pendingToken = 'ExponentPushToken[pending123]';
    const userId = 'user123';

    (AsyncStorage.getItem as jest.Mock)
      .mockResolvedValueOnce(pendingToken)
      .mockResolvedValueOnce('fake-access-token');

    (global.fetch as jest.Mock).mockResolvedValue({
      ok: false,
      status: 500,
      statusText: 'Internal Server Error',
      json: async () => ({ success: false })
    });

    const result = await retryPendingTokenUpload(userId);

    expect(result).toBe(false);
  });

  it('should handle missing API URL gracefully', async () => {
    // Temporarily override the env var
    const originalEnv = process.env.EXPO_PUBLIC_API_URL;
    delete process.env.EXPO_PUBLIC_API_URL;

    const result = await registerExpoToken('ExponentPushToken[test123]', 'user123');

    expect(result.success).toBe(false);
    expect(result.error).toContain('API_URL');

    // Restore the env var
    process.env.EXPO_PUBLIC_API_URL = originalEnv;
  });

  it('should validate token format', async () => {
    const result = await registerExpoToken('invalid-token-format', 'user123');

    expect(result.success).toBe(false);
    expect(result.error).toContain('Invalid Expo token format');
  });

  it('should handle request timeout', async () => {
    (AsyncStorage.getItem as jest.Mock).mockResolvedValue('fake-access-token');

    // Mock fetch to reject with AbortError
    (global.fetch as jest.Mock).mockRejectedValue(
      new DOMException('The operation was aborted', 'AbortError')
    );

    const result = await registerExpoToken('ExponentPushToken[test123]', 'user123');

    expect(result.success).toBe(false);
    expect(result.error).toContain('timeout');
  });

  it('should handle non-Error objects in catch blocks', async () => {
    (AsyncStorage.getItem as jest.Mock).mockResolvedValue('fake-access-token');
    (global.fetch as jest.Mock).mockRejectedValue('String error message');

    const result = await registerExpoToken('ExponentPushToken[test123]', 'user123');

    expect(result.success).toBe(false);
    expect(result.error).toBe('Unknown error');
    expect(result.hasPendingUpload).toBe(true);
  });

  it('should handle Error objects properly', async () => {
    (AsyncStorage.getItem as jest.Mock).mockResolvedValue('fake-access-token');
    (global.fetch as jest.Mock).mockRejectedValue(new Error('Specific error message'));

    const result = await registerExpoToken('ExponentPushToken[test123]', 'user123');

    expect(result.success).toBe(false);
    expect(result.error).toBe('Specific error message');
    expect(result.hasPendingUpload).toBe(true);
  });
});
