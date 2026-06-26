/**
 * Quiz Statistics Dashboard Component Tests
 *
 * TDD tests for QuizStatisticsDashboard component following the pattern:
 * 1. Test component rendering
 * 2. Test data fetching and display
 * 3. Test user interactions
 * 4. Test error states
 * 5. Test loading states
 */

import React from 'react';
import { render, waitFor, fireEvent } from '@testing-library/react-native';
import { QuizStatisticsDashboard } from '../QuizStatisticsDashboard';
import { QuizStatisticsDashboard as StatisticsData } from '@/types/quizStatistics';

// Mock the quizApi
jest.mock('@/lib/api/client', () => ({
  quizApi: {
    getResults: jest.fn(),
    getProgress: jest.fn(),
  },
}));

// Mock expo-router
jest.mock('expo-router', () => ({
  useRouter: () => ({
    push: jest.fn(),
    replace: jest.fn(),
    back: jest.fn(),
  }),
}));

import { quizApi } from '@/lib/api/client';

describe('QuizStatisticsDashboard', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Component Rendering', () => {
    it('should render the dashboard container', () => {
      const mockStatistics = createMockStatistics();
      (quizApi.getResults as jest.Mock).mockResolvedValue({
        success: true,
        quizResults: [createMockQuizResult()],
      });

      const { getByTestId } = render(
        <QuizStatisticsDashboard userId="test-user" />
      );

      expect(getByTestId('statistics-dashboard')).toBeTruthy();
    });

    it('should render overall performance section', async () => {
      const mockStatistics = createMockStatistics();
      const { getByTestId } = render(
        <QuizStatisticsDashboard userId="test-user" initialData={mockStatistics} />
      );

      await waitFor(() => {
        expect(getByTestId('overall-performance-section')).toBeTruthy();
      });
    });

    it('should render accuracy trends section', async () => {
      const mockStatistics = createMockStatistics();
      const { getByTestId } = render(
        <QuizStatisticsDashboard userId="test-user" initialData={mockStatistics} />
      );

      await waitFor(() => {
        expect(getByTestId('accuracy-trends-section')).toBeTruthy();
      });
    });

    it('should render time analysis section', async () => {
      const mockStatistics = createMockStatistics();
      const { getByTestId } = render(
        <QuizStatisticsDashboard userId="test-user" initialData={mockStatistics} />
      );

      await waitFor(() => {
        expect(getByTestId('time-analysis-section')).toBeTruthy();
      });
    });

    it('should render topic mastery section', async () => {
      const mockStatistics = createMockStatistics();
      const { getByTestId } = render(
        <QuizStatisticsDashboard userId="test-user" initialData={mockStatistics} />
      );

      await waitFor(() => {
        expect(getByTestId('topic-mastery-section')).toBeTruthy();
      });
    });

    it('should render personal bests section', async () => {
      const mockStatistics = createMockStatistics();
      const { getByTestId } = render(
        <QuizStatisticsDashboard userId="test-user" initialData={mockStatistics} />
      );

      await waitFor(() => {
        expect(getByTestId('personal-bests-section')).toBeTruthy();
      });
    });
  });

  describe('Data Display', () => {
    it('should display overall performance metrics correctly', async () => {
      const mockStatistics = createMockStatistics();
      const { getByTestId, getByText } = render(
        <QuizStatisticsDashboard userId="test-user" initialData={mockStatistics} />
      );

      await waitFor(() => {
        expect(getByText('50')).toBeTruthy(); // Total quizzes
        expect(getByText('500')).toBeTruthy(); // Total questions
        expect(getByText('85%')).toBeTruthy(); // Overall accuracy
      });
    });

    it('should display accuracy trends chart', async () => {
      const mockStatistics = createMockStatistics();
      const { getByTestId } = render(
        <QuizStatisticsDashboard userId="test-user" initialData={mockStatistics} />
      );

      await waitFor(() => {
        expect(getByTestId('accuracy-trends-chart')).toBeTruthy();
      });
    });

    it('should display time analysis by quiz type', async () => {
      const mockStatistics = createMockStatistics();
      const { getByText } = render(
        <QuizStatisticsDashboard userId="test-user" initialData={mockStatistics} />
      );

      await waitFor(() => {
        expect(getByText('Math')).toBeTruthy();
        expect(getByText('Science')).toBeTruthy();
      });
    });

    it('should display topic mastery breakdown', async () => {
      const mockStatistics = createMockStatistics();
      const { getByText } = render(
        <QuizStatisticsDashboard userId="test-user" initialData={mockStatistics} />
      );

      await waitFor(() => {
        expect(getByText('Algebra')).toBeTruthy();
        expect(getByText('Geometry')).toBeTruthy();
      });
    });

    it('should display personal best scores', async () => {
      const mockStatistics = createMockStatistics();
      const { getByText, getByTestId } = render(
        <QuizStatisticsDashboard userId="test-user" initialData={mockStatistics} />
      );

      await waitFor(() => {
        expect(getByTestId('highest-score-record')).toBeTruthy();
        expect(getByTestId('best-accuracy-record')).toBeTruthy();
        expect(getByTestId('fastest-completion-record')).toBeTruthy();
      });
    });

    it('should display achievements section', async () => {
      const mockStatistics = createMockStatistics();
      const { getByTestId } = render(
        <QuizStatisticsDashboard userId="test-user" initialData={mockStatistics} />
      );

      await waitFor(() => {
        expect(getByTestId('achievements-section')).toBeTruthy();
      });
    });
  });

  describe('User Interactions', () => {
    it('should handle time range filter change', async () => {
      const mockStatistics = createMockStatistics();
      const onTimeRangeChange = jest.fn();
      const { getByTestId } = render(
        <QuizStatisticsDashboard
          userId="test-user"
          initialData={mockStatistics}
          onTimeRangeChange={onTimeRangeChange}
        />
      );

      await waitFor(() => {
        const weekButton = getByTestId('time-range-week');
        fireEvent.press(weekButton);
        expect(onTimeRangeChange).toHaveBeenCalledWith('week');
      });
    });

    it('should handle topic filter selection', async () => {
      const mockStatistics = createMockStatistics();
      const onTopicFilter = jest.fn();
      const { getByTestId } = render(
        <QuizStatisticsDashboard
          userId="test-user"
          initialData={mockStatistics}
          onTopicFilter={onTopicFilter}
        />
      );

      await waitFor(() => {
        const topicFilter = getByTestId('topic-filter-button');
        fireEvent.press(topicFilter);
      });
    });

    it('should handle refresh on pull-to-refresh', async () => {
      const mockStatistics = createMockStatistics();
      const onRefresh = jest.fn();
      const { getByTestId } = render(
        <QuizStatisticsDashboard
          userId="test-user"
          initialData={mockStatistics}
          onRefresh={onRefresh}
        />
      );

      await waitFor(() => {
        const refreshControl = getByTestId('refresh-control');
        // Simulate refresh action
        fireEvent(refreshControl, 'refresh');
        expect(onRefresh).toHaveBeenCalled();
      });
    });

    it('should navigate to quiz detail on tap', async () => {
      const mockStatistics = createMockStatistics();
      const { getByTestId } = render(
        <QuizStatisticsDashboard userId="test-user" initialData={mockStatistics} />
      );

      await waitFor(() => {
        const quizRecord = getByTestId('quiz-record-quiz-123');
        fireEvent.press(quizRecord);
        // Should trigger navigation
      });
    });
  });

  describe('Loading States', () => {
    it('should show loading indicator on initial load', () => {
      (quizApi.getResults as jest.Mock).mockImplementation(
        () => new Promise(resolve => setTimeout(() => resolve({ success: true, quizResults: [] }), 1000))
      );

      const { getByTestId } = render(
        <QuizStatisticsDashboard userId="test-user" />
      );

      expect(getByTestId('loading-indicator')).toBeTruthy();
    });

    it('should show skeleton loaders during data fetch', () => {
      (quizApi.getResults as jest.Mock).mockImplementation(
        () => new Promise(resolve => setTimeout(() => resolve({ success: true, quizResults: [] }), 1000))
      );

      const { getByTestId } = render(
        <QuizStatisticsDashboard userId="test-user" />
      );

      expect(getByTestId('skeleton-loader')).toBeTruthy();
    });

    it('should hide loading indicator when data is loaded', async () => {
      const mockStatistics = createMockStatistics();
      const { queryByTestId } = render(
        <QuizStatisticsDashboard userId="test-user" initialData={mockStatistics} />
      );

      await waitFor(() => {
        expect(queryByTestId('loading-indicator')).toBeNull();
      });
    });
  });

  describe('Error States', () => {
    it('should show error message on API failure', async () => {
      (quizApi.getResults as jest.Mock).mockRejectedValue(
        new Error('Failed to fetch statistics')
      );

      const { getByTestId } = render(
        <QuizStatisticsDashboard userId="test-user" />
      );

      await waitFor(() => {
        expect(getByTestId('error-message')).toBeTruthy();
        expect(getByTestId('error-message').props.children).toContain('Failed to fetch statistics');
      });
    });

    it('should show retry button on error', async () => {
      (quizApi.getResults as jest.Mock).mockRejectedValue(
        new Error('Failed to fetch statistics')
      );

      const { getByTestId } = render(
        <QuizStatisticsDashboard userId="test-user" />
      );

      await waitFor(() => {
        expect(getByTestId('retry-button')).toBeTruthy();
      });
    });

    it('should handle empty data state', async () => {
      (quizApi.getResults as jest.Mock).mockResolvedValue({
        success: true,
        quizResults: [],
      });

      const { getByTestId } = render(
        <QuizStatisticsDashboard userId="test-user" />
      );

      await waitFor(() => {
        expect(getByTestId('empty-state')).toBeTruthy();
        expect(getByTestId('empty-state').props.children).toContain('No quiz data available');
      });
    });
  });

  describe('Tab Navigation', () => {
    it('should switch between overview and details tabs', async () => {
      const mockStatistics = createMockStatistics();
      const { getByTestId } = render(
        <QuizStatisticsDashboard userId="test-user" initialData={mockStatistics} />
      );

      await waitFor(() => {
        expect(getByTestId('overview-tab')).toBeTruthy();
        expect(getByTestId('details-tab')).toBeTruthy();

        fireEvent.press(getByTestId('details-tab'));
        expect(getByTestId('details-content')).toBeTruthy();
      });
    });

    it('should maintain tab state on re-render', async () => {
      const mockStatistics = createMockStatistics();
      const { getByTestId, rerender } = render(
        <QuizStatisticsDashboard userId="test-user" initialData={mockStatistics} />
      );

      await waitFor(() => {
        fireEvent.press(getByTestId('details-tab'));
      });

      rerender(
        <QuizStatisticsDashboard userId="test-user" initialData={mockStatistics} />
      );

      await waitFor(() => {
        expect(getByTestId('details-content')).toBeTruthy();
      });
    });
  });

  describe('Chart Rendering', () => {
    it('should render accuracy trends line chart', async () => {
      const mockStatistics = createMockStatistics();
      const { getByTestId } = render(
        <QuizStatisticsDashboard userId="test-user" initialData={mockStatistics} />
      );

      await waitFor(() => {
        expect(getByTestId('accuracy-line-chart')).toBeTruthy();
      });
    });

    it('should render time analysis bar chart', async () => {
      const mockStatistics = createMockStatistics();
      const { getByTestId } = render(
        <QuizStatisticsDashboard userId="test-user" initialData={mockStatistics} />
      );

      await waitFor(() => {
        expect(getByTestId('time-bar-chart')).toBeTruthy();
      });
    });

    it('should render topic mastery radar chart', async () => {
      const mockStatistics = createMockStatistics();
      const { getByTestId } = render(
        <QuizStatisticsDashboard userId="test-user" initialData={mockStatistics} />
      );

      await waitFor(() => {
        expect(getByTestId('mastery-radar-chart')).toBeTruthy();
      });
    });
  });
});

// Helper functions to create mock data
function createMockStatistics(): StatisticsData {
  return {
    userId: 'test-user',
    generatedAt: new Date().toISOString(),
    timeRange: {
      start: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
      end: new Date().toISOString(),
      type: 'month',
    },
    overallPerformance: {
      totalQuizzesTaken: 50,
      totalQuestionsAnswered: 500,
      overallAccuracy: 85,
      averageScore: 42.5,
      completionRate: 90,
      totalTimeSpent: 15000, // 250 minutes
      averageTimePerQuiz: 300,
      averageTimePerQuestion: 30,
      improvementRate: 15,
      currentStreak: 7,
      longestStreak: 14,
      totalPoints: 2500,
      currentLevel: 5,
    },
    accuracyTrends: {
      daily: createMockTrendData(),
      weekly: createMockTrendData(),
      monthly: createMockTrendData(),
      overall: 1,
      movingAverage: 85,
      bestAccuracy: 95,
      worstAccuracy: 70,
      averageAccuracy: 85,
    },
    timeAnalysis: {
      timeByQuizType: [
        {
          quizType: 'Math',
          totalTime: 5000,
          averageTime: 250,
          quizCount: 20,
          percentageOfTotal: 33,
        },
        {
          quizType: 'Science',
          totalTime: 4000,
          averageTime: 200,
          quizCount: 20,
          percentageOfTotal: 27,
        },
      ],
      timeByDifficulty: [],
      timeByTopic: [],
      timeVsAccuracy: [],
      fastestQuizzes: [],
      slowestQuizzes: [],
      averageTimeTrends: [],
    },
    topicMastery: [
      {
        topic: 'Algebra',
        masteryLevel: 'advanced',
        totalQuestions: 100,
        correctAnswers: 90,
        accuracy: 90,
        averageTime: 25,
        quizzesCount: 10,
        trend: 'improving',
        strengthScore: 90,
        lastQuizDate: new Date().toISOString(),
        firstQuizDate: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
        improvementRate: 20,
      },
      {
        topic: 'Geometry',
        masteryLevel: 'intermediate',
        totalQuestions: 80,
        correctAnswers: 64,
        accuracy: 80,
        averageTime: 30,
        quizzesCount: 8,
        trend: 'stable',
        strengthScore: 75,
        lastQuizDate: new Date().toISOString(),
        firstQuizDate: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
        improvementRate: 10,
      },
    ],
    personalBests: {
      highestScore: {
        quizId: 'quiz-123',
        topic: 'Math Quiz',
        score: 48,
        totalQuestions: 50,
        accuracy: 96,
        timeSpent: 240,
        completedAt: new Date().toISOString(),
      },
      bestAccuracy: {
        quizId: 'quiz-123',
        topic: 'Math Quiz',
        accuracy: 96,
        score: 48,
        totalQuestions: 50,
        completedAt: new Date().toISOString(),
      },
      fastestCompletion: {
        quizId: 'quiz-456',
        topic: 'Science Quiz',
        timeSpent: 120,
        score: 45,
        accuracy: 90,
        totalQuestions: 50,
        completedAt: new Date().toISOString(),
      },
      longestStreak: {
        streakCount: 14,
        startDate: new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString(),
        endDate: new Date().toISOString(),
        totalQuizzes: 14,
        averageAccuracy: 88,
      },
      mostPoints: {
        totalPoints: 500,
        quizCount: 10,
        averagePointsPerQuiz: 50,
        achievedAt: new Date().toISOString(),
      },
      mostQuizzesInDay: {
        quizCount: 5,
        date: new Date().toISOString(),
        totalScore: 225,
        averageAccuracy: 90,
      },
      bestDifficulty: {
        difficulty: 'medium',
        bestAccuracy: 92,
        averageAccuracy: 88,
        totalQuizzes: 25,
        completionRate: 95,
      },
      mostImproved: {
        topic: 'Algebra',
        initialAccuracy: 70,
        currentAccuracy: 90,
        improvementPercentage: 29,
        timePeriod: 30,
        quizzesCount: 10,
      },
    },
    recentAchievements: [
      {
        id: 'achievement-1',
        type: 'score',
        title: 'Perfect Score',
        description: 'Achieved 100% on a quiz',
        icon: 'trophy',
        rarity: 'legendary',
        achievedAt: new Date().toISOString(),
        progress: 100,
        targetValue: 1,
        currentValue: 1,
      },
      {
        id: 'achievement-2',
        type: 'streak',
        title: 'Week Warrior',
        description: '7-day quiz streak',
        icon: 'flame',
        rarity: 'epic',
        achievedAt: new Date().toISOString(),
        progress: 100,
        targetValue: 7,
        currentValue: 7,
      },
    ],
  };
}

function createMockTrendData() {
  return Array.from({ length: 30 }, (_, i) => ({
    date: new Date(Date.now() - (29 - i) * 24 * 60 * 60 * 1000).toISOString(),
    accuracy: 75 + Math.random() * 20,
    totalQuestions: Math.floor(Math.random() * 20) + 10,
    correctAnswers: Math.floor(Math.random() * 15) + 8,
    quizzesTaken: Math.floor(Math.random() * 3) + 1,
    averageTime: Math.floor(Math.random() * 30) + 20,
  }));
}

function createMockQuizResult() {
  return {
    quizId: 'quiz-123',
    topic: 'Math',
    score: 45,
    totalQuestions: 50,
    accuracy: 90,
    completedAt: new Date().toISOString(),
    timeTaken: 240,
    answers: [],
  };
}