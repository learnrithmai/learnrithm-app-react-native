const { withDangerousMod } = require('@expo/config-plugins');

/**
 * AppCheckCore and FirebaseCoreInternal are Swift pods that depend on
 * GoogleUtilities and RecaptchaInterop. When building as static libraries,
 * CocoaPods requires those ObjC pods to expose module maps so Swift can
 * import them. They are transitive deps (not declared explicitly), so we
 * must add explicit pod declarations with :modular_headers => true inside
 * the main target block, BEFORE React Native / Expo autolinking resolves them.
 */
const PODS_NEEDING_MODULAR_HEADERS = [
  'GoogleUtilities',
  'RecaptchaInterop',
  'AppCheckCore',
  'FirebaseCoreInternal',
  'FirebaseCore'
];

function withModularHeaders(config) {
  return withDangerousMod(config, [
    'ios',
    (config) => {
      const fs = require('fs');
      const path = require('path');

      const podfilePath = path.join(config.modRequest.platformProjectRoot, 'Podfile');

      if (!fs.existsSync(podfilePath)) {
        return config;
      }

      let podfile = fs.readFileSync(podfilePath, 'utf8');

      // -----------------------------------------------------------------------
      // 1. Remove any global use_modular_headers! — it conflicts with Expo's
      //    use_frameworks! :linkage => :static setup.
      // -----------------------------------------------------------------------
      podfile = podfile.replace(/^[ \t]*use_modular_headers![ \t]*\n/gm, '');

      // -----------------------------------------------------------------------
      // 2. Build the target declarations to inject, skipping any already present.
      // -----------------------------------------------------------------------
      const declarations = [];

      // Add use_modular_headers! to target block if not already there
      if (!podfile.includes('use_modular_headers!')) {
        declarations.push('  use_modular_headers!');
      }

      for (const podName of PODS_NEEDING_MODULAR_HEADERS) {
        if (
          podfile.includes(`'${podName}', :modular_headers => true`) ||
          podfile.includes(`"${podName}", :modular_headers => true`)
        ) {
          continue; // already patched
        }

        // If there's an existing explicit pod line, update it in-place.
        const explicitPodRegex = new RegExp(
          `^([ \\t]*pod\\s+['"]${podName}['"])([^\\n]*)$`,
          'm'
        );
        if (explicitPodRegex.test(podfile)) {
          podfile = podfile.replace(explicitPodRegex, (_, prefix, rest) => {
            const cleaned = rest.replace(/,?\s*:modular_headers\s*=>\s*\S+/g, '').trimEnd();
            return cleaned
              ? `${prefix}${cleaned}, :modular_headers => true`
              : `${prefix}, :modular_headers => true`;
          });
        } else {
          // Pod is a transitive dep — needs an explicit declaration inside the target block.
          declarations.push(`  pod '${podName}', :modular_headers => true`);
        }
      }

      // -----------------------------------------------------------------------
      // 3. Inject declarations BEFORE `use_expo_modules!` in the target block.
      //    This is extremely important: CocoaPods must see these declarations
      //    BEFORE they are transitively evaluated by other dependencies in
      //    autolinking (use_native_modules! or use_expo_modules!).
      // -----------------------------------------------------------------------
      if (declarations.length > 0) {
        const injection = declarations.join('\n') + '\n';

        const useExpoModulesMarker = /^([ \t]*use_expo_modules!)/m;
        if (useExpoModulesMarker.test(podfile)) {
          podfile = podfile.replace(useExpoModulesMarker, injection + '$1');
        } else {
          // Fallback: insert before the very first `end` in the file
          // (which closes target block in standard Expo Podfiles).
          const lastEnd = podfile.lastIndexOf('\nend');
          if (lastEnd !== -1) {
            podfile =
              podfile.slice(0, lastEnd) +
              '\n' + injection +
              podfile.slice(lastEnd);
          }
        }
      }

      // -----------------------------------------------------------------------
      // 4. Ensure CLANG_ALLOW_NON_MODULAR_INCLUDES_IN_FRAMEWORK_MODULES is set
      //    inside the existing post_install hook as a safety net.
      // -----------------------------------------------------------------------
      if (!podfile.includes('CLANG_ALLOW_NON_MODULAR_INCLUDES_IN_FRAMEWORK_MODULES')) {
        const postInstallEndRegex = /(\s+react_native_post_install\([^)]+\)\s*\n)([ \t]*end)/;
        if (postInstallEndRegex.test(podfile)) {
          podfile = podfile.replace(
            postInstallEndRegex,
            (_, rnPostInstall, endLine) => {
              const indent = endLine.match(/^([ \t]*)/)[1];
              return (
                rnPostInstall +
                `${indent}installer.pods_project.targets.each do |target|\n` +
                `${indent}  target.build_configurations.each do |config|\n` +
                `${indent}    config.build_settings['CLANG_ALLOW_NON_MODULAR_INCLUDES_IN_FRAMEWORK_MODULES'] = 'YES'\n` +
                `${indent}  end\n` +
                `${indent}end\n` +
                endLine
              );
            }
          );
        }
      }

      fs.writeFileSync(podfilePath, podfile);
      return config;
    },
  ]);
}

module.exports = withModularHeaders;