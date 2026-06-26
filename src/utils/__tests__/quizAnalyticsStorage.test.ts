/**
 * Tests for Quiz Analytics Storage Utility
 */

import {
  saveQuizAnalytics,
  getQuizAnalytics,
  clearQuizAnalytics,
  getAllQuizAnalytics,
  getQuizAnalyticsByTimeRange,
  updateQuizAnalytics,
} from '../quizAnalyticsStorage';
import { QuizResultForAnalytics, QuizPerformanceAnalytics } from '@/types/analytics.types';

// Mock AsyncStorage
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
  getAllKeys: jest.fn(),
  multiGet: jest.fn(),
}));

import AsyncStorage from '@react-native-async-storage/async-storage';

describe('Quiz Analytics Storage', () => {
  const mockUserId = 'test-user-123';
  const mockQuizResult: QuizResultForAnalytics = {
    quizId: 'quiz-1',
    score: 8,
    percentage: 80,
    correctAnswers: 8,
    incorrectAnswers: 2,
    skippedAnswers: 0,
    timeTaken: 300,
    completedAt: '2026-06-20T10:00:00Z',
    answers: [],
  };

  const mockAnalytics: QuizPerformanceAnalytics = {
    userId: mockUserId,
    timeRange: {
      start: '2026-06-01T00:00:00Z',
      end: '2026-06-30T23:59:59Z',
      type: 'month',
    },
    generatedAt: '2026-06-25T10:00:00Z',
    summary: {
      totalQuizzesTaken: 10,
      totalQuestionsAnswered: 100,
      overallAccuracy: 85,
      averageTimePerQuestion: 30,
      totalPointsEarned: 850,
      currentLevel: 2,
      improvementRate: 5,
      strengthsCount: 3,
      weaknessesCount: 2,
    },
    accuracyTrends: {
      daily: [],
      weekly: [],
      monthly: [],
      overall: 1,
    },
    topicAnalysis: [],
    performanceCharts: {
      accuracyOverTime: {
        type: 'line',
        labels: [],
        datasets: [],
      },
      topicDistribution: {
        type: 'bar',
        labels: [],
        datasets: [],
      },
      difficultyBreakdown: {
        type: 'bar',
        labels: [],
        datasets: [],
      },
      timeVsAccuracy: {
        type: 'scatter',
        labels: [],
        datasets: [],
      },
    },
    recommendations: [],
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('saveQuizAnalytics', () => {
    it('should save quiz analytics to AsyncStorage', async () => {
      (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);

      await saveQuizAnalytics(mockUserId, mockAnalytics);

      expect(AsyncStorage.setItem).toHaveBeenCalledWith(
        `quiz_analytics_${mockUserId}`,
        expect.stringContaining('"generatedAt"')
      );
    });

    it('should handle storage errors gracefully', async () => {
      (AsyncStorage.setItem as jest.Mock).mockRejectedValue(new Error('Storage error'));

      await expect(saveQuizAnalytics(mockUserId, mockAnalytics)).rejects.toThrow('Storage error');
    });

    it('should save analytics with correct structure', async () => {
      (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);

      await saveQuizAnalytics(mockUserId, mockAnalytics);

      const savedData = JSON.parse((AsyncStorage.setItem as jest.Mock).mock.calls[0][1]);
      expect(savedData.userId).toBe(mockUserId);
      expect(savedData.summary.totalQuizzesTaken).toBe(10);
      expect(savedData.summary.overallAccuracy).toBe(85);
    });
  });

  describe('getQuizAnalytics', () => {
    it('should retrieve quiz analytics from AsyncStorage', async () => {
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(JSON.stringify(mockAnalytics));

      const result = await getQuizAnalytics(mockUserId);

      expect(result).toBeDefined();
      expect(result?.userId).toBe(mockUserId);
      expect(result?.summary.totalQuizzesTaken).toBe(10);
    });

    it('should return null when no analytics found', async () => {
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(null);

      const result = await getQuizAnalytics(mockUserId);

      expect(result).toBeNull();
    });

    it('should handle corrupted data gracefully', async () => {
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue('invalid json');

      const result = await getQuizAnalytics(mockUserId);

      expect(result).toBeNull();
    });

    it('should handle read errors gracefully', async () => {
      (AsyncStorage.getItem as jest.Mock).mockRejectedValue(new Error('Read error'));

      await expect(getQuizAnalytics(mockUserId)).rejects.toThrow('Read error');
    });
  });

  describe('clearQuizAnalytics', () => {
    it('should clear quiz analytics from AsyncStorage', async () => {
      (AsyncStorage.removeItem as jest.Mock).mockResolvedValue(undefined);

      await clearQuizAnalytics(mockUserId);

      expect(AsyncStorage.removeItem).toHaveBeenCalledWith(`quiz_analytics_${mockUserId}`);
    });

    it('should handle clear errors gracefully', async () => {
      (AsyncStorage.removeItem as jest.Mock).mockRejectedValue(new Error('Clear error'));

      await expect(clearQuizAnalytics(mockUserId)).rejects.toThrow('Clear error');
    });
  });

  describe('getAllQuizAnalytics', () => {
    it('should retrieve all quiz analytics for a user', async () => {
      const mockKeys = [
        `quiz_analytics_${mockUserId}_2026-06`,
        `quiz_analytics_${mockUserId}_2026-05`,
      ];
      const mockValues = [
        JSON.stringify({ ...mockAnalytics, generatedAt: '2026-06-01T00:00:00Z' }),
        JSON.stringify({ ...mockAnalytics, generatedAt: '2026-05-01T00:00:00Z' }),
      ];

      (AsyncStorage.getAllKeys as jest.Mock).mockResolvedValue(mockKeys);
      (AsyncStorage.multiGet as jest.Mock).mockResolvedValue(
        mockKeys.map((key, index) => [key, mockValues[index]])
      );

      const result = await getAllQuizAnalytics(mockUserId);

      expect(result).toHaveLength(2);
      expect(result[0].userId).toBe(mockUserId);
    });

    it('should return empty array when no analytics found', async () => {
      (AsyncStorage.getAllKeys as jest.Mock).mockResolvedValue([]);

      const result = await getAllQuizAnalytics(mockUserId);

      expect(result).toEqual([]);
    });

    it('should filter out null values', async () => {
      const mockKeys = [`quiz_analytics_${mockUserId}_2026-06`];
      const mockValues = [null];

      (AsyncStorage.getAllKeys as jest.Mock).mockResolvedValue(mockKeys);
      (AsyncStorage.multiGet as jest.Mock).mockResolvedValue(
        mockKeys.map((key, index) => [key, mockValues[index]])
      );

      const result = await getAllQuizAnalytics(mockUserId);

      expect(result).toEqual([]);
    });
  });

  describe('getQuizAnalyticsByTimeRange', () => {
    it('should retrieve analytics within specified time range', async () => {
      const mockKeys = [
        `quiz_analytics_${mockUserId}_2026-06`,
        `quiz_analytics_${mockUserId}_2026-05`,
        `quiz_analytics_${mockUserId}_2026-04`,
      ];
      const mockValues = [
        JSON.stringify({ ...mockAnalytics, generatedAt: '2026-06-15T00:00:00Z' }),
        JSON.stringify({ ...mockAnalytics, generatedAt: '2026-05-15T00:00:00Z' }),
        JSON.stringify({ ...mockAnalytics, generatedAt: '2026-04-15T00:00:00Z' }),
      ];

      (AsyncStorage.getAllKeys as jest.Mock).mockResolvedValue(mockKeys);
      (AsyncStorage.multiGet as jest.Mock).mockResolvedValue(
        mockKeys.map((key, index) => [key, mockValues[index]])
      );

      const timeRange = {
        start: '2026-05-01T00:00:00Z',
        end: '2026-06-30T23:59:59Z',
        type: 'month' as const,
      };

      const result = await getQuizAnalyticsByTimeRange(mockUserId, timeRange);

      expect(result).toHaveLength(2);
    });

    it('should return empty array when no analytics in range', async () => {
      const mockKeys = [`quiz_analytics_${mockUserId}_2026-04`];
      const mockValues = [
        JSON.stringify({ ...mockAnalytics, generatedAt: '2026-04-15T00:00:00Z' }),
      ];

      (AsyncStorage.getAllKeys as jest.Mock).mockResolvedValue(mockKeys);
      (AsyncStorage.multiGet as jest.Mock).mockResolvedValue(
        mockKeys.map((key, index) => [key, mockValues[index]])
      );

      const timeRange = {
        start: '2026-06-01T00:00:00Z',
        end: '2026-06-30T23:59:59Z',
        type: 'month' as const,
      };

      const result = await getQuizAnalyticsByTimeRange(mockUserId, timeRange);

      expect(result).toEqual([]);
    });
  });

  describe('updateQuizAnalytics', () => {
    it('should update existing analytics with new quiz results', async () => {
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(JSON.stringify(mockAnalytics));
      (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);

      await updateQuizAnalytics(mockUserId, [mockQuizResult]);

      expect(AsyncStorage.setItem).toHaveBeenCalled();
      const updatedData = JSON.parse((AsyncStorage.setItem as jest.Mock).mock.calls[0][1]);
      expect(updatedData.summary.totalQuizzesTaken).toBe(11); // 10 + 1
    });

    it('should create new analytics if none exists', async () => {
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(null);
      (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);

      await updateQuizAnalytics(mockUserId, [mockQuizResult]);

      expect(AsyncStorage.setItem).toHaveBeenCalled();
      const createdData = JSON.parse((AsyncStorage.setItem as jest.Mock).mock.calls[0][1]);
      expect(createdData.summary.totalQuizzesTaken).toBe(1);
    });

    it('should handle update errors gracefully', async () => {
      (AsyncStorage.getItem as jest.Mock).mockRejectedValue(new Error('Update error'));

      await expect(updateQuizAnalytics(mockUserId, [mockQuizResult])).rejects.toThrow(
        'Update error'
      );
    });
  });

  describe('Edge Cases', () => {
    it('should handle empty quiz results array', async () => {
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(JSON.stringify(mockAnalytics));
      (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);

      await updateQuizAnalytics(mockUserId, []);

      expect(AsyncStorage.setItem).toHaveBeenCalled();
    });

    it('should handle quiz results with no answers', async () => {
      const emptyQuizResult: QuizResultForAnalytics = {
        ...mockQuizResult,
        answers: [],
      };

      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(JSON.stringify(mockAnalytics));
      (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);

      await updateQuizAnalytics(mockUserId, [emptyQuizResult]);

      expect(AsyncStorage.setItem).toHaveBeenCalled();
    });

    it('should handle large number of quiz results', async () => {
      const manyResults: QuizResultForAnalytics[] = Array(100)
        .fill(null)
        .map((_, index) => ({
          ...mockQuizResult,
          quizId: `quiz-${index}`,
        }));

      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(JSON.stringify(mockAnalytics));
      (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);

      await updateQuizAnalytics(mockUserId, manyResults);

      expect(AsyncStorage.setItem).toHaveBeenCalled();
    });
  });
});
