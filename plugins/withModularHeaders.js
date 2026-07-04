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
          // More flexible pattern matching - just find any line with expo autolinking
          const patterns = [
            /require.*expo.*autolinking/,
            /require.*File\.join.*dirname.*node.*print.*expo/,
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

          // Fallback: insert at the beginning of the file after the first line
          if (insertIndex === -1) {
            const firstNewline = podfileContent.indexOf('\n');
            insertIndex = firstNewline !== -1 ? firstNewline + 1 : 0;
          }

          const insertText = '\n# Enable modular headers for Firebase dependencies\n# Required for Swift pods to import Objective-C dependencies when built as static libraries\nuse_modular_headers!\n';

          podfileContent = podfileContent.slice(0, insertIndex) + insertText + podfileContent.slice(insertIndex);
          fs.writeFileSync(podfilePath, podfileContent);
        }
      }

      return config;
    },
  ]);
}

module.exports = withModularHeaders;