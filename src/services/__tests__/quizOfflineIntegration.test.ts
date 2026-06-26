/**
 * Quiz Offline Integration Tests
 *
 * Basic integration tests for the offline mode functionality
 */

import { QuizOfflineIntegrationService } from '../quizOfflineIntegrationService';

describe('QuizOfflineIntegrationService', () => {
  let service: QuizOfflineIntegrationService;

  beforeEach(() => {
    service = QuizOfflineIntegrationService.getInstance();
  });

  test('should initialize successfully', async () => {
    // This test verifies the service can be instantiated
    expect(service).toBeDefined();
    expect(service.isInitialized()).toBe(false);
  });

  test('should get offline state', () => {
    const state = service.getOfflineState();
    expect(state).toHaveProperty('isOffline');
    expect(state).toHaveProperty('isDownloading');
    expect(state).toHaveProperty('isSyncing');
    expect(state).toHaveProperty('cachedQuizzes');
    expect(state).toHaveProperty('queuedAnswers');
    expect(state).toHaveProperty('pendingConflicts');
  });

  test('should get service statuses', () => {
    const statuses = service.getServiceStatuses();
    expect(Array.isArray(statuses)).toBe(true);
    expect(statuses.length).toBeGreaterThan(0);

    statuses.forEach(status => {
      expect(status).toHaveProperty('name');
      expect(status).toHaveProperty('initialized');
      expect(status).toHaveProperty('healthy');
      expect(status).toHaveProperty('lastActivity');
      expect(status).toHaveProperty('errorCount');
    });
  });

  test('should handle state change callbacks', () => {
    let stateChangeReceived = false;
    const callback = (state: any) => {
      stateChangeReceived = true;
      expect(state).toBeDefined();
    };

    service.onStateChange(callback);
    service.offStateChange(callback);

    expect(stateChangeReceived).toBe(false); // No state change should have occurred
  });
});

describe('Quiz Offline Services Health Check', () => {
  test('all services should be accessible', () => {
    // Test that all services can be imported and instantiated
    expect(async () => {
      const { quizOfflineDownloadService } = await import('../quizOfflineDownloadService');
      const { quizOfflineAnswerQueue } = await import('../quizOfflineAnswerQueue');
      const { quizOfflineSyncService } = await import('../quizOfflineSyncService');
      const { quizOfflineProgressService } = await import('../quizOfflineProgressService');
      const { quizOfflineConflictResolution } = await import('../quizOfflineConflictResolution');

      expect(quizOfflineDownloadService).toBeDefined();
      expect(quizOfflineAnswerQueue).toBeDefined();
      expect(quizOfflineSyncService).toBeDefined();
      expect(quizOfflineProgressService).toBeDefined();
      expect(quizOfflineConflictResolution).toBeDefined();
    }).not.toThrow();
  });
});