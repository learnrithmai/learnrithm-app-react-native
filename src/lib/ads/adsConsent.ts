/**
 * The user's "personalised ads" choice, stored on this device (no account
 * field yet). null = never asked. Loaded once at startup into memory so ad
 * code can read it synchronously; components re-render on change.
 */
import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = 'lr_personalised_ads';
let value: boolean | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

// Promise.resolve: tolerate a storage mock/implementation that returns a plain value.
Promise.resolve()
  .then(() => AsyncStorage.getItem(KEY))
  .then((v) => {
    value = v === '1' ? true : v === '0' ? false : null;
    emit();
  })
  .catch(() => {});

// iOS App Tracking Transparency (App Store guideline 5.1.1(iv)): once the
// user asks the app not to track, ALL tracking stops and the app must not
// offer its own tracking setting. So on iOS the personalised-ads choice only
// exists after ATT is "granted"; otherwise it is forced off and hidden.
// null = not read yet (treated as not allowed).
let iosTrackingAllowed: boolean | null = Platform.OS === 'ios' ? null : true;

export function refreshTrackingStatus(): Promise<void> {
  if (Platform.OS !== 'ios') return Promise.resolve();
  return Promise.resolve()
    // Loaded lazily: iOS-only native module (keeps Android/web/tests free of it).
    .then(() => require('expo-tracking-transparency').getTrackingPermissionsAsync())
    .then((r: { granted?: boolean } | undefined) => {
      const allowed = r?.granted === true;
      if (allowed !== iosTrackingAllowed) {
        iosTrackingAllowed = allowed;
        emit();
      }
    })
    .catch(() => {
      if (iosTrackingAllowed !== false) {
        iosTrackingAllowed = false;
        emit();
      }
    });
}
refreshTrackingStatus();

/** May the app show its own personalised-ads choice? (iOS: only after ATT Allow.) */
export function canAskAdsConsent(): boolean {
  return iosTrackingAllowed === true;
}

function effective(): boolean | null {
  return iosTrackingAllowed === true ? value : false;
}

export function getAdsConsent(): boolean | null {
  return effective();
}

export function setAdsConsent(allowed: boolean): void {
  value = allowed;
  emit();
  Promise.resolve()
    .then(() => AsyncStorage.setItem(KEY, allowed ? '1' : '0'))
    .catch(() => {});
}

export function useAdsConsent(): boolean | null {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => effective(),
    () => effective(),
  );
}

export function useCanAskAdsConsent(): boolean {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => iosTrackingAllowed === true,
    () => iosTrackingAllowed === true,
  );
}
