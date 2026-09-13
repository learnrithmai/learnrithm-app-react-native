const { withProjectBuildGradle, withSettingsGradle } = require('@expo/config-plugins');

const ZOHO_REPO_LINE = "maven { url 'https://maven.zohodl.com' }";

/**
 * Adds the Zoho SalesIQ Mobilisten maven repository (maven.zohodl.com) to
 * every place Gradle resolves dependencies from.
 *
 * Why a plugin: the Mobilisten artifacts (com.zoho.salesiq:mobilisten and
 * :mobilisten-core) are published ONLY to maven.zohodl.com — not Maven
 * Central — and a manual edit of android/build.gradle is WIPED every time
 * `expo prebuild` runs (EAS Build always prebuilds), which failed the
 * production Android build with "Could not find com.zoho.salesiq:mobilisten".
 * A config plugin re-injects the repo on every prebuild by construction.
 *
 * Injection points:
 *  1. Root build.gradle `allprojects.repositories` — classic per-project
 *     resolution (works even when Gradle ignores settings repositories).
 *  2. settings.gradle `dependencyResolutionManagement.repositories` —
 *     centralized resolution (Gradle 9 style); appended ONLY if that block
 *     already exists, so we never corrupt a settings file that doesn't use
 *     it.
 */
const withZohoMavenRepo = (config) => {
  // 1. Root build.gradle
  config = withProjectBuildGradle(config, (cfg) => {
    if (!cfg.modResults.contents.includes('maven.zohodl.com')) {
      cfg.modResults.contents = cfg.modResults.contents.replace(
        /(allprojects\s*\{\s*repositories\s*\{)/,
        `$1\n    ${ZOHO_REPO_LINE} // Zoho SalesIQ Mobilisten (injected by withZohoMavenRepo)`
      );
    }
    return cfg;
  });

  // 2. settings.gradle (only if dependencyResolutionManagement exists)
  config = withSettingsGradle(config, (cfg) => {
    if (
      !cfg.modResults.contents.includes('maven.zohodl.com') &&
      /dependencyResolutionManagement[\s\S]*?repositories\s*\{/.test(cfg.modResults.contents)
    ) {
      cfg.modResults.contents = cfg.modResults.contents.replace(
        /(dependencyResolutionManagement[\s\S]*?repositories\s*\{)/,
        `$1\n    ${ZOHO_REPO_LINE} // Zoho SalesIQ Mobilisten (injected by withZohoMavenRepo)`
      );
    }
    return cfg;
  });

  return config;
};

module.exports = withZohoMavenRepo;
