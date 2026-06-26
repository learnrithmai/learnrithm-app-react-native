/**
 * Optimized Babel Configuration
 *
 * This configuration provides enhanced transpilation for:
 * - Better tree shaking
 * - Smaller bundle sizes
 * - Improved runtime performance
 */

module.exports = function (api) {
  api.cache(true);

  return {
    presets: [
      ['babel-preset-expo', { jsxRuntime: 'automatic' }],
      [
        '@babel/preset-env',
        {
          modules: false,           // Don't transform modules (keep for tree shaking)
          targets: {
            esmodules: true,
          },
          useBuiltIns: 'usage',     // Only include polyfills you use
          corejs: 3,
        },
      ],
      [
        '@babel/preset-react',
        {
          runtime: 'automatic',     // Use automatic JSX runtime
          development: process.env.NODE_ENV !== 'production',
          importSource: '@/jsx-runtime', // Custom JSX runtime for optimization
        },
      ],
      '@babel/preset-typescript',
    ],
    plugins: [
      // Tree shaking plugin
      'babel-plugin-transform-react-remove-prop-types',
      'babel-plugin-optimize-exports',

      // Code splitting plugin
      '@babel/plugin-syntax-dynamic-import',

      // Class properties
      ['@babel/plugin-proposal-class-properties', { loose: true }],

      // Optional chaining
      '@babel/plugin-proposal-optional-chaining',

      // Nullish coalescing
      '@babel/plugin-proposal-nullish-coalescing-operator',

      // Lodash optimizations (if using lodash)
      'lodash',

      // Import optimization
      [
        'babel-plugin-import',
        {
          libraryName: '@expo/vector-icons',
          libraryDirectory: 'src',
          camel2DashComponentName: false,
        },
      ],

      // Remove debug code in production
      process.env.NODE_ENV === 'production' && 'babel-plugin-transform-remove-console',
      process.env.NODE_ENV === 'production' && 'babel-plugin-transform-remove-debugger',

      // Dead code elimination
      process.env.NODE_ENV === 'production' && 'babel-plugin-minify-dead-code-elimination',

      // Closure compilation
      process.env.NODE_ENV === 'production' && '@babel/plugin-transform-classes',
    ].filter(Boolean),

    env: {
      development: {
        plugins: [
          // Fast refresh for development
          'react-refresh/babel',
        ],
      },
      production: {
        plugins: [
          // Production-specific optimizations
          'babel-plugin-transform-react-constant-elements',
          'babel-plugin-transform-react-inline-elements',

          // Remove unused imports
          'babel-plugin-remove-unused-imports',

          // Minify
          ['babel-plugin-minify-builtins', { builtins: false }],
          ['babel-plugin-minify-flip-comparisons', { loose: true }],
          ['babel-plugin-minify-simplify', { loose: true }],
        ],
        ignore: [
          // Don't minify these in production
          '**/*.test.ts',
          '**/*.test.tsx',
          '**/__tests__/**',
        ],
      },
    },
  };
};