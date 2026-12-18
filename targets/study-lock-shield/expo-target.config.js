/**
 * Study lock — ShieldConfiguration extension. Draws the Learnrithm-branded
 * screen shown over a blocked app during a study session.
 *
 * Bundle id: com.learnrithm.learnrithmai.studylockshield
 * Needs Apple's Family Controls entitlement for this id too.
 *
 * @type {import('@bacons/apple-targets/app.plugin').ConfigFunction}
 */
module.exports = (config) => ({
  type: 'shield-config',
  name: 'StudyLockShield',
  displayName: 'Learnrithm Study Lock',
  bundleIdentifier: '.studylockshield',
  deploymentTarget: '16.4',
  frameworks: ['ManagedSettings', 'ManagedSettingsUI', 'FamilyControls'],
  images: {
    StudyLockIcon: '../../icon.png',
  },
  entitlements: {
    'com.apple.security.application-groups':
      config.ios.entitlements['com.apple.security.application-groups'],
    ...(process.env.STUDY_LOCK_FAMILY_CONTROLS === 'false'
      ? {}
      : { 'com.apple.developer.family-controls': true }),
  },
});
