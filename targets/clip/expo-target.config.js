/**
 * iOS App Clip ("try without installing"), generated at prebuild by
 * @bacons/apple-targets. Pure SwiftUI — no React Native, no pods — so the
 * binary stays far below Apple's 15 MB limit and works from every invocation
 * (QR / App Clip Code / NFC as well as Safari, Messages and the default
 * appclip.apple.com link). Nothing here is committed under ios/.
 *
 * The plugin adds com.apple.developer.parent-application-identifiers itself.
 * App Group: the same one the widgets use; the clip writes its hand-off there
 * (see ClipModel.swift and src/lib/appClip/handoff.ts).
 *
 * @type {import('@bacons/apple-targets/app.plugin').ConfigFunction}
 */
module.exports = (config) => ({
  type: 'clip',
  name: 'LearnrithmClip',
  displayName: 'Learnrithm',
  // Apple requires <parent bundle id>.<suffix>; "Clip" is the Xcode default.
  bundleIdentifier: '.Clip',
  deploymentTarget: '16.4',
  icon: '../../icon.png',
  frameworks: ['SwiftUI', 'StoreKit'],
  colors: {
    $accent: '#0269E0',
  },
  entitlements: {
    'com.apple.developer.associated-domains': ['appclips:app.learnrithm.com'],
    'com.apple.security.application-groups':
      config.ios.entitlements['com.apple.security.application-groups'],
  },
});
