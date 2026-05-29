// src/lib/sentry/index.ts
import * as Sentry from "@sentry/react-native";
import Constants from 'expo-constants';

// Import the additional integrations from @sentry/react
import {
  inboundFiltersIntegration,
  functionToStringIntegration,
  breadcrumbsIntegration,
} from '@sentry/react';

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
  if (!SENTRY_DSN) {
    console.warn('[Sentry] No DSN provided, Sentry will not be initialized');
    return;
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
    integrations: [
      // Mobile replay integration
      Sentry.mobileReplayIntegration({
        // For pre-launch testing, don't mask
        // Enable masking in production for privacy
        maskAllText: false,
      }),
      // Feedback widget integration
      Sentry.feedbackIntegration({
        // Enable auto-init in development
        autoInject: true,
        // Customization options
        colorScheme: "system",
        formTitle: "Report an Issue",
        submitButtonLabel: "Send Report",
        messagePlaceholder: "Describe what happened...",
      }),
      // Standard integrations
      inboundFiltersIntegration(),
      functionToStringIntegration(),
      breadcrumbsIntegration({
        console: SENTRY_ENVIRONMENT === 'development',
      }),
    ],

    // Breadcrumb filtering
    beforeBreadcrumb: (breadcrumb) => {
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
    beforeSend: (event) => {
      // Log in development for verification
      if (SENTRY_ENVIRONMENT === 'development' && event.exception) {
        console.log('[Sentry] Sending event to Sentry:', event.exception?.values?.[0]?.type);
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
  console.log('[Sentry] Environment:', SENTRY_ENVIRONMENT);
  console.log('[Sentry] Release:', SENTRY_RELEASE);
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