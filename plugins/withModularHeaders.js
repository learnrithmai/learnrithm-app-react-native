const { withDangerousMod } = require('@expo/config-plugins');

/**
 * Fix Firebase Swift pods (AppCheckCore, FirebaseCoreInternal) integration
 * These Swift pods depend on GoogleUtilities which doesn't define modules
 * Solution: Add post_install hook to Podfile to fix modular headers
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

        // Add post_install hook to fix Firebase modular headers issue
        if (!podfileContent.includes('CLANG_ALLOW_NON_MODULAR_INCLUDES_IN_FRAMEWORK_MODULES')) {
          // Find the last end of the target block and add our post_install hook
          const lines = podfileContent.split('\n');
          let lastEndIndex = -1;

          for (let i = lines.length - 1; i >= 0; i--) {
            if (lines[i].trim() === 'end') {
              lastEndIndex = i;
              break;
            }
          }

          if (lastEndIndex !== -1) {
            const postInstallHook = `

  # Fix Firebase Swift pods modular headers issue
  # AppCheckCore and FirebaseCoreInternal depend on GoogleUtilities which doesn't define modules
  post_install do |installer|
    installer.pods_project.targets.each do |target|
      target.build_configurations.each do |config|
        config.build_settings['GCC_PREPROCESSOR_DEFINITIONS'] ||= [
          '$(inherited)',
          'FIREBASE_ANALYTICS_WITHOUT_AD_ID=1'
        ]
      end
    end

    # Fix modular headers for Firebase
    installer.pods_project.build_configurations.each do |config|
      config.build_settings['CLANG_ALLOW_NON_MODULAR_INCLUDES_IN_FRAMEWORK_MODULES'] = 'YES'
    end
  end
`;

            lines.splice(lastEndIndex + 1, 0, ...postInstallHook.split('\n').filter(line => line.trim() !== ''));
            podfileContent = lines.join('\n');
            fs.writeFileSync(podfilePath, podfileContent);
          }
        }
      }

      return config;
    },
  ]);
}

module.exports = withModularHeaders;