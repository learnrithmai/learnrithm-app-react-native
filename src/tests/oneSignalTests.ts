/**
 * OneSignal Frontend Test Script
 *
 * Test the OneSignal SDK integration in the frontend app.
 * Run this in a React Native component or as a debug script.
 */

import * as OneSignal from 'react-native-onesignal';
import { requestNotificationPermission } from '@/services/oneSignal';
import {
  shouldShowPermissionRequest,
  shouldShowOnStartup,
  shouldShowAfterSignup,
  recordPermissionGranted,
  recordPermissionDeclined,
  getPermissionReminderMessage,
  resetPermissionData
} from '@/services/notificationPermissionManager';

/**
 * Test Suite: OneSignal Frontend Integration
 */
export const OneSignalTestSuite = {
  /**
   * Test 1: Check if OneSignal is properly initialized
   */
  async testInitialization() {
    console.log('[Test 1] Testing OneSignal initialization...');

    try {
      const subscriptionId = await (OneSignal as any).User.pushSubscription.getIdAsync();
      const subscriptionToken = await (OneSignal as any).User.pushSubscription.getTokenAsync();
      const optedIn = await (OneSignal as any).User.pushSubscription.getOptedInAsync();

      if (!subscriptionId) {
        console.log('❌ FAILED: OneSignal not initialized - subscription ID is null');
        return { passed: false, error: 'OneSignal not initialized' };
      }

      console.log('✅ PASSED: OneSignal initialized');
      console.log('Subscription State:', {
        subscribed: optedIn,
        playerId: subscriptionId,
        pushToken: subscriptionToken ? '***HIDDEN***' : 'not set',
      });

      return { passed: true, data: { subscriptionId, subscriptionToken, optedIn } };
    } catch (error) {
      console.log('❌ FAILED: OneSignal initialization error:', error);
      return { passed: false, error };
    }
  },

  /**
   * Test 2: Check notification permission status
   */
  async testPermissionStatus() {
    console.log('[Test 2] Testing notification permission status...');

    try {
      const hasPermission = await (OneSignal as any).Notifications.getPermissionAsync();

      console.log(`Permission Status: ${hasPermission ? '✅ Granted' : '❌ Not Granted'}`);

      if (hasPermission) {
        console.log('✅ PASSED: User has granted notification permission');
      } else {
        console.log('⚠️ WARNING: User has not granted notification permission yet');
      }

      return { passed: hasPermission, hasPermission };
    } catch (error) {
      console.log('❌ FAILED: Error checking permission status:', error);
      return { passed: false, error };
    }
  },

  /**
   * Test 3: Request notification permission
   */
  async testRequestPermission() {
    console.log('[Test 3] Testing permission request...');

    try {
      const result = await requestNotificationPermission();

      console.log(`Permission Result: ${result.granted ? '✅ Granted' : '❌ Denied'}`);

      if (result.granted) {
        console.log(`Player ID: ${result.playerId || 'not available'}`);
      }

      return { passed: result.granted, result };
    } catch (error) {
      console.log('❌ FAILED: Error requesting permission:', error);
      return { passed: false, error };
    }
  },

  /**
   * Test 4: Test permission manager logic
   */
  async testPermissionManager() {
    console.log('[Test 4] Testing permission manager...');

    try {
      // Test shouldShowPermissionRequest
      const shouldShow = await shouldShowPermissionRequest();
      console.log(`Should show permission request: ${shouldShow ? '✅ Yes' : '❌ No'}`);

      // Test shouldShowOnStartup
      const showOnStartup = await shouldShowOnStartup();
      console.log(`Should show on startup: ${showOnStartup ? '✅ Yes' : '❌ No'}`);

      // Test shouldShowAfterSignup
      const showAfterSignup = await shouldShowAfterSignup();
      console.log(`Should show after signup: ${showAfterSignup ? '✅ Yes' : '❌ No'}`);

      // Test getPermissionReminderMessage
      const message = await getPermissionReminderMessage();
      console.log(`Permission message: ${message}`);

      console.log('✅ PASSED: Permission manager functions working');

      return {
        passed: true,
        data: { shouldShow, showOnStartup, showAfterSignup, message }
      };
    } catch (error) {
      console.log('❌ FAILED: Permission manager error:', error);
      return { passed: false, error };
    }
  },

  /**
   * Test 5: Test permission recording
   */
  async testPermissionRecording() {
    console.log('[Test 5] Testing permission recording...');

    try {
      // Test recording granted
      await recordPermissionGranted();
      console.log('✅ Recorded permission as granted');

      // Check if it was recorded
      const messageAfterGranted = await getPermissionReminderMessage();
      console.log(`Message after granted: ${messageAfterGranted}`);

      // Test recording declined
      await recordPermissionDeclined();
      console.log('✅ Recorded permission as declined');

      // Check if it was recorded
      const messageAfterDeclined = await getPermissionReminderMessage();
      console.log(`Message after declined: ${messageAfterDeclined}`);

      console.log('✅ PASSED: Permission recording functions working');

      return { passed: true };
    } catch (error) {
      console.log('❌ FAILED: Permission recording error:', error);
      return { passed: false, error };
    }
  },

  /**
   * Test 6: Reset permission data (for testing)
   */
  async testResetPermissionData() {
    console.log('[Test 6] Resetting permission data for testing...');

    try {
      await resetPermissionData();
      console.log('✅ PASSED: Permission data reset');

      return { passed: true };
    } catch (error) {
      console.log('❌ FAILED: Error resetting permission data:', error);
      return { passed: false, error };
    }
  },

  /**
   * Test 7: Test user subscription status
   */
  async testUserSubscription() {
    console.log('[Test 7] Testing user subscription...');

    try {
      const subscriptionId = await (OneSignal as any).User.pushSubscription.getIdAsync();
      const subscriptionToken = await (OneSignal as any).User.pushSubscription.getTokenAsync();
      const optedIn = await (OneSignal as any).User.pushSubscription.getOptedInAsync();

      console.log('Subscription Status:', {
        subscriptionEnabled: optedIn ? '✅ Enabled' : '❌ Disabled',
        playerId: subscriptionId || 'not set',
        pushToken: subscriptionToken ? '***HIDDEN***' : 'not set',
      });

      console.log('✅ PASSED: User subscription data retrieved');

      return { passed: true, data: { subscriptionId, subscriptionToken, optedIn } };
    } catch (error) {
      console.log('❌ FAILED: Error checking user subscription:', error);
      return { passed: false, error };
    }
  },

  /**
   * Test 8: Test external user ID setting (requires authentication)
   */
  async testExternalUserId(userId: string) {
    console.log(`[Test 8] Testing external user ID: ${userId}...`);

    if (!userId) {
      console.log('⚠️ SKIPPED: No user ID provided (requires authentication)');
      return { passed: false, skipped: true };
    }

    try {
      await (OneSignal as any).User.pushSubscription.addObserver(async (event) => {
        console.log('Subscription changed:', event);
      });
      await (OneSignal as any).login(userId);
      console.log('✅ PASSED: External user ID set');

      const subscriptionId = await (OneSignal as any).User.pushSubscription.getIdAsync();
      console.log(`Current player ID: ${subscriptionId}`);

      return { passed: true };
    } catch (error) {
      console.log('❌ FAILED: Error setting external user ID:', error);
      return { passed: false, error };
    }
  },

  /**
   * Run all tests
   */
  async runAllTests(userId?: string) {
    console.log('🧪 Starting OneSignal Frontend Test Suite...\n');

    const results = [];

    // Test 1: Initialization
    results.push(await this.testInitialization());

    // Test 2: Permission status
    results.push(await this.testPermissionStatus());

    // Test 3: Request permission
    const permissionTest = await this.testRequestPermission();
    results.push(permissionTest);

    // Test 4: Permission manager
    results.push(await this.testPermissionManager());

    // Test 5: Permission recording
    results.push(await this.testPermissionRecording());

    // Test 6: Reset permission data
    results.push(await this.testResetPermissionData());

    // Test 7: User subscription
    results.push(await this.testUserSubscription());

    // Test 8: External user ID (optional)
    if (userId) {
      results.push(await this.testExternalUserId(userId));
    }

    // Summary
    console.log('\n📊 Test Results Summary:');
    const passed = results.filter(r => r.passed).length;
    const failed = results.filter(r => !r.passed && !r.skipped).length;
    const skipped = results.filter(r => r.skipped).length;

    console.log(`✅ Passed: ${passed}/${results.length}`);
    console.log(`❌ Failed: ${failed}/${results.length}`);
    console.log(`⏭️ Skipped: ${skipped}/${results.length}`);

    return {
      total: results.length,
      passed,
      failed,
      skipped,
      results
    };
  }
};

/**
 * Quick test function to check if OneSignal is working
 */
export const quickOneSignalTest = async () => {
  console.log('🚀 Quick OneSignal Test...');

  try {
    // Check if OneSignal is available
    if (!(OneSignal as any).User || !(OneSignal as any).User.pushSubscription) {
      console.log('❌ OneSignal native module not available');
      console.log('💡 This is expected in Expo Go - use a development build instead');
      return false;
    }

    const subscriptionId = await (OneSignal as any).User.pushSubscription.getIdAsync();

    if (!subscriptionId) {
      console.log('❌ OneSignal not initialized properly');
      return false;
    }

    console.log('✅ OneSignal is working!');
    console.log('📱 Device State:', {
      subscribed: await (OneSignal as any).User.pushSubscription.getOptedInAsync(),
      playerId: subscriptionId,
    });

    return true;
  } catch (error) {
    console.log('❌ OneSignal test failed:', error);
    return false;
  }
};