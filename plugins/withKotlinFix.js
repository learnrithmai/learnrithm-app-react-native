const { withProjectBuildGradle } = require('@expo/config-plugins');

/**
 * This plugin fixes Kotlin version conflicts in Android builds for Expo SDK 54.
 * It forces the use of Kotlin 1.9.22 to match the Gradle plugin expectations.
 * Only applies to Android platform.
 */
const withKotlinFix = (config) => {
  return withProjectBuildGradle(config, (newConfig) => {
    if (typeof newConfig.modResults === 'string') {
      const gradle = newConfig.modResults;
      
      // Check if Kotlin version is already set
      if (!gradle.includes('kotlin.version')) {
        // Insert Kotlin version configuration at the beginning of the file
        const kotlinFix = `
// Expo SDK 54 Kotlin compatibility fix
ext {
    kotlinVersion = "1.9.22"
    kotlinStdlibVersion = "1.9.22"
}

`;
        newConfig.modResults = kotlinFix + gradle;
      }

      // Add resolution strategy if not already present
      if (!gradle.includes('kotlin-stdlib')) {
        const resolutionStrategy = `
configurations.all {
    resolutionStrategy {
        force "org.jetbrains.kotlin:kotlin-stdlib:1.9.22"
        force "org.jetbrains.kotlin:kotlin-stdlib-jdk7:1.9.22"
        force "org.jetbrains.kotlin:kotlin-stdlib-jdk8:1.9.22"
        force "org.jetbrains.kotlin:kotlin-stdlib-common:1.9.22"
    }
}

`;
        // Insert after the buildscript block or at the end
        const buildscriptEnd = gradle.indexOf('buildscript {');
        if (buildscriptEnd !== -1) {
          const buildscriptClose = gradle.indexOf('}', gradle.lastIndexOf('buildscript {'));
          if (buildscriptClose !== -1) {
            newConfig.modResults = gradle.slice(0, buildscriptClose + 1) + resolutionStrategy + gradle.slice(buildscriptClose + 1);
          }
        } else {
          newConfig.modResults = gradle + '\n' + resolutionStrategy;
        }
      }
    }
    return newConfig;
  });
};

module.exports = withKotlinFix;
