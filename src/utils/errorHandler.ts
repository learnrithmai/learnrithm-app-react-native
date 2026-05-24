export interface AppError {
  code: string;
  message: string;
  details?: any;
  retryable: boolean;
}

export const parseApiError = (error: any): AppError => {
  if (error.response) {
    // Server responded with error
    const status = error.response.status;
    const data = error.response.data;

    switch (status) {
      case 400:
        return {
          code: 'BAD_REQUEST',
          message: data.message || 'Invalid request. Please check your input.',
          details: data.details,
          retryable: false
        };
      case 401:
        return {
          code: 'UNAUTHORIZED',
          message: 'Please log in again.',
          retryable: false
        };
      case 429:
        return {
          code: 'RATE_LIMIT',
          message: 'Too many requests. Please wait a moment.',
          retryable: true
        };
      case 500:
        return {
          code: 'SERVER_ERROR',
          message: 'Server error. Please try again later.',
          retryable: true
        };
      case 503:
        return {
          code: 'SERVICE_UNAVAILABLE',
          message: 'AI service temporarily unavailable. Please try again.',
          retryable: true
        };
      default:
        return {
          code: 'UNKNOWN_ERROR',
          message: data.message || 'An unexpected error occurred.',
          details: data,
          retryable: status >= 500
        };
    }
  } else if (error.request) {
    // Network error
    return {
      code: 'NETWORK_ERROR',
      message: 'Network error. Please check your connection.',
      retryable: true
    };
  } else {
    // Other errors
    return {
      code: 'CLIENT_ERROR',
      message: error.message || 'An error occurred.',
      retryable: false
    };
  }
};

export const getRetryDelay = (attemptNumber: number): number => {
  // Exponential backoff: 2^attempt * 1000ms, max 30 seconds
  return Math.min(Math.pow(2, attemptNumber) * 1000, 30000);
};

export const shouldRetry = (error: AppError, attemptNumber: number): boolean => {
  if (!error.retryable) return false;
  if (attemptNumber >= 3) return false; // Max 3 retries
  return true;
};
