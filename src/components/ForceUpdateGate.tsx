/**
 * ForceUpdateGate
 *
 * Non-dismissable full-screen gate shown when the installed binary is older
 * than the Remote Config minimum (`min_version_ios` / `min_version_android`,
 * default '0.0.0' = never force). The ONLY way out is the Update Now button,
 * which deep-links to the store listing:
 *
 *  - iOS:      itms-apps://itunes.apple.com/app/id6764579820
 *  - Android:  market://details?id=com.learnrithmai.learnrithmaiteacher
 *
 * Wiring: `RootLayoutNav` in `src/app/_layout.tsx` calls `useForceUpdateRequired()`
 * and returns `<ForceUpdateGate />` INSTEAD of the app tree, so nothing below
 * the gate mounts — no navigation, no data fetching, no way around it. The
 * compare is numeric component-wise semver ('1.10.0' > '1.9.9'), not string
 * compare.
 *
 * Fail-open: web never gates; a binary without a readable version never
 * gates; unset/unreadable config falls back to '0.0.0'. The gate appears once
 * `remoteConfig.initialize()` settles (same sync-read + re-read pattern as
 * ChatAdBanner's `feature_ads` gate).
 */

import React, { useEffect, useState } from 'react';
import { Linking, Platform, StyleSheet, Text, View } from 'react-native';
// nativeApplicationVersion lives here in SDK 57 (expo-updates dropped it).
// expo-application ships via expo-notifications, so its native module is in
// every existing binary — safe to reach through an OTA without a rebuild.
import * as Application from 'expo-application';
import { remoteConfig } from '@/services/remoteConfig';
import { Colors } from '@/styles/theme';

/** Minimum required version for the current platform ('0.0.0' when unset). */
function minRequiredVersion(): string {
  return Platform.OS === 'ios'
    ? remoteConfig.getString('min_version_ios')
    : remoteConfig.getString('min_version_android');
}

/**
 * Numeric component-wise semver compare. Negative when a < b, 0 when equal.
 * Intentionally NOT lexicographic: '1.10.0' must sort ABOVE '1.9.0'. Missing
 * components count as 0 ('1.2' === '1.2.0'); non-numeric parts count as 0.
 */
export function compareVersions(a: string, b: string): number {
  const pa = a.split('.').map((p) => parseInt(p, 10) || 0);
  const pb = b.split('.').map((p) => parseInt(p, 10) || 0);
  for (let i = 0; i < 3; i++) {
    const d = (pa[i] || 0) - (pb[i] || 0);
    if (d !== 0) return d;
  }
  return 0;
}

/** True when the installed binary is below the configured minimum. */
function shouldForceUpdate(): boolean {
  if (Platform.OS === 'web') return false;
  const current = Application.nativeApplicationVersion;
  if (!current) return false;
  return compareVersions(current, minRequiredVersion()) < 0;
}

/**
 * True when the app must be force-updated. Synchronous read covers the common
 * case (the root layout initializes config at startup); the effect re-reads
 * once initialize() settles so publishing a new minimum in the Firebase
 * Console gates already-running installs on their next launch.
 */
export function useForceUpdateRequired(): boolean {
  const [required, setRequired] = useState(shouldForceUpdate);

  useEffect(() => {
    let cancelled = false;
    remoteConfig.initialize().finally(() => {
      if (!cancelled) setRequired(shouldForceUpdate());
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return required;
}

/** Store listing deep-links. Android uses the market:// scheme (Play Store app). */
const STORE_URLS = {
  ios: 'itms-apps://itunes.apple.com/app/id6764579820',
  android: 'market://details?id=com.learnrithmai.learnrithmaiteacher',
} as const;

export default function ForceUpdateGate() {
  const openStore = () => {
    const url = Platform.OS === 'android' ? STORE_URLS.android : STORE_URLS.ios;
    Linking.openURL(url).catch((err) => {
      console.warn('[ForceUpdateGate] Failed to open store URL:', err);
    });
  };

  return (
    <View style={styles.container}>
      <View style={styles.badge}>
        <Text style={styles.badgeText}>Update required</Text>
      </View>
      <Text style={styles.title}>A new version of Learnrithm is ready</Text>
      <Text style={styles.body}>
        This version is no longer supported. Update to the latest release to
        keep learning — it only takes a moment.
      </Text>
      <Text style={styles.button} onPress={openStore}>
        Update Now
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background.primary,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  badge: {
    backgroundColor: Colors.primaryLight,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 6,
    marginBottom: 20,
  },
  badgeText: {
    color: Colors.primaryDark,
    fontSize: 13,
    fontWeight: '600',
  },
  title: {
    color: Colors.text.primary,
    fontSize: 26,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: 12,
  },
  body: {
    color: Colors.text.secondary,
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
    marginBottom: 32,
  },
  button: {
    backgroundColor: Colors.primary,
    color: Colors.text.inverse,
    fontSize: 16,
    fontWeight: '700',
    paddingVertical: 16,
    paddingHorizontal: 48,
    borderRadius: 999,
    overflow: 'hidden',
    textAlign: 'center',
  },
});
