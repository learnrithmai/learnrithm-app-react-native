/**
 * Enhanced Quiz Analytics Tests
 *
 * Comprehensive tests for enhanced quiz analytics functionality including:
 * - Question-level tracking
 * - User behavior analytics
 * - Dropout point tracking
 * - Performance benchmarking
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  trackQuestionView,
  trackAnswerChange,
  trackHintRequest,
  trackBookmarkToggle,
  trackQuizSkip,
  trackQuizPause,
  trackQuizResume,
  trackQuizAbandonment,
  trackPerformanceBenchmark,
  initializeEnhancedTracking,
  completeEnhancedTracking,
  getComprehensiveAnalytics,
  getBehaviorData,
  type QuestionViewData,
  type DropoutData,
  type BenchmarkData,
} from '../enhancedQuizAnalytics';

// Mock analytics
jest.mock('@/services/analytics', () => ({
  logQuizEvent: jest.fn().mockResolvedValue(undefined),
  ANALYTICS_PARAMS: {
    QUESTION_INDEX: 'question_index',
    QUESTION_ID: 'question_id',
    TIME_SPENT: 'time_spent',
    IS_CORRECT: 'is_correct',
    DIFFICULTY_LEVEL: 'difficulty_level',
    PREVIOUS_ANSWER: 'previous_answer',
    TIME_TO_ANSWER: 'time_to_answer',
    HESITATION_TIME: 'hesitation_time',
    DROPOUT_POINT: 'dropout_point',
    DROPOUT_REASON: 'dropout_reason',
    COMPLETION_PERCENTAGE: 'completion_percentage',
    SCORE: 'score',
    QUESTIONS_USED: 'questions_used',
    BENCHMARK_TYPE: 'benchmark_type',
    BENCHMARK_VALUE: 'benchmark_value',
    BENCHMARK_COMPARISON: 'benchmark_comparison',
  },
}));

// Mock quiz analytics service
jest.mock('../quizAnalyticsService', () => ({
  trackQuizCompletion: jest.fn().mockResolvedValue(undefined),
  trackAnswerPattern: jest.fn().mockResolvedValue(undefined),
}));

const { logQuizEvent } = require('@/services/analytics');
const { trackQuizCompletion } = require('../quizAnalyticsService');

describe('Enhanced Quiz Analytics', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(AsyncStorage, 'setItem').mockResolvedValue(undefined);
    jest.spyOn(AsyncStorage, 'getItem').mockResolvedValue(null);
    jest.spyOn(AsyncStorage, 'multiGet').mockResolvedValue([]);
    jest.spyOn(AsyncStorage, 'getAllKeys').mockResolvedValue([]);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('Question View Tracking', () => {
    it('should track question view with correct parameters', async () => {
      const userId = 'user123';
      const quizId = 'quiz456';
      const questionData: Omit<QuestionViewData, 'viewedAt'> = {
        questionId: 'q1',
        questionIndex: 0,
        topic: 'Mathematics',
        difficulty: 'medium',
        timeSpent: 0,
        answerSelected: false,
        wasSkipped: false,
        wasBookmarked: false,
        hintsUsed: 0,
      };

      await trackQuestionView(userId, quizId, questionData);

      expect(logQuizEvent).toHaveBeenCalledWith(
        'QUIZ_QUESTION_VIEWED',
        expect.objectContaining({
          question_index: 1,
          question_id: 'q1',
          time_spent: 0,
          difficulty_level: 'medium',
        })
      );
    });

    it('should handle tracking errors gracefully', async () => {
      const userId = 'user123';
      const quizId = 'quiz456';
      const questionData: Omit<QuestionViewData, 'viewedAt'> = {
        questionId: 'q1',
        questionIndex: 0,
        timeSpent: 0,
        answerSelected: false,
        wasSkipped: false,
        wasBookmarked: false,
        hintsUsed: 0,
      };

      logQuizEvent.mockRejectedValue(new Error('Network error'));

      await expect(trackQuestionView(userId, quizId, questionData)).resolves.not.toThrow();
    });
  });

  describe('Answer Change Tracking', () => {
    it('should track answer changes with timing', async () => {
      const userId = 'user123';
      const quizId = 'quiz456';

      await trackAnswerChange(userId, quizId, 0, 'q1', 0, 2, 5.5);

      expect(logQuizEvent).toHaveBeenCalledWith(
        'QUIZ_ANSWER_CHANGED',
        expect.objectContaining({
          question_index: 1,
          question_id: 'q1',
          previous_answer: 0,
          attempt_number: 2,
          time_to_answer: 5.5,
          hesitation_time: 5.5,
        })
      );
    });

    it('should track multiple answer changes', async () => {
      const userId = 'user123';
      const quizId = 'quiz456';

      await trackAnswerChange(userId, quizId, 0, 'q1', 0, 1, 3.2);
      await trackAnswerChange(userId, quizId, 0, 'q1', 1, 2, 4.1);

      expect(logQuizEvent).toHaveBeenCalledTimes(2);
    });
  });

  describe('Hint Request Tracking', () => {
    it('should track hint requests with timing', async () => {
      const userId = 'user123';
      const quizId = 'quiz456';

      await trackHintRequest(userId, quizId, 0, 'q1', 1, 10.5);

      expect(logQuizEvent).toHaveBeenCalledWith(
        'QUIZ_HINT_REQUESTED',
        expect.objectContaining({
          question_index: 1,
          question_id: 'q1',
          attempt_number: 1,
          time_to_answer: 10.5,
          hesitation_time: 10.5,
        })
      );
    });

    it('should track multiple hint levels', async () => {
      const userId = 'user123';
      const quizId = 'quiz456';

      await trackHintRequest(userId, quizId, 0, 'q1', 1, 5.0);
      await trackHintRequest(userId, quizId, 0, 'q1', 2, 8.0);
      await trackHintRequest(userId, quizId, 0, 'q1', 3, 12.0);

      expect(logQuizEvent).toHaveBeenCalledTimes(3);
    });
  });

  describe('Bookmark Toggle Tracking', () => {
    it('should track bookmark addition', async () => {
      const userId = 'user123';
      const quizId = 'quiz456';

      await trackBookmarkToggle(userId, quizId, 0, 'q1', true);

      expect(logQuizEvent).toHaveBeenCalledWith(
        'QUIZ_BOOKMARK_TOGGLED',
        expect.objectContaining({
          question_index: 1,
          question_id: 'q1',
          is_bookmarked: true,
        })
      );
    });

    it('should track bookmark removal', async () => {
      const userId = 'user123';
      const quizId = 'quiz456';

      await trackBookmarkToggle(userId, quizId, 0, 'q1', false);

      expect(logQuizEvent).toHaveBeenCalledWith(
        'QUIZ_BOOKMARK_TOGGLED',
        expect.objectContaining({
          question_index: 1,
          question_id: 'q1',
          is_bookmarked: false,
        })
      );
    });
  });

  describe('Quiz Skip Tracking', () => {
    it('should track quiz skips with reasons', async () => {
      const userId = 'user123';
      const quizId = 'quiz456';

      await trackQuizSkip(userId, quizId, 0, 'q1', 5.5, 'difficulty');

      expect(logQuizEvent).toHaveBeenCalledWith(
        'QUIZ_SKIPPED',
        expect.objectContaining({
          question_index: 1,
          question_id: 'q1',
          time_spent: 5.5,
          skip_reason: 'difficulty',
        })
      );
    });

    it('should track different skip reasons', async () => {
      const userId = 'user123';
      const quizId = 'quiz456';

      await trackQuizSkip(userId, quizId, 0, 'q1', 3.0, 'uncertain');
      await trackQuizSkip(userId, quizId, 1, 'q2', 2.0, 'timeout');
      await trackQuizSkip(userId, quizId, 2, 'q3', 1.5, 'manual');

      expect(logQuizEvent).toHaveBeenCalledTimes(3);
    });
  });

  describe('Quiz Pause/Resume Tracking', () => {
    it('should track quiz pause', async () => {
      const userId = 'user123';
      const quizId = 'quiz456';

      await trackQuizPause(userId, quizId, 0, 120);

      expect(logQuizEvent).toHaveBeenCalledWith(
        'QUIZ_PAUSED',
        expect.objectContaining({
          question_index: 1,
          session_duration: 120,
        })
      );
    });

    it('should track quiz resume', async () => {
      const userId = 'user123';
      const quizId = 'quiz456';

      await trackQuizResume(userId, quizId, 0, 30);

      expect(logQuizEvent).toHaveBeenCalledWith(
        'QUIZ_RESUMED',
        expect.objectContaining({
          question_index: 1,
          time_spent: 30,
        })
      );
    });
  });

  describe('Quiz Abandonment Tracking', () => {
    it('should track quiz abandonment with detailed data', async () => {
      const userId = 'user123';
      const quizId = 'quiz456';
      const dropoutData: Omit<DropoutData, 'timestamp'> = {
        userId,
        quizId,
        sessionId: 'session789',
        dropoutPoint: 5,
        dropoutReason: 'abandon',
        completionPercentage: 50,
        timeSpent: 180,
        questionsAnswered: 5,
        scoreAtDropout: 40,
      };

      await trackQuizAbandonment(userId, quizId, dropoutData);

      expect(logQuizEvent).toHaveBeenCalledWith(
        'QUIZ_ABANDONED',
        expect.objectContaining({
          dropout_point: 6,
          dropout_reason: 'abandon',
          completion_percentage: 50,
          time_spent: 180,
          questions_used: 5,
          score: 40,
        })
      );

      expect(logQuizEvent).toHaveBeenCalledWith(
        'QUIZ_DROPOINT_REACHED',
        expect.objectContaining({
          dropout_point: 6,
          dropout_reason: 'abandon',
          completion_percentage: 50,
        })
      );

      expect(trackQuizCompletion).toHaveBeenCalledWith(
        userId,
        quizId,
        expect.objectContaining({
          status: 'abandoned',
          completionPercentage: 50,
        })
      );
    });

    it('should track different dropout reasons', async () => {
      const userId = 'user123';
      const quizId = 'quiz456';

      const reasons: Array<'abandon' | 'timeout' | 'error' | 'manual_exit'> = [
        'abandon',
        'timeout',
        'error',
        'manual_exit',
      ];

      for (const reason of reasons) {
        const dropoutData: Omit<DropoutData, 'timestamp'> = {
          userId,
          quizId,
          sessionId: 'session789',
          dropoutPoint: 3,
          dropoutReason: reason,
          completionPercentage: 30,
          timeSpent: 90,
          questionsAnswered: 3,
          scoreAtDropout: 25,
        };

        await trackQuizAbandonment(userId, quizId, dropoutData);
      }

      expect(logQuizEvent).toHaveBeenCalledTimes(8); // 2 events per call
    });
  });

  describe('Performance Benchmark Tracking', () => {
    it('should track performance benchmarks', async () => {
      const userId = 'user123';
      const quizId = 'quiz456';
      const benchmarkData: Omit<BenchmarkData, 'timestamp'> = {
        userId,
        quizId,
        benchmarkType: 'personal_best',
        currentValue: 85,
        benchmarkValue: 80,
        comparison: 'above',
      };

      await trackPerformanceBenchmark(userId, quizId, benchmarkData);

      expect(logQuizEvent).toHaveBeenCalledWith(
        'QUIZ_PERFORMANCE_BENCHMARK',
        expect.objectContaining({
          benchmark_type: 'personal_best',
          benchmark_value: 80,
          benchmark_comparison: 'above',
          score: 85,
        })
      );
    });

    it('should track different benchmark types', async () => {
      const userId = 'user123';
      const quizId = 'quiz456';

      const benchmarkTypes = [
        'personal_best',
        'average_performance',
        'peer_comparison',
        'difficulty_adjusted',
      ] as const;

      for (const type of benchmarkTypes) {
        const benchmarkData: Omit<BenchmarkData, 'timestamp'> = {
          userId,
          quizId,
          benchmarkType: type,
          currentValue: 75,
          benchmarkValue: 70,
          comparison: 'above',
        };

        await trackPerformanceBenchmark(userId, quizId, benchmarkData);
      }

      expect(logQuizEvent).toHaveBeenCalledTimes(4);
    });

    it('should track different comparison results', async () => {
      const userId = 'user123';
      const quizId = 'quiz456';

      const comparisons = ['above', 'below', 'equal'] as const;

      for (const comparison of comparisons) {
        const benchmarkData: Omit<BenchmarkData, 'timestamp'> = {
          userId,
          quizId,
          benchmarkType: 'peer_comparison',
          currentValue: comparison === 'above' ? 85 : comparison === 'below' ? 65 : 75,
          benchmarkValue: 75,
          comparison,
        };

        await trackPerformanceBenchmark(userId, quizId, benchmarkData);
      }

      expect(logQuizEvent).toHaveBeenCalledTimes(3);
    });
  });

  describe('Session Management', () => {
    it('should initialize enhanced tracking session', async () => {
      const userId = 'user123';
      const quizId = 'quiz456';

      const sessionId = await initializeEnhancedTracking(userId, quizId);

      expect(sessionId).toBeTruthy();
      expect(typeof sessionId).toBe('string');
      expect(AsyncStorage.setItem).toHaveBeenCalled();
    });

    it('should complete enhanced tracking session', async () => {
      const userId = 'user123';
      const quizId = 'quiz456';

      await completeEnhancedTracking(userId, quizId, 300);

      expect(AsyncStorage.getItem).toHaveBeenCalled();
    });

    it('should get comprehensive analytics', async () => {
      const userId = 'user123';
      const quizId = 'quiz456';

      // Mock session data
      const mockSessionId = 'session789';
      jest.spyOn(AsyncStorage, 'getItem')
        .mockResolvedValueOnce(mockSessionId) // Active session
        .mockResolvedValueOnce(JSON.stringify({ // Behavior data
          userId,
          quizId,
          sessionId: mockSessionId,
          startedAt: new Date().toISOString(),
          behaviors: [],
          totalDuration: 0,
        }));

      const analytics = await getComprehensiveAnalytics(userId, quizId);

      expect(analytics).toEqual({
        behaviorData: expect.any(Object),
        sessionId: mockSessionId,
      });
    });
  });

  describe('Behavior Data Management', () => {
    it('should store behavior data correctly', async () => {
      const userId = 'user123';
      const quizId = 'quiz456';
      const questionData: Omit<QuestionViewData, 'viewedAt'> = {
        questionId: 'q1',
        questionIndex: 0,
        topic: 'Mathematics',
        difficulty: 'medium',
        timeSpent: 0,
        answerSelected: false,
        wasSkipped: false,
        wasBookmarked: false,
        hintsUsed: 0,
      };

      await trackQuestionView(userId, quizId, questionData);

      expect(AsyncStorage.setItem).toHaveBeenCalled();
    });

    it('should retrieve behavior data', async () => {
      const userId = 'user123';
      const quizId = 'quiz456';
      const sessionId = 'session789';

      const mockBehaviorData = {
        userId,
        quizId,
        sessionId,
        startedAt: new Date().toISOString(),
        behaviors: [
          {
            type: 'view',
            timestamp: new Date().toISOString(),
            questionIndex: 0,
            questionId: 'q1',
            data: { timeSpent: 0 },
          },
        ],
        totalDuration: 0,
      };

      jest.spyOn(AsyncStorage, 'getItem').mockResolvedValue(JSON.stringify(mockBehaviorData));

      const behaviorData = await getBehaviorData(userId, quizId, sessionId);

      expect(behaviorData).toEqual(mockBehaviorData);
    });

    it('should return null for missing behavior data', async () => {
      const userId = 'user123';
      const quizId = 'quiz456';
      const sessionId = 'session789';

      jest.spyOn(AsyncStorage, 'getItem').mockResolvedValue(null);

      const behaviorData = await getBehaviorData(userId, quizId, sessionId);

      expect(behaviorData).toBeNull();
    });
  });

  describe('Error Handling', () => {
    it('should handle storage errors gracefully', async () => {
      const userId = 'user123';
      const quizId = 'quiz456';
      const questionData: Omit<QuestionViewData, 'viewedAt'> = {
        questionId: 'q1',
        questionIndex: 0,
        timeSpent: 0,
        answerSelected: false,
        wasSkipped: false,
        wasBookmarked: false,
        hintsUsed: 0,
      };

      jest.spyOn(AsyncStorage, 'setItem').mockRejectedValue(new Error('Storage error'));

      await expect(trackQuestionView(userId, quizId, questionData)).resolves.not.toThrow();
    });

    it('should handle invalid behavior data gracefully', async () => {
      const userId = 'user123';
      const quizId = 'quiz456';
      const sessionId = 'session789';

      jest.spyOn(AsyncStorage, 'getItem').mockResolvedValue('invalid json');

      const behaviorData = await getBehaviorData(userId, quizId, sessionId);

      expect(behaviorData).toBeNull();
    });
  });

  describe('Integration with Quiz Analytics Service', () => {
    it('should integrate with quiz completion tracking', async () => {
      const userId = 'user123';
      const quizId = 'quiz456';
      const dropoutData: Omit<DropoutData, 'timestamp'> = {
        userId,
        quizId,
        sessionId: 'session789',
        dropoutPoint: 3,
        dropoutReason: 'abandon',
        completionPercentage: 30,
        timeSpent: 90,
        questionsAnswered: 3,
        scoreAtDropout: 25,
      };

      await trackQuizAbandonment(userId, quizId, dropoutData);

      expect(trackQuizCompletion).toHaveBeenCalledWith(
        userId,
        quizId,
        expect.objectContaining({
          status: 'abandoned',
          completedAt: expect.any(String),
          timeTaken: 90,
          answeredCount: 3,
          completionPercentage: 30,
        })
      );
    });
  });

  describe('Performance and Scalability', () => {
    it('should handle multiple concurrent tracking calls', async () => {
      const userId = 'user123';
      const quizId = 'quiz456';

      const promises = [];
      for (let i = 0; i < 10; i++) {
        const questionData: Omit<QuestionViewData, 'viewedAt'> = {
          questionId: `q${i}`,
          questionIndex: i,
          topic: 'Mathematics',
          difficulty: 'medium',
          timeSpent: 0,
          answerSelected: false,
          wasSkipped: false,
          wasBookmarked: false,
          hintsUsed: 0,
        };
        promises.push(trackQuestionView(userId, quizId, questionData));
      }

      await expect(Promise.all(promises)).resolves.not.toThrow();
      expect(logQuizEvent).toHaveBeenCalledTimes(10);
    });

    it('should handle large behavior datasets', async () => {
      const userId = 'user123';
      const quizId = 'quiz456';
      const sessionId = 'session789';

      const largeBehaviorData = {
        userId,
        quizId,
        sessionId,
        startedAt: new Date().toISOString(),
        behaviors: Array.from({ length: 100 }, (_, i) => ({
          type: 'view',
          timestamp: new Date().toISOString(),
          questionIndex: i,
          questionId: `q${i}`,
          data: { timeSpent: i },
        })),
        totalDuration: 500,
      };

      jest.spyOn(AsyncStorage, 'getItem').mockResolvedValue(JSON.stringify(largeBehaviorData));

      const behaviorData = await getBehaviorData(userId, quizId, sessionId);

      expect(behaviorData).toBeTruthy();
      expect(behaviorData?.behaviors).toHaveLength(100);
    });
  });
});
