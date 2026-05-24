/**
 * Authentication Test Script
 *
 * This script helps diagnose authentication issues by testing:
 * 1. Token storage and retrieval
 * 2. API client configuration
 * 3. Backend authentication
 */

const testAuth = {
  // Test 1: Check if AsyncStorage is working
  async testAsyncStorage() {
    try {
      const AsyncStorage = require('@react-native-async-storage/async-storage').default;
      const token = await AsyncStorage.getItem('auth_access_token');
      console.log('✅ AsyncStorage working');
      console.log('📝 Token exists:', !!token);
      console.log('📝 Token length:', token?.length || 0);
      return { success: true, hasToken: !!token, tokenLength: token?.length || 0 };
    } catch (error) {
      console.error('❌ AsyncStorage test failed:', error);
      return { success: false, error: error.message };
    }
  },

  // Test 2: Check API client configuration
  testApiClient() {
    const apiClient = require('./lib/api/client').default;
    console.log('✅ API client loaded');
    console.log('📝 Base URL:', apiClient.defaults.baseURL);
    console.log('📝 Timeout:', apiClient.defaults.timeout);
    console.log('📝 Headers:', JSON.stringify(apiClient.defaults.headers, null, 2));
    return {
      success: true,
      baseURL: apiClient.defaults.baseURL,
      timeout: apiClient.defaults.timeout
    };
  },

  // Test 3: Simulate API call with debugging
  async testApiCall() {
    try {
      const apiClient = require('./lib/api/client').default;
      console.log('🔄 Testing API call to /chat/conversations...');

      const response = await apiClient.get('/chat/conversations');
      console.log('✅ API call successful');
      console.log('📝 Response status:', response.status);
      console.log('📝 Response data:', response.data);

      return {
        success: true,
        status: response.status,
        data: response.data
      };
    } catch (error) {
      console.error('❌ API call failed:', error.message);
      console.error('📝 Error response:', error.response?.data);
      console.error('📝 Error status:', error.response?.status);

      return {
        success: false,
        error: error.message,
        status: error.response?.status,
        data: error.response?.data
      };
    }
  },

  // Run all tests
  async runAllTests() {
    console.log('🚀 Starting Authentication Tests...\n');

    console.log('--- Test 1: AsyncStorage ---');
    const storageResult = await this.testAsyncStorage();
    console.log('');

    console.log('--- Test 2: API Client Configuration ---');
    const clientResult = this.testApiClient();
    console.log('');

    console.log('--- Test 3: API Call ---');
    const apiResult = await this.testApiCall();
    console.log('');

    console.log('📊 Test Summary:');
    console.log('✅ AsyncStorage:', storageResult.success ? 'PASS' : 'FAIL');
    console.log('✅ API Client:', clientResult.success ? 'PASS' : 'FAIL');
    console.log('✅ API Call:', apiResult.success ? 'PASS' : 'FAIL');

    return {
      storage: storageResult,
      client: clientResult,
      api: apiResult
    };
  }
};

// Export for use in React Native
if (typeof module !== 'undefined' && module.exports) {
  module.exports = testAuth;
}