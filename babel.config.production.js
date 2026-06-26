module.exports = function(api) {
  api.cache(true);
  return {
    presets: ['babel-preset-expo'],
    plugins: [
      [
        'transform-remove-console',
        {
          exclude: ['error', 'warn']
        }
      ],
      'react-native-reanimated/plugin',
    ],
    env: {
      production: {
        plugins: [
          // Remove console.logs in production
          'transform-remove-console',
          // Dead code elimination
          'transform-remove-dead-code',
        ],
      },
    },
  };
};
