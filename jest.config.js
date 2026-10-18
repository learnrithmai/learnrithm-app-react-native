/** @type {import('ts-jest').JestConfigWithTsJest} */
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'jsdom',
  transform: {
    '^.+\\.(ts|tsx)$': [
      'ts-jest',
      {
        tsconfig: {
          jsx: 'react',
          esModuleInterop: true,
          allowSyntheticDefaultImports: true,
          skipLibCheck: true,
          // Required so ts-jest can resolve the jest globals (describe/it/expect/
          // jest.Mock). Without this, EVERY test file fails to compile with
          // "Cannot find name 'describe'".
          types: ['jest'],
        },
      },
    ],
    '^.+\\.(js|jsx)$': [
      'babel-jest',
      {
        presets: ['babel-preset-expo'],
      },
    ],
  },
  moduleFileExtensions: ['ts', 'tsx', 'js', 'jsx', 'json'],
  testMatch: ['**/__tests__/**/*.test.ts', '**/__tests__/**/*.test.tsx', '**/e2e/**/*.e2e.ts'],
  testPathIgnorePatterns: ['/node_modules/', '/dist/', '/.worktrees/'],
  collectCoverageFrom: [
    'src/**/*.{ts,tsx}',
    '!src/**/*.d.ts',
    '!src/**/__tests__/**',
  ],
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
    '\\.(jpg|jpeg|png|gif|svg)$': '<rootDir>/test-utils/fileMock.js',
  },
  setupFilesAfterEnv: ['<rootDir>/jest.setup.js'],
  testTimeout: 10000,
  transformIgnorePatterns: [
    'node_modules/(?!(@expo/vector-icons|@expo|react-native|expo-asset|expo-constants|expo-font|expo-image|expo-localization|expo-modules-core|expo-splash-screen|expo-status-bar|react-native-reanimated|react-native-safe-area-context|react-native-screens|react-native-web|react-native|@sentry|@sentry/react-native)/)',
  ],
};
