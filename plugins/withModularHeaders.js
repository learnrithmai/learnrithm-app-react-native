const { withDangerousMod, WarningAggregator } = require('@expo/config-plugins');

/**
 * Inject use_modular_headers! into the iOS Podfile
 * Required for Firebase Swift pods to import Objective-C dependencies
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

        // Only add use_modular_headers! if it doesn't already exist
        if (!podfileContent.includes('use_modular_headers!')) {
          // Find the line with require File.join for expo/scripts/autolinking
          // and insert use_modular_headers! after it
          const insertAfter = "require File.join(File.dirname(`node --print \"require.resolve('expo/package.json')\"`), \"scripts/autolinking\")";

          if (podfileContent.includes(insertAfter)) {
            podfileContent = podfileContent.replace(
              insertAfter,
              `${insertAfter}\n\n# Enable modular headers for Firebase dependencies\n# Required for Swift pods to import Objective-C dependencies when built as static libraries\nuse_modular_headers!`
            );
            fs.writeFileSync(podfilePath, podfileContent);
          }
        }
      }

      return config;
    },
  ]);
}

module.exports = withModularHeaders;