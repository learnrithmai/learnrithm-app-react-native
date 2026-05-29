const path = require('path');
const {
  getSentryExpoConfig
} = require("@sentry/react-native/metro");

module.exports = (() => {
  const config = getSentryExpoConfig(__dirname);

  // Add src directory to module roots for @/ path resolution
  config.resolver.rootNodeModulePath = path.resolve(__dirname);
  config.resolver.sourceExts = [
    ...config.resolver.sourceExts,
    'ts',
    'tsx',
    'js',
    'jsx',
    'json',
    'wasm',
  ];

  // Configure watchFolders to include src directory
  config.watchFolders = [
    path.resolve(__dirname, 'src'),
  ];

  // Remove invalid watcher option if present
  if (config.server) {
    delete config.server.watcher;
  }

  return config;
})();