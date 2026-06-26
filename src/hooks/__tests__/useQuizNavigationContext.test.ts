/**
 * useQuizNavigationContext Hook Tests
 *
 * Tests the navigation context management for quizzes called from lessons
 */

import { renderHook, waitFor, act } from '@testing-library/react-native';
import { useQuizNavigationContext, storeQuizResultsForLesson, storeNextLessonData } from '../useQuizNavigationContext';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Mock expo-router
jest.mock('expo-router', () => ({
  useLocalSearchParams: jest.fn(),
}));

// Mock AsyncStorage
jest.mock('@react-native-async-storage/async-storage', () => ({
  setItem: jest.fn(),
  getItem: jest.fn(),
  removeItem: jest.fn(),
}));

describe('useQuizNavigationContext', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('basic navigation context parsing', () => {
    it('should parse lesson navigation params correctly', () => {
      const mockParams = {
        lessonId: 'lesson-123',
        courseId: 'course-456',
        returnTo: 'lesson',
        returnWithResults: 'true',
        nextTopicId: 'lesson-789',
        isFinalQuiz: 'false',
        fromModal: 'false',
      };

      require('expo-router').useLocalSearchParams.mockReturnValue(mockParams);

      const { result } = renderHook(() => useQuizNavigationContext());

      expect(result.current.lessonId).toBe('lesson-123');
      expect(result.current.courseId).toBe('course-456');
      expect(result.current.returnTo).toBe('lesson');
      expect(result.current.returnWithResults).toBe(true);
      expect(result.current.nextTopicId).toBe('lesson-789');
      expect(result.current.isFinalQuiz).toBe(false);
      expect(result.current.fromModal).toBe(false);
    });

    it('should handle missing optional params', () => {
      const mockParams = {
        lessonId: 'lesson-123',
        courseId: 'course-456',
      };

      require('expo-router').useLocalSearchParams.mockReturnValue(mockParams);

      const { result } = renderHook(() => useQuizNavigationContext());

      expect(result.current.lessonId).toBe('lesson-123');
      expect(result.current.courseId).toBe('course-456');
      expect(result.current.returnTo).toBe(null);
      expect(result.current.returnWithResults).toBe(false);
      expect(result.current.nextTopicId).toBe(null);
      expect(result.current.isFinalQuiz).toBe(false);
      expect(result.current.fromModal).toBe(false);
    });

    it('should parse callback params correctly', () => {
      const callbackData = {
        action: 'completeLesson',
        lessonId: 'lesson-123',
        someData: 'test',
      };

      const mockParams = {
        lessonId: 'lesson-123',
        callbackParams: JSON.stringify(callbackData),
      };

      require('expo-router').useLocalSearchParams.mockReturnValue(mockParams);

      const { result } = renderHook(() => useQuizNavigationContext());

      expect(result.current.callbackParams).toEqual(callbackData);
    });

    it('should handle invalid callback params gracefully', () => {
      const mockParams = {
        lessonId: 'lesson-123',
        callbackParams: 'invalid-json{',
      };

      require('expo-router').useLocalSearchParams.mockReturnValue(mockParams);

      const { result } = renderHook(() => useQuizNavigationContext());

      expect(result.current.callbackParams).toBe(null);
    });
  });

  describe('navigation helper properties', () => {
    it('should detect shouldReturnToLesson correctly', () => {
      const mockParams = {
        lessonId: 'lesson-123',
        returnTo: 'lesson',
      };

      require('expo-router').useLocalSearchParams.mockReturnValue(mockParams);

      const { result } = renderHook(() => useQuizNavigationContext());

      expect(result.current.shouldReturnToLesson).toBe(true);
    });

    it('should return false for shouldReturnToLesson when lesson context is missing', () => {
      const mockParams = {
        returnTo: 'lesson',
        // Missing lessonId
      };

      require('expo-router').useLocalSearchParams.mockReturnValue(mockParams);

      const { result } = renderHook(() => useQuizNavigationContext());

      expect(result.current.shouldReturnToLesson).toBe(false);
    });

    it('should detect hasNextTopic correctly', () => {
      const mockParams = {
        nextTopicId: 'lesson-789',
      };

      require('expo-router').useLocalSearchParams.mockReturnValue(mockParams);

      const { result } = renderHook(() => useQuizNavigationContext());

      expect(result.current.hasNextTopic).toBe(true);
    });

    it('should return false for hasNextTopic when nextTopicId is missing', () => {
      const mockParams = {};

      require('expo-router').useLocalSearchParams.mockReturnValue(mockParams);

      const { result } = renderHook(() => useQuizNavigationContext());

      expect(result.current.hasNextTopic).toBe(false);
    });
  });

  describe('storeQuizResultsForLesson', () => {
    it('should store quiz results with lesson context', async () => {
      const mockResults = {
        score: 85,
        percentage: 85,
        correctAnswers: 17,
        totalQuestions: 20,
      };

      const mockContext = {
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

      await storeQuizResultsForLesson(mockResults, mockContext);

      expect(AsyncStorage.setItem).toHaveBeenCalledWith(
        'quizResults',
        expect.stringContaining('"lessonId":"lesson-123"')
      );
    });

    it('should throw error when lesson context is missing', async () => {
      const mockResults = { score: 85 };

      const mockContext = {
        lessonId: null,
        courseId: 'course-456',
        returnTo: null,
        returnWithResults: true,
        nextTopicId: null,
        isFinalQuiz: false,
        fromModal: false,
        callbackParams: null,
        shouldReturnToLesson: false,
        hasNextTopic: false,
      };

      await expect(storeQuizResultsForLesson(mockResults, mockContext)).rejects.toThrow();
    });
  });

  describe('storeNextLessonData', () => {
    it('should store next lesson data when available', async () => {
      const mockContext = {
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

      await storeNextLessonData(mockContext);

      expect(AsyncStorage.setItem).toHaveBeenCalledWith(
        'currentLessonData',
        expect.stringContaining('"id":"lesson-789"')
      );
    });

    it('should not store when nextTopicId is missing', async () => {
      const mockContext = {
        lessonId: 'lesson-123',
        courseId: 'course-456',
        returnTo: null,
        returnWithResults: true,
        nextTopicId: null,
        isFinalQuiz: false,
        fromModal: false,
        callbackParams: null,
        shouldReturnToLesson: false,
        hasNextTopic: false,
      };

      await storeNextLessonData(mockContext);

      expect(AsyncStorage.setItem).not.toHaveBeenCalled();
    });
  });
});
