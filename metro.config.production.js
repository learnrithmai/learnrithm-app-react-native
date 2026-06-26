/**
 * Production Metro Configuration
 * Optimized for production builds with enhanced performance
 */
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Production optimizations
config.resolver.sourceExts = [...config.resolver.sourceExts, 'mjs', 'cjs'];

// Enable minification
config.minifyCode = true;

// Enhanced cache for production builds
config.cacheStores = {
  fileStore: require('metro-cache/src/stores/FileStore'),
  // Add more aggressive caching for production
  extraFileStore: require('metro-cache/src/stores/FileStore'),
};

// Optimized transformer options
config.transformer.minifierConfig = {
  keep_classnames: false,
  keep_fnames: false,
  mangle: {
    keep_classnames: false,
    keep_fnames: false,
    reserved: [],
  },
  output: {
    ascii_only: true,
    comments: false,
    beautify: false,
  },
  sourceMap: true,
  compress: {
    drop_console: true,
    pure_funcs: ['console.log', 'console.info', 'console.debug'],
    passes: 3,
  },
  warnings: false,
};

module.exports = config;
