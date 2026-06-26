/**
 * Tests for Quiz Result Export Utilities
 */

import { describe, test, expect, jest, beforeEach, afterEach } from '@jest/globals';

// Mock expo modules first
jest.mock('expo-print', () => ({
  printToFileAsync: jest.fn(),
}));

jest.mock('expo-sharing', () => ({
  isAvailableAsync: jest.fn(),
  shareAsync: jest.fn(),
}));

jest.mock('expo-file-system', () => ({
  Paths: {
    document: '/tmp/documents/',
  },
  writeAsStringAsync: jest.fn(),
}));

import quizResultExportUtils, { QuizResultExportUtils } from '../quizResultExportUtils';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import * as FileSystem from 'expo-file-system';

// Get mock functions
const mockPrintToFileAsync = Print.printToFileAsync as jest.MockedFunction<typeof Print.printToFileAsync>;
const mockIsAvailableAsync = Sharing.isAvailableAsync as jest.MockedFunction<typeof Sharing.isAvailableAsync>;
const mockShareAsync = Sharing.shareAsync as jest.MockedFunction<typeof Sharing.shareAsync>;
const mockWriteAsStringAsync = FileSystem.writeAsStringAsync as jest.MockedFunction<typeof FileSystem.writeAsStringAsync>;

describe('QuizResultExportUtils', () => {
  let utils: QuizResultExportUtils;

  beforeEach(() => {
    utils = new QuizResultExportUtils();
    jest.clearAllMocks();
  });

  afterEach(() => {
    jest.resetAllMocks();
  });

  describe('prepareExportData', () => {
    test('should prepare basic export data correctly', () => {
      const input = {
        id: 'quiz-123',
        quizTitle: 'Test Quiz',
        courseName: 'Test Course',
        score: 8,
        totalQuestions: 10,
        accuracy: 80,
        percentage: 80,
        completedAt: '2024-06-25T10:00:00Z',
      };

      const result = utils.prepareExportData(input);

      expect(result).toMatchObject({
        quizId: 'quiz-123',
        quizTitle: 'Test Quiz',
        courseName: 'Test Course',
        courseId: '',
        score: 8,
        totalQuestions: 10,
        accuracy: 80,
        percentage: 80,
        completedAt: '2024-06-25T10:00:00Z',
        completedAtFormatted: expect.any(String),
        statistics: undefined,
        questions: undefined,
      });
    });

    test('should handle missing optional fields', () => {
      const input = {
        id: 'quiz-456',
        score: 5,
        totalQuestions: 10,
      };

      const result = utils.prepareExportData(input);

      expect(result.quizId).toBe('quiz-456');
      expect(result.quizTitle).toBe('Quiz');
      expect(result.courseName).toBe('Unknown Course');
      expect(result.courseId).toBe('');
      expect(result.score).toBe(5);
      expect(result.totalQuestions).toBe(10);
    });
  });

  describe('exportToJSON', () => {
    test('should successfully export quiz results to JSON', async () => {
      const mockJsonPath = '/path/to/quiz-results.json';
      mockWriteAsStringAsync.mockResolvedValue(undefined);
      mockIsAvailableAsync.mockResolvedValue(true);
      mockShareAsync.mockResolvedValue(undefined);

      const data = {
        quizId: 'quiz-json',
        quizTitle: 'JSON Quiz',
        courseName: 'JSON Course',
        courseId: 'course-json',
        quizType: 'topic' as const,
        score: 8,
        totalQuestions: 10,
        accuracy: 80,
        percentage: 80,
        completedAt: '2024-06-25T10:00:00Z',
        completedAtFormatted: 'June 25, 2024',
        userName: 'Test User',
        userEmail: 'test@example.com',
      };

      const result = await utils.exportToJSON(data);

      expect(mockWriteAsStringAsync).toHaveBeenCalled();
      expect(mockIsAvailableAsync).toHaveBeenCalled();
      expect(mockShareAsync).toHaveBeenCalledWith(
        expect.stringContaining('.json'),
        expect.objectContaining({
          mimeType: 'application/json',
        })
      );
      expect(result.success).toBe(true);
      expect(result.method).toBe('json');
      expect(result.uri).toBeDefined();
    });

    test('should generate valid JSON content', () => {
      const data = {
        quizId: 'quiz-json-content',
        quizTitle: 'JSON Content Quiz',
        courseName: 'JSON Content Course',
        quizType: 'topic' as const,
        score: 7,
        totalQuestions: 10,
        accuracy: 70,
        percentage: 70,
        completedAt: '2024-06-25T10:00:00Z',
        userName: 'JSON User',
        questions: [
          {
            id: 'q1',
            questionNumber: 1,
            question: 'Test question',
            userAnswer: 'A',
            correctAnswer: 'A',
            isCorrect: true,
          },
        ],
      };

      const jsonContent = (utils as any).generateJSONContent(data, {});
      const parsedJson = JSON.parse(jsonContent);

      expect(parsedJson).toHaveProperty('version', '1.0');
      expect(parsedJson).toHaveProperty('quiz');
      expect(parsedJson.quiz).toHaveProperty('id', 'quiz-json-content');
      expect(parsedJson.quiz).toHaveProperty('title', 'JSON Content Quiz');
      expect(parsedJson).toHaveProperty('results');
      expect(parsedJson.results).toHaveProperty('score', 7);
      expect(parsedJson.results).toHaveProperty('percentage', 70);
      expect(parsedJson).toHaveProperty('questions');
      expect(parsedJson.questions).toHaveLength(1);
      expect(parsedJson.questions[0]).toHaveProperty('question', 'Test question');
    });

    test('should handle JSON export errors gracefully', async () => {
      const error = new Error('JSON write failed');
      mockWriteAsStringAsync.mockRejectedValue(error);

      const data = {
        quizId: 'json-error',
        quizTitle: 'Error JSON',
        courseName: 'Error Course',
        courseId: 'course-error',
        quizType: 'topic' as const,
        score: 8,
        totalQuestions: 10,
        accuracy: 80,
        percentage: 80,
        completedAt: '2024-06-25T10:00:00Z',
      };

      const result = await utils.exportToJSON(data);

      expect(result.success).toBe(false);
      expect(result.error).toBe('JSON write failed');
      expect(result.method).toBe('json');
    });
  });

  describe('exportToPDF', () => {
    test('should successfully export quiz results to PDF', async () => {
      const mockUri = 'file:///path/to/quiz-results.pdf';
      mockPrintToFileAsync.mockResolvedValue({ uri: mockUri, numberOfPages: 1 });
      mockIsAvailableAsync.mockResolvedValue(true);
      mockShareAsync.mockResolvedValue(undefined);

      const data = {
        quizId: 'quiz-pdf',
        quizTitle: 'PDF Quiz',
        courseName: 'PDF Course',
        courseId: 'course-pdf',
        quizType: 'topic' as const,
        score: 8,
        totalQuestions: 10,
        accuracy: 80,
        percentage: 80,
        completedAt: '2024-06-25T10:00:00Z',
      };

      const result = await utils.exportToPDF(data);

      expect(mockPrintToFileAsync).toHaveBeenCalledWith(
        expect.objectContaining({
          html: expect.stringContaining('Quiz Results Report'),
        })
      );
      expect(mockIsAvailableAsync).toHaveBeenCalled();
      expect(mockShareAsync).toHaveBeenCalledWith(mockUri, expect.any(Object));
      expect(result).toEqual({
        success: true,
        uri: mockUri,
        method: 'pdf',
      });
    });

    test('should handle export errors gracefully', async () => {
      const error = new Error('Print failed');
      mockPrintToFileAsync.mockRejectedValue(error);

      const data = {
        quizId: 'quiz-error',
        quizTitle: 'Error Quiz',
        courseName: 'Error Course',
        courseId: 'course-error',
        quizType: 'topic' as const,
        score: 8,
        totalQuestions: 10,
        accuracy: 80,
        percentage: 80,
        completedAt: '2024-06-25T10:00:00Z',
      };

      const result = await utils.exportToPDF(data);

      expect(result).toEqual({
        success: false,
        error: 'Print failed',
        method: 'pdf',
      });
    });
  });

  describe('exportToCSV', () => {
    test('should successfully export quiz results to CSV', async () => {
      mockWriteAsStringAsync.mockResolvedValue(undefined);
      mockIsAvailableAsync.mockResolvedValue(true);
      mockShareAsync.mockResolvedValue(undefined);

      const data = {
        quizId: 'quiz-csv',
        quizTitle: 'CSV Quiz',
        courseName: 'CSV Course',
        courseId: 'course-csv',
        quizType: 'topic' as const,
        score: 8,
        totalQuestions: 10,
        accuracy: 80,
        percentage: 80,
        completedAt: '2024-06-25T10:00:00Z',
        completedAtFormatted: 'June 25, 2024',
        userName: 'Test User',
        userEmail: 'test@example.com',
        timeSpent: 300,
        timeSpentFormatted: '5m 0s',
      };

      const result = await utils.exportToCSV(data);

      expect(mockWriteAsStringAsync).toHaveBeenCalled();
      expect(mockIsAvailableAsync).toHaveBeenCalled();
      expect(mockShareAsync).toHaveBeenCalled();
      expect(result.success).toBe(true);
      expect(result.method).toBe('csv');
      expect(result.uri).toBeDefined();
    });

    test('should handle CSV export errors gracefully', async () => {
      const error = new Error('File write failed');
      mockWriteAsStringAsync.mockRejectedValue(error);

      const data = {
        quizId: 'csv-error',
        quizTitle: 'Error CSV',
        courseName: 'Error Course',
        courseId: 'course-error',
        quizType: 'topic' as const,
        score: 8,
        totalQuestions: 10,
        accuracy: 80,
        percentage: 80,
        completedAt: '2024-06-25T10:00:00Z',
      };

      const result = await utils.exportToCSV(data);

      expect(result.success).toBe(false);
      expect(result.error).toBe('File write failed');
      expect(result.method).toBe('csv');
    });
  });

  describe('exportCertificate', () => {
    test('should successfully export certificate to PDF', async () => {
      const mockUri = 'file:///path/to/certificate.pdf';
      mockPrintToFileAsync.mockResolvedValue({ uri: mockUri, numberOfPages: 1 });
      mockIsAvailableAsync.mockResolvedValue(true);
      mockShareAsync.mockResolvedValue(undefined);

      const data = {
        userName: 'Test Student',
        courseName: 'Test Course',
        quizTitle: 'Test Quiz',
        score: 9,
        totalQuestions: 10,
        percentage: 90,
        completedAt: '2024-06-25T10:00:00Z',
        certificateId: 'CERT-TEST',
      };

      const result = await utils.exportCertificate(data);

      expect(mockPrintToFileAsync).toHaveBeenCalledWith(
        expect.objectContaining({
          html: expect.stringContaining('CERTIFICATE OF COMPLETION'),
        })
      );
      expect(mockIsAvailableAsync).toHaveBeenCalled();
      expect(mockShareAsync).toHaveBeenCalledWith(mockUri, expect.any(Object));
      expect(result).toEqual({
        success: true,
        uri: mockUri,
        method: 'certificate',
      });
    });

    test('should handle certificate export errors', async () => {
      const error = new Error('Certificate generation failed');
      mockPrintToFileAsync.mockRejectedValue(error);

      const data = {
        userName: 'Test Student',
        courseName: 'Test Course',
        quizTitle: 'Test Quiz',
        score: 9,
        totalQuestions: 10,
        percentage: 90,
        completedAt: '2024-06-25T10:00:00Z',
        certificateId: 'CERT-TEST',
      };

      const result = await utils.exportCertificate(data);

      expect(result).toEqual({
        success: false,
        error: 'Certificate generation failed',
        method: 'certificate',
      });
    });
  });

  describe('singleton export', () => {
    test('should export singleton instance', () => {
      const { quizResultExportUtils: exportedUtils } = require('../quizResultExportUtils');
      expect(exportedUtils).toBeInstanceOf(QuizResultExportUtils);
    });
  });
});
