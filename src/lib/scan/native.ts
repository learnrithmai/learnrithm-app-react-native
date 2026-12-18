/**
 * Feature detection for the native document scanner (LearnrithmScanner in
 * modules/learnrithm-live-activity: VisionKit on iOS, ML Kit on Android).
 * Returns null on binaries that do not contain it (older store builds,
 * Expo Go, web, tests) so callers fall back to the document picker.
 */
import { Platform } from 'react-native';
import type { ScannerNativeModule } from './types';

export function getScannerModule(): ScannerNativeModule | null {
  if (Platform.OS !== 'ios' && Platform.OS !== 'android') return null;
  try {
    // Lazy so importing this file never touches expo-modules-core.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { requireOptionalNativeModule } = require('expo-modules-core');
    return requireOptionalNativeModule('LearnrithmScanner') as ScannerNativeModule | null;
  } catch {
    return null;
  }
}

/** True when this binary can open the native scanner. */
export function isScannerAvailable(): boolean {
  const native = getScannerModule();
  if (!native) return false;
  try {
    return Boolean(native.isAvailable());
  } catch {
    return false;
  }
}
