/**
 * Test Utilities and Helpers for Integration Tests
 *
 * This file provides common utilities, mocks, and helpers for integration tests
 * to ensure consistency across all test files.
 */

import { ReactNode } from 'react';
import { render } from '@testing-library/react-native';

// Mock result helpers
export const mockResolvedValue = (value: any = undefined) => jest.fn().mockResolvedValue(value);
export const mockRejectedValue = (error: Error) => jest.fn().mockRejectedValue(error);
export const mockValue = (value: any) => jest.fn().mockReturnValue(value);

// AsyncStorage mock helpers
export const mockAsyncStorage = {
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
  clear: jest.fn(),
  getAllKeys: jest.fn(),
  multiGet: jest.fn(),
  multiSet: jest.fn(),
  multiRemove: jest.fn(),
  multiMerge: jest.fn(),
};

// Platform mock helpers
export const mockPlatform = {
  OS: 'ios',
  select: jest.fn((obj: any) => obj.ios),
  Version: 0,
  isTesting: true,
};

// Navigation mock helpers
export const mockNavigation = {
  push: jest.fn(),
  replace: jest.fn(),
  goBack: jest.fn(),
  navigate: jest.fn(),
  reset: jest.fn(),
};

// Router mock helpers
export const mockRouter = {
  push: jest.fn(),
  back: jest.fn(),
  replace: jest.fn(),
  reload: jest.fn(),
};

// Common test data generators
export const createMockQuizState = (overrides = {}) => ({
  quizId: 'test-quiz-123',
  currentQuestionIndex: 0,
  answers: {},
  score: 0,
  streak: 0,
  maxStreak: 0,
  skipped: [],
  startTime: Date.now(),
  lastUpdated: Date.now(),
  isCompleted: false,
  timeLimit: 600000,
  metadata: {
    totalQuestions: 10,
    topic: 'Mathematics',
    difficulty: 'medium',
  },
  ...overrides,
});

export const createMockQuestion = (overrides = {}) => ({
  id: 'q-1',
  question: 'What is 2 + 2?',
  options: ['3', '4', '5', '6'],
  correctAnswer: '4',
  explanation: 'Basic addition',
  difficulty: 'easy',
  topic: 'Arithmetic',
  ...overrides,
});

export const createMockUser = (overrides = {}) => ({
  id: 'user-123',
  name: 'Test User',
  email: 'test@example.com',
  subscriptionTier: 'free',
  ...overrides,
});

// Test wrapper creator
export const createTestWrapper = (providers: Array<{ provider: any; props?: any }>) => {
  return ({ children }: { children: ReactNode }) => {
    return providers.reduceRight(
      (acc, { provider: Provider, props }) => (
        <Provider {...props}>{acc}</Provider>
      ),
      children
    );
  };
};

// Async test helpers
export const flushPromises = () => new Promise(resolve => setImmediate(resolve));
export const waitForAsync = (ms: number = 0) => new Promise(resolve => setTimeout(resolve, ms));

// Mock storage helpers
export const setupMockStorage = (storage: any, initialData: Record<string, any> = {}) => {
  const data = { ...initialData };

  storage.getItem.mockImplementation((key: string) => Promise.resolve(data[key] || null));
  storage.setItem.mockImplementation((key: string, value: string) => {
    data[key] = value;
    return Promise.resolve();
  });
  storage.removeItem.mockImplementation((key: string) => {
    delete data[key];
    return Promise.resolve();
  });
  storage.clear.mockImplementation(() => {
    Object.keys(data).forEach(key => delete data[key]);
    return Promise.resolve();
  });

  return storage;
};

// Common mock implementations
export const setupCommonMocks = () => {
  // Reset all mocks before setup
  jest.clearAllMocks();

  return {
    asyncStorage: setupMockStorage(mockAsyncStorage),
    navigation: mockNavigation,
    router: mockRouter,
    platform: mockPlatform,
  };
};

// Test environment configuration
export const setupTestEnvironment = () => {
  // Mock console methods to reduce noise in tests
  global.console = {
    ...console,
    error: jest.fn(),
    warn: jest.fn(),
    log: jest.fn(),
  };

  // Mock global environment variables
  process.env.EXPO_PUBLIC_API_URL = 'https://test-api.example.com';
  process.env.EXPO_PUBLIC_REVENUECAT_ENTITLEMENT_ID = 'pro';

  // Set up fake timers
  jest.useFakeTimers();
};

export const cleanupTestEnvironment = () => {
  jest.useRealTimers();
  jest.restoreAllMocks();
};

// Performance testing helpers
export const measurePerformance = async (operation: () => Promise<void> | void) => {
  const start = Date.now();
  await operation();
  return Date.now() - start;
};

// Assert helpers
export const assertCalledWith = (mock: jest.Mock, ...args: any[]) => {
  expect(mock).toHaveBeenCalledWith(...args);
};

export const assertCalledTimes = (mock: jest.Mock, times: number) => {
  expect(mock).toHaveBeenCalledTimes(times);
};