// src/services/appReview.ts
import { Platform, Linking } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import * as StoreReview from 'expo-store-review';

const ANDROID_PACKAGE = 'com.learnrithmai.learnrithmaiteacher';
const PLAY_STORE_URL = `https://play.google.com/store/apps/details?id=${ANDROID_PACKAGE}`;
const APP_STORE_URL = process.env.EXPO_PUBLIC_APP_STORE_URL ?? '';

export type AppReviewResult = 'native' | 'store' | 'none';

/**
 * Open the platform store listing directly. Deterministic — it always works
 * once the app is published, regardless of the native review quota.
 */
export async function openStoreListing(): Promise<boolean> {
  const url = Platform.OS === 'android' ? PLAY_STORE_URL : APP_STORE_URL;
  if (!url) return false;
  const canOpen = await Linking.canOpenURL(url).catch(() => false);
  if (!canOpen) return false;
  await Linking.openURL(url).catch(() => undefined);
  return true;
}

/**
 * Request a rating. Prefers the native in-app review dialog
 * (SKStoreReviewController on iOS, Google Play In-App Review on Android) so the
 * user never leaves the app, and falls back to the store listing when the
 * native flow is unavailable.
 *
 * IMPORTANT — both Apple and Google throttle the native dialog and may silently
 * choose NOT to show it (per-user quota, or the user has already reviewed).
 * There is no callback telling you whether it appeared. For a guaranteed
 * action, call openStoreListing() instead. The native dialog also requires the
 * app to be LIVE in the store; it may not render in dev / internal builds.
 */
export async function requestAppReview(): Promise<AppReviewResult> {
  try {
    if (await StoreReview.isAvailableAsync()) {
      await StoreReview.requestReview();
      return 'native';
    }
  } catch {
    // Native flow threw — fall back to the store listing.
  }
  const opened = await openStoreListing();
  return opened ? 'store' : 'none';
}

// --- Auto-prompt (positive-moment) gate --------------------------------------

const REVIEW_LAST_PROMPTED_AT = 'app_review_last_prompted_at';
const REVIEW_PROMPTED_VERSION = 'app_review_prompted_version';
const MIN_DAYS_BETWEEN_PROMPTS = 60;

/**
 * Auto-prompt the native in-app review behind a frequency gate. Call this at a
 * "positive moment" (e.g. right after the user finishes a quiz). Fire-and-
 * forget — it never throws and never blocks the calling flow.
 *
 * Gate rules (your own anti-waste limits, separate from the OS quota):
 *  - only when the native review API is available
 *  - at most once per app version
 *  - at least MIN_DAYS_BETWEEN_PROMPTS days since the last prompt
 *
 * Returns true when a "display opportunity" was recorded (you asked the OS to
 * show the dialog). The OS may still silently suppress it — see requestAppReview.
 */
export async function maybePromptReview(): Promise<boolean> {
  try {
    if (!(await StoreReview.isAvailableAsync())) return false;

    const appVersion = Constants.expoConfig?.version ?? '0';
    if ((await AsyncStorage.getItem(REVIEW_PROMPTED_VERSION)) === appVersion) {
      return false;
    }

    const lastAt = await AsyncStorage.getItem(REVIEW_LAST_PROMPTED_AT);
    if (lastAt) {
      const days = (Date.now() - new Date(lastAt).getTime()) / 86_400_000;
      if (days < MIN_DAYS_BETWEEN_PROMPTS) return false;
    }

    await StoreReview.requestReview();
    await AsyncStorage.setItem(REVIEW_LAST_PROMPTED_AT, new Date().toISOString());
    await AsyncStorage.setItem(REVIEW_PROMPTED_VERSION, appVersion);
    return true;
  } catch {
    return false;
  }
}

// --- Success-moment prompt -----------------------------------------------------

const SUCCESS_PROMPTED_AT = 'app_review_success_prompted_at';
const SUCCESS_MIN_SCORE = 80;
const SUCCESS_MIN_DAYS_AFTER_ANY_PROMPT = 3;
const SUCCESS_MIN_DAYS_BETWEEN = 45;

function daysSince(iso: string | null): number {
  if (!iso) return Infinity;
  const t = new Date(iso).getTime();
  return Number.isFinite(t) ? (Date.now() - t) / 86_400_000 : Infinity;
}

/**
 * Ask for a rating right after a real win (a quiz score of 80%+). Separate gate
 * from maybePromptReview(), because the onboarding prompt already uses that
 * one's once-per-version slot before the student has done anything.
 * Never throws; the OS may still silently suppress the dialog.
 */
export async function maybePromptReviewAfterSuccess(scorePercent: number): Promise<boolean> {
  try {
    if (!(scorePercent >= SUCCESS_MIN_SCORE)) return false;
    if (!(await StoreReview.isAvailableAsync())) return false;
    if (daysSince(await AsyncStorage.getItem(SUCCESS_PROMPTED_AT)) < SUCCESS_MIN_DAYS_BETWEEN) return false;
    if (daysSince(await AsyncStorage.getItem(REVIEW_LAST_PROMPTED_AT)) < SUCCESS_MIN_DAYS_AFTER_ANY_PROMPT) return false;

    await StoreReview.requestReview();
    const now = new Date().toISOString();
    await AsyncStorage.setItem(SUCCESS_PROMPTED_AT, now);
    await AsyncStorage.setItem(REVIEW_LAST_PROMPTED_AT, now);
    return true;
  } catch {
    return false;
  }
}
