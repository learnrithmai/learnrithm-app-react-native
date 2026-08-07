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

export default ({ config }) => {
  const iosConfig = { ...config.ios };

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
    // Expose a runtime flag so JS code can detect the disabled state and skip
    // the native push-token calls (which would otherwise throw or no-op).
    extra: {
      ...config.extra,
      pushNotificationsEnabled: enablePush,
    },
  };
};
