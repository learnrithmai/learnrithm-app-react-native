const { withDangerousMod, WarningAggregator } = require('@expo/config-plugins');

/**
 * Fix Firebase Swift pods integration issue
 * Solution from: https://stackoverflow.com/questions/72289521/swift-pods-cannot-yet-be-integrated-as-static-libraries-firebasecoreinternal-lib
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

        // Add use_frameworks! :linkage => :pod to fix Swift pod integration
        if (!podfileContent.includes('use_frameworks! :linkage => :pod')) {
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

          const insertText = `# Fix Firebase Swift pods (AppCheckCore, FirebaseCoreInternal) integration
# These Swift pods depend on GoogleUtilities which doesn't define modules
use_frameworks! :linkage => :pod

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