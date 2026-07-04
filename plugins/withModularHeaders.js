const { withDangerousMod, WarningAggregator } = require('@expo/config-plugins');

/**
 * Fix Firebase Swift pods (AppCheckCore, FirebaseCoreInternal) integration
 * These Swift pods depend on GoogleUtilities which doesn't define modules
 * Solution: Add use_modular_headers! to Podfile as suggested by the error message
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

        // Add use_modular_headers! to fix Swift pod integration
        // This is exactly what the error message tells us to do
        if (!podfileContent.includes('use_modular_headers!')) {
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

          const insertText = `# Fix Firebase Swift pods (AppCheckCore, FirebaseCoreInternal)
# These Swift pods depend on GoogleUtilities which doesn't define modules
use_modular_headers!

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