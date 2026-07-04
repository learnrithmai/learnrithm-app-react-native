const { withDangerousMod } = require('@expo/config-plugins');

/**
 * Fix Firebase Swift pods (AppCheckCore, FirebaseCoreInternal) integration
 * Solution from 2026: Add use_modular_headers! to Podfile
 * Sources:
 * - https://github.com/invertase/react-native-firebase/issues/8051
 * - https://stackoverflow.com/questions/72289521/swift-pods-cannot-yet-be-integrated-as-static-libraries-firebasecoreinternal-lib
 */
function withFirebaseModularHeaders(config) {
  return withDangerousMod(config, [
    'ios',
    (config) => {
      const fs = require('fs');
      const path = require('path');

      const podfilePath = path.join(config.modRequest.platformProjectRoot, 'Podfile');

      if (fs.existsSync(podfilePath)) {
        let podfileContent = fs.readFileSync(podfilePath, 'utf8');

        // Add use_modular_headers! at the top of the Podfile
        // This is the standard fix for Firebase Swift pods in 2026
        if (!podfileContent.includes('use_modular_headers!')) {
          // Find the platform :ios line and add use_modular_headers! after it
          const platformMatch = podfileContent.match(/(platform :ios[^\n]*\n)/);
          if (platformMatch) {
            podfileContent = podfileContent.replace(
              platformMatch[0],
              platformMatch[1] + "use_modular_headers!\n"
            );
            fs.writeFileSync(podfilePath, podfileContent);
          } else {
            // Fallback: insert at the beginning if platform line not found
            podfileContent = "use_modular_headers!\n" + podfileContent;
            fs.writeFileSync(podfilePath, podfileContent);
          }
        }

        return config;
      }
    },
  ]);
}

module.exports = withFirebaseModularHeaders;