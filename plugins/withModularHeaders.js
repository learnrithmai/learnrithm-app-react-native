const { withDangerousMod, WarningAggregator } = require('@expo/config-plugins');

/**
 * Fix Firebase Swift pods integration for Expo SDK 56 (2026)
 * Solution from: https://github.com/invertase/react-native-firebase/issues/8883
 *
 * React Native 0.83+ introduced prebuilt core as default (RCT_USE_PREBUILT_RNCORE=1)
 * This conflicts with Firebase Swift pods - need to disable prebuilt core
 */
function withModularHeaders(config) {
  return withDangerousMod(config, [
    'ios',
    (config) => {
      const fs = require('fs');
      const path = require('path');

      const podfilePath = path.join(config.modRequest.platformProjectRoot, 'Podfile');

      if (fs.existsSync(podfilePath)) {
        let podfileContent = fs.readFileSync(podfilePath, 'utf8');

        // Add RCT_USE_PREBUILT_RNCORE=0 to disable prebuilt React Native core
        // This fixes Firebase Swift pod integration issues in Expo SDK 56
        if (!podfileContent.includes('RCT_USE_PREBUILT_RNCORE=0')) {
          // Find a good insertion point after the requires
          const patterns = [
            /require.*expo.*autolinking/,
            /require.*react_native_pods/,
          ];

          let insertIndex = -1;
          for (const pattern of patterns) {
            const match = podfileContent.match(pattern);
            if (match) {
              const matchIndex = podfileContent.indexOf(match[0]);
              const newlineAfterMatch = podfileContent.indexOf('\n', matchIndex);
              if (newlineAfterMatch !== -1) {
                insertIndex = newlineAfterMatch + 1;
                break;
              }
            }
          }

          // Fallback: insert at the beginning
          if (insertIndex === -1) {
            insertIndex = 0;
          }

          const insertText = `# Fix Firebase Swift pods (AppCheckCore, FirebaseCoreInternal) for Expo SDK 56
# React Native 0.83+ prebuilt core conflicts with Firebase - disable it
# Solution: https://github.com/invertase/react-native-firebase/issues/8883
ENV['RCT_USE_PREBUILT_RNCORE'] = '0'

`;

          podfileContent = podfileContent.slice(0, insertIndex) + insertText + podfileContent.slice(insertIndex);
          fs.writeFileSync(podfilePath, podfileContent);
        }
      }

      return config;
    },
  ]);
}

module.exports = withModularHeaders;