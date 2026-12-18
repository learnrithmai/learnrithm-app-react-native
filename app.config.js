/**
 * Dynamic Expo config.
 *
 * Extends the static app.json and conditionally strips the iOS Push Notifications
 * capability so the app can be built locally with a FREE Apple Developer account.
 *
 * Why: `aps-environment` requires Push Notifications capability, which Apple only
 * grants to PAID ($99/yr) Apple Developer Program memberships. Free accounts
 * cannot get a provisioning profile that includes this entitlement, so any
 * `expo run:ios --device` against a free team fails to sign.
 *
 * Behavior:
 *  - Default (`EXPO_PUBLIC_ENABLE_PUSH_NOTIFICATIONS` unset or 'true'): push
 *    entitlement is kept exactly as declared in app.json. Production-safe.
 *  - `EXPO_PUBLIC_ENABLE_PUSH_NOTIFICATIONS=false`: the iOS entitlement and the
 *    `remote-notification` background mode are removed. App builds & runs on a
 *    free Apple account, but push notifications will NOT work in that build.
 *
 * Usage (free account local build):
 *   EXPO_PUBLIC_ENABLE_PUSH_NOTIFICATIONS=false npx expo prebuild --clean
 *   EXPO_PUBLIC_ENABLE_PUSH_NOTIFICATIONS=false npx expo run:ios --device
 *
 * Usage (production / paid account): no env var needed.
 */
const enablePush =
  process.env.EXPO_PUBLIC_ENABLE_PUSH_NOTIFICATIONS !== 'false';

// Dev builds (local Metro via `npm start`, and `eas build --profile
// development`) skip OTA entirely and use the fast `appVersion` runtime
// policy, so the dev-server manifest resolves instantly instead of
// recomputing the fingerprint on every request (which was timing the
// device out). Production keeps `fingerprint` + EAS Update untouched.
// `APP_VARIANT=development` is set in package.json (start) and eas.json.
const isDev = process.env.APP_VARIANT === 'development';

// Study lock (iOS) needs Apple's Family Controls entitlement on the app and on
// the two study-lock extension targets. Development builds get it
// automatically; App Store / TestFlight builds only sign once Apple has
// approved the Family Controls (Distribution) request for each bundle id.
// Until then, build with STUDY_LOCK_FAMILY_CONTROLS=false: the entitlement is
// left out everywhere and Study lock runs as a plain timer on iOS.
const enableFamilyControls = process.env.STUDY_LOCK_FAMILY_CONTROLS !== 'false';

export default ({ config }) => {
  const iosConfig = { ...config.ios };

  if (!enableFamilyControls && iosConfig.entitlements) {
    const { 'com.apple.developer.family-controls': _fc, ...rest } = iosConfig.entitlements;
    iosConfig.entitlements = rest;
  }

  if (!enablePush) {
    // Remove push entitlement
    if (iosConfig.entitlements) {
      const { 'aps-environment': _omit, ...rest } = iosConfig.entitlements;
      iosConfig.entitlements = rest;
    }

    // Remove remote-notification from background modes
    if (iosConfig.infoPlist?.UIBackgroundModes) {
      iosConfig.infoPlist = {
        ...iosConfig.infoPlist,
        UIBackgroundModes: iosConfig.infoPlist.UIBackgroundModes.filter(
          (mode) => mode !== 'remote-notification'
        ),
      };
    }
  }

  return {
    ...config,
    ios: iosConfig,
    // Dev: no EAS Update (loads straight from Metro) + appVersion runtime
    // policy (fast manifest). Production falls through to app.json
    // (fingerprint + updates).
    ...(isDev
      ? {
          runtimeVersion: { policy: 'appVersion' },
          updates: { enabled: false },
        }
      : {}),
    // Expose a runtime flag so JS code can detect the disabled state and skip
    // the native push-token calls (which would otherwise throw or no-op).
    extra: {
      ...config.extra,
      pushNotificationsEnabled: enablePush,
    },
  };
};
