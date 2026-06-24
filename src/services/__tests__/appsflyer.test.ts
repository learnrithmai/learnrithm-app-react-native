/**
 * AppsFlyer Frontend Configuration Test Suite
 *
 * This test suite validates the AppsFlyer React Native SDK integration.
 * It tests initialization, event logging, and configuration validation.
 *
 * Usage: npm run test -- appsflyer.test.ts
 */

import { appsFlyerService, APPSFLYER_EVENTS, initializeAppsFlyer } from '../appsflyer';

// Mock ReactNativeAppsFlyer
jest.mock('react-native-appsflyer', () => ({
  initSdk: jest.fn(),
  setCustomerUserId: jest.fn(),
  logEvent: jest.fn(),
  getAppsFlyerUID: jest.fn((callback) => callback(null, 'test-uid-123')),
  onInstallConversionData: jest.fn(),
  onInstallConversionFailure: jest.fn(),
  onDeepLink: jest.fn(),
  disableSKAD: jest.fn(),
}));

// Mock environment variables
const mockDevKey = 'test-dev-key-123456';
const mockAppId = '123456789';

// Test results tracking
const testResults = {
  passed: [] as string[],
  failed: [] as string[],
};

describe('AppsFlyer Configuration Tests', () => {
  let ReactNativeAppsFlyer: any;

  beforeEach(() => {
    // Reset mocks
    jest.clearAllMocks();
    jest.resetModules();

    // Set environment variables
    process.env.EXPO_PUBLIC_APPSFLYER_DEV_KEY = mockDevKey;
    process.env.EXPO_PUBLIC_APPSFLYER_APP_ID = mockAppId;

    // Import after setting env vars
    ReactNativeAppsFlyer = require('react-native-appsflyer');

    // Reset service instance
    (appsFlyerService as any).isInitialized = false;
  });

  afterEach(() => {
    testResults.passed = [];
    testResults.failed = [];
  });

  describe('Environment Variables', () => {
    it('should have DEV_KEY configured', () => {
      expect(process.env.EXPO_PUBLIC_APPSFLYER_DEV_KEY).toBeDefined();
      expect(process.env.EXPO_PUBLIC_APPSFLYER_DEV_KEY).toHaveLengthGreaterThan(10);
    });

    it('should have APP_ID configured', () => {
      expect(process.env.EXPO_PUBLIC_APPSFLYER_APP_ID).toBeDefined();
      expect(process.env.EXPO_PUBLIC_APPSFLYER_APP_ID).toMatch(/^\d+$/);
    });
  });

  describe('Service Initialization', () => {
    it('should initialize AppsFlyer SDK successfully', async () => {
      ReactNativeAppsFlyer.initSdk.mockResolvedValue(true);

      const result = await appsFlyerService.initialize();

      expect(ReactNativeAppsFlyer.initSdk).toHaveBeenCalledWith({
        devKey: mockDevKey,
        appId: mockAppId,
        isDebug: true,
        onInstallConversionDataListener: true,
        onDeepLinkListener: true,
        timeToWaitForATTUserAuthorization: 60,
        manualStart: false,
      });
      expect(result).toBe(true);
      expect(appsFlyerService.isReady()).toBe(true);
    });

    it('should handle initialization errors gracefully', async () => {
      ReactNativeAppsFlyer.initSdk.mockRejectedValue(new Error('Init failed'));

      const result = await appsFlyerService.initialize();

      expect(result).toBe(false);
      expect(appsFlyerService.isReady()).toBe(false);
    });

    it('should not initialize twice', async () => {
      ReactNativeAppsFlyer.initSdk.mockResolvedValue(true);

      await appsFlyerService.initialize();
      await appsFlyerService.initialize();

      expect(ReactNativeAppsFlyer.initSdk).toHaveBeenCalledTimes(1);
    });
  });

  describe('User Identification', () => {
    beforeEach(async () => {
      ReactNativeAppsFlyer.initSdk.mockResolvedValue(true);
      await appsFlyerService.initialize();
    });

    it('should set customer user ID', async () => {
      ReactNativeAppsFlyer.setCustomerUserId.mockResolvedValue(true);

      await appsFlyerService.setCustomerUserId('user-123');

      expect(ReactNativeAppsFlyer.setCustomerUserId).toHaveBeenCalledWith('user-123');
    });

    it('should unset customer user ID on logout', async () => {
      ReactNativeAppsFlyer.setCustomerUserId.mockResolvedValue(true);

      await appsFlyerService.unsetCustomerUserId();

      expect(ReactNativeAppsFlyer.setCustomerUserId).toHaveBeenCalledWith('');
    });

    it('should skip operations if not initialized', async () => {
      (appsFlyerService as any).isInitialized = false;

      await appsFlyerService.setCustomerUserId('user-123');

      expect(ReactNativeAppsFlyer.setCustomerUserId).not.toHaveBeenCalled();
    });
  });

  describe('Event Logging', () => {
    beforeEach(async () => {
      ReactNativeAppsFlyer.initSdk.mockResolvedValue(true);
      await appsFlyerService.initialize();
    });

    it('should log custom events', async () => {
      ReactNativeAppsFlyer.logEvent.mockResolvedValue(true);

      await appsFlyerService.logEvent('custom_event', { param1: 'value1' });

      expect(ReactNativeAppsFlyer.logEvent).toHaveBeenCalledWith(
        'custom_event',
        { param1: 'value1' }
      );
    });

    it('should log registration event', async () => {
      ReactNativeAppsFlyer.logEvent.mockResolvedValue(true);

      await appsFlyerService.logRegistration('user-123', 'email');

      expect(ReactNativeAppsFlyer.logEvent).toHaveBeenCalledWith(
        APPSFLYER_EVENTS.COMPLETE_REGISTRATION,
        expect.objectContaining({
          af_registration_method: 'email',
          user_id: 'user-123',
        })
      );
    });

    it('should log purchase event', async () => {
      ReactNativeAppsFlyer.logEvent.mockResolvedValue(true);

      await appsFlyerService.logPurchase({
        transactionId: 'txn-123',
        amount: 9.99,
        currency: 'USD',
        productName: 'Pro Plan',
        itemId: 'pro-plan',
      });

      expect(ReactNativeAppsFlyer.logEvent).toHaveBeenCalledWith(
        APPSFLYER_EVENTS.PURCHASE,
        expect.objectContaining({
          af_revenue: 9.99,
          af_currency: 'USD',
          af_receipt_id: 'txn-123',
          product_name: 'Pro Plan',
        })
      );
    });

    it('should log subscription event', async () => {
      ReactNativeAppsFlyer.logEvent.mockResolvedValue(true);

      await appsFlyerService.logSubscription({
        transactionId: 'sub-123',
        amount: 19.99,
        currency: 'USD',
        planName: 'Pro Monthly',
        isTrial: true,
      });

      expect(ReactNativeAppsFlyer.logEvent).toHaveBeenCalledWith(
        APPSFLYER_EVENTS.TRIAL_STARTED,
        expect.objectContaining({
          af_revenue: 19.99,
          plan_name: 'Pro Monthly',
          trial_period: '7_days',
        })
      );
    });

    it('should log lesson completed event', async () => {
      ReactNativeAppsFlyer.logEvent.mockResolvedValue(true);

      await appsFlyerService.logLessonCompleted('lesson-1', 'Introduction to AI');

      expect(ReactNativeAppsFlyer.logEvent).toHaveBeenCalledWith(
        APPSFLYER_EVENTS.LESSON_COMPLETED,
        expect.objectContaining({
          lesson_id: 'lesson-1',
          lesson_name: 'Introduction to AI',
        })
      );
    });

    it('should log achievement unlocked event', async () => {
      ReactNativeAppsFlyer.logEvent.mockResolvedValue(true);

      await appsFlyerService.logAchievement('badge-1', 'First Quiz');

      expect(ReactNativeAppsFlyer.logEvent).toHaveBeenCalledWith(
        APPSFLYER_EVENTS.ACHIEVEMENT_UNLOCKED,
        expect.objectContaining({
          achievement_id: 'badge-1',
          achievement_name: 'First Quiz',
        })
      );
    });

    it('should log tutorial completed event', async () => {
      ReactNativeAppsFlyer.logEvent.mockResolvedValue(true);

      await appsFlyerService.logTutorialCompleted({
        tutorialId: 'onboarding-1',
        success: true,
        content: 'onboarding',
      });

      expect(ReactNativeAppsFlyer.logEvent).toHaveBeenCalledWith(
        APPSFLYER_EVENTS.TUTORIAL_COMPLETION,
        expect.objectContaining({
          af_success: 'yes',
          af_tutorial_id: 'onboarding-1',
        })
      );
    });

    it('should log exercise completed event', async () => {
      ReactNativeAppsFlyer.logEvent.mockResolvedValue(true);

      await appsFlyerService.logCompleteExercise({
        courseName: 'AI Fundamentals',
        exerciseName: 'Quiz 1',
      });

      expect(ReactNativeAppsFlyer.logEvent).toHaveBeenCalledWith(
        APPSFLYER_EVENTS.COMPLETE_EXERCISE,
        expect.objectContaining({
          course_name: 'AI Fundamentals',
          exercise_name: 'Quiz 1',
        })
      );
    });

    it('should log course completed event', async () => {
      ReactNativeAppsFlyer.logEvent.mockResolvedValue(true);

      await appsFlyerService.logCourseCompleted({
        courseName: 'AI Fundamentals',
        completed: true,
      });

      expect(ReactNativeAppsFlyer.logEvent).toHaveBeenCalledWith(
        APPSFLYER_EVENTS.COURSE_COMPLETED,
        expect.objectContaining({
          course_name: 'AI Fundamentals',
          course_completed: 'yes',
        })
      );
    });

    it('should log certificate issued event', async () => {
      ReactNativeAppsFlyer.logEvent.mockResolvedValue(true);

      await appsFlyerService.logCertificateIssued({
        courseName: 'AI Fundamentals',
        received: true,
      });

      expect(ReactNativeAppsFlyer.logEvent).toHaveBeenCalledWith(
        APPSFLYER_EVENTS.CERTIFICATE_ISSUED,
        expect.objectContaining({
          course_name: 'AI Fundamentals',
          certificate_received: 'yes',
        })
      );
    });
  });

  describe('Utility Functions', () => {
    beforeEach(async () => {
      ReactNativeAppsFlyer.initSdk.mockResolvedValue(true);
      await appsFlyerService.initialize();
    });

    it('should get AppsFlyer UID', async () => {
      const uid = await appsFlyerService.getAppsFlyerUID();

      expect(uid).toBe('test-uid-123');
      expect(ReactNativeAppsFlyer.getAppsFlyerUID).toHaveBeenCalled();
    });

    it('should record milestones', async () => {
      ReactNativeAppsFlyer.logEvent.mockResolvedValue(true);

      await appsFlyerService.recordMilestone('registration');

      expect(ReactNativeAppsFlyer.logEvent).toHaveBeenCalledWith(
        APPSFLYER_EVENTS.COMPLETE_REGISTRATION,
        { milestone: 'registration' }
      );
    });

    it('should check if SDK is ready', () => {
      expect(appsFlyerService.isReady()).toBe(true);
    });
  });

  describe('Event Names Constants', () => {
    it('should have all required standard events', () => {
      expect(APPSFLYER_EVENTS.COMPLETE_REGISTRATION).toBe('af_complete_registration');
      expect(APPSFLYER_EVENTS.PURCHASE).toBe('af_purchase');
      expect(APPSFLYER_EVENTS.SUBSCRIBE).toBe('af_subscribe');
      expect(APPSFLYER_EVENTS.TRIAL_STARTED).toBe('af_trial_started');
    });

    it('should have education-specific events', () => {
      expect(APPSFLYER_EVENTS.TUTORIAL_COMPLETION).toBe('af_tutorial_completion');
      expect(APPSFLYER_EVENTS.COMPLETE_EXERCISE).toBe('complete_exercise');
      expect(APPSFLYER_EVENTS.COURSE_COMPLETED).toBe('course_completed');
      expect(APPSFLYER_EVENTS.CERTIFICATE_ISSUED).toBe('certificate_issued');
    });

    it('should have custom tracking events', () => {
      expect(APPSFLYER_EVENTS.ACHIEVEMENT_UNLOCKED).toBe('achievement_unlocked');
      expect(APPSFLYER_EVENTS.LESSON_COMPLETED).toBe('lesson_completed');
    });
  });

  describe('Conversion and Deep Link Listeners', () => {
    it('should register conversion data listener', async () => {
      ReactNativeAppsFlyer.initSdk.mockResolvedValue(true);

      const mockCallback = jest.fn();
      appsFlyerService.onConversionData(mockCallback);

      await appsFlyerService.initialize();

      expect(ReactNativeAppsFlyer.onInstallConversionData).toHaveBeenCalled();
    });

    it('should register deep link listener', async () => {
      ReactNativeAppsFlyer.initSdk.mockResolvedValue(true);

      const mockCallback = jest.fn();
      appsFlyerService.onDeepLink(mockCallback);

      await appsFlyerService.initialize();

      expect(ReactNativeAppsFlyer.onDeepLink).toHaveBeenCalled();
    });
  });
});

// Manual test function for real device testing
export const manualTestAppsFlyer = async () => {
  console.log('🧪 Starting AppsFlyer Manual Tests...\n');

  const results = {
    passed: [] as string[],
    failed: [] as string[],
  };

  // Test 1: Environment Variables
  console.log('📋 Test 1: Environment Variables');
  if (process.env.EXPO_PUBLIC_APPSFLYER_DEV_KEY) {
    console.log('✅ EXPO_PUBLIC_APPSFLYER_DEV_KEY is set');
    results.passed.push('Environment variable: DEV_KEY');
  } else {
    console.log('❌ EXPO_PUBLIC_APPSFLYER_DEV_KEY is missing');
    results.failed.push('Environment variable: DEV_KEY');
  }

  if (process.env.EXPO_PUBLIC_APPSFLYER_APP_ID) {
    console.log('✅ EXPO_PUBLIC_APPSFLYER_APP_ID is set');
    results.passed.push('Environment variable: APP_ID');
  } else {
    console.log('❌ EXPO_PUBLIC_APPSFLYER_APP_ID is missing');
    results.failed.push('Environment variable: APP_ID');
  }

  // Test 2: Service Initialization
  console.log('\n📋 Test 2: Service Initialization');
  try {
    const initialized = await appsFlyerService.initialize();
    if (initialized) {
      console.log('✅ AppsFlyer service initialized successfully');
      results.passed.push('Service initialization');
    } else {
      console.log('❌ AppsFlyer service initialization failed');
      results.failed.push('Service initialization');
    }
  } catch (error) {
    console.log('❌ AppsFlyer service initialization error:', error);
    results.failed.push('Service initialization');
  }

  // Test 3: Event Logging
  console.log('\n📋 Test 3: Event Logging');
  try {
    await appsFlyerService.logEvent('test_event', { test_param: 'test_value' });
    console.log('✅ Test event logged successfully');
    results.passed.push('Event logging');
  } catch (error) {
    console.log('❌ Event logging failed:', error);
    results.failed.push('Event logging');
  }

  // Test 4: User ID
  console.log('\n📋 Test 4: Get AppsFlyer UID');
  try {
    const uid = await appsFlyerService.getAppsFlyerUID();
    if (uid) {
      console.log('✅ AppsFlyer UID retrieved:', uid);
      results.passed.push('Get UID');
    } else {
      console.log('❌ Failed to get AppsFlyer UID');
      results.failed.push('Get UID');
    }
  } catch (error) {
    console.log('❌ Get UID error:', error);
    results.failed.push('Get UID');
  }

  // Summary
  console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('Test Summary');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log(`✅ Passed: ${results.passed.length}`);
  console.log(`❌ Failed: ${results.failed.length}`);
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

  return results;
};