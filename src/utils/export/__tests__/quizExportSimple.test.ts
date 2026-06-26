/**
 * Simple Export Tests
 *
 * Basic tests to verify export functionality works
 */

import { describe, test, expect, beforeEach } from '@jest/globals';
import quizResultExportUtils, { QuizResultExportUtils } from '../quizResultExportUtils';

describe('Quiz Export Simple Tests', () => {
  let utils: QuizResultExportUtils;

  beforeEach(() => {
    utils = new QuizResultExportUtils();
  });

  describe('prepareExportData', () => {
    test('should prepare basic export data', () => {
      const input = {
        id: 'test-quiz',
        quizTitle: 'Test Quiz',
        courseName: 'Test Course',
        score: 8,
        totalQuestions: 10,
        accuracy: 80,
        percentage: 80,
        completedAt: '2024-06-25T10:00:00Z',
      };

      const result = utils.prepareExportData(input);

      expect(result).toBeDefined();
      expect(result.quizId).toBe('test-quiz');
      expect(result.quizTitle).toBe('Test Quiz');
      expect(result.courseName).toBe('Test Course');
      expect(result.score).toBe(8);
      expect(result.totalQuestions).toBe(10);
      expect(result.percentage).toBe(80);
    });

    test('should handle missing fields', () => {
      const input = {
        id: 'minimal-quiz',
        score: 5,
        totalQuestions: 10,
      };

      const result = utils.prepareExportData(input);

      expect(result.quizId).toBe('minimal-quiz');
      expect(result.quizTitle).toBe('Quiz');
      expect(result.courseName).toBe('Unknown Course');
      expect(result.score).toBe(5);
      expect(result.totalQuestions).toBe(10);
    });
  });

  describe('prepareCertificateData', () => {
    test('should prepare certificate data', () => {
      const input = {
        id: 'cert-quiz',
        quizTitle: 'Certificate Quiz',
        courseName: 'Certificate Course',
        userName: 'Test User',
        score: 9,
        totalQuestions: 10,
        percentage: 90,
        completedAt: '2024-06-25T10:00:00Z',
      };

      const result = utils.prepareCertificateData(input);

      expect(result).toBeDefined();
      expect(result.userName).toBe('Test User');
      expect(result.courseName).toBe('Certificate Course');
      expect(result.quizTitle).toBe('Certificate Quiz');
      expect(result.score).toBe(9);
      expect(result.totalQuestions).toBe(10);
      expect(result.percentage).toBe(90);
      expect(result.certificateId).toBeDefined();
      expect(result.certificateId).toMatch(/^CERT-[A-Z0-9]{8}-\d+-[A-Z0-9]{6}$/);
    });
  });

  describe('generateEmailContent', () => {
    test('should generate email subject and body', () => {
      const data = {
        quizId: 'email-quiz',
        quizTitle: 'Email Quiz',
        courseName: 'Email Course',
        courseId: 'course-123',
        quizType: 'topic' as const,
        score: 7,
        totalQuestions: 10,
        accuracy: 70,
        percentage: 70,
        completedAt: '2024-06-25T10:00:00Z',
      };

      const result = utils.generateEmailContent(data);

      expect(result).toBeDefined();
      expect(result.subject).toBe('Quiz Results: Email Course - Email Quiz');
      expect(result.body).toContain('Email Course');
      expect(result.body).toContain('Email Quiz');
      expect(result.body).toContain('7/10');
      expect(result.body).toContain('70.0%');
    });
  });

  describe('HTML content generation', () => {
    test('should generate basic HTML content', () => {
      const data = {
        quizId: 'html-quiz',
        quizTitle: 'HTML Quiz',
        courseName: 'HTML Course',
        quizType: 'topic' as const,
        score: 8,
        totalQuestions: 10,
        accuracy: 80,
        percentage: 80,
        completedAt: '2024-06-25T10:00:00Z',
        completedAtFormatted: 'June 25, 2024',
      };

      const html = (utils as any).generateHTMLContent(data, {});

      expect(html).toBeDefined();
      expect(html).toContain('<!DOCTYPE html>');
      expect(html).toContain('Quiz Results Report');
      expect(html).toContain('HTML Course');
      expect(html).toContain('HTML Quiz');
      expect(html).toContain('80.0%');
      expect(html).toContain('8 out of 10');
    });
  });

  describe('CSV content generation', () => {
    test('should generate CSV content', () => {
      const data = {
        quizId: 'csv-quiz',
        quizTitle: 'CSV Quiz',
        courseName: 'CSV Course',
        quizType: 'topic' as const,
        score: 7,
        totalQuestions: 10,
        accuracy: 70,
        percentage: 70,
        completedAt: '2024-06-25T10:00:00Z',
      };

      const csv = (utils as any).generateCSVContent(data, {});

      expect(csv).toBeDefined();
      expect(csv).toContain('Quiz Results Summary');
      expect(csv).toContain('csv-quiz');
      expect(csv).toContain('CSV Quiz');
      expect(csv).toContain('CSV Course');
      expect(csv).toContain('7');
      expect(csv).toContain('10');
      expect(csv).toContain('70');
    });
  });

  describe('Certificate HTML generation', () => {
    test('should generate certificate HTML', () => {
      const data = {
        userName: 'Test Student',
        courseName: 'Test Course',
        quizTitle: 'Test Quiz',
        score: 9,
        totalQuestions: 10,
        percentage: 90,
        completedAt: '2024-06-25T10:00:00Z',
        certificateId: 'CERT-TEST123-1234567890-ABCDEF',
      };

      const html = (utils as any).generateCertificateHTML(data);

      expect(html).toBeDefined();
      expect(html).toContain('CERTIFICATE OF COMPLETION');
      expect(html).toContain('Test Student');
      expect(html).toContain('Test Course');
      expect(html).toContain('Test Quiz');
      expect(html).toContain('90.0%');
      expect(html).toContain('9 out of 10');
      expect(html).toContain('CERT-TEST123-1234567890-ABCDEF');
    });
  });

  describe('Error handling and edge cases', () => {
    test('should escape HTML in user input', () => {
      const data = {
        quizId: 'xss-quiz',
        quizTitle: '<script>alert("xss")</script>',
        courseName: 'Course & Company',
        quizType: 'topic' as const,
        score: 5,
        totalQuestions: 10,
        accuracy: 50,
        percentage: 50,
        completedAt: '2024-06-25T10:00:00Z',
      };

      const html = (utils as any).generateHTMLContent(data, {});

      expect(html).not.toContain('<script>alert');
      expect(html).toContain('&lt;script&gt;');
      expect(html).toContain('Course &amp; Company');
    });

    test('should escape CSV special characters', () => {
      const data = {
        quizId: 'csv-escape',
        quizTitle: 'Quiz with "quotes" and, commas',
        courseName: 'Course with "special" chars',
        quizType: 'topic' as const,
        score: 5,
        totalQuestions: 10,
        accuracy: 50,
        percentage: 50,
        completedAt: '2024-06-25T10:00:00Z',
      };

      const csv = (utils as any).generateCSVContent(data, {});

      expect(csv).toContain('"Quiz with ""quotes"" and, commas"');
      expect(csv).toContain('"Course with ""special"" chars"');
    });

    test('should format time correctly', () => {
      const time = (utils as any).formatTime(125); // 2m 5s
      expect(time).toBe('2m 5s');

      const time2 = (utils as any).formatTime(45); // 45s
      expect(time2).toBe('45s');
    });

    test('should format date correctly', () => {
      const date = (utils as any).formatDate('2024-06-25T10:00:00Z');
      expect(date).toBeDefined();
      expect(date).toContain('2024');
      expect(date).toContain('June');
    });
  });

  describe('Singleton export', () => {
    test('should export singleton instance', () => {
      const { quizResultExportUtils: exportedUtils } = require('../quizResultExportUtils');
      expect(exportedUtils).toBeInstanceOf(QuizResultExportUtils);
    });
  });
});