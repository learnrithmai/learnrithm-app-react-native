module.exports = function(api) {
  api.cache(true);

  return {
    presets: [
      ['babel-preset-expo', { jsxRuntime: 'automatic' }]
    ],
    plugins: [
      // React Native Reanimated - required plugin, must be last
      'react-native-reanimated/plugin',
    ],
    env: {
      production: {
        plugins: [
          // Remove console.logs in production (keep error and warn)
          [
            'transform-remove-console',
            {
              exclude: ['error', 'warn']
            }
          ],
        ],
      },
    },
  };
};
