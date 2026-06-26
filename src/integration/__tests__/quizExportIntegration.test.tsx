/**
 * Integration Tests for Quiz Result Export Functionality
 *
 * Tests the complete export flow including:
 * - Data preparation
 * - Component integration
 * - Export execution
 * - Error handling
 * - User interactions
 */

import { describe, test, expect, jest, beforeEach, afterEach } from '@jest/globals';
import React from 'react';
import { render, fireEvent, waitFor, act } from '@testing-library/react-native';
import { QuizExportActions } from '@/components/QuizExportActions';
import { quizResultExportUtils } from '@/utils/export/quizResultExportUtils';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import * as FileSystem from 'expo-file-system';

// Mock expo modules
jest.mock('expo-print', () => ({
  printToFileAsync: jest.fn(),
}));

jest.mock('expo-sharing', () => ({
  isAvailableAsync: jest.fn(),
  shareAsync: jest.fn(),
}));

jest.mock('expo-file-system', () => ({
  documentDirectory: '/tmp/documents/',
  EncodingType: {
    UTF8: 'utf8',
  },
  writeAsStringAsync: jest.fn(),
}));

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(),
  notificationAsync: jest.fn(),
}));

describe('Quiz Export Integration Tests', () => {
  const completeQuizData = {
    quizId: 'integration-quiz-123',
    quizTitle: 'Integration Test Quiz',
    courseName: 'Test Course',
    courseId: 'course-123',
    quizType: 'comprehensive' as const,
    topicName: 'Mathematics',
    score: 7,
    totalQuestions: 10,
    accuracy: 70,
    percentage: 70,
    completedAt: '2024-06-25T10:00:00Z',
    completedAtFormatted: 'June 25, 2024, 10:00 AM',
    userName: 'Integration User',
    userEmail: 'integration@test.com',
    userId: 'user-123',
    timeSpent: 420,
    timeSpentFormatted: '7m 0s',
    questions: [
      {
        id: 'q1',
        questionNumber: 1,
        question: 'What is 2 + 2?',
        userAnswer: '4',
        correctAnswer: '4',
        isCorrect: true,
        explanation: 'Basic addition',
        difficulty: 'easy' as const,
        timeSpent: 30,
      },
      {
        id: 'q2',
        questionNumber: 2,
        question: 'What is the capital of France?',
        userAnswer: 'London',
        correctAnswer: 'Paris',
        isCorrect: false,
        explanation: 'Paris is the capital of France',
        difficulty: 'medium' as const,
        timeSpent: 45,
      },
      {
        id: 'q3',
        questionNumber: 3,
        question: 'Solve: 5x = 15',
        userAnswer: 'x = 3',
        correctAnswer: 'x = 3',
        isCorrect: true,
        explanation: 'Divide both sides by 5',
        difficulty: 'hard' as const,
        timeSpent: 60,
      },
    ],
    statistics: {
      totalQuestions: 10,
      correctAnswers: 7,
      incorrectAnswers: 3,
      skippedAnswers: 0,
      averageTimePerQuestion: 42,
      accuracyByDifficulty: {
        easy: 100,
        medium: 60,
        hard: 50,
      },
    },
  };

  beforeEach(() => {
    jest.clearAllMocks();
    // Default mock implementations
    (Print.printToFileAsync as jest.Mock).mockResolvedValue({ uri: 'file:///tmp/quiz-results.pdf' } as any);
    (Sharing.isAvailableAsync as jest.Mock).mockResolvedValue(true as any);
    (Sharing.shareAsync as jest.Mock).mockResolvedValue(undefined as any);
    (FileSystem.writeAsStringAsync as jest.Mock).mockResolvedValue(undefined as any);
  });

  afterEach(() => {
    jest.resetAllMocks();
  });

  describe('Complete PDF Export Flow', () => {
    test('should complete full PDF export workflow', async () => {
      const onExportStart = jest.fn();
      const onExportComplete = jest.fn();
      const onExportError = jest.fn();

      const { getByText, queryByText } = render(
        <QuizExportActions
          quizData={completeQuizData}
          onExportStart={onExportStart}
          onExportComplete={onExportComplete}
          onExportError={onExportError}
        />
      );

      // Step 1: Open export modal
      fireEvent.press(getByText('Export'));
      await waitFor(() => {
        expect(getByText('Export Results')).toBeTruthy();
      });

      // Step 2: Select PDF export
      fireEvent.press(getByText('Export as PDF'));

      // Step 3: Verify progress states
      await waitFor(() => {
        expect(getByText('Preparing Export...')).toBeTruthy();
        expect(onExportStart).toHaveBeenCalledWith('pdf');
      });

      await waitFor(() => {
        expect(getByText('Generating PDF content...')).toBeTruthy();
      }, { timeout: 1000 });

      await waitFor(() => {
        expect(getByText('Saving PDF file...')).toBeTruthy();
      }, { timeout: 1500 });

      // Step 4: Verify completion
      await waitFor(() => {
        expect(getByText('Completed!')).toBeTruthy();
      }, { timeout: 2500 });

      await waitFor(() => {
        expect(queryByText('Export Results')).toBeNull(); // Modal should close
        expect(onExportComplete).toHaveBeenCalledWith(
          expect.objectContaining({
            success: true,
            method: 'pdf',
            uri: expect.stringContaining('.pdf'),
          })
        );
      }, { timeout: 3500 });

      // Verify PDF was actually generated
      expect(Print.printToFileAsync).toHaveBeenCalledWith(
        expect.objectContaining({
          html: expect.stringContaining('Integration Test Quiz'),
        })
      );
    });

    test('should include all quiz data in PDF', async () => {
      (Print.printToFileAsync as jest.Mock).mockResolvedValue({ uri: 'file:///tmp/quiz-results.pdf' } as any);

      const { getByText } = render(
        <QuizExportActions quizData={completeQuizData} />
      );

      fireEvent.press(getByText('Export'));
      await waitFor(() => {
        fireEvent.press(getByText('Export as PDF'));
      });

      await waitFor(() => {
        expect(Print.printToFileAsync).toHaveBeenCalledWith(
          expect.objectContaining({
            html: expect.stringContaining('Integration Test Quiz'),
          })
        );
        expect(Print.printToFileAsync).toHaveBeenCalledWith(
          expect.objectContaining({
            html: expect.stringContaining('Integration User'),
          })
        );
        expect(Print.printToFileAsync).toHaveBeenCalledWith(
          expect.objectContaining({
            html: expect.stringContaining('What is 2 + 2?'),
          })
        );
      });
    });
  });

  describe('Complete CSV Export Flow', () => {
    test('should complete full CSV export workflow', async () => {
      const onExportStart = jest.fn();
      const onExportComplete = jest.fn();

      const { getByText, queryByText } = render(
        <QuizExportActions
          quizData={completeQuizData}
          onExportStart={onExportStart}
          onExportComplete={onExportComplete}
        />
      );

      // Open and select CSV export
      fireEvent.press(getByText('Export'));
      await waitFor(() => {
        fireEvent.press(getByText('Export as CSV'));
      });

      // Verify progress
      await waitFor(() => {
        expect(onExportStart).toHaveBeenCalledWith('csv');
      });

      await waitFor(() => {
        expect(getByText('Generating CSV data...')).toBeTruthy();
      }, { timeout: 1000 });

      await waitFor(() => {
        expect(getByText('Saving CSV file...')).toBeTruthy();
      }, { timeout: 1500 });

      // Verify completion
      await waitFor(() => {
        expect(queryByText('Export Results')).toBeNull();
        expect(onExportComplete).toHaveBeenCalledWith(
          expect.objectContaining({
            success: true,
            method: 'csv',
          })
        );
      }, { timeout: 3000 });

      // Verify file was written
      expect(FileSystem.writeAsStringAsync).toHaveBeenCalledWith(
        expect.stringContaining('.csv'),
        expect.stringContaining('Integration Test Quiz'),
        expect.any(Object)
      );
    });

    test('should include questions in CSV export', async () => {
      const { getByText } = render(
        <QuizExportActions quizData={completeQuizData} />
      );

      fireEvent.press(getByText('Export'));
      await waitFor(() => {
        fireEvent.press(getByText('Export as CSV'));
      });

      await waitFor(() => {
        expect(FileSystem.writeAsStringAsync).toHaveBeenCalledWith(
          expect.stringContaining('.csv'),
          expect.stringContaining('What is 2 + 2?'),
          expect.any(Object)
        );
      });
    });
  });

  describe('Complete Certificate Export Flow', () => {
    test('should complete full certificate export workflow', async () => {
      const onExportStart = jest.fn();
      const onExportComplete = jest.fn();

      const { getByText, queryByText } = render(
        <QuizExportActions
          quizData={completeQuizData}
          onExportStart={onExportStart}
          onExportComplete={onExportComplete}
        />
      );

      // Open and select certificate export
      fireEvent.press(getByText('Export'));
      await waitFor(() => {
        fireEvent.press(getByText('Download Certificate'));
      });

      // Verify progress
      await waitFor(() => {
        expect(onExportStart).toHaveBeenCalledWith('certificate');
      });

      await waitFor(() => {
        expect(getByText('Generating certificate...')).toBeTruthy();
      }, { timeout: 1000 });

      await waitFor(() => {
        expect(getByText('Saving certificate...')).toBeTruthy();
      }, { timeout: 1500 });

      // Verify completion
      await waitFor(() => {
        expect(queryByText('Export Results')).toBeNull();
        expect(onExportComplete).toHaveBeenCalledWith(
          expect.objectContaining({
            success: true,
            method: 'certificate',
          })
        );
      }, { timeout: 3000 });

      // Verify certificate generation
      expect(Print.printToFileAsync).toHaveBeenCalledWith(
        expect.objectContaining({
          html: expect.stringContaining('CERTIFICATE OF COMPLETION'),
        })
      );
    });

    test('should include user details in certificate', async () => {
      const { getByText } = render(
        <QuizExportActions quizData={completeQuizData} />
      );

      fireEvent.press(getByText('Export'));
      await waitFor(() => {
        fireEvent.press(getByText('Download Certificate'));
      });

      await waitFor(() => {
        expect(Print.printToFileAsync).toHaveBeenCalledWith(
          expect.objectContaining({
            html: expect.stringContaining('Integration User'),
          })
        );
      });
    });
  });

  describe('Error Handling Integration', () => {
    test('should handle PDF generation errors', async () => {
      const mockError = new Error('PDF generation failed');
      (Print.printToFileAsync as jest.Mock).mockRejectedValue(mockError as any);

      const onExportError = jest.fn();
      const { getByText } = render(
        <QuizExportActions
          quizData={completeQuizData}
          onExportError={onExportError}
        />
      );

      fireEvent.press(getByText('Export'));
      await waitFor(() => {
        fireEvent.press(getByText('Export as PDF'));
      });

      await waitFor(() => {
        expect(getByText('Error')).toBeTruthy();
        expect(onExportError).toHaveBeenCalledWith('PDF generation failed');
      }, { timeout: 3000 });
    });

    test('should handle CSV write errors', async () => {
      const mockError = new Error('File system error');
      (FileSystem.writeAsStringAsync as jest.Mock).mockRejectedValue(mockError as any);

      const onExportError = jest.fn();
      const { getByText } = render(
        <QuizExportActions
          quizData={completeQuizData}
          onExportError={onExportError}
        />
      );

      fireEvent.press(getByText('Export'));
      await waitFor(() => {
        fireEvent.press(getByText('Export as CSV'));
      });

      await waitFor(() => {
        expect(getByText('Error')).toBeTruthy();
        expect(onExportError).toHaveBeenCalledWith('File system error');
      }, { timeout: 3000 });
    });

    test('should handle certificate generation errors', async () => {
      const mockError = new Error('Certificate error');
      (Print.printToFileAsync as jest.Mock).mockRejectedValue(mockError as any);

      const onExportError = jest.fn();
      const { getByText } = render(
        <QuizExportActions
          quizData={completeQuizData}
          onExportError={onExportError}
        />
      );

      fireEvent.press(getByText('Export'));
      await waitFor(() => {
        fireEvent.press(getByText('Download Certificate'));
      });

      await waitFor(() => {
        expect(getByText('Error')).toBeTruthy();
        expect(onExportError).toHaveBeenCalledWith('Certificate error');
      }, { timeout: 3000 });
    });
  });

  describe('Data Validation Integration', () => {
    test('should handle missing optional fields gracefully', async () => {
      const minimalData = {
        quizId: 'minimal-quiz',
        quizTitle: 'Minimal Quiz',
        courseName: 'Course',
        courseId: '',
        quizType: 'topic' as const,
        score: 5,
        totalQuestions: 10,
        accuracy: 50,
        percentage: 50,
        completedAt: '2024-06-25T10:00:00Z',
      };

      const { getByText } = render(
        <QuizExportActions quizData={minimalData} />
      );

      fireEvent.press(getByText('Export'));
      await waitFor(() => {
        fireEvent.press(getByText('Export as PDF'));
      });

      await waitFor(() => {
        expect(Print.printToFileAsync).toHaveBeenCalled();
      }, { timeout: 3000 });
    });

    test('should handle empty questions array', async () => {
      const dataWithoutQuestions = {
        ...completeQuizData,
        questions: [],
      };

      const { getByText } = render(
        <QuizExportActions quizData={dataWithoutQuestions} />
      );

      fireEvent.press(getByText('Export'));
      await waitFor(() => {
        fireEvent.press(getByText('Export as PDF'));
      });

      await waitFor(() => {
        expect(Print.printToFileAsync).toHaveBeenCalled();
      }, { timeout: 3000 });
    });
  });

  describe('Sharing Integration', () => {
    test('should handle sharing not available gracefully', async () => {
      (Sharing.isAvailableAsync as jest.Mock).mockResolvedValue(false as any);

      const onExportComplete = jest.fn();
      const { getByText } = render(
        <QuizExportActions
          quizData={completeQuizData}
          onExportComplete={onExportComplete}
        />
      );

      fireEvent.press(getByText('Export'));
      await waitFor(() => {
        fireEvent.press(getByText('Export as PDF'));
      });

      await waitFor(() => {
        expect(Sharing.shareAsync).not.toHaveBeenCalled();
        expect(onExportComplete).toHaveBeenCalledWith(
          expect.objectContaining({
            success: true,
          })
        );
      }, { timeout: 3000 });
    });

    test('should share file when sharing is available', async () => {
      (Sharing.isAvailableAsync as jest.Mock).mockResolvedValue(true as any);

      const { getByText } = render(
        <QuizExportActions quizData={completeQuizData} />
      );

      fireEvent.press(getByText('Export'));
      await waitFor(() => {
        fireEvent.press(getByText('Export as PDF'));
      });

      await waitFor(() => {
        expect(Sharing.shareAsync).toHaveBeenCalledWith(
          expect.stringContaining('.pdf'),
          expect.any(Object)
        );
      }, { timeout: 3000 });
    });
  });

  describe('Performance Integration', () => {
    test('should handle large datasets efficiently', async () => {
      const largeQuestionsArray = Array.from({ length: 100 }, (_, i) => ({
        id: `q${i}`,
        questionNumber: i + 1,
        question: `Question ${i + 1}`,
        userAnswer: `Answer ${i}`,
        correctAnswer: `Answer ${i}`,
        isCorrect: i % 2 === 0,
        explanation: `Explanation for question ${i + 1}`,
        difficulty: (['easy', 'medium', 'hard'] as const)[i % 3],
        timeSpent: 30 + i,
      }));

      const largeQuizData = {
        ...completeQuizData,
        questions: largeQuestionsArray,
        totalQuestions: 100,
        score: 50,
      };

      const startTime = Date.now();
      const { getByText } = render(
        <QuizExportActions quizData={largeQuizData} />
      );

      fireEvent.press(getByText('Export'));
      await waitFor(() => {
        fireEvent.press(getByText('Export as CSV'));
      });

      await waitFor(() => {
        expect(FileSystem.writeAsStringAsync).toHaveBeenCalled();
        const endTime = Date.now();
        const executionTime = endTime - startTime;
        expect(executionTime).toBeLessThan(5000); // Should complete within 5 seconds
      }, { timeout: 6000 });
    });
  });
});