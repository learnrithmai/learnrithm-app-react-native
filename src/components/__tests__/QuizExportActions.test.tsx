/**
 * Tests for QuizExportActions Component
 */

import { describe, test, expect, jest, beforeEach, afterEach } from '@jest/globals';
import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import { QuizExportActions } from '../QuizExportActions';
import { quizResultExportUtils } from '@/utils/export/quizResultExportUtils';

// Mock dependencies
jest.mock('@/utils/export/quizResultExportUtils', () => ({
  quizResultExportUtils: {
    exportToPDF: jest.fn(),
    exportToCSV: jest.fn(),
    exportCertificate: jest.fn(),
    prepareCertificateData: jest.fn(),
  },
}));

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(),
  notificationAsync: jest.fn(),
}));

describe('QuizExportActions', () => {
  const mockQuizData = {
    quizId: 'test-quiz-123',
    quizTitle: 'Test Quiz',
    courseName: 'Test Course',
    courseId: 'course-123',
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
    questions: [
      {
        id: 'q1',
        questionNumber: 1,
        question: 'Test question 1',
        userAnswer: 'A',
        correctAnswer: 'A',
        isCorrect: true,
      },
    ],
    statistics: {
      totalQuestions: 10,
      correctAnswers: 8,
      incorrectAnswers: 2,
      averageTimePerQuestion: 30,
    },
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  afterEach(() => {
    jest.resetAllMocks();
  });

  describe('rendering', () => {
    test('should render export button correctly', () => {
      const { getByText, getByTestId } = render(<QuizExportActions quizData={mockQuizData} />);

      expect(getByText('Export')).toBeTruthy();
    });

    test('should show export modal when button is pressed', async () => {
      const { getByText, getByTestId } = render(<QuizExportActions quizData={mockQuizData} />);

      const exportButton = getByText('Export');
      fireEvent.press(exportButton);

      await waitFor(() => {
        expect(getByText('Export Results')).toBeTruthy();
        expect(getByText('Export as PDF')).toBeTruthy();
        expect(getByText('Export as CSV')).toBeTruthy();
        expect(getByText('Download Certificate')).toBeTruthy();
      });
    });

    test('should disable export button when disabled prop is true', () => {
      const { getByTestId } = render(<QuizExportActions quizData={mockQuizData} disabled={true} />);

      const exportButton = getByText('Export');
      expect(exportButton.props.style).toContainEqual({
        opacity: 0.6,
      });
    });

    test('should render export options with correct descriptions', async () => {
      const { getByText, getByTestId } = render(<QuizExportActions quizData={mockQuizData} />);

      const exportButton = getByText('Export');
      fireEvent.press(exportButton);

      await waitFor(() => {
        expect(getByText('Generate a comprehensive PDF report with detailed analysis')).toBeTruthy();
        expect(getByText('Download results as CSV for data analysis')).toBeTruthy();
        expect(getByText('Generate a certificate of completion')).toBeTruthy();
      });
    });
  });

  describe('PDF export', () => {
    test('should call exportToPDF with correct parameters', async () => {
      (quizResultExportUtils.exportToPDF as jest.Mock).mockResolvedValue({
        success: true,
        uri: 'file:///path/to/results.pdf',
        method: 'pdf',
      });

      const onExportStart = jest.fn();
      const onExportComplete = jest.fn();
      const { getByText } = render(
        <QuizExportActions
          quizData={mockQuizData}
          onExportStart={onExportStart}
          onExportComplete={onExportComplete}
        />
      );

      // Open export modal
      const exportButton = getByText('Export');
      fireEvent.press(exportButton);

      await waitFor(() => {
        const pdfOption = getByText('Export as PDF');
        fireEvent.press(pdfOption);
      });

      await waitFor(() => {
        expect(quizResultExportUtils.exportToPDF).toHaveBeenCalledWith(
          mockQuizData,
          expect.objectContaining({
            includeQuestions: true,
            includeStatistics: true,
            includeTimestamp: true,
            includeUserInfo: true,
          })
        );
      });
    });

    test('should handle successful PDF export', async () => {
      (quizResultExportUtils.exportToPDF as jest.Mock).mockResolvedValue({
        success: true,
        uri: 'file:///path/to/results.pdf',
        method: 'pdf',
      });

      const onExportStart = jest.fn();
      const onExportComplete = jest.fn();
      const { getByText, getByTestId } = render(
        <QuizExportActions
          quizData={mockQuizData}
          onExportStart={onExportStart}
          onExportComplete={onExportComplete}
        />
      );

      const exportButton = getByText('Export');
      fireEvent.press(exportButton);

      await waitFor(() => {
        const pdfOption = getByText('Export as PDF');
        fireEvent.press(pdfOption);
      });

      await waitFor(() => {
        expect(onExportStart).toHaveBeenCalledWith('pdf');
        expect(onExportComplete).toHaveBeenCalledWith(
          expect.objectContaining({
            success: true,
            method: 'pdf',
          })
        );
      }, { timeout: 3000 });
    });

    test('should handle PDF export errors', async () => {
      const mockError = new Error('PDF generation failed');
      (quizResultExportUtils.exportToPDF as jest.Mock).mockRejectedValue(mockError);

      const onExportError = jest.fn();
      const { getByText, queryByText } = render(
        <QuizExportActions
          quizData={mockQuizData}
          onExportError={onExportError}
        />
      );

      const exportButton = getByText('Export');
      fireEvent.press(exportButton);

      await waitFor(() => {
        const pdfOption = getByText('Export as PDF');
        fireEvent.press(pdfOption);
      });

      await waitFor(() => {
        expect(onExportError).toHaveBeenCalledWith('PDF generation failed');
      }, { timeout: 3000 });
    });
  });

  describe('CSV export', () => {
    test('should call exportToCSV with correct parameters', async () => {
      (quizResultExportUtils.exportToCSV as jest.Mock).mockResolvedValue({
        success: true,
        uri: 'file:///path/to/results.csv',
        method: 'csv',
      });

      const onExportStart = jest.fn();
      const onExportComplete = jest.fn();
      const { getByText } = render(
        <QuizExportActions
          quizData={mockQuizData}
          onExportStart={onExportStart}
          onExportComplete={onExportComplete}
        />
      );

      const exportButton = getByText('Export');
      fireEvent.press(exportButton);

      await waitFor(() => {
        const csvOption = getByText('Export as CSV');
        fireEvent.press(csvOption);
      });

      await waitFor(() => {
        expect(quizResultExportUtils.exportToCSV).toHaveBeenCalledWith(
          mockQuizData,
          expect.objectContaining({
            includeQuestions: true,
            includeStatistics: true,
          })
        );
      });
    });

    test('should handle successful CSV export', async () => {
      (quizResultExportUtils.exportToCSV as jest.Mock).mockResolvedValue({
        success: true,
        uri: 'file:///path/to/results.csv',
        method: 'csv',
      });

      const onExportComplete = jest.fn();
      const { getByText } = render(
        <QuizExportActions
          quizData={mockQuizData}
          onExportComplete={onExportComplete}
        />
      );

      const exportButton = getByText('Export');
      fireEvent.press(exportButton);

      await waitFor(() => {
        const csvOption = getByText('Export as CSV');
        fireEvent.press(csvOption);
      });

      await waitFor(() => {
        expect(onExportComplete).toHaveBeenCalledWith(
          expect.objectContaining({
            success: true,
            method: 'csv',
          })
        );
      }, { timeout: 3000 });
    });
  });

  describe('Certificate export', () => {
    test('should prepare certificate data and export', async () => {
      const mockCertificateData = {
        userName: 'Test User',
        courseName: 'Test Course',
        quizTitle: 'Test Quiz',
        score: 8,
        totalQuestions: 10,
        percentage: 80,
        completedAt: '2024-06-25T10:00:00Z',
        certificateId: 'CERT-TEST-123456-ABCDEF',
      };

      (quizResultExportUtils.prepareCertificateData as jest.Mock).mockReturnValue(mockCertificateData);
      (quizResultExportUtils.exportCertificate as jest.Mock).mockResolvedValue({
        success: true,
        uri: 'file:///path/to/certificate.pdf',
        method: 'certificate',
      });

      const onExportComplete = jest.fn();
      const { getByText } = render(
        <QuizExportActions
          quizData={mockQuizData}
          onExportComplete={onExportComplete}
        />
      );

      const exportButton = getByText('Export');
      fireEvent.press(exportButton);

      await waitFor(() => {
        const certificateOption = getByText('Download Certificate');
        fireEvent.press(certificateOption);
      });

      await waitFor(() => {
        expect(quizResultExportUtils.prepareCertificateData).toHaveBeenCalledWith(mockQuizData);
        expect(quizResultExportUtils.exportCertificate).toHaveBeenCalledWith(mockCertificateData);
      });
    });

    test('should handle certificate export errors', async () => {
      const mockError = new Error('Certificate generation failed');
      (quizResultExportUtils.prepareCertificateData as jest.Mock).mockReturnValue({
        userName: 'Test User',
        courseName: 'Test Course',
        quizTitle: 'Test Quiz',
        score: 8,
        totalQuestions: 10,
        percentage: 80,
        completedAt: '2024-06-25T10:00:00Z',
        certificateId: 'CERT-TEST',
      });
      (quizResultExportUtils.exportCertificate as jest.Mock).mockRejectedValue(mockError);

      const onExportError = jest.fn();
      const { getByText } = render(
        <QuizExportActions
          quizData={mockQuizData}
          onExportError={onExportError}
        />
      );

      const exportButton = getByText('Export');
      fireEvent.press(exportButton);

      await waitFor(() => {
        const certificateOption = getByText('Download Certificate');
        fireEvent.press(certificateOption);
      });

      await waitFor(() => {
        expect(onExportError).toHaveBeenCalledWith('Certificate generation failed');
      }, { timeout: 3000 });
    });
  });

  describe('progress modal', () => {
    test('should show progress modal during export', async () => {
      (quizResultExportUtils.exportToPDF as jest.Mock).mockImplementation(
        () => new Promise(resolve => setTimeout(() => resolve({
          success: true,
          uri: 'file:///path/to/results.pdf',
          method: 'pdf',
        }), 1000))
      );

      const { getByText, getByTestId } = render(<QuizExportActions quizData={mockQuizData} />);

      const exportButton = getByText('Export');
      fireEvent.press(exportButton);

      await waitFor(() => {
        const pdfOption = getByText('Export as PDF');
        fireEvent.press(pdfOption);
      });

      await waitFor(() => {
        expect(getByText('Preparing Export...')).toBeTruthy();
      });
    });

    test('should update progress during export', async () => {
      (quizResultExportUtils.exportToCSV as jest.Mock).mockImplementation(
        () => new Promise(resolve => setTimeout(() => resolve({
          success: true,
          uri: 'file:///path/to/results.csv',
          method: 'csv',
        }), 1500))
      );

      const { getByText } = render(<QuizExportActions quizData={mockQuizData} />);

      const exportButton = getByText('Export');
      fireEvent.press(exportButton);

      await waitFor(() => {
        const csvOption = getByText('Export as CSV');
        fireEvent.press(csvOption);
      });

      await waitFor(() => {
        expect(getByText('Generating CSV data...')).toBeTruthy();
      }, { timeout: 1000 });

      await waitFor(() => {
        expect(getByText('Saving CSV file...')).toBeTruthy();
      }, { timeout: 1200 });
    });
  });

  describe('modal interactions', () => {
    test('should close modal when close button is pressed', async () => {
      const { getByText, getByTestId, queryByText } = render(<QuizExportActions quizData={mockQuizData} />);

      const exportButton = getByText('Export');
      fireEvent.press(exportButton);

      await waitFor(() => {
        expect(getByText('Export Results')).toBeTruthy();
      });

      // Press close button (we need to find it - it's the close icon)
      const closeButton = getByTestId('close-button'); // Assuming we add testID
      fireEvent.press(closeButton);

      await waitFor(() => {
        expect(queryByText('Export Results')).toBeNull();
      });
    });

    test('should close modal on successful export', async () => {
      (quizResultExportUtils.exportToPDF as jest.Mock).mockResolvedValue({
        success: true,
        uri: 'file:///path/to/results.pdf',
        method: 'pdf',
      });

      const { getByText, queryByText } = render(<QuizExportActions quizData={mockQuizData} />);

      const exportButton = getByText('Export');
      fireEvent.press(exportButton);

      await waitFor(() => {
        const pdfOption = getByText('Export as PDF');
        fireEvent.press(pdfOption);
      });

      await waitFor(() => {
        expect(queryByText('Export Results')).toBeNull();
      }, { timeout: 3000 });
    });
  });
});