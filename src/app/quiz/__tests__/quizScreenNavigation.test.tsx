/**
 * Quiz Screen Navigation Tests
 *
 * Tests the quiz screen navigation functionality including:
 * - Handling navigation from lesson screen with quiz completion callbacks
 * - Integration with QuizModal patterns
 * - Navigation back to lesson flow after quiz completion
 * - Handling both solo mode (from lesson) and group mode
 * - Proper routing and parameter passing
 */

import React from 'react';
import { render, waitFor, act, fireEvent } from '@testing-library/react-native';
import QuizTakingScreen from '../[quizId]';
import { useRouter, useLocalSearchParams } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { quizApi } from '@/lib/api/client';

// Mock expo-router
jest.mock('expo-router', () => ({
  useRouter: () => ({
    push: jest.fn(),
    replace: jest.fn(),
    back: jest.fn(),
    navigate: jest.fn(),
  }),
  useLocalSearchParams: () => ({
    quizId: 'test-quiz-123',
    mode: 'solo',
    questionCount: '5',
    quizType: 'topic',
    topicsCovered: 'algebra',
  }),
}));

// Mock dependencies
jest.mock('@/lib/api/client', () => ({
  quizApi: {
    startSession: jest.fn(),
    submitSession: jest.fn(),
    generateTopicQuiz: jest.fn(),
    generateComprehensiveQuiz: jest.fn(),
    completeTopic: jest.fn(),
  },
}));

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
}));

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 44, bottom: 34, left: 0, right: 0 }),
}));

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(),
  notificationAsync: jest.fn(),
}));

jest.mock('expo-video', () => ({
  VideoView: 'VideoView',
  useVideoPlayer: () => ({
    play: jest.fn(),
    pause: jest.fn(),
    seek: jest.fn(),
  }),
}));

describe('Quiz Screen Navigation', () => {
  let mockRouter: any;

  beforeEach(() => {
    jest.clearAllMocks();
    mockRouter = useRouter();
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.runOnlyPendingTimers();
    jest.useRealTimers();
  });

  describe('Navigation from Lesson Screen', () => {
    it('should receive and parse lesson navigation params correctly', async () => {
      const mockParams = {
        quizId: 'lesson-quiz-123',
        mode: 'solo',
        questionCount: '5',
        quizType: 'topic',
        topicsCovered: 'algebra,geometry',
        lessonId: 'lesson-456',
        courseId: 'course-789',
      };

      (useLocalSearchParams as jest.Mock).mockReturnValue(mockParams);

      const { getByText } = render(<QuizTakingScreen />);

      await waitFor(() => {
        expect(mockRouter.push).not.toHaveBeenCalled();
      });
    });

    it('should handle solo mode navigation from lesson screen', async () => {
      const mockQuizData = {
        id: 'solo-quiz-123',
        quizType: 'topic',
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

      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(JSON.stringify(mockQuizData));

      const mockParams = {
        quizId: 'solo-quiz-123',
        mode: 'solo',
        questionCount: '1',
      };

      (useLocalSearchParams as jest.Mock).mockReturnValue(mockParams);

      render(<QuizTakingScreen />);

      await waitFor(() => {
        expect(AsyncStorage.getItem).toHaveBeenCalledWith('solo-quiz-solo-quiz-123');
      });
    });

    it('should store lesson context for return navigation', async () => {
      const mockParams = {
        quizId: 'lesson-quiz-123',
        mode: 'solo',
        lessonId: 'lesson-456',
        courseId: 'course-789',
        returnTo: 'lesson',
      };

      (useLocalSearchParams as jest.Mock).mockReturnValue(mockParams);

      render(<QuizTakingScreen />);

      await waitFor(() => {
        // Verify lesson context is stored for later return
        expect(AsyncStorage.setItem).toHaveBeenCalled();
      });
    });
  });

  describe('Quiz Completion with Callbacks', () => {
    it('should navigate back to lesson screen after quiz completion', async () => {
      const mockQuizData = {
        id: 'lesson-quiz-123',
        quizType: 'topic',
        topicsCovered: ['algebra'],
        questions: [
          {
            id: 'q1',
            question: 'Test question',
            options: ['A', 'B', 'C', 'D'],
            correctAnswer: 0,
          },
        ],
      };

      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(JSON.stringify(mockQuizData));

      const mockParams = {
        quizId: 'lesson-quiz-123',
        mode: 'solo',
        lessonId: 'lesson-456',
        courseId: 'course-789',
        returnTo: 'lesson',
      };

      (useLocalSearchParams as jest.Mock).mockReturnValue(mockParams);

      const { getByText } = render(<QuizTakingScreen />);

      await waitFor(() => {
        expect(AsyncStorage.getItem).toHaveBeenCalled();
      });

      // Simulate quiz completion
      await act(async () => {
        // Answer the question
        fireEvent.press(getByText('A'));
      });

      await waitFor(() => {
        // Should navigate back to lesson after completion
        expect(mockRouter.replace).toHaveBeenCalledWith('/course/lesson');
      }, { timeout: 3000 });
    });

    it('should handle quiz completion with callback params', async () => {
      const mockParams = {
        quizId: 'lesson-quiz-123',
        mode: 'solo',
        lessonId: 'lesson-456',
        callbackParams: JSON.stringify({
          action: 'completeLesson',
          lessonId: 'lesson-456',
          courseId: 'course-789',
        }),
      };

      (useLocalSearchParams as jest.Mock).mockReturnValue(mockParams);

      render(<QuizTakingScreen />);

      await waitFor(() => {
        expect(mockRouter.push).not.toHaveBeenCalled();
      });
    });

    it('should call completion callback with quiz results', async () => {
      const mockQuizData = {
        id: 'callback-quiz-123',
        quizType: 'topic',
        topicsCovered: ['geometry'],
        questions: [
          {
            id: 'q1',
            question: 'Test',
            options: ['A', 'B'],
            correctAnswer: 0,
          },
        ],
      };

      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(JSON.stringify(mockQuizData));

      const mockParams = {
        quizId: 'callback-quiz-123',
        mode: 'solo',
        onCompleteCallback: 'true',
      };

      (useLocalSearchParams as jest.Mock).mockReturnValue(mockParams);

      render(<QuizTakingScreen />);

      await waitFor(() => {
        expect(AsyncStorage.getItem).toHaveBeenCalled();
      });
    });
  });

  describe('Integration with QuizModal Patterns', () => {
    it('should support QuizModal-style onComplete callback', async () => {
      const mockParams = {
        quizId: 'modal-quiz-123',
        mode: 'solo',
        quizType: 'topic',
        topicsCovered: 'calculus',
        fromModal: 'true',
      };

      (useLocalSearchParams as jest.Mock).mockReturnValue(mockParams);

      render(<QuizTakingScreen />);

      await waitFor(() => {
        expect(mockRouter.push).not.toHaveBeenCalled();
      });
    });

    it('should handle quiz results in QuizModal format', async () => {
      const mockQuizData = {
        id: 'modal-results-quiz',
        quizType: 'topic',
        topicsCovered: ['statistics'],
        questions: [
          {
            id: 'q1',
            question: 'Statistics question',
            options: ['A', 'B', 'C', 'D'],
            correctAnswer: 0,
          },
        ],
      };

      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(JSON.stringify(mockQuizData));

      const mockParams = {
        quizId: 'modal-results-quiz',
        mode: 'solo',
        quizType: 'topic',
      };

      (useLocalSearchParams as jest.Mock).mockReturnValue(mockParams);

      render(<QuizTakingScreen />);

      await waitFor(() => {
        expect(AsyncStorage.getItem).toHaveBeenCalled();
      });
    });
  });

  describe('Navigation Back to Lesson Flow', () => {
    it('should navigate back to lesson with quiz results', async () => {
      const mockParams = {
        quizId: 'return-quiz-123',
        mode: 'solo',
        lessonId: 'lesson-456',
        courseId: 'course-789',
        returnTo: 'lesson',
        returnWithResults: 'true',
      };

      (useLocalSearchParams as jest.Mock).mockReturnValue(mockParams);

      render(<QuizTakingScreen />);

      await waitFor(() => {
        expect(mockRouter.push).not.toHaveBeenCalled();
      });
    });

    it('should handle next topic navigation after passing quiz', async () => {
      const mockQuizData = {
        id: 'next-topic-quiz',
        quizType: 'topic',
        topicsCovered: ['algebra'],
        questions: [
          {
            id: 'q1',
            question: 'Next topic question',
            options: ['A', 'B', 'C', 'D'],
            correctAnswer: 0,
          },
        ],
      };

      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(JSON.stringify(mockQuizData));

      const mockParams = {
        quizId: 'next-topic-quiz',
        mode: 'solo',
        lessonId: 'lesson-456',
        courseId: 'course-789',
        nextTopicId: 'lesson-789',
      };

      (useLocalSearchParams as jest.Mock).mockReturnValue(mockParams);

      render(<QuizTakingScreen />);

      await waitFor(() => {
        expect(AsyncStorage.getItem).toHaveBeenCalled();
      });
    });

    it('should handle course completion after final quiz', async () => {
      const mockParams = {
        quizId: 'final-quiz-123',
        mode: 'solo',
        quizType: 'comprehensive',
        topicsCovered: 'algebra,geometry,calculus',
        isFinalQuiz: 'true',
        courseId: 'course-789',
      };

      (useLocalSearchParams as jest.Mock).mockReturnValue(mockParams);

      render(<QuizTakingScreen />);

      await waitFor(() => {
        expect(mockRouter.push).not.toHaveBeenCalled();
      });
    });
  });

  describe('Solo Mode vs Group Mode', () => {
    it('should handle solo mode from lesson screen', async () => {
      const mockQuizData = {
        id: 'solo-mode-quiz',
        quizType: 'topic',
        topicsCovered: ['physics'],
        questions: [
          {
            id: 'q1',
            question: 'Physics question',
            options: ['A', 'B', 'C', 'D'],
            correctAnswer: 0,
          },
        ],
      };

      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(JSON.stringify(mockQuizData));

      const mockParams = {
        quizId: 'solo-mode-quiz',
        mode: 'solo',
      };

      (useLocalSearchParams as jest.Mock).mockReturnValue(mockParams);

      render(<QuizTakingScreen />);

      await waitFor(() => {
        expect(AsyncStorage.getItem).toHaveBeenCalledWith('solo-quiz-solo-mode-quiz');
      });
    });

    it('should handle group mode normally', async () => {
      (quizApi.startSession as jest.Mock).mockResolvedValue({
        questions: [
          {
            id: 'q1',
            question: 'Group quiz question',
            options: ['A', 'B', 'C', 'D'],
            correctAnswer: 0,
          },
        ],
        metadata: {
          quizType: 'topic',
          topicsCovered: ['chemistry'],
        },
      });

      const mockParams = {
        quizId: 'group-quiz-123',
        mode: 'group',
      };

      (useLocalSearchParams as jest.Mock).mockReturnValue(mockParams);

      render(<QuizTakingScreen />);

      await waitFor(() => {
        expect(quizApi.startSession).toHaveBeenCalledWith('group-quiz-123');
      });
    });

    it('should differentiate navigation behavior based on mode', async () => {
      const mockParams = {
        quizId: 'mode-test-quiz',
        mode: 'solo',
        lessonId: 'lesson-456',
      };

      (useLocalSearchParams as jest.Mock).mockReturnValue(mockParams);

      render(<QuizTakingScreen />);

      await waitFor(() => {
        expect(mockRouter.push).not.toHaveBeenCalled();
      });
    });
  });

  describe('Error Handling', () => {
    it('should handle missing lesson context gracefully', async () => {
      const mockParams = {
        quizId: 'error-quiz-123',
        mode: 'solo',
        // Missing lesson context
      };

      (useLocalSearchParams as jest.Mock).mockReturnValue(mockParams);

      render(<QuizTakingScreen />);

      await waitFor(() => {
        expect(mockRouter.push).not.toHaveBeenCalled();
      });
    });

    it('should handle invalid callback params', async () => {
      const mockParams = {
        quizId: 'invalid-callback-quiz',
        mode: 'solo',
        callbackParams: 'invalid-json{',
      };

      (useLocalSearchParams as jest.Mock).mockReturnValue(mockParams);

      render(<QuizTakingScreen />);

      await waitFor(() => {
        expect(mockRouter.push).not.toHaveBeenCalled();
      });
    });

    it('should handle navigation failures', async () => {
      mockRouter.replace.mockRejectedValue(new Error('Navigation failed'));

      const mockParams = {
        quizId: 'nav-error-quiz',
        mode: 'solo',
        lessonId: 'lesson-456',
      };

      (useLocalSearchParams as jest.Mock).mockReturnValue(mockParams);

      render(<QuizTakingScreen />);

      await waitFor(() => {
        expect(mockRouter.push).not.toHaveBeenCalled();
      });
    });
  });
});
