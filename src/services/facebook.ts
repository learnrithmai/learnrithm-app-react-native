/**
 * Facebook SDK Service
 *
 * Minimal wrapper for react-native-fbsdk-next (App Events + attribution only).
 * The native SDK auto-initializes at process start (isAutoInitEnabled) and
 * auto-logs Install / App Launch / session events. This service:
 *   - completes JS-side init (Settings.initializeSDK)
 *   - syncs AdvertiserTrackingEnabled (ATE) with the iOS ATT prompt result
 *   - links the app user id to Meta's identity graph (same raw id the backend
 *     hashes as extern_id in Meta CAPI events — identity linkage only, NOT
 *     event deduplication)
 *
 * Deliberately NO logEvent/logPurchase: purchases are reported to Meta exactly
 * once, by the backend Conversions API (RevenueCat webhook). The SDK's
 * automatic In-App Purchase logging is disabled via the Meta app dashboard
 * toggle (which overrides the code-side autoLogAppEventsEnabled flag).
 *
 * No env-var gate: native config comes entirely from app.json via the config
 * plugin. A JS env check would only create silent no-op traps.
 *
 * Docs: https://github.com/thebergamo/react-native-fbsdk-next
 */

import { Platform } from 'react-native';
import { Settings, AppEventsLogger } from 'react-native-fbsdk-next';
import { attService } from './att';

/** Max time setUserId waits for a pending initialization (cold-start race). */
const INIT_WAIT_TIMEOUT_MS = 5000;

class FacebookService {
  private isInitialized = false;
  private initPromise: Promise<void> | null = null;

  /**
   * Complete JS-side SDK initialization and sync ATE from the current ATT
   * status. Safe to call repeatedly; only the first call initializes.
   */
  async initialize(): Promise<boolean> {
    if (this.isInitialized) {
      return true;
    }

    // Store the pending promise BEFORE awaiting so a setUserId racing with
    // this init can wait on it (cold-start auto-login can beat app-start init).
    const doInit = (async () => {
      Settings.initializeSDK();
    })();
    this.initPromise = doInit;

    try {
      await doInit;
      this.isInitialized = true;
      console.log('[Facebook] SDK initialized');

      // Best-effort ATE sync; failures logged, never thrown.
      await this.syncAdvertiserTrackingFromATT();
      return true;
    } catch (error) {
      console.error('[Facebook] Initialization failed:', error);
      this.initPromise = null;
      return false;
    }
  }

  /**
   * Sync AdvertiserTrackingEnabled with the iOS ATT prompt outcome.
   *  - granted     → ATE true
   *  - denied      → ATE false
   *  - undetermined → NO call (prompt not yet shown; WelcomeScreen sync will
   *                   set it once resolved)
   * Android: no-op (no ATT concept; ATE stays Meta-default true —
   * fbsdk-next's setAdvertiserTrackingEnabled is itself an Android no-op).
   */
  async syncAdvertiserTrackingFromATT(): Promise<void> {
    if (Platform.OS !== 'ios') {
      return;
    }

    try {
      const status = await attService.getStatus();
      if (status === 'undetermined') {
        return;
      }

      await Settings.setAdvertiserTrackingEnabled(status === 'granted');
      console.log('[Facebook] ATE synced from ATT:', status);
    } catch (error) {
      console.warn('[Facebook] ATE sync failed:', error);
    }
  }

  /**
   * Link the app user id to Meta's identity graph. Use the SAME raw user id
   * the backend hashes (sha256) as extern_id in Meta CAPI events.
   */
  async setUserId(userId: string): Promise<void> {
    try {
      await this.waitForInit();
      AppEventsLogger.setUserID(userId);
    } catch (error) {
      console.warn('[Facebook] setUserId failed:', error);
    }
  }

  /** Unlink the user id. clearUserID() is deprecated in v13 — use null. */
  async clearUserId(): Promise<void> {
    try {
      await this.waitForInit();
      AppEventsLogger.setUserID(null);
    } catch (error) {
      console.warn('[Facebook] clearUserId failed:', error);
    }
  }

  /**
   * Log a trial start to Meta App Events. Fired from the paywall's
   * onPurchaseCompleted when the purchase includes a trial period.
   *
   * Dedup note: the backend Meta CAPI also fires StartTrial on the RC
   * webhook (INITIAL_PURCHASE with period_type=trial). Meta deduplicates
   * CAPI vs SDK events when the event_id matches — pass the RC transaction
   * ID here so both sides use the same id and Meta sees exactly one.
   */
  async logTrialStarted(params: {
    transactionId?: string;
    value?: number;
    currency?: string;
    productId?: string;
  }): Promise<void> {
    try {
      await this.waitForInit();
      AppEventsLogger.logEvent('StartTrial', {
        ...(params.transactionId ? { _eventID: params.transactionId } : {}),
        ...(params.value !== undefined ? { _valueToSum: params.value } : {}),
        ...(params.currency ? { currency: params.currency } : {}),
        ...(params.productId ? { product_id: params.productId } : {}),
      });
      console.log('[Facebook] StartTrial logged');
    } catch (error) {
      console.warn('[Facebook] StartTrial failed:', error);
    }
  }

  /**
   * Log signup/registration completion to Meta App Events.
   * Fired after the user successfully creates an account (any method).
   * Standard Meta event — lets ad sets optimize for registrations.
   */
  async logRegistration(method: string): Promise<void> {
    try {
      await this.waitForInit();
      AppEventsLogger.logEvent('CompleteRegistration', { method });
      console.log('[Facebook] CompleteRegistration logged');
    } catch (error) {
      console.warn('[Facebook] CompleteRegistration failed:', error);
    }
  }

  /**
   * Wait for a pending initialization (bounded). On timeout, log a warning
   * and proceed anyway — native auto-init means the call usually still lands.
   */
  private async waitForInit(): Promise<void> {
    if (!this.initPromise) {
      return;
    }

    let timedOut = false;
    await Promise.race([
      this.initPromise,
      new Promise<void>((resolve) =>
        setTimeout(() => {
          timedOut = true;
          resolve();
        }, INIT_WAIT_TIMEOUT_MS)
      ),
    ]);
    if (timedOut) {
      console.warn('[Facebook] Init wait timed out; attempting call anyway');
    }
  }

  /** Whether JS-side initialization has completed. */
  isReady(): boolean {
    return this.isInitialized;
  }
}

// Export singleton instance
export const facebookService = new FacebookService();

/**
 * Initialize the Facebook SDK early in app lifecycle.
 * Call from the app entry point (see _layout.tsx).
 */
export const initializeFacebook = async (): Promise<void> => {
  try {
    await facebookService.initialize();
  } catch (error) {
    console.error('[Facebook] Initialization failed:', error);
  }
};

/** Re-sync ATE after the ATT prompt resolves (WelcomeScreen). iOS only. */
export const syncFacebookAdvertiserTracking = async (): Promise<void> => {
  await facebookService.syncAdvertiserTrackingFromATT();
};

/** Link user id for Meta identity attribution (AuthContext, post-login). */
export const setFacebookUserId = async (userId: string): Promise<void> => {
  await facebookService.setUserId(userId);
};

/** Unlink user id (AuthContext logout). */
export const clearFacebookUserId = async (): Promise<void> => {
  await facebookService.clearUserId();
};
