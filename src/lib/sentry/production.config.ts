/**
 * Sentry Production Configuration
 * Optimized for production environment with proper sampling and filtering
 */

import * as Sentry from '@sentry/react-native';

const SENTRY_PRODUCTION_CONFIG = {
  dsn: process.env.EXPO_PUBLIC_SENTRY_DSN || '',
  environment: process.env.EXPO_PUBLIC_SENTRY_ENVIRONMENT || 'production',
  release: process.env.EXPO_PUBLIC_SENTRY_RELEASE || '1.0.0',

  // Performance monitoring
  tracesSampleRate: parseFloat(process.env.EXPO_PUBLIC_SENTRY_TRACES_SAMPLE_RATE || '0.1'),
  profilesSampleRate: parseFloat(process.env.EXPO_PUBLIC_SENTRY_PROFILES_SAMPLE_RATE || '0.1'),

  // Session replay
  replaySessionSampleRate: parseFloat(process.env.EXPO_PUBLIC_SENTRY_REPLAY_SESSION_SAMPLE_RATE || '0.01'),
  replayOnErrorSampleRate: parseFloat(process.env.EXPO_PUBLIC_SENTRY_REPLAY_ERROR_SAMPLE_RATE || '0.1'),

  // Integrations
  integrations: [
    new Sentry.Replay({
      // Additional Replay configuration
      maskAllText: true,
      blockAllMedia: true,
    }),
    new Sentry.BrowserTracing(),
  ],

  // Error filtering
  beforeSend(event, hint) {
    // Filter out specific errors in production
    if (event.exception) {
      const error = hint.originalException;

      // Filter out network errors that are expected
      if (error instanceof Error && error.message.includes('Network request failed')) {
        // Check if it's a timeout or expected network issue
        if (error.message.includes('timeout') || error.message.includes('ETIMEDOUT')) {
          return null; // Don't send timeout errors to Sentry
        }
      }

      // Filter out errors from third-party scripts
      if (event.tags?.thirdParty === true) {
        return null;
      }

      // Filter out non-production errors
      if (event.environment !== 'production') {
        return null;
      }
    }

    return event;
  },

  // Before send transaction for performance monitoring
  beforeSendTransaction(transaction) {
    // Filter out transactions that are not important
    const transactionName = transaction.transaction;

    // Skip certain transaction names
    const skipTransactions = [
      'health-check',
      'ping',
      'heartbeat',
    ];

    if (skipTransactions.some(name => transactionName?.includes(name))) {
      return null;
    }

    return transaction;
  },

  // Sample rate configuration based on error type
  attachStacktrace: true,

  // Environment-specific configuration
  debug: process.env.EXPO_PUBLIC_SENTRY_DEBUG === 'true',

  // Enable automatic performance monitoring
  autoSessionTracking: true,

  // Enable Session Tracking
  sessionTrackingIntervalMillis: 30000,

  // Enable exception tracking
  enableAutoSessionTracking: true,

  // Enable native error handling
  enableNative: true,

  // Enable native crash handling
  enableNativeCrashHandling: true,

  // Enable watchdog for crashes
  enableWatchdogTerminationTracking: true,

  // Enable app hang tracking
  enableAppHangTracking: true,
  appHangTimeoutInterval: 5000,

  // Capture console logs in production (only errors and warnings)
  captureConsole: {
    levels: ['error', 'warn']
  },
};

// Production-specific error contexts
export const setSentryUserContext = (userId: string, email: string, subscriptionTier?: string) => {
  Sentry.setUser({
    id: userId,
    email: email,
    segment: subscriptionTier || 'free',
    environment: 'production',
  });
};

export const setSentryTag = (key: string, value: string) => {
  Sentry.setTag(key, value);
};

export const setSentryContext = (key: string, context: Record<string, any>) => {
  Sentry.setContext(key, context);
};

export const captureSentryException = (error: Error, context?: Record<string, any>) => {
  if (context) {
    Sentry.setContext('error_context', context);
  }
  Sentry.captureException(error);
};

export const captureSentryMessage = (message: string, level: Sentry.SeverityLevel = 'info') => {
  Sentry.captureMessage(message, level);
};

// Production error breadcrumbs
export const addSentryBreadcrumb = (message: string, category?: string, data?: Record<string, any>) => {
  Sentry.addBreadcrumb({
    message,
    category: category || 'custom',
    level: 'info',
    data,
  });
};

export default SENTRY_PRODUCTION_CONFIG;
