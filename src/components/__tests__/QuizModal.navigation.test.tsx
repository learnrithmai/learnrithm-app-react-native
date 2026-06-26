/**
 * QuizModal Navigation Tests
 *
 * Tests the quiz navigation functionality including:
 * - Quiz completion callbacks
 * - Navigation back to lesson screen after quiz completion
 * - Quiz results passing to parent screen
 * - Navigation state management
 * - Breadcrumbs for quiz screens
 * - Pass and fail scenario handling
 */

import React from 'react';
import { render, waitFor, fireEvent } from '@testing-library/react-native';
import { QuizModal } from '../QuizModal';
import { QuizFlowProvider } from '@/context/QuizFlowContext';

// Mock react-native-safe-area-context
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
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
  NotificationFeedbackType: {
    Success: 'success',
    Warning: 'warning',
    Error: 'error',
  },
}));

// Mock the API client
jest.mock('@/lib/api/client', () => ({
  quizApi: {
    generateTopicQuiz: jest.fn(),
    generateComprehensiveQuiz: jest.fn(),
    saveResult: jest.fn(),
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

describe('QuizModal Navigation', () => {
  const mockQuizConfig = {
    quizType: 'topic' as const,
    topicId: 'topic-123',
    topicsCovered: ['topic-123'],
  };

  const mockQuizData = {
    quizId: 'quiz-123',
    title: 'Test Quiz',
    topic: 'Test Topic',
    questions: [
      {
        id: 'q1',
        question: 'What is 2 + 2?',
        options: ['3', '4', '5', '6'],
        correctAnswer: 1, // 0-indexed, so '4' is at index 1
        explanation: '2 + 2 = 4',
      },
      {
        id: 'q2',
        question: 'What is the capital of France?',
        options: ['London', 'Berlin', 'Paris', 'Madrid'],
        correctAnswer: 2, // 'Paris' is at index 2
        explanation: 'Paris is the capital of France',
      },
    ],
    timeLimit: 300, // 5 minutes
    metadata: {
      allowSkip: true,
      passingScore: 70,
      numberOfQuestions: 2,
    },
  };

  beforeEach(() => {
    jest.clearAllMocks();
    // Setup quiz API mock
    const { quizApi } = require('@/lib/api/client');
    quizApi.generateTopicQuiz.mockResolvedValue(mockQuizData);
    quizApi.generateComprehensiveQuiz.mockResolvedValue(mockQuizData);
  });

  describe('Quiz Completion Callbacks', () => {
    it('should call onQuizComplete callback with results when quiz is completed', async () => {
      const onCompleteMock = jest.fn();
      const onCloseMock = jest.fn();

      const { getByText, getByTestId } = render(
        <QuizFlowProvider>
          <QuizModal
            visible={true}
            quizConfig={mockQuizConfig}
            onClose={onCloseMock}
            onComplete={onCompleteMock}
            canSkip={false}
          />
        </QuizFlowProvider>
      );

      // Wait for quiz to load
      await waitFor(() => {
        expect(getByText(/Question 1\/2/)).toBeTruthy();
      });

      // Answer first question correctly
      fireEvent.press(getByText('4'));

      // Answer second question correctly
      await waitFor(() => {
        expect(getByText(/Question 2\/2/)).toBeTruthy();
      });
      fireEvent.press(getByText('Paris'));

      // Wait for results screen
      await waitFor(() => {
        expect(getByText(/Quiz Complete!/)).toBeTruthy();
      });

      // Click continue button
      const continueButton = getByText(/Continue to Next Lesson/);
      fireEvent.press(continueButton);

      // Verify onComplete was called with results
      await waitFor(() => {
        expect(onCompleteMock).toHaveBeenCalled();
        const results = onCompleteMock.mock.calls[0][0];
        expect(results).toHaveProperty('score');
        expect(results).toHaveProperty('passed');
        expect(results).toHaveProperty('totalQuestions');
        expect(results).toHaveProperty('correctAnswers');
      });
    });

    it('should pass quiz results correctly for passed scenario', async () => {
      const onCompleteMock = jest.fn();
      const onCloseMock = jest.fn();

      const { getByText } = render(
        <QuizFlowProvider>
          <QuizModal
            visible={true}
            quizConfig={mockQuizConfig}
            onClose={onCloseMock}
            onComplete={onCompleteMock}
            canSkip={false}
          />
        </QuizFlowProvider>
      );

      // Wait for quiz to load and answer both correctly
      await waitFor(() => {
        expect(getByText(/Question 1\/2/)).toBeTruthy();
      });
      fireEvent.press(getByText('4'));

      await waitFor(() => {
        expect(getByText(/Question 2\/2/)).toBeTruthy();
      });
      fireEvent.press(getByText('Paris'));

      // Wait for results and continue
      await waitFor(() => {
        expect(getByText(/Continue to Next Lesson/)).toBeTruthy();
      });
      fireEvent.press(getByText(/Continue to Next Lesson/));

      // Verify passed results
      await waitFor(() => {
        expect(onCompleteMock).toHaveBeenCalled();
        const results = onCompleteMock.mock.calls[0][0];
        expect(results.passed).toBe(true);
        expect(results.score).toBe(100);
        expect(results.correctAnswers).toBe(2);
        expect(results.totalQuestions).toBe(2);
      });
    });

    it('should pass quiz results correctly for failed scenario', async () => {
      const onCompleteMock = jest.fn();
      const onCloseMock = jest.fn();

      const { getByText } = render(
        <QuizFlowProvider>
          <QuizModal
            visible={true}
            quizConfig={mockQuizConfig}
            onClose={onCloseMock}
            onComplete={onCompleteMock}
            canSkip={false}
          />
        </QuizFlowProvider>
      );

      // Wait for quiz to load
      await waitFor(() => {
        expect(getByText(/Question 1\/2/)).toBeTruthy();
      });

      // Answer first question incorrectly
      fireEvent.press(getByText('3')); // Wrong answer

      // Answer second question incorrectly
      await waitFor(() => {
        expect(getByText(/Question 2\/2/)).toBeTruthy();
      });
      fireEvent.press(getByText('London')); // Wrong answer

      // Wait for results and continue
      await waitFor(() => {
        expect(getByText(/Continue to Next Lesson/)).toBeTruthy();
      });
      fireEvent.press(getByText(/Continue to Next Lesson/));

      // Verify failed results
      await waitFor(() => {
        expect(onCompleteMock).toHaveBeenCalled();
        const results = onCompleteMock.mock.calls[0][0];
        expect(results.passed).toBe(false);
        expect(results.score).toBe(0);
        expect(results.correctAnswers).toBe(0);
        expect(results.totalQuestions).toBe(2);
      });
    });

    it('should include timeout information in results when timer expires', async () => {
      const onCompleteMock = jest.fn();
      const onCloseMock = jest.fn();

      // Create quiz with shorter time limit for testing
      const { quizApi } = require('@/lib/api/client');
      const quickQuizData = {
        ...mockQuizData,
        timeLimit: 1, // 1 second for quick timeout
      };
      quizApi.generateTopicQuiz.mockResolvedValue(quickQuizData);

      const { getByText } = render(
        <QuizFlowProvider>
          <QuizModal
            visible={true}
            quizConfig={mockQuizConfig}
            onClose={onCloseMock}
            onComplete={onCompleteMock}
            canSkip={false}
          />
        </QuizFlowProvider>
      );

      // Wait for timeout to occur
      await waitFor(
        () => {
          expect(getByText(/Time's up!/)).toBeTruthy();
        },
        { timeout: 3000 }
      );

      // Verify timeout in results
      await waitFor(() => {
        expect(onCompleteMock).toHaveBeenCalled();
        const results = onCompleteMock.mock.calls[0][0];
        expect(results.timeout).toBe(true);
        expect(results).toHaveProperty('timeLimit');
      },
      { timeout: 5000 }
      );
    });
  });

  describe('Navigation State Management', () => {
    it('should handle navigation back to lesson screen after completion', async () => {
      const onCompleteMock = jest.fn().mockResolvedValue(undefined);
      const onCloseMock = jest.fn();
      const { router } = require('expo-router');

      const { getByText } = render(
        <QuizFlowProvider>
          <QuizModal
            visible={true}
            quizConfig={mockQuizConfig}
            onClose={onCloseMock}
            onComplete={onCompleteMock}
            canSkip={false}
          />
        </QuizFlowProvider>
      );

      // Complete quiz
      await waitFor(() => {
        expect(getByText(/Question 1\/2/)).toBeTruthy();
      });
      fireEvent.press(getByText('4'));

      await waitFor(() => {
        expect(getByText(/Question 2\/2/)).toBeTruthy();
      });
      fireEvent.press(getByText('Paris'));

      await waitFor(() => {
        expect(getByText(/Continue to Next Lesson/)).toBeTruthy();
      });

      // Click continue
      fireEvent.press(getByText(/Continue to Next Lesson/));

      // Verify navigation back
      await waitFor(() => {
        expect(onCompleteMock).toHaveBeenCalled();
        // After completion, modal should close
        expect(onCloseMock).toHaveBeenCalled();
      });
    });

    it('should handle onClose callback when user closes modal', async () => {
      const onCloseMock = jest.fn();
      const onCompleteMock = jest.fn();

      const { getByText } = render(
        <QuizFlowProvider>
          <QuizModal
            visible={true}
            quizConfig={mockQuizConfig}
            onClose={onCloseMock}
            onComplete={onCompleteMock}
            canSkip={false}
          />
        </QuizFlowProvider>
      );

      // Wait for quiz to load
      await waitFor(() => {
        expect(getByText(/Question 1\/2/)).toBeTruthy();
      });

      // Click close button
      const closeButton = getByText(/✕ Close/);
      fireEvent.press(closeButton);

      // Verify onClose was called
      expect(onCloseMock).toHaveBeenCalled();
      expect(onCompleteMock).not.toHaveBeenCalled();
    });
  });

  describe('Quiz Results Data Structure', () => {
    it('should include all required fields in quiz results', async () => {
      const onCompleteMock = jest.fn();
      const onCloseMock = jest.fn();

      const { getByText } = render(
        <QuizFlowProvider>
          <QuizModal
            visible={true}
            quizConfig={mockQuizConfig}
            onClose={onCloseMock}
            onComplete={onCompleteMock}
            canSkip={false}
          />
        </QuizFlowProvider>
      );

      // Complete quiz
      await waitFor(() => {
        expect(getByText(/Question 1\/2/)).toBeTruthy();
      });
      fireEvent.press(getByText('4'));

      await waitFor(() => {
        expect(getByText(/Question 2\/2/)).toBeTruthy();
      });
      fireEvent.press(getByText('Paris'));

      await waitFor(() => {
        expect(getByText(/Continue to Next Lesson/)).toBeTruthy();
      });
      fireEvent.press(getByText(/Continue to Next Lesson/));

      // Verify complete results structure
      await waitFor(() => {
        expect(onCompleteMock).toHaveBeenCalled();
        const results = onCompleteMock.mock.calls[0][0];

        expect(results).toMatchObject({
          totalQuestions: expect.any(Number),
          correctAnswers: expect.any(Number),
          score: expect.any(Number),
          passed: expect.any(Boolean),
          answers: expect.any(Array),
          timeLimit: expect.any(Number),
          timeout: expect.any(Boolean),
        });

        // Verify answers array structure
        results.answers.forEach((answer: any) => {
          expect(answer).toMatchObject({
            question: expect.any(Object),
            selectedAnswer: expect.any(Number),
            correctAnswer: expect.any(Number),
            isCorrect: expect.any(Boolean),
            timeSpent: expect.any(Number),
          });
        });
      });
    });

    it('should track answer details correctly', async () => {
      const onCompleteMock = jest.fn();
      const onCloseMock = jest.fn();

      const { getByText } = render(
        <QuizFlowProvider>
          <QuizModal
            visible={true}
            quizConfig={mockQuizConfig}
            onClose={onCloseMock}
            onComplete={onCompleteMock}
            canSkip={false}
          />
        </QuizFlowProvider>
      );

      // Answer questions with mixed results
      await waitFor(() => {
        expect(getByText(/Question 1\/2/)).toBeTruthy();
      });
      fireEvent.press(getByText('4')); // Correct

      await waitFor(() => {
        expect(getByText(/Question 2\/2/)).toBeTruthy();
      });
      fireEvent.press(getByText('London')); // Incorrect

      await waitFor(() => {
        expect(getByText(/Continue to Next Lesson/)).toBeTruthy();
      });
      fireEvent.press(getByText(/Continue to Next Lesson/));

      // Verify answer details
      await waitFor(() => {
        expect(onCompleteMock).toHaveBeenCalled();
        const results = onCompleteMock.mock.calls[0][0];

        expect(results.answers).toHaveLength(2);
        expect(results.answers[0].isCorrect).toBe(true);
        expect(results.answers[0].selectedAnswer).toBe(1); // Index of '4'
        expect(results.answers[1].isCorrect).toBe(false);
        expect(results.answers[1].selectedAnswer).toBe(0); // Index of 'London'
      });
    });
  });

  describe('Skip Functionality Integration', () => {
    it('should handle quiz completion with skip action', async () => {
      const onCompleteMock = jest.fn();
      const onCloseMock = jest.fn();

      const { getByText } = render(
        <QuizFlowProvider>
          <QuizModal
            visible={true}
            quizConfig={mockQuizConfig}
            onClose={onCloseMock}
            onComplete={onCompleteMock}
            canSkip={true}
          />
        </QuizFlowProvider>
      );

      // Wait for quiz to load
      await waitFor(() => {
        expect(getByText(/Question 1\/2/)).toBeTruthy();
      });

      // Answer first question correctly
      fireEvent.press(getByText('4'));

      // Click skip button
      const skipButton = getByText(/Skip Quiz/);
      fireEvent.press(skipButton);

      // Confirm skip
      await waitFor(() => {
        expect(getByText(/Confirm Skip/)).toBeTruthy();
      });

      const confirmButton = getByText(/Confirm Skip/);
      fireEvent.press(confirmButton);

      // Verify quiz completed with skip
      await waitFor(() => {
        expect(onCompleteMock).toHaveBeenCalled();
        const results = onCompleteMock.mock.calls[0][0];
        expect(results).toHaveProperty('totalQuestions');
        expect(results).toHaveProperty('correctAnswers');
        // Should have partial results
        expect(results.correctAnswers).toBeLessThan(results.totalQuestions);
      });
    });
  });

  describe('Integration with QuizFlowContext', () => {
    it('should integrate with QuizFlowContext for state management', async () => {
      const onCompleteMock = jest.fn();
      const onCloseMock = jest.fn();

      const TestComponent = () => {
        return (
          <QuizFlowProvider>
            <QuizModal
              visible={true}
              quizConfig={mockQuizConfig}
              onClose={onCloseMock}
              onComplete={onCompleteMock}
              canSkip={false}
            />
          </QuizFlowProvider>
        );
      };

      const { getByText } = render(<TestComponent />);

      // Wait for quiz to load
      await waitFor(() => {
        expect(getByText(/Question 1\/2/)).toBeTruthy();
      });

      // Complete quiz
      fireEvent.press(getByText('4'));

      await waitFor(() => {
        expect(getByText(/Question 2\/2/)).toBeTruthy();
      });
      fireEvent.press(getByText('Paris'));

      await waitFor(() => {
        expect(getByText(/Continue to Next Lesson/)).toBeTruthy();
      });
      fireEvent.press(getByText(/Continue to Next Lesson/));

      // Verify completion
      await waitFor(() => {
        expect(onCompleteMock).toHaveBeenCalled();
      });
    });
  });
});
