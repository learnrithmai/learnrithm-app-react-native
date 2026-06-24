// src/lib/sentry/index.ts
// Make Sentry imports optional to prevent app crash
let Sentry: any = null;
let ReactSentryIntegrations: any = null;

try {
  Sentry = require("@sentry/react-native");
  console.log('[Sentry] @sentry/react-native loaded successfully');
} catch (error) {
  console.warn('[Sentry] Failed to load @sentry/react-native:', error?.message || error);
}

try {
  ReactSentryIntegrations = require('@sentry/react');
  console.log('[Sentry] @sentry/react integrations loaded successfully');
} catch (error) {
  console.warn('[Sentry] Failed to load @sentry/react:', error?.message || error);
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
    console.warn('[Sentry] Sentry not available, skipping initialization');
    return;
  }

  if (!SENTRY_DSN) {
    console.warn('[Sentry] No DSN provided, Sentry will not be initialized');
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
              console: SENTRY_ENVIRONMENT === 'development',
            })
          );
        }
      } catch (integError) {
        console.warn('[Sentry] Error adding standard integrations:', integError);
      }
    }

    Sentry.init({
      dsn: SENTRY_DSN,
      environment: SENTRY_ENVIRONMENT,
      release: SENTRY_RELEASE,
      debug: SENTRY_DEBUG,

      // Adds more context data to events (IP address, cookies, user, etc.)
      sendDefaultPii: true,

      // Enable Logs
      enableLogs: true,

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
          'expo.version': Constants.expoVersion,
          'expo.sdk': Constants.expoVersion?.split('.')[0], // Major version
        },
      },

      // Error filtering and tag setting
      beforeSend: (event: any) => {
        // Log in development for verification
        if (SENTRY_ENVIRONMENT === 'development' && event.exception) {
          console.log('[Sentry] Sending error to Sentry:', event);
        }
        // Set environment as a tag
        event.tags = event.tags || {};
        event.tags.environment = SENTRY_ENVIRONMENT;
        return event;
      },

      // Attach stacktrace to messages
      attachStacktrace: true,
    });

    console.log('[Sentry] Initialized successfully');
  } catch (error) {
    console.error('[Sentry] Failed to initialize:', error);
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