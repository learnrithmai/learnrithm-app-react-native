/**
 * Statistics Accuracy Integration Tests
 *
 * Test scenarios for statistics dashboard data accuracy and real-time updates
 */

import React from 'react';
import { QuizStatisticsDashboard } from '@/components/QuizStatisticsDashboard';
import { quizApi } from '@/lib/api/client';
import { render, waitFor, fireEvent } from '@testing-library/react-native';

describe('Statistics Accuracy Integration Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    // Mock current time for consistent testing
    jest.spyOn(Date, 'now').mockReturnValue(new Date('2024-06-25T10:00:00Z').getTime());
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('Real-Time Data Accuracy', () => {
    it('should accurately calculate overall performance metrics', async () => {
      const mockResults = [
        {
          quizId: 'quiz-1',
          topic: 'Math',
          score: 45,
          totalQuestions: 50,
          correctAnswers: 45,
          percentage: 90,
          timeTaken: 300,
          completedAt: '2024-06-24T10:00:00Z',
        },
        {
          quizId: 'quiz-2',
          topic: 'Science',
          score: 40,
          totalQuestions: 50,
          correctAnswers: 40,
          percentage: 80,
          timeTaken: 250,
          completedAt: '2024-06-24T12:00:00Z',
        },
      ];

      (quizApi.getResults as jest.Mock).mockResolvedValue({
        success: true,
        quizResults: mockResults,
      });

      (quizApi.getProgress as jest.Mock).mockResolvedValue({
        success: true,
        progress: {
          coursesGenerated: 5,
          quizzesGenerated: 10,
          averageScore: 85,
        },
      });

      const { getByText } = render(<QuizStatisticsDashboard userId="test-user" />);

      await waitFor(() => {
        expect(getByText('85%')).toBeTruthy(); // Average accuracy
      });
    });

    it('should maintain accuracy when filtering by time range', async () => {
      const mockResults = [
        {
          quizId: 'quiz-1',
          topic: 'Math',
          score: 45,
          totalQuestions: 50,
          percentage: 90,
          timeTaken: 300,
          completedAt: '2024-06-20T10:00:00Z', // Outside week range
        },
        {
          quizId: 'quiz-2',
          topic: 'Science',
          score: 35,
          totalQuestions: 50,
          percentage: 70,
          timeTaken: 250,
          completedAt: '2024-06-24T12:00:00Z', // Within week range
        },
      ];

      (quizApi.getResults as jest.Mock).mockResolvedValue({
        success: true,
        quizResults: mockResults,
      });

      (quizApi.getProgress as jest.Mock).mockResolvedValue({
        success: true,
        progress: {
          coursesGenerated: 5,
          quizzesGenerated: 10,
          averageScore: 85,
        },
      });

      const { getByText, getByTestId } = render(<QuizStatisticsDashboard userId="test-user" />);

      // Test week filter - should only show recent quiz
      await waitFor(() => {
        const weekButton = getByTestId('time-range-week');
        fireEvent.press(weekButton);
      });

      await waitFor(() => {
        expect(getByText('70%')).toBeTruthy(); // Only recent quiz
      });
    });

    it('should accurately track topic mastery progression', async () => {
      const mockResults = [
        {
          quizId: 'quiz-1',
          topic: 'Algebra',
          score: 45,
          totalQuestions: 50,
          correctAnswers: 45,
          percentage: 90,
          timeTaken: 300,
          completedAt: '2024-06-24T10:00:00Z',
        },
        {
          quizId: 'quiz-2',
          topic: 'Algebra',
          score: 40,
          totalQuestions: 50,
          correctAnswers: 40,
          percentage: 80,
          timeTaken: 280,
          completedAt: '2024-06-24T14:00:00Z',
        },
      ];

      (quizApi.getResults as jest.Mock).mockResolvedValue({
        success: true,
        quizResults: mockResults,
      });

      (quizApi.getProgress as jest.Mock).mockResolvedValue({
        success: true,
        progress: { coursesGenerated: 2, quizzesGenerated: 4, averageScore: 85 },
      });

      const { getByText } = render(<QuizStatisticsDashboard userId="test-user" />);

      await waitFor(() => {
        expect(getByText('Algebra')).toBeTruthy();
        expect(getByText('85%')).toBeTruthy(); // Average of 90% and 80%
      });
    });
  });

  describe('Real-Time Updates', () => {
    it('should update statistics when new quiz results are added', async () => {
      const initialResults = [
        {
          quizId: 'quiz-1',
          topic: 'Math',
          score: 45,
          totalQuestions: 50,
          percentage: 90,
          timeTaken: 300,
          completedAt: '2024-06-24T10:00:00Z',
        },
      ];

      const updatedResults = [
        ...initialResults,
        {
          quizId: 'quiz-2',
          topic: 'Science',
          score: 35,
          totalQuestions: 50,
          percentage: 70,
          timeTaken: 250,
          completedAt: '2024-06-24T12:00:00Z',
        },
      ];

      (quizApi.getResults as jest.Mock)
        .mockResolvedValueOnce({
          success: true,
          quizResults: initialResults,
        })
        .mockResolvedValueOnce({
          success: true,
          quizResults: updatedResults,
        });

      (quizApi.getProgress as jest.Mock).mockResolvedValue({
        success: true,
        progress: { coursesGenerated: 2, quizzesGenerated: 4, averageScore: 80 },
      });

      const { getByText, getByTestId } = render(<QuizStatisticsDashboard userId="test-user" />);

      // Initial load - 90% accuracy
      await waitFor(() => {
        expect(getByText('90%')).toBeTruthy();
      });

      // Trigger refresh
      const refreshControl = getByTestId('refresh-control');
      fireEvent(refreshControl, 'refresh');

      // Updated load - 80% accuracy (average of 90% and 70%)
      await waitFor(() => {
        expect(getByText('80%')).toBeTruthy();
      });
    });

    it('should show real-time indicator when data is live', async () => {
      (quizApi.getResults as jest.Mock).mockResolvedValue({
        success: true,
        quizResults: [],
      });

      (quizApi.getProgress as jest.Mock).mockResolvedValue({
        success: true,
        progress: { coursesGenerated: 1, quizzesGenerated: 2, averageScore: 75 },
      });

      const { getByText } = render(<QuizStatisticsDashboard userId="test-user" />);

      await waitFor(() => {
        expect(getByText('Live')).toBeTruthy();
      });
    });
  });

  describe('Statistics Calculation Accuracy', () => {
    it('should correctly calculate improvement rates', async () => {
      const mockResults = [
        {
          quizId: 'quiz-1',
          topic: 'Math',
          score: 30,
          totalQuestions: 50,
          percentage: 60,
          timeTaken: 300,
          completedAt: '2024-06-20T10:00:00Z',
        },
        {
          quizId: 'quiz-2',
          topic: 'Math',
          score: 45,
          totalQuestions: 50,
          percentage: 90,
          timeTaken: 280,
          completedAt: '2024-06-24T10:00:00Z',
        },
      ];

      (quizApi.getResults as jest.Mock).mockResolvedValue({
        success: true,
        quizResults: mockResults,
      });

      (quizApi.getProgress as jest.Mock).mockResolvedValue({
        success: true,
        progress: { coursesGenerated: 1, quizzesGenerated: 2, averageScore: 75 },
      });

      const { getByText } = render(<QuizStatisticsDashboard userId="test-user" />);

      await waitFor(() => {
        // Should show positive improvement
        expect(getByText(/Improving/i)).toBeTruthy();
      });
    });

    it('should accurately track personal bests', async () => {
      const mockResults = [
        {
          quizId: 'quiz-1',
          topic: 'Math',
          score: 45,
          totalQuestions: 50,
          percentage: 90,
          timeTaken: 300,
          completedAt: '2024-06-24T10:00:00Z',
        },
        {
          quizId: 'quiz-2',
          topic: 'Science',
          score: 48,
          totalQuestions: 50,
          percentage: 96,
          timeTaken: 250,
          completedAt: '2024-06-24T12:00:00Z',
        },
        {
          quizId: 'quiz-3',
          topic: 'Physics',
          score: 40,
          totalQuestions: 50,
          percentage: 80,
          timeTaken: 200,
          completedAt: '2024-06-24T14:00:00Z',
        },
      ];

      (quizApi.getResults as jest.Mock).mockResolvedValue({
        success: true,
        quizResults: mockResults,
      });

      (quizApi.getProgress as jest.Mock).mockResolvedValue({
        success: true,
        progress: { coursesGenerated: 3, quizzesGenerated: 6, averageScore: 88.7 },
      });

      const { getByTestId, getByText } = render(<QuizStatisticsDashboard userId="test-user" />);

      await waitFor(() => {
        const highestScoreRecord = getByTestId('highest-score-record');
        expect(highestScoreRecord).toBeTruthy();
        expect(getByText('48/50')).toBeTruthy(); // Highest score
        expect(getByText('Science')).toBeTruthy(); // Topic with highest score
      });
    });

    it('should correctly identify mastery levels', async () => {
      const mockResults = [
        {
          quizId: 'quiz-1',
          topic: 'Advanced Math',
          score: 48,
          totalQuestions: 50,
          correctAnswers: 48,
          percentage: 96,
          timeTaken: 300,
          completedAt: '2024-06-24T10:00:00Z',
        },
        {
          quizId: 'quiz-2',
          topic: 'Basic Math',
          score: 30,
          totalQuestions: 50,
          correctAnswers: 30,
          percentage: 60,
          timeTaken: 250,
          completedAt: '2024-06-24T12:00:00Z',
        },
      ];

      (quizApi.getResults as jest.Mock).mockResolvedValue({
        success: true,
        quizResults: mockResults,
      });

      (quizApi.getProgress as jest.Mock).mockResolvedValue({
        success: true,
        progress: { coursesGenerated: 2, quizzesGenerated: 4, averageScore: 78 },
      });

      const { getByText } = render(<QuizStatisticsDashboard userId="test-user" />);

      await waitFor(() => {
        expect(getByText('Expert')).toBeTruthy(); // 96% accuracy
        expect(getByText('Intermediate')).toBeTruthy(); // 60% accuracy
      });
    });
  });

  describe('Edge Cases and Error Handling', () => {
    it('should handle empty results gracefully', async () => {
      (quizApi.getResults as jest.Mock).mockResolvedValue({
        success: true,
        quizResults: [],
      });

      (quizApi.getProgress as jest.Mock).mockResolvedValue({
        success: true,
        progress: { coursesGenerated: 0, quizzesGenerated: 0, averageScore: 0 },
      });

      const { getByTestId } = render(<QuizStatisticsDashboard userId="test-user" />);

      await waitFor(() => {
        expect(getByTestId('empty-state')).toBeTruthy();
      });
    });

    it('should handle API errors gracefully', async () => {
      (quizApi.getResults as jest.Mock).mockRejectedValue(
        new Error('Network error')
      );

      const { getByTestId } = render(<QuizStatisticsDashboard userId="test-user" />);

      await waitFor(() => {
        expect(getByTestId('error-message')).toBeTruthy();
      });
    });

    it('should handle malformed data gracefully', async () => {
      (quizApi.getResults as jest.Mock).mockResolvedValue({
        success: true,
        quizResults: [
          {
            quizId: 'quiz-1',
            // Missing required fields
          },
        ],
      });

      (quizApi.getProgress as jest.Mock).mockResolvedValue({
        success: true,
        progress: { coursesGenerated: 0, quizzesGenerated: 0, averageScore: 0 },
      });

      const { getByTestId } = render(<QuizStatisticsDashboard userId="test-user" />);

      // Should not crash, show empty state or calculated with defaults
      await waitFor(() => {
        expect(getByTestId('statistics-dashboard')).toBeTruthy();
      });
    });
  });
});
