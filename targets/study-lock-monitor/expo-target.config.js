/**
 * Study lock — DeviceActivityMonitor extension. Lifts the app shield when a
 * study session's schedule ends, even if the app is not running.
 *
 * Bundle id: com.learnrithm.learnrithmai.studylockmonitor
 * Needs Apple's Family Controls entitlement for this id too (see
 * modules/learnrithm-study-lock). STUDY_LOCK_FAMILY_CONTROLS=false builds
 * without it (the target still compiles; the lock just stays off).
 *
 * @type {import('@bacons/apple-targets/app.plugin').ConfigFunction}
 */
module.exports = (config) => ({
  type: 'device-activity-monitor',
  name: 'StudyLockMonitor',
  displayName: 'Learnrithm Study Lock',
  bundleIdentifier: '.studylockmonitor',
  deploymentTarget: '16.4',
  frameworks: ['DeviceActivity', 'ManagedSettings', 'FamilyControls'],
  entitlements: {
    'com.apple.security.application-groups':
      config.ios.entitlements['com.apple.security.application-groups'],
    ...(process.env.STUDY_LOCK_FAMILY_CONTROLS === 'false'
      ? {}
      : { 'com.apple.developer.family-controls': true }),
  },
});
