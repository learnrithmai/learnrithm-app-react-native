const { withEntitlementsPlist } = require('@expo/config-plugins');

/**
 * Adds the Game Center entitlement to the iOS app, only when the build sets
 * EXPO_PUBLIC_ENABLE_GAME_CENTER=true. The same variable makes
 * modules/learnrithm-game-center compile its GameKit code (see its podspec),
 * so entitlement and code are always switched together.
 *
 * Left off, the app ships the in-app achievements system alone.
 * Setup: docs/achievements-setup.md
 */
const isGameCenterEnabled = () => process.env.EXPO_PUBLIC_ENABLE_GAME_CENTER === 'true';

const withGameCenter = (config) => {
  if (!isGameCenterEnabled()) return config;
  return withEntitlementsPlist(config, (mod) => {
    mod.modResults['com.apple.developer.game-center'] = true;
    return mod;
  });
};

module.exports = withGameCenter;
module.exports.isGameCenterEnabled = isGameCenterEnabled;
