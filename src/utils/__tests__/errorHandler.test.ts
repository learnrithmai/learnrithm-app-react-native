import { parseApiError, getRetryDelay, shouldRetry } from '../errorHandler';

describe('parseApiError', () => {
  it('should parse 400 error', () => {
    const error = {
      response: {
        status: 400,
        data: { message: 'Bad request' }
      }
    };

    const result = parseApiError(error);
    expect(result.code).toBe('BAD_REQUEST');
    expect(result.retryable).toBe(false);
  });

  it('should parse 401 error', () => {
    const error = {
      response: {
        status: 401,
        data: {}
      }
    };

    const result = parseApiError(error);
    expect(result.code).toBe('UNAUTHORIZED');
    expect(result.retryable).toBe(false);
  });

  it('should parse 429 rate limit error', () => {
    const error = {
      response: {
        status: 429,
        data: { message: 'Too many requests' }
      }
    };

    const result = parseApiError(error);
    expect(result.code).toBe('RATE_LIMIT');
    expect(result.retryable).toBe(true);
  });

  it('should parse 500 server error', () => {
    const error = {
      response: {
        status: 500,
        data: { message: 'Internal server error' }
      }
    };

    const result = parseApiError(error);
    expect(result.code).toBe('SERVER_ERROR');
    expect(result.retryable).toBe(true);
  });

  it('should parse network error', () => {
    const error = {
      request: {}
    };

    const result = parseApiError(error);
    expect(result.code).toBe('NETWORK_ERROR');
    expect(result.retryable).toBe(true);
  });

  it('should parse client error', () => {
    const error = {
      message: 'Custom error'
    };

    const result = parseApiError(error);
    expect(result.code).toBe('CLIENT_ERROR');
    expect(result.retryable).toBe(false);
  });
});

describe('getRetryDelay', () => {
  it('should calculate exponential backoff', () => {
    expect(getRetryDelay(0)).toBe(1000);
    expect(getRetryDelay(1)).toBe(2000);
    expect(getRetryDelay(2)).toBe(4000);
    expect(getRetryDelay(3)).toBe(8000);
  });

  it('should cap at 30 seconds', () => {
    expect(getRetryDelay(10)).toBe(30000);
    expect(getRetryDelay(20)).toBe(30000);
  });
});

describe('shouldRetry', () => {
  it('should not retry non-retryable errors', () => {
    const error = {
      code: 'BAD_REQUEST',
      message: 'Invalid request',
      retryable: false
    };

    expect(shouldRetry(error, 0)).toBe(false);
  });

  it('should retry retryable errors within limit', () => {
    const error = {
      code: 'SERVER_ERROR',
      message: 'Server error',
      retryable: true
    };

    expect(shouldRetry(error, 0)).toBe(true);
    expect(shouldRetry(error, 1)).toBe(true);
    expect(shouldRetry(error, 2)).toBe(true);
  });

  it('should not retry after max attempts', () => {
    const error = {
      code: 'SERVER_ERROR',
      message: 'Server error',
      retryable: true
    };

    expect(shouldRetry(error, 3)).toBe(false);
    expect(shouldRetry(error, 4)).toBe(false);
  });
});
