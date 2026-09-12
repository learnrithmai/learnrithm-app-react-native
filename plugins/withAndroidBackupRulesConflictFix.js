const { withAndroidManifest } = require('@expo/config-plugins');

/**
 * Fixes manifest merger conflict between Expo SecureStore and AppsFlyer SDK:
 *
 * Attribute application@dataExtractionRules value=(@xml/secure_store_data_extraction_rules)
 * is also present at [com.appsflyer:af-android-sdk:...] value=(@xml/appsflyer_data_extraction_rules).
 *
 * Attribute application@fullBackupContent value=(@xml/secure_store_backup_rules)
 * is also present at [com.appsflyer:af-android-sdk:...] value=(@xml/appsflyer_backup_rules).
 */
const withAndroidBackupRulesConflictFix = (config) => {
  return withAndroidManifest(config, (configWithManifest) => {
    const mainApplication = configWithManifest.modResults.manifest.application?.[0];

    if (!mainApplication) {
      return configWithManifest;
    }

    const existingReplace = mainApplication.$['tools:replace'] || '';
    const replaceList = existingReplace
      ? existingReplace.split(',').map((s) => s.trim())
      : [];

    if (!replaceList.includes('android:dataExtractionRules')) {
      replaceList.push('android:dataExtractionRules');
    }
    if (!replaceList.includes('android:fullBackupContent')) {
      replaceList.push('android:fullBackupContent');
    }

    mainApplication.$['tools:replace'] = replaceList.join(',');

    return configWithManifest;
  });
};

module.exports = withAndroidBackupRulesConflictFix;
