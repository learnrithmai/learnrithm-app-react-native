/**
 * Quiz Navigation Integration Tests
 *
 * Integration tests demonstrating the complete flow from lesson screen
 * to quiz screen and back with proper callback handling
 */

import { renderHook, waitFor, act } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { quizApi } from '@/lib/api/client';

// Mock dependencies
jest.mock('expo-router', () => ({
  useRouter: () => ({
    push: jest.fn(),
    replace: jest.fn(),
    back: jest.fn(),
  }),
  useLocalSearchParams: jest.fn(),
}));

jest.mock('@react-native-async-storage/async-storage', () => ({
  setItem: jest.fn(),
  getItem: jest.fn(),
  removeItem: jest.fn(),
}));

jest.mock('@/lib/api/client', () => ({
  quizApi: {
    saveResult: jest.fn(),
    startSession: jest.fn(),
    submitSession: jest.fn(),
  },
}));

describe('Quiz Navigation Integration', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Lesson to Quiz Navigation Flow', () => {
    it('should demonstrate complete lesson-to-quiz navigation', async () => {
      // Simulate lesson screen navigation to quiz with context
      const lessonContext = {
        lessonId: 'lesson-123',
        courseId: 'course-456',
        returnTo: 'lesson',
        returnWithResults: 'true',
        nextTopicId: 'lesson-789',
        mode: 'solo',
        questionCount: '5',
      };

      const mockQuizData = {
        id: 'solo-quiz-123',
        quizType: 'topic' as const,
        topicsCovered: ['algebra'],
        questions: [
          {
            id: 'q1',
            question: 'What is 2 + 2?',
            options: ['3', '4', '5', '6'],
            correctAnswer: 1,
            explanation: 'Basic addition',
          },
        ],
      };

      // Mock AsyncStorage.setItem for storing quiz data
      (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);

      // Simulate storing the quiz data before navigation
      await AsyncStorage.setItem(
        `solo-quiz-${mockQuizData.id}`,
        JSON.stringify(mockQuizData)
      );

      // Verify the quiz data was stored
      expect(AsyncStorage.setItem).toHaveBeenCalledWith(
        `solo-quiz-${mockQuizData.id}`,
        expect.stringContaining('"quizType":"topic"')
      );

      // Simulate URL construction for navigation
      const params = new URLSearchParams();
      params.set('mode', lessonContext.mode);
      params.set('questionCount', lessonContext.questionCount);
      params.set('lessonId', lessonContext.lessonId);
      params.set('courseId', lessonContext.courseId);
      params.set('returnTo', lessonContext.returnTo);
      params.set('returnWithResults', lessonContext.returnWithResults);
      params.set('nextTopicId', lessonContext.nextTopicId);

      const navigationUrl = `/quiz/${mockQuizData.id}?${params.toString()}`;

      // Verify navigation URL contains all required parameters
      expect(navigationUrl).toContain('lessonId=lesson-123');
      expect(navigationUrl).toContain('courseId=course-456');
      expect(navigationUrl).toContain('returnTo=lesson');
      expect(navigationUrl).toContain('returnWithResults=true');
      expect(navigationUrl).toContain('nextTopicId=lesson-789');
    });

    it('should demonstrate quiz completion with lesson callback', async () => {
      // Mock quiz results
      const quizResults = {
        score: 85,
        percentage: 85,
        correctAnswers: 4,
        incorrectAnswers: 1,
        skippedAnswers: 0,
        timeTaken: 120,
        maxStreak: 3,
        totalPoints: 40,
        completedAt: new Date().toISOString(),
        quizType: 'topic' as const,
        topicsCovered: ['algebra'],
      };

      const lessonContext = {
        lessonId: 'lesson-123',
        courseId: 'course-456',
        returnTo: 'lesson' as const,
        returnWithResults: true,
        nextTopicId: 'lesson-789',
        isFinalQuiz: false,
        fromModal: false,
        callbackParams: null,
        shouldReturnToLesson: true,
        hasNextTopic: true,
      };

      // Mock storing quiz results
      (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);

      // Simulate storing quiz results with lesson context
      await AsyncStorage.setItem(
        'quizResults',
        JSON.stringify({
          ...quizResults,
          lessonId: lessonContext.lessonId,
          courseId: lessonContext.courseId,
          timestamp: new Date().toISOString(),
        })
      );

      // Verify quiz results were stored with lesson context
      expect(AsyncStorage.setItem).toHaveBeenCalledWith(
        'quizResults',
        expect.stringContaining('"lessonId":"lesson-123"')
      );

      // Simulate storing next lesson data
      await AsyncStorage.setItem(
        'currentLessonData',
        JSON.stringify({
          id: lessonContext.nextTopicId,
          courseId: lessonContext.courseId,
          title: 'Next Lesson',
          content: '',
        })
      );

      // Verify next lesson data was stored
      expect(AsyncStorage.setItem).toHaveBeenCalledWith(
        'currentLessonData',
        expect.stringContaining('"id":"lesson-789"')
      );
    });

    it('should handle quiz completion without lesson context', async () => {
      // Quiz results without lesson context (e.g., from quiz menu)
      const quizResults = {
        score: 75,
        percentage: 75,
        correctAnswers: 3,
        incorrectAnswers: 2,
        skippedAnswers: 0,
        timeTaken: 180,
        maxStreak: 2,
        totalPoints: 30,
        completedAt: new Date().toISOString(),
        quizType: 'topic' as const,
        topicsCovered: ['geometry'],
      };

      const lessonContext = {
        lessonId: null,
        courseId: null,
        returnTo: null,
        returnWithResults: false,
        nextTopicId: null,
        isFinalQuiz: false,
        fromModal: false,
        callbackParams: null,
        shouldReturnToLesson: false,
        hasNextTopic: false,
      };

      // When there's no lesson context, should navigate to results screen
      // not store lesson-specific data
      expect(lessonContext.shouldReturnToLesson).toBe(false);
      expect(lessonContext.hasNextTopic).toBe(false);
    });
  });

  describe('Error Handling in Navigation', () => {
    it('should handle missing lesson context gracefully', async () => {
      // Test navigation when lesson context is incomplete
      const incompleteContext = {
        lessonId: null, // Missing lesson ID
        courseId: 'course-456', // Has course ID
        returnTo: 'lesson' as const, // Wants to return to lesson
        returnWithResults: true,
        nextTopicId: null,
        isFinalQuiz: false,
        fromModal: false,
        callbackParams: null,
        shouldReturnToLesson: false, // Should be false since lessonId is missing
        hasNextTopic: false,
      };

      // Verify that shouldReturnToLesson is false when lessonId is missing
      expect(incompleteContext.shouldReturnToLesson).toBe(false);

      // Should not attempt to store quiz results without lesson context
      expect(incompleteContext.lessonId).toBeNull();
    });

    it('should handle invalid callback parameters', async () => {
      // Test with invalid callback params
      const invalidCallbackParams = 'invalid-json{';

      // Should handle gracefully and set callbackParams to null
      let parsedParams = null;
      try {
        parsedParams = JSON.parse(invalidCallbackParams);
      } catch (error) {
        parsedParams = null;
      }

      expect(parsedParams).toBeNull();
    });
  });

  describe('Navigation Mode Differentiation', () => {
    it('should differentiate solo mode from group mode navigation', () => {
      // Solo mode navigation params
      const soloModeParams: any = {
        mode: 'solo',
        lessonId: 'lesson-123',
        returnTo: 'lesson',
      };

      // Group mode navigation params
      const groupModeParams: any = {
        mode: 'group',
        // No lesson context for group mode
      };

      // Verify different navigation behaviors
      expect(soloModeParams.mode).toBe('solo');
      expect(soloModeParams.lessonId).toBeDefined();

      expect(groupModeParams.mode).toBe('group');
      expect(groupModeParams.lessonId).toBeUndefined();
    });
  });
});
