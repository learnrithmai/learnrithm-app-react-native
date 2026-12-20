/**
 * Firebase Remote Config Service
 *
 * Centralized Remote Config integration for Learnrithm.
 * Controls paywall copy, feature flags, and A/B test parameters
 * without requiring an app store update.
 *
 * Usage:
 *   import { remoteConfig } from '@/services/remoteConfig';
 *   const headline = remoteConfig.getString('paywall_headline');
 */

import remoteConfigModule from '@react-native-firebase/remote-config';

// ─── Default Values ────────────────────────────────────────────────────────────
// These are the fallback values used when the device is offline
// or before the first successful fetch.
// Keep them in sync with what you set in the Firebase Console.
export const REMOTE_CONFIG_DEFAULTS = {
  // ── Paywall / Conversion ────────────────────────────────────────────────────
  /** Main headline shown on the paywall */
  paywall_headline: 'Unlock Your Full Potential',
  /** Sub-headline / value proposition */
  paywall_subheadline: 'Join thousands of learners achieving more every day',
  /** CTA button label for the primary plan */
  paywall_cta_label: 'Start Free Trial',
  /** Whether to highlight the annual plan by default */
  paywall_highlight_annual: true,
  /** Badge text shown on the recommended plan (empty = no badge) */
  paywall_badge_text: 'Best Value',
  /** Whether to show a countdown timer on the paywall (urgency) */
  paywall_show_timer: false,
  /** Number of minutes for the countdown timer */
  paywall_timer_minutes: 10,
  /** Whether to show social proof (e.g. "10,000+ students") */
  paywall_show_social_proof: true,
  /** Social proof string */
  paywall_social_proof_text: '10,000+ students already learning',
  /** Whether to show money-back guarantee badge */
  paywall_show_guarantee: true,
  /**
   * End-of-onboarding paywall strictness.
   * 'soft' = the X dismisses to the dashboard.
   * 'hard' = the user must subscribe/restore to reach the dashboard
   *          (the close button is hidden and dismissal is blocked).
   */
  paywall_mode: 'soft',

  // ── Onboarding ──────────────────────────────────────────────────────────────
  /** Which onboarding variant to show: 'default' | 'quiz_first' | 'video_first' */
  onboarding_variant: 'default',
  /** Whether to show a paywall at the end of onboarding */
  onboarding_show_paywall: true,
  /** Number of free quizzes before soft-gating */
  free_quiz_limit: 3,

  // ── Feature Flags ───────────────────────────────────────────────────────────
  /** Master switch for Hola ad banners (ChatAdBanner renders nothing when off) */
  feature_ads: true,
  /**
   * Android-specific ad switch. Ads render on Android only when BOTH
   * feature_ads and feature_ads_android are true.
   */
  feature_ads_android: true,
  /** Hola (TPC) ads on/off, independent of Koah. Off: Koah fills the slots alone. */
  feature_ads_hola: true,
  /** Koah ads on/off, independent of Hola. Off: Hola alone, no Koah fallback. */
  feature_ads_koah: true,
  /** Enable AI Helper feature */
  feature_ai_helper: true,
  /** Enable streak gamification */
  feature_streaks: true,
  /** Enable daily challenge push notifications */
  feature_daily_challenge_notifications: true,
  /** Enable in-app review prompt */
  feature_store_review_prompt: true,
  /** Minimum quiz completions before showing store review prompt */
  store_review_min_completions: 5,

  // ── Forced Updates ────────────────────────────────────────────────────────
  /**
   * Minimum required app version (semver 'X.Y.Z'). '0.0.0' never forces.
   * When the installed binary is older, ForceUpdateGate blocks the whole app
   * behind a non-dismissable "Update Now" button that deep-links to the store.
   */
  min_version_ios: '0.0.0',
  min_version_android: '0.0.0',

  // ── Dashboard ───────────────────────────────────────────────────────────────
  /** Show a promotional banner on dashboard */
  dashboard_promo_banner_enabled: false,
  /** Promo banner text */
  dashboard_promo_banner_text: '🎉 Limited offer: 50% off annual plan!',
  /** Promo banner deep link */
  dashboard_promo_banner_link: '/pricing',
} as const;

export type RemoteConfigKey = keyof typeof REMOTE_CONFIG_DEFAULTS;
export type RemoteConfigDefaults = typeof REMOTE_CONFIG_DEFAULTS;

// ─── Minimum fetch interval ────────────────────────────────────────────────────
/** In production: 1 hour. In dev: 0 seconds (always fetch fresh). */
const FETCH_INTERVAL_SECONDS = __DEV__ ? 0 : 3600;

// ─── Service Class ─────────────────────────────────────────────────────────────
class RemoteConfigService {
  private initialized = false;

  /**
   * Initialize and fetch Remote Config values.
   * Call once during app startup (e.g. in _layout.tsx).
   */
  async initialize(): Promise<void> {
    if (this.initialized) return;

    try {
      const rc = remoteConfigModule();

      // Set in-app defaults so app works offline
      await rc.setDefaults(REMOTE_CONFIG_DEFAULTS as Record<string, any>);

      // Configure fetch settings
      await rc.setConfigSettings({
        minimumFetchIntervalMillis: FETCH_INTERVAL_SECONDS * 1000,
        fetchTimeMillis: 30_000, // 30s network timeout
      });

      // Fetch and activate — use previously cached values immediately,
      // then fetch fresh values in background for next launch
      const fetchedRemotely = await rc.fetchAndActivate();
      this.initialized = true;

      console.log(
        '[RemoteConfig] ✅ Initialized.',
        fetchedRemotely ? 'Fetched fresh values from Firebase.' : 'Using cached/default values.'
      );
    } catch (error) {
      console.warn('[RemoteConfig] ⚠️ Initialization failed, using defaults:', error);
      // Don't throw — app continues with defaults
      this.initialized = true;
    }
  }

  /**
   * Get a string value from Remote Config.
   */
  getString(key: RemoteConfigKey): string {
    try {
      const value = remoteConfigModule().getValue(key);
      return value.asString() || String(REMOTE_CONFIG_DEFAULTS[key]);
    } catch {
      return String(REMOTE_CONFIG_DEFAULTS[key]);
    }
  }

  /**
   * Get a boolean value from Remote Config.
   */
  getBoolean(key: RemoteConfigKey): boolean {
    try {
      const value = remoteConfigModule().getValue(key);
      return value.asBoolean();
    } catch {
      return Boolean(REMOTE_CONFIG_DEFAULTS[key]);
    }
  }

  /**
   * Get a number value from Remote Config.
   */
  getNumber(key: RemoteConfigKey): number {
    try {
      const value = remoteConfigModule().getValue(key);
      return value.asNumber();
    } catch {
      return Number(REMOTE_CONFIG_DEFAULTS[key]);
    }
  }

  /**
   * Get all Remote Config values as a typed object.
   * Useful for logging / debugging the active config.
   */
  getAll(): RemoteConfigDefaults {
    const result = {} as Record<string, unknown>;
    for (const key of Object.keys(REMOTE_CONFIG_DEFAULTS) as RemoteConfigKey[]) {
      const defaultVal = REMOTE_CONFIG_DEFAULTS[key];
      if (typeof defaultVal === 'boolean') {
        result[key] = this.getBoolean(key);
      } else if (typeof defaultVal === 'number') {
        result[key] = this.getNumber(key);
      } else {
        result[key] = this.getString(key);
      }
    }
    return result as RemoteConfigDefaults;
  }
}

// ─── Singleton Export ──────────────────────────────────────────────────────────
export const remoteConfig = new RemoteConfigService();

/** True when the end-of-onboarding paywall is in 'hard' mode (must subscribe). */
export const isHardPaywall = (): boolean =>
  remoteConfig.getString('paywall_mode') === 'hard';

/** True when Hola ad banners should render (Remote Config kill-switch). */
export const areAdsEnabled = (): boolean =>
  remoteConfig.getBoolean('feature_ads');

/** True when Android specifically should render ad banners (default off). */
export const areAndroidAdsEnabled = (): boolean =>
  remoteConfig.getBoolean('feature_ads_android');

/** Per-network switches (Firebase Remote Config); both default on. */
export const isHolaEnabled = (): boolean => remoteConfig.getBoolean('feature_ads_hola');
export const isKoahEnabled = (): boolean => remoteConfig.getBoolean('feature_ads_koah');
