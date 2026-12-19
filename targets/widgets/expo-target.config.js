/**
 * iOS widget extension (WidgetKit + ActivityKit), generated at prebuild by
 * @bacons/apple-targets. Nothing here is committed under ios/.
 *
 * assets/olivia.png (a frame from the Olivia intro video) is bundled as a plain
 * resource by the synchronized target folder and read with Image("olivia").
 *
 * App Group: must match ios.entitlements in app.json and APP_GROUP in
 * src/lib/widgets/constants.ts.
 *
 * @type {import('@bacons/apple-targets/app.plugin').ConfigFunction}
 */
module.exports = (config) => ({
  type: 'widget',
  name: 'LearnrithmWidgets',
  displayName: 'Learnrithm',
  deploymentTarget: '16.4',
  frameworks: ['SwiftUI', 'WidgetKit', 'ActivityKit', 'AppIntents'],
  colors: {
    $accent: '#4F46E5',
    // Follows the phone's light/dark mode, so system text colours stay readable.
    $widgetBackground: { light: '#FFFFFF', dark: '#1C1C1E' },
  },
  entitlements: {
    'com.apple.security.application-groups':
      config.ios.entitlements['com.apple.security.application-groups'],
  },
});
