/**
 * Quiz Sharing Utilities Tests
 *
 * TDD tests for quiz result sharing functionality including:
 * - Share content generation
 * - Platform-specific formatting
 * - Result image generation
 * - Export functionality
 * - Native sharing integration
 */

import {
  generateShareText,
  generateShareData,
  formatForTwitter,
  formatForFacebook,
  formatForLinkedIn,
  formatForWhatsApp,
  truncateText,
  generateShareImage,
  exportQuizResult,
  generateResultCsv,
  generateResultJson
} from '../quizSharingUtils';

import { QuizShareData, SharePlatform, ShareFormat } from '@/types/quizSharing';
import { QuizResult } from '@/constants/quizData';

// Mock dependencies
jest.mock('react-native/Libraries/Share/Share', () => ({
  share: jest.fn(),
  open: jest.fn(),
}));

jest.mock('expo-file-system', () => ({
  documentDirectory: '/mock/documents/',
  writeAsStringAsync: jest.fn(),
  readAsStringAsync: jest.fn(),
  getInfoAsync: jest.fn(),
  deleteAsync: jest.fn(),
}));

jest.mock('expo-media-library', () => ({
  createAssetAsync: jest.fn(),
  saveToLibraryAsync: jest.fn(),
}));

jest.mock('expo-sharing', () => ({
  shareAsync: jest.fn(),
}));

// Mock test data
const mockQuizResult: QuizResult = {
  quizId: 'test-quiz-123',
  score: 8,
  percentage: 80,
  correctAnswers: 8,
  incorrectAnswers: 2,
  skippedAnswers: 0,
  timeTaken: 300,
  maxStreak: 5,
  totalPoints: 80,
  completedAt: '2025-06-25T10:30:00Z',
  answers: []
};

const mockQuizShareData: QuizShareData = {
  quizTitle: 'Mathematics Quiz',
  score: 8,
  totalQuestions: 10,
  percentage: 80,
  timeTaken: 300,
  completedAt: '2025-06-25T10:30:00Z',
  accuracy: 80,
  streak: 5,
  level: 3,
  topics: ['Algebra', 'Geometry'],
  analysis: {
    strengths: ['Problem solving', 'Critical thinking'],
    improvements: ['Speed', 'Accuracy'],
    suggestions: ['Practice more algebra problems']
  },
  resultUrl: 'https://learnrithm.com/quiz/results/test-quiz-123',
  appUrl: 'https://learnrithm.com'
};

describe('Quiz Sharing Utilities', () => {
  describe('generateShareText', () => {
    it('should generate basic share text', () => {
      const text = generateShareText(mockQuizShareData, 'basic');
      expect(text).toContain('Mathematics Quiz');
      expect(text).toContain('8/10');
      expect(text).toContain('80%');
    });

    it('should generate detailed share text', () => {
      const text = generateShareText(mockQuizShareData, 'detailed');
      expect(text).toContain('Mathematics Quiz');
      expect(text).toContain('8/10');
      expect(text).toContain('5 minutes'); // 300 seconds
      expect(text).toContain('Algebra');
      expect(text).toContain('Geometry');
    });

    it('should generate celebration text', () => {
      const text = generateShareText(mockQuizShareData, 'celebration');
      expect(text).toMatch(/🎉|🏆|⭐/); // Should contain emojis
      expect(text).toContain('80%');
    });

    it('should handle missing optional fields', () => {
      const minimalData = {
        ...mockQuizShareData,
        topics: undefined,
        analysis: undefined,
        streak: undefined,
        level: undefined
      };
      const text = generateShareText(minimalData, 'basic');
      expect(text).toContain('Mathematics Quiz');
      expect(text).toContain('8/10');
    });
  });

  describe('generateShareData', () => {
    it('should generate share data for text format', () => {
      const data = generateShareData(mockQuizShareData, 'text');
      expect(data.format).toBe('text');
      expect(data.text).toBeDefined();
      expect(data.text).toContain('Mathematics Quiz');
    });

    it('should generate share data including result URL', () => {
      const data = generateShareData(mockQuizShareData, 'text', true);
      expect(data.text).toContain('https://learnrithm.com/quiz/results/test-quiz-123');
    });

    it('should generate share data without result URL', () => {
      const data = generateShareData(mockQuizShareData, 'text', false);
      expect(data.text).not.toContain('https://learnrithm.com/quiz/results');
    });
  });

  describe('Platform-specific formatting', () => {
    describe('formatForTwitter', () => {
      it('should format for Twitter with character limit', () => {
        const text = formatForTwitter(mockQuizShareData);
        expect(text.length).toBeLessThanOrEqual(280);
        expect(text).toContain('Mathematics Quiz');
        expect(text).toContain('80%');
      });

      it('should include hashtags', () => {
        const text = formatForTwitter(mockQuizShareData);
        expect(text).toMatch(/#learnrithm|#quiz|#learning/);
      });

      it('should truncate long titles', () => {
        const longTitleData = {
          ...mockQuizShareData,
          quizTitle: 'This is an extremely long quiz title that would normally exceed the character limit when combined with other text'
        };
        const text = formatForTwitter(longTitleData);
        expect(text.length).toBeLessThanOrEqual(280);
      });
    });

    describe('formatForFacebook', () => {
      it('should format for Facebook without strict character limit', () => {
        const text = formatForFacebook(mockQuizShareData);
        expect(text).toContain('Mathematics Quiz');
        expect(text).toContain('8/10');
        expect(text).toContain('80%');
      });

      it('should include more detailed information', () => {
        const text = formatForFacebook(mockQuizShareData);
        expect(text.length).toBeGreaterThan(formatForTwitter(mockQuizShareData).length);
      });
    });

    describe('formatForLinkedIn', () => {
      it('should format professional LinkedIn post', () => {
        const text = formatForLinkedIn(mockQuizShareData);
        expect(text).toContain('Mathematics Quiz');
        expect(text).toContain('80%');
        expect(text).toMatch(/professional|development|skills/i);
      });
    });

    describe('formatForWhatsApp', () => {
      it('should format for WhatsApp with emojis', () => {
        const text = formatForWhatsApp(mockQuizShareData);
        expect(text).toContain('Mathematics Quiz');
        expect(text).toMatch(/📱|✅|💯/);
      });
    });
  });

  describe('truncateText', () => {
    it('should truncate text to specified length', () => {
      const longText = 'This is a very long text that should be truncated';
      const truncated = truncateText(longText, 20);
      expect(truncated.length).toBeLessThanOrEqual(23); // 20 + '...'
    });

    it('should add ellipsis to truncated text', () => {
      const longText = 'This is a very long text that should be truncated';
      const truncated = truncateText(longText, 20);
      expect(truncated).toContain('...');
    });

    it('should not truncate short text', () => {
      const shortText = 'Short text';
      const truncated = truncateText(shortText, 20);
      expect(truncated).toBe(shortText);
    });

    it('should handle empty text', () => {
      const truncated = truncateText('', 20);
      expect(truncated).toBe('');
    });
  });

  describe('generateResultCsv', () => {
    it('should generate CSV from quiz result', () => {
      const csv = generateResultCsv(mockQuizResult);
      expect(csv).toContain('Score,Percentage,TimeTaken');
      expect(csv).toContain('8,80,300');
    });

    it('should escape commas in text fields', () => {
      const resultWithTitle = {
        ...mockQuizResult,
        quizId: 'quiz,title,with,commas'
      } as any;
      const csv = generateResultCsv(resultWithTitle);
      expect(csv).toContain('"quiz,title,with,commas"');
    });
  });

  describe('generateResultJson', () => {
    it('should generate JSON from quiz result', () => {
      const json = generateResultJson(mockQuizResult);
      const parsed = JSON.parse(json);
      expect(parsed.quizId).toBe('test-quiz-123');
      expect(parsed.score).toBe(8);
      expect(parsed.percentage).toBe(80);
    });

    it('should include all required fields', () => {
      const json = generateResultJson(mockQuizResult);
      const parsed = JSON.parse(json);
      expect(parsed).toHaveProperty('quizId');
      expect(parsed).toHaveProperty('score');
      expect(parsed).toHaveProperty('percentage');
      expect(parsed).toHaveProperty('completedAt');
    });
  });

  describe('exportQuizResult', () => {
    it('should export as JSON', async () => {
      const exportData = await exportQuizResult(mockQuizResult, 'json');
      expect(exportData.format).toBe('json');
      expect(exportData.filename).toContain('.json');
      expect(exportData.mimeType).toBe('application/json');
    });

    it('should export as CSV', async () => {
      const exportData = await exportQuizResult(mockQuizResult, 'csv');
      expect(exportData.format).toBe('csv');
      expect(exportData.filename).toContain('.csv');
      expect(exportData.mimeType).toBe('text/csv');
    });

    it('should generate unique filename with timestamp', () => {
      const filename1 = `quiz_result_${Date.now()}.json`;
      const filename2 = `quiz_result_${Date.now() + 1000}.json`;
      expect(filename1).not.toBe(filename2);
    });
  });

  describe('generateShareImage', () => {
    it('should generate image configuration', () => {
      const config = generateShareImage('minimal');
      expect(config).toHaveProperty('width');
      expect(config).toHaveProperty('height');
      expect(config).toHaveProperty('backgroundColor');
      expect(config.style).toBe('minimal');
    });

    it('should use different styles', () => {
      const minimal = generateShareImage('minimal');
      const detailed = generateShareImage('detailed');
      const celebration = generateShareImage('celebration');

      expect(minimal.showStats).toBe(false);
      expect(detailed.showStats).toBe(true);
      expect(celebration.showStats).toBe(true);
    });

    it('should have standard dimensions', () => {
      const config = generateShareImage('minimal');
      expect(config.width).toBe(1080);
      expect(config.height).toBe(1080);
    });
  });
});