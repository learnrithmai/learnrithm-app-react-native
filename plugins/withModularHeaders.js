const { withDangerousMod } = require('@expo/config-plugins');

// Pods that need :modular_headers => true to satisfy Swift pod dependencies.
// AppCheckCore and FirebaseCoreInternal (Swift pods) require these two pods
// to expose module maps when building as static libraries.
const PODS_NEEDING_MODULAR_HEADERS = ['GoogleUtilities', 'RecaptchaInterop'];

function withModularHeaders(config) {
  return withDangerousMod(config, [
    'ios',
    (config) => {
      const fs = require('fs');
      const path = require('path');

      const podfilePath = path.join(config.modRequest.platformProjectRoot, 'Podfile');

      if (fs.existsSync(podfilePath)) {
        let podfileContent = fs.readFileSync(podfilePath, 'utf8');

        // Remove any existing global use_modular_headers! — it conflicts with
        // Expo's static framework setup and is replaced by targeted overrides below.
        podfileContent = podfileContent.replace(/^\s*use_modular_headers!\s*\n/m, '');

        // Inject :modular_headers => true for each pod that needs it.
        // We look for the existing pod line and append the option if not already present.
        for (const podName of PODS_NEEDING_MODULAR_HEADERS) {
          const alreadyTagged = new RegExp(
            `pod\\s+['"]${podName}['"][^\\n]*:modular_headers\\s*=>\\s*true`
          );
          if (alreadyTagged.test(podfileContent)) {
            continue; // already patched
          }

          // If the pod is already declared, append the option to that line.
          const existingPodLine = new RegExp(
            `(pod\\s+['"]${podName}['"][^\\n]*)`,
            'g'
          );
          if (existingPodLine.test(podfileContent)) {
            podfileContent = podfileContent.replace(
              new RegExp(`(pod\\s+['"]${podName}['"])(\\s*(?:,[^\\n]*)?)`, 'g'),
              (_, prefix, rest) => {
                // Append :modular_headers => true before the end of the line args
                const trimmed = rest.trimEnd();
                return trimmed
                  ? `${prefix}${trimmed}, :modular_headers => true`
                  : `${prefix}, :modular_headers => true`;
              }
            );
          } else {
            // Pod not explicitly declared — add it just before the first 'end' in
            // the main target block so CocoaPods picks up the option.
            podfileContent = podfileContent.replace(
              /^(\s*)(end\s*)$/m,
              (match, indent, end, offset, str) => {
                // Only replace the first occurrence (top-level target block end)
                if (str.indexOf(match) !== offset) return match;
                return `${indent}pod '${podName}', :modular_headers => true\n${indent}${end}`;
              }
            );
          }
        }

        // Ensure post_install hook sets CLANG_ALLOW_NON_MODULAR_INCLUDES_IN_FRAMEWORK_MODULES
        // so any remaining cross-module includes don't break the build.
        if (!podfileContent.includes('CLANG_ALLOW_NON_MODULAR_INCLUDES_IN_FRAMEWORK_MODULES')) {
          const postInstallHook = `
post_install do |installer|
  installer.pods_project.targets.each do |target|
    target.build_configurations.each do |config|
      config.build_settings['CLANG_ALLOW_NON_MODULAR_INCLUDES_IN_FRAMEWORK_MODULES'] = 'YES'
    end
  end
end
`;
          // Append before the very last 'end' in the file
          const lastEndIdx = podfileContent.lastIndexOf('\nend');
          if (lastEndIdx !== -1) {
            podfileContent =
              podfileContent.slice(0, lastEndIdx) +
              '\n' + postInstallHook +
              podfileContent.slice(lastEndIdx);
          } else {
            podfileContent += postInstallHook;
          }
        }

        fs.writeFileSync(podfilePath, podfileContent);
      }

      return config;
    },
  ]);
}

module.exports = withModularHeaders;