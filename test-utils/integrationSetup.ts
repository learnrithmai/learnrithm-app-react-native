/**
 * Integration Test Setup
 *
 * Provides common setup and teardown functionality for integration tests
 */

import { setupTestEnvironment, cleanupTestEnvironment, setupCommonMocks } from './testHelpers';

export { setupTestEnvironment, cleanupTestEnvironment, setupCommonMocks };

// Integration test lifecycle
export const setupIntegrationTest = () => {
  setupTestEnvironment();
  const mocks = setupCommonMocks();
  return mocks;
};

export const teardownIntegrationTest = () => {
  cleanupTestEnvironment();
  jest.clearAllMocks();
  jest.resetAllMocks();
  jest.restoreAllMocks();
};

// Common test patterns for integration tests
export const itBehavesLikeAStorageService = (
  service: any,
  testData: { key: string; value: any }[]
) => {
  it('should store and retrieve data', async () => {
    await service.save(testData[0].key, testData[0].value);
    const result = await service.get(testData[0].key);
    expect(result).toEqual(testData[0].value);
  });

  it('should handle missing data gracefully', async () => {
    const result = await service.get('non-existent-key');
    expect(result).toBeNull();
  });

  it('should delete data', async () => {
    await service.save(testData[0].key, testData[0].value);
    await service.remove(testData[0].key);
    const result = await service.get(testData[0].key);
    expect(result).toBeNull();
  });
};

export const itBehavesLikeAnApiService = (
  service: any,
  endpoints: { name: string; mockResponse: any }[]
) => {
  endpoints.forEach(endpoint => {
    it(`should call ${endpoint.name} endpoint`, async () => {
      const result = await service[endpoint.name]();
      expect(result).toEqual(endpoint.mockResponse);
    });
  });
};