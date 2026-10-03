// src/lib/sentry/index.ts
// Make Sentry imports optional to prevent app crash
let Sentry: any = null;
let ReactSentryIntegrations: any = null;

try {
  Sentry = require("@sentry/react-native");
} catch (error) {
  // Silently skip Sentry loading
}

try {
  ReactSentryIntegrations = require('@sentry/react');
} catch (error) {
  // Silently skip React Sentry loading
}

import Constants from 'expo-constants';

// Get configuration from environment
const SENTRY_DSN = process.env.EXPO_PUBLIC_SENTRY_DSN;
const SENTRY_ENVIRONMENT = process.env.EXPO_PUBLIC_SENTRY_ENVIRONMENT || 'development';
const SENTRY_RELEASE = process.env.EXPO_PUBLIC_SENTRY_RELEASE || '1.0.0';
const SENTRY_DEBUG = process.env.EXPO_PUBLIC_SENTRY_DEBUG === 'true';

// Sample rates (100% for pre-launch, adjust for production scale)
const TRACES_SAMPLE_RATE = parseFloat(process.env.EXPO_PUBLIC_SENTRY_TRACES_SAMPLE_RATE || '1.0');
const PROFILES_SAMPLE_RATE = parseFloat(process.env.EXPO_PUBLIC_SENTRY_PROFILES_SAMPLE_RATE || '1.0');

// Session Replay rates (from Sentry wizard: 10% of sessions, 100% on error)
const REPLAY_SESSION_SAMPLE_RATE = parseFloat(process.env.EXPO_PUBLIC_SENTRY_REPLAY_SESSION_SAMPLE_RATE || '0.1');
const REPLAY_ERROR_SAMPLE_RATE = parseFloat(process.env.EXPO_PUBLIC_SENTRY_REPLAY_ERROR_SAMPLE_RATE || '1.0');

/**
 * Initialize Sentry for React Native
 * Call this as early as possible in the app lifecycle
 */
export const initializeSentry = () => {
  // Check if Sentry is available
  if (!Sentry) {
    return;
  }

  if (!SENTRY_DSN) {
    return;
  }

  try {
    // Prepare integrations array safely
    const integrations: any[] = [];

    // Add mobile replay integration if available
    if (Sentry.mobileReplayIntegration) {
      integrations.push(
        Sentry.mobileReplayIntegration({
          maskAllText: false,
        })
      );
    }

    // Add feedback integration if available
    if (Sentry.feedbackIntegration) {
      integrations.push(
        Sentry.feedbackIntegration({
          colorScheme: "system",
          formTitle: "Report an Issue",
          submitButtonLabel: "Send Report",
          messagePlaceholder: "Describe what happened...",
        })
      );
    }

    // Add standard integrations if available
    if (ReactSentryIntegrations) {
      try {
        if (ReactSentryIntegrations.inboundFiltersIntegration) {
          integrations.push(ReactSentryIntegrations.inboundFiltersIntegration());
        }
        if (ReactSentryIntegrations.functionToStringIntegration) {
          integrations.push(ReactSentryIntegrations.functionToStringIntegration());
        }
        if (ReactSentryIntegrations.breadcrumbsIntegration) {
          integrations.push(
            ReactSentryIntegrations.breadcrumbsIntegration({
              console: false, // Disabled to reduce log noise
            })
          );
        }
      } catch (integError) {
        // Silently skip integration errors
      }
    }

    Sentry.init({
      dsn: SENTRY_DSN,
      environment: SENTRY_ENVIRONMENT,
      release: SENTRY_RELEASE,
      debug: false, // Disabled to reduce console noise

      // Adds more context data to events (IP address, cookies, user, etc.)
      sendDefaultPii: true,

      // Enable Logs (disabled to reduce console noise)
      enableLogs: false,

      // Performance Monitoring
      tracesSampleRate: TRACES_SAMPLE_RATE,

      // Session Replay
      replaysSessionSampleRate: REPLAY_SESSION_SAMPLE_RATE,
      replaysOnErrorSampleRate: REPLAY_ERROR_SAMPLE_RATE,

      // Profiling
      profilesSampleRate: PROFILES_SAMPLE_RATE,

      // Integrations
      integrations: integrations,

      // Breadcrumb filtering
      beforeBreadcrumb: (breadcrumb: any) => {
        // Filter console breadcrumbs in development to reduce noise
        if (SENTRY_ENVIRONMENT === 'development' && breadcrumb.category === 'console') {
          return null;
        }
        return breadcrumb;
      },

      // Initial scope with platform context
      initialScope: {
        tags: {
          platform: 'react-native',
          framework: 'expo',
          'expo.version': Constants.expoConfig?.version,
          'expo.sdk': Constants.expoConfig?.sdkVersion,
        },
      },

      // Error filtering and tag setting
      beforeSend: (event: any) => {
        // Set environment as a tag
        event.tags = event.tags || {};
        event.tags.environment = SENTRY_ENVIRONMENT;
        return event;
      },

      // Attach stacktrace to messages
      attachStacktrace: true,
    });
  } catch (error) {
    // Silently handle initialization errors
  }

};

/**
 * Get current Sentry configuration
 */
export const getSentryConfig = () => ({
  dsn: SENTRY_DSN,
  environment: SENTRY_ENVIRONMENT,
  release: SENTRY_RELEASE,
  tracesSampleRate: TRACES_SAMPLE_RATE,
  profilesSampleRate: PROFILES_SAMPLE_RATE,
  replaySessionSampleRate: REPLAY_SESSION_SAMPLE_RATE,
  replayErrorSampleRate: REPLAY_ERROR_SAMPLE_RATE,
});

/**
 * Safely capture an error with Sentry from anywhere (global error handlers,
 * ad-hoc catch blocks). No-op when the Sentry SDK failed to load or was never
 * initialized (Expo Go, missing DSN). Never throws into the caller.
 */
export const captureError = (error: unknown): void => {
  try {
    if (!Sentry || typeof Sentry.captureException !== 'function') return;
    // isInitialized only exists on newer SDKs — when absent, assume the
    // capture call is safe and let Sentry decide.
    if (typeof Sentry.isInitialized === 'function' && !Sentry.isInitialized()) {
      return;
    }
    Sentry.captureException(error);
  } catch {
    /* capturing must never throw */
  }
};
