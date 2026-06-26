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
          message: data.message || 'Please check your input and try again. Some information might be missing or incorrect.',
          details: data.details,
          retryable: false
        };
      case 401:
        return {
          code: 'UNAUTHORIZED',
          message: 'Your session has expired. Please log in again to continue.',
          retryable: false
        };
      case 403:
        return {
          code: 'FORBIDDEN',
          message: 'You don\'t have permission to access this resource.',
          retryable: false
        };
      case 404:
        return {
          code: 'NOT_FOUND',
          message: 'The requested resource was not found. It may have been moved or deleted.',
          retryable: false
        };
      case 429:
        return {
          code: 'RATE_LIMIT',
          message: 'You\'re making requests too quickly. Please take a break and try again in a moment.',
          retryable: true
        };
      case 500:
        return {
          code: 'SERVER_ERROR',
          message: 'Our servers are experiencing issues. Please try again later.',
          retryable: true
        };
      case 502:
        return {
          code: 'BAD_GATEWAY',
          message: 'Service temporarily unavailable. Please try again in a few moments.',
          retryable: true
        };
      case 503:
        return {
          code: 'SERVICE_UNAVAILABLE',
          message: 'The AI service is temporarily unavailable. Please try again later.',
          retryable: true
        };
      case 504:
        return {
          code: 'GATEWAY_TIMEOUT',
          message: 'The request took too long to process. Please try again.',
          retryable: true
        };
      default:
        return {
          code: 'UNKNOWN_ERROR',
          message: data.message || 'Something unexpected happened. Please try again.',
          details: data,
          retryable: status >= 500
        };
    }
  } else if (error.request) {
    // Network error
    return {
      code: 'NETWORK_ERROR',
      message: 'Unable to connect to the server. Please check your internet connection and try again.',
      retryable: true
    };
  } else {
    // Other errors
    return {
      code: 'CLIENT_ERROR',
      message: error.message || 'Something went wrong. Please try again.',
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
