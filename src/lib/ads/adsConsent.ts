/**
 * The user's "personalised ads" choice, stored on this device (no account
 * field yet). null = never asked. Loaded once at startup into memory so ad
 * code can read it synchronously; components re-render on change.
 */
import { useSyncExternalStore } from 'react';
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

export function getAdsConsent(): boolean | null {
  return value;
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
    () => value,
    () => value,
  );
}
