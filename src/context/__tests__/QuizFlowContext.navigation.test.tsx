/**
 * QuizFlowContext Navigation Tests
 *
 * Tests the quiz flow navigation functionality including:
 * - Navigation state management
 * - Quiz completion callbacks
 * - Navigation breadcrumbs
 * - Lesson flow integration
 * - Navigation between quiz and topics
 * - Progress tracking during navigation
 */

import React, { ReactNode } from 'react';
import { renderHook, waitFor, act } from '@testing-library/react-native';
import { useQuizFlow, QuizFlowProvider } from '../QuizFlowContext';
import { QuizQuestion } from '@/lib/api/client';

// Mock AsyncStorage
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
  clear: jest.fn(),
}));

// Mock expo-haptics
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(),
  notificationAsync: jest.fn(),
  ImpactFeedbackStyle: {
    Light: 'light',
    Medium: 'medium',
    Heavy: 'heavy',
  },
}));

// Mock router
jest.mock('expo-router', () => ({
  router: {
    push: jest.fn(),
    back: jest.fn(),
    replace: jest.fn(),
  },
}));

// Mock API client
jest.mock('@/lib/api/client', () => ({
  quizApi: {
    saveResult: jest.fn(),
  },
}));

describe('QuizFlowContext Navigation', () => {
  const mockQuestions: QuizQuestion[] = [
    {
      id: 'q1',
      question: 'What is 2 + 2?',
      options: ['3', '4', '5', '6'],
      correctAnswer: 1,
      explanation: '2 + 2 = 4',
    },
    {
      id: 'q2',
      question: 'What is the capital of France?',
      options: ['London', 'Berlin', 'Paris', 'Madrid'],
      correctAnswer: 2,
      explanation: 'Paris is the capital',
    },
  ];

  const wrapper = ({ children }: { children: ReactNode }) => (
    <QuizFlowProvider>{children}</QuizFlowProvider>
  );

  beforeEach(() => {
    jest.clearAllMocks();
    // Setup AsyncStorage mocks
    const AsyncStorage = require('@react-native-async-storage/async-storage');
    AsyncStorage.getItem.mockImplementation((key: string) => {
      if (key === 'quiz_history') return Promise.resolve(null);
      return Promise.resolve(null);
    });
  });

  describe('Navigation State Management', () => {
    it('should initialize with no current quiz', () => {
      const { result } = renderHook(() => useQuizFlow(), { wrapper });

      expect(result.current.currentQuiz).toBeNull();
      expect(result.current.isLoading).toBe(false);
      expect(result.current.error).toBeNull();
    });

    it('should track navigation state during quiz', async () => {
      const { result } = renderHook(() => useQuizFlow(), { wrapper });

      act(() => {
        result.current.startQuiz({
          quizId: 'quiz-123',
          title: 'Test Quiz',
          topic: 'Test Topic',
          questions: mockQuestions,
          topicId: 'topic-123',
          courseId: 'course-123',
        });
      });

      await waitFor(() => {
        expect(result.current.currentQuiz).not.toBeNull();
        expect(result.current.currentQuiz?.isActive).toBe(true);
        expect(result.current.currentQuiz?.currentIndex).toBe(0);
      });
    });

    it('should update navigation state when moving between questions', async () => {
      const { result } = renderHook(() => useQuizFlow(), { wrapper });

      act(() => {
        result.current.startQuiz({
          quizId: 'quiz-123',
          title: 'Test Quiz',
          topic: 'Test Topic',
          questions: mockQuestions,
          topicId: 'topic-123',
        });
      });

      await waitFor(() => {
        expect(result.current.currentQuiz?.currentIndex).toBe(0);
      });

      // Move to next question
      act(() => {
        result.current.nextQuestion();
      });

      await waitFor(() => {
        expect(result.current.currentQuiz?.currentIndex).toBe(1);
      });

      // Move back
      act(() => {
        result.current.previousQuestion();
      });

      await waitFor(() => {
        expect(result.current.currentQuiz?.currentIndex).toBe(0);
      });
    });

    it('should handle quiz completion and navigation state', async () => {
      const { result } = renderHook(() => useQuizFlow(), { wrapper });

      const onQuizCompleteMock = jest.fn();

      act(() => {
        result.current.setQuizCompleteCallback(onQuizCompleteMock);
        result.current.startQuiz({
          quizId: 'quiz-123',
          title: 'Test Quiz',
          topic: 'Test Topic',
          questions: mockQuestions,
          topicId: 'topic-123',
        });
      });

      // Submit answers
      act(() => {
        result.current.submitAnswer('q1', 1, 10);
        result.current.submitAnswer('q2', 2, 15);
      });

      // Complete quiz
      let completeResult;
      await act(async () => {
        completeResult = await result.current.completeQuiz();
      });

      await waitFor(() => {
        expect(result.current.currentQuiz?.isCompleted).toBe(true);
        expect(result.current.currentQuiz?.isActive).toBe(false);
        expect(onQuizCompleteMock).toHaveBeenCalled();
      });

      expect(completeResult).toHaveProperty('passed');
      expect(completeResult).toHaveProperty('score');
    });
  });

  describe('Quiz Completion Callbacks', () => {
    it('should trigger quiz complete callback on completion', async () => {
      const { result } = renderHook(() => useQuizFlow(), { wrapper });

      const onQuizCompleteMock = jest.fn();

      act(() => {
        result.current.setQuizCompleteCallback(onQuizCompleteMock);
        result.current.startQuiz({
          quizId: 'quiz-123',
          title: 'Test Quiz',
          topic: 'Test Topic',
          questions: mockQuestions,
          topicId: 'topic-123',
        });
      });

      // Complete quiz
      await act(async () => {
        result.current.submitAnswer('q1', 1);
        result.current.submitAnswer('q2', 2);
        await result.current.completeQuiz();
      });

      await waitFor(() => {
        expect(onQuizCompleteMock).toHaveBeenCalled();
        const callbackResult = onQuizCompleteMock.mock.calls[0][0];
        expect(callbackResult).toHaveProperty('passed');
        expect(callbackResult).toHaveProperty('score');
        expect(callbackResult).toHaveProperty('quizId', 'quiz-123');
      });
    });

    it('should trigger progress callback during quiz', async () => {
      const { result } = renderHook(() => useQuizFlow(), { wrapper });

      const onQuizProgressMock = jest.fn();

      act(() => {
        result.current.setQuizProgressCallback(onQuizProgressMock);
        result.current.startQuiz({
          quizId: 'quiz-123',
          title: 'Test Quiz',
          topic: 'Test Topic',
          questions: mockQuestions,
          topicId: 'topic-123',
        });
      });

      // Submit answer and check progress callback
      act(() => {
        result.current.submitAnswer('q1', 1, 10);
      });

      await waitFor(() => {
        expect(onQuizProgressMock).toHaveBeenCalled();
        const progress = onQuizProgressMock.mock.calls[0][0];
        expect(progress).toHaveProperty('answeredQuestions');
        expect(progress).toHaveProperty('currentIndex');
        expect(progress).toHaveProperty('correctAnswers');
      });
    });

    it('should handle topic complete callback', async () => {
      const { result } = renderHook(() => useQuizFlow(), { wrapper });

      const onTopicCompleteMock = jest.fn();

      act(() => {
        result.current.setTopicCompleteCallback(onTopicCompleteMock);
        result.current.initializeTopicProgress({
          topicId: 'topic-123',
          topicName: 'Test Topic',
          courseId: 'course-123',
          totalLessons: 5,
          totalQuizzes: 2,
        });

        // Complete all lessons and quizzes
        for (let i = 0; i < 5; i++) {
          result.current.completeTopicLesson('topic-123');
        }
        result.current.completeTopicQuiz('topic-123', 85, 10);
        result.current.completeTopicQuiz('topic-123', 90, 10);
      });

      await waitFor(() => {
        expect(onTopicCompleteMock).toHaveBeenCalledWith('topic-123');
      });
    });

    it('should handle course complete callback', async () => {
      const { result } = renderHook(() => useQuizFlow(), { wrapper });

      const onCourseCompleteMock = jest.fn();

      act(() => {
        result.current.setCourseCompleteCallback(onCourseCompleteMock);
        // Course completion would be triggered by completing all topics
        // This is a placeholder for the actual implementation
      });

      // The actual course completion logic would be implemented
      // based on the course structure
    });
  });

  describe('Navigation Breadcrumbs', () => {
    it('should track navigation history for breadcrumbs', async () => {
      const { result } = renderHook(() => useQuizFlow(), { wrapper });

      act(() => {
        result.current.initializeCourseProgress({
          courseId: 'course-123',
          courseName: 'Test Course',
        });

        result.current.initializeTopicProgress({
          topicId: 'topic-123',
          topicName: 'Test Topic',
          courseId: 'course-123',
          totalLessons: 5,
          totalQuizzes: 2,
        });

        result.current.startQuiz({
          quizId: 'quiz-123',
          title: 'Test Quiz',
          topic: 'Test Topic',
          questions: mockQuestions,
          topicId: 'topic-123',
          courseId: 'course-123',
        });
      });

      await waitFor(() => {
        const course = result.current.getCourseProgress('course-123');
        expect(course).not.toBeNull();

        const topic = result.current.getTopicProgress('topic-123');
        expect(topic).not.toBeNull();

        expect(result.current.currentQuiz?.metadata?.courseId).toBe('course-123');
        expect(result.current.currentQuiz?.metadata?.topicId).toBe('topic-123');
      });
    });

    it('should provide breadcrumb information for current quiz', async () => {
      const { result } = renderHook(() => useQuizFlow(), { wrapper });

      act(() => {
        result.current.initializeCourseProgress({
          courseId: 'course-123',
          courseName: 'Test Course',
        });

        result.current.initializeTopicProgress({
          topicId: 'topic-123',
          topicName: 'Test Topic',
          courseId: 'course-123',
          totalLessons: 5,
          totalQuizzes: 2,
        });

        result.current.startQuiz({
          quizId: 'quiz-123',
          title: 'Test Quiz',
          topic: 'Test Topic',
          questions: mockQuestions,
          topicId: 'topic-123',
          courseId: 'course-123',
        });
      });

      await waitFor(() => {
        const quiz = result.current.currentQuiz;
        expect(quiz?.metadata?.courseId).toBe('course-123');
        expect(quiz?.metadata?.topicId).toBe('topic-123');

        const course = result.current.getCourseProgress('course-123');
        const topic = result.current.getTopicProgress('topic-123');

        expect(course?.courseName).toBe('Test Course');
        expect(topic?.topicName).toBe('Test Topic');
      });
    });
  });

  describe('Lesson Flow Integration', () => {
    it('should integrate with lesson completion flow', async () => {
      const { result } = renderHook(() => useQuizFlow(), { wrapper });

      act(() => {
        result.current.initializeTopicProgress({
          topicId: 'topic-123',
          topicName: 'Test Topic',
          courseId: 'course-123',
          totalLessons: 5,
          totalQuizzes: 2,
        });

        // Simulate lesson completion
        result.current.completeTopicLesson('topic-123');
      });

      await waitFor(() => {
        const topic = result.current.getTopicProgress('topic-123');
        expect(topic?.completedLessons).toBe(1);
      });
    });

    it('should handle interleaved learning flow (lesson -> quiz -> lesson)', async () => {
      const { result } = renderHook(() => useQuizFlow(), { wrapper });

      act(() => {
        result.current.initializeTopicProgress({
          topicId: 'topic-123',
          topicName: 'Test Topic',
          courseId: 'course-123',
          totalLessons: 5,
          totalQuizzes: 2,
        });
      });

      // Complete first lesson
      act(() => {
        result.current.completeTopicLesson('topic-123');
      });

      await waitFor(() => {
        let topic = result.current.getTopicProgress('topic-123');
        expect(topic?.completedLessons).toBe(1);
      });

      // Take quiz
      act(() => {
        result.current.startQuiz({
          quizId: 'quiz-123',
          title: 'Test Quiz',
          topic: 'Test Topic',
          questions: mockQuestions,
          topicId: 'topic-123',
          courseId: 'course-123',
        });
      });

      // Complete quiz
      await act(async () => {
        result.current.submitAnswer('q1', 1);
        result.current.submitAnswer('q2', 2);
        await result.current.completeQuiz();
      });

      await waitFor(() => {
        let topic = result.current.getTopicProgress('topic-123');
        expect(topic?.completedQuizzes).toBeGreaterThan(0);
      });

      // Continue with next lesson
      act(() => {
        result.current.completeTopicLesson('topic-123');
      });

      await waitFor(() => {
        let topic = result.current.getTopicProgress('topic-123');
        expect(topic?.completedLessons).toBe(2);
      });
    });

    it('should track quiz attempts in lesson flow', async () => {
      const { result } = renderHook(() => useQuizFlow(), { wrapper });

      act(() => {
        result.current.startQuiz({
          quizId: 'quiz-123',
          title: 'Test Quiz',
          topic: 'Test Topic',
          questions: mockQuestions,
          topicId: 'topic-123',
          courseId: 'course-123',
        });

        result.current.recordQuizAttempt({
          attemptId: 'attempt-1',
          quizId: 'quiz-123',
          quizTitle: 'Test Quiz',
          topicId: 'topic-123',
          courseId: 'course-123',
          score: 85,
          totalQuestions: 2,
          accuracy: 85,
          timeSpent: 120,
          attemptedAt: new Date().toISOString(),
          answers: [],
          passed: true,
          difficulty: 'medium',
        });
      });

      await waitFor(() => {
        const attempts = result.current.getQuizAttempts('quiz-123');
        expect(attempts).toHaveLength(1);
        expect(attempts[0].score).toBe(85);
      });
    });
  });

  describe('Navigation Methods', () => {
    it('should navigate to results screen', async () => {
      const { result } = renderHook(() => useQuizFlow(), { wrapper });
      const { router } = require('expo-router');

      act(() => {
        result.current.navigateToResults('quiz-123');
      });

      expect(router.push).toHaveBeenCalledWith('/course/quiz-results/quiz-123');
    });

    it('should navigate back to topics', async () => {
      const { result } = renderHook(() => useQuizFlow(), { wrapper });
      const { router } = require('expo-router');

      act(() => {
        result.current.navigateToTopics();
      });

      expect(router.back).toHaveBeenCalled();
    });

    it('should navigate to next topic', async () => {
      const { result } = renderHook(() => useQuizFlow(), { wrapper });
      const { router } = require('expo-router');

      act(() => {
        result.current.navigateToNextTopic();
      });

      expect(router.back).toHaveBeenCalled();
    });
  });

  describe('Progress Tracking', () => {
    it('should track quiz progress during navigation', async () => {
      const { result } = renderHook(() => useQuizFlow(), { wrapper });

      act(() => {
        result.current.startQuiz({
          quizId: 'quiz-123',
          title: 'Test Quiz',
          topic: 'Test Topic',
          questions: mockQuestions,
          topicId: 'topic-123',
        });
      });

      // Submit answer
      act(() => {
        result.current.submitAnswer('q1', 1, 15);
      });

      await waitFor(() => {
        const progress = result.current.getQuizProgress();
        expect(progress.answeredQuestions).toBe(1);
        expect(progress.correctAnswers).toBe(1);
        expect(progress.currentIndex).toBe(0);
      });
    });

    it('should handle skipped questions in progress', async () => {
      const { result } = renderHook(() => useQuizFlow(), { wrapper });

      act(() => {
        result.current.startQuiz({
          quizId: 'quiz-123',
          title: 'Test Quiz',
          topic: 'Test Topic',
          questions: mockQuestions,
          topicId: 'topic-123',
        });
      });

      // Skip question
      act(() => {
        result.current.skipQuestion();
      });

      await waitFor(() => {
        const progress = result.current.getQuizProgress();
        expect(progress.skippedQuestions).toBe(1);
        expect(progress.answeredQuestions).toBe(0);
      });
    });
  });

  describe('Error Handling', () => {
    it('should handle navigation errors gracefully', async () => {
      const { result } = renderHook(() => useQuizFlow(), { wrapper });

      // Try to navigate to invalid question
      act(() => {
        result.current.startQuiz({
          quizId: 'quiz-123',
          title: 'Test Quiz',
          topic: 'Test Topic',
          questions: mockQuestions,
          topicId: 'topic-123',
        });

        // Try to go to invalid index
        result.current.goToQuestion(10);
      });

      await waitFor(() => {
        expect(result.current.currentQuiz?.currentIndex).toBe(0);
      });
    });

    it('should handle completion without active quiz', async () => {
      const { result } = renderHook(() => useQuizFlow(), { wrapper });

      // Try to complete without starting quiz
      let error;
      await act(async () => {
        try {
          await result.current.completeQuiz();
        } catch (e) {
          error = e;
        }
      });

      // Should handle gracefully without error
      expect(result.current.currentQuiz).toBeNull();
    });
  });
});
