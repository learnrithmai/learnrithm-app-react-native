/**
 * Bookmark Export Utilities Tests
 *
 * Tests for bookmark export functionality including format conversion,
 * file handling, and data validation.
 */

import {
  exportBookmarks,
  importBookmarks,
  generateExportPreview,
  cleanupOldExports,
  shareExportFile,
  deleteExportFile,
} from '../bookmarkExport';
import {
  QuizQuestionBookmark,
  BookmarkCollection,
} from '@/types/quizBookmarks';
import {
  BookmarkExportOptions,
  BookmarkExportFormat,
} from '@/types/bookmarkExport';
import * as FileSystem from 'expo-file-system';

// Mock dependencies
jest.mock('expo-file-system', () => ({
  documentDirectory: '/mock/documents/',
  readAsStringAsync: jest.fn(),
  writeAsStringAsync: jest.fn(),
  getInfoAsync: jest.fn(),
  deleteAsync: jest.fn(),
  readDirectoryAsync: jest.fn(),
  EncodingType: {
    UTF8: 'utf8',
  },
}));

jest.mock('expo-print', () => ({
  printToFileAsync: jest.fn(),
}));

jest.mock('expo-sharing', () => ({
  isAvailableAsync: jest.fn().mockResolvedValue(true),
  shareAsync: jest.fn(),
}));

describe('BookmarkExport Utilities', () => {
  const mockBookmarks: QuizQuestionBookmark[] = [
    {
      id: '1',
      questionId: 'q1',
      quizId: 'quiz1',
      question: 'What is the capital of France?',
      options: ['London', 'Berlin', 'Paris', 'Madrid'],
      correctAnswer: 2,
      explanation: 'Paris is the capital of France',
      difficulty: 'easy',
      topic: 'Geography',
      subject: 'Social Studies',
      points: 10,
      bookmarkedAt: '2024-01-15T10:00:00Z',
      lastReviewedAt: '2024-01-16T10:00:00Z',
      reviewCount: 2,
      notes: 'Important to remember',
      tags: ['capitals', 'europe'],
    },
    {
      id: '2',
      questionId: 'q2',
      quizId: 'quiz1',
      question: 'What is 2 + 2?',
      options: ['3', '4', '5', '6'],
      correctAnswer: 1,
      explanation: '2 + 2 = 4',
      difficulty: 'easy',
      topic: 'Mathematics',
      subject: 'Math',
      points: 5,
      bookmarkedAt: '2024-01-15T11:00:00Z',
      lastReviewedAt: '2024-01-17T10:00:00Z',
      reviewCount: 1,
      notes: 'Basic arithmetic',
      tags: ['basic', 'arithmetic'],
    },
  ];

  const mockCollections: BookmarkCollection[] = [
    {
      id: 'c1',
      name: 'Geography Questions',
      description: 'Questions about geography',
      topic: 'Geography',
      subject: 'Social Studies',
      bookmarkIds: ['1'],
      createdAt: '2024-01-15T10:00:00Z',
      updatedAt: '2024-01-16T10:00:00Z',
      isPublic: false,
    },
  ];

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('exportBookmarks', () => {
    it('should export bookmarks to JSON format successfully', async () => {
      const options: BookmarkExportOptions = {
        format: 'json',
        includeCollections: true,
        includeNotes: true,
        includeTags: true,
      };

      (FileSystem.writeStringAsStringAsync as jest.Mock).mockResolvedValue(undefined);

      const result = await exportBookmarks(mockBookmarks, mockCollections, options);

      expect(result.success).toBe(true);
      expect(result.format).toBe('json');
      expect(result.bookmarkCount).toBe(2);
      expect(result.collectionCount).toBe(1);
      expect(result.fileName).toMatch(/bookmarks-.*\.json/);
      expect(FileSystem.writeStringAsStringAsync).toHaveBeenCalled();
    });

    it('should export bookmarks to CSV format successfully', async () => {
      const options: BookmarkExportOptions = {
        format: 'csv',
        includeCollections: false,
        includeNotes: true,
        includeTags: true,
      };

      (FileSystem.writeStringAsStringAsync as jest.Mock).mockResolvedValue(undefined);

      const result = await exportBookmarks(mockBookmarks, mockCollections, options);

      expect(result.success).toBe(true);
      expect(result.format).toBe('csv');
      expect(result.bookmarkCount).toBe(2);
      expect(result.fileName).toMatch(/bookmarks-.*\.csv/);
    });

    it('should export bookmarks to PDF format successfully', async () => {
      const options: BookmarkExportOptions = {
        format: 'pdf',
        includeCollections: false,
        includeNotes: true,
        includeTags: true,
      };

      const mockPrint = require('expo-print');
      mockPrint.printToFileAsync.mockResolvedValue({
        uri: '/mock/file.pdf',
      });

      (FileSystem.readAsStringAsync as jest.Mock).mockResolvedValue('mock pdf content');

      const result = await exportBookmarks(mockBookmarks, mockCollections, options);

      expect(result.success).toBe(true);
      expect(result.format).toBe('pdf');
      expect(result.fileName).toMatch(/bookmarks-.*\.pdf/);
    });

    it('should handle empty bookmarks array', async () => {
      const options: BookmarkExportOptions = {
        format: 'json',
        includeCollections: false,
        includeNotes: true,
        includeTags: true,
      };

      const result = await exportBookmarks([], [], options);

      expect(result.success).toBe(false);
      expect(result.error).toContain('No bookmarks to export');
    });

    it('should apply topic filters correctly', async () => {
      const options: BookmarkExportOptions = {
        format: 'json',
        includeCollections: false,
        includeNotes: true,
        includeTags: true,
        filterOptions: {
          topics: ['Geography'],
        },
      };

      (FileSystem.writeStringAsStringAsync as jest.Mock).mockResolvedValue(undefined);

      const result = await exportBookmarks(mockBookmarks, mockCollections, options);

      expect(result.success).toBe(true);
      expect(result.bookmarkCount).toBe(1); // Only Geography question
    });

    it('should apply difficulty filters correctly', async () => {
      const options: BookmarkExportOptions = {
        format: 'json',
        includeCollections: false,
        includeNotes: true,
        includeTags: true,
        filterOptions: {
          difficulties: ['easy'],
        },
      };

      (FileSystem.writeStringAsStringAsync as jest.Mock).mockResolvedValue(undefined);

      const result = await exportBookmarks(mockBookmarks, mockCollections, options);

      expect(result.success).toBe(true);
      expect(result.bookmarkCount).toBe(2); // Both are easy
    });

    it('should call progress callback during export', async () => {
      const options: BookmarkExportOptions = {
        format: 'json',
        includeCollections: false,
        includeNotes: true,
        includeTags: true,
      };

      (FileSystem.writeStringAsStringAsync as jest.Mock).mockResolvedValue(undefined);

      const progressCallback = jest.fn();
      await exportBookmarks(mockBookmarks, mockCollections, options, progressCallback);

      expect(progressCallback).toHaveBeenCalled();
      const progressCalls = progressCallback.mock.calls;
      expect(progressCalls.length).toBeGreaterThan(0);

      // Check that progress was reported with proper structure
      const lastProgress = progressCalls[progressCalls.length - 1][0];
      expect(lastProgress).toHaveProperty('current');
      expect(lastProgress).toHaveProperty('total');
      expect(lastProgress).toHaveProperty('stage');
      expect(lastProgress).toHaveProperty('message');
    });
  });

  describe('generateExportPreview', () => {
    it('should generate accurate preview for export', () => {
      const options: BookmarkExportOptions = {
        format: 'json',
        includeCollections: true,
        includeNotes: true,
        includeTags: true,
      };

      const preview = generateExportPreview(mockBookmarks, mockCollections, options);

      expect(preview.totalBookmarks).toBe(2);
      expect(preview.totalCollections).toBe(1);
      expect(preview.topics).toContain('Geography');
      expect(preview.topics).toContain('Mathematics');
      expect(preview.difficulties).toContain('easy');
      expect(preview.sampleData).toHaveLength(3); // Limited to 3 samples
      expect(preview.estimatedFileSize).toBeGreaterThan(0);
    });

    it('should calculate file size correctly for different formats', () => {
      const formats: BookmarkExportFormat[] = ['json', 'csv', 'pdf'];

      formats.forEach(format => {
        const options: BookmarkExportOptions = {
          format,
          includeCollections: false,
          includeNotes: true,
          includeTags: true,
        };

        const preview = generateExportPreview(mockBookmarks, [], options);

        // PDF should be largest, CSV should be smallest
        if (format === 'pdf') {
          expect(preview.estimatedFileSize).toBeGreaterThan(2000);
        } else if (format === 'csv') {
          expect(preview.estimatedFileSize).toBeLessThan(1500);
        }
      });
    });
  });

  describe('importBookmarks', () => {
    it('should import bookmarks from valid JSON file', async () => {
      const mockExportData = {
        version: '1.0.0',
        exportDate: new Date().toISOString(),
        format: 'json' as const,
        bookmarks: mockBookmarks,
        metadata: {
          totalBookmarks: 2,
          totalCollections: 0,
          topics: ['Geography', 'Mathematics'],
          subjects: ['Social Studies', 'Math'],
          difficulties: ['easy'],
          exportDate: new Date().toISOString(),
          appVersion: '1.0.0',
        },
      };

      (FileSystem.readAsStringAsync as jest.Mock).mockResolvedValue(
        JSON.stringify(mockExportData)
      );

      const result = await importBookmarks('/mock/file.json');

      expect(result.success).toBe(true);
      expect(result.bookmarksImported).toBe(2);
      expect(result.errors).toHaveLength(0);
    });

    it('should handle invalid import data gracefully', async () => {
      (FileSystem.readAsStringAsync as jest.Mock).mockResolvedValue(
        JSON.stringify({ invalid: 'data' })
      );

      const result = await importBookmarks('/mock/file.json');

      expect(result.success).toBe(false);
      expect(result.bookmarksImported).toBe(0);
      expect(result.errors.length).toBeGreaterThan(0);
    });

    it('should handle malformed JSON', async () => {
      (FileSystem.readAsStringAsync as jest.Mock).mockResolvedValue(
        'invalid json {{{'
      );

      const result = await importBookmarks('/mock/file.json');

      expect(result.success).toBe(false);
      expect(result.errors.length).toBeGreaterThan(0);
    });
  });

  describe('shareExportFile', () => {
    it('should share file successfully', async () => {
      const mockSharing = require('expo-sharing');
      mockSharing.isAvailableAsync.mockResolvedValue(true);
      mockSharing.shareAsync.mockResolvedValue(undefined);

      await expect(shareExportFile('/mock/file.pdf')).resolves.not.toThrow();
      expect(mockSharing.shareAsync).toHaveBeenCalledWith(
        '/mock/file.pdf',
        expect.objectContaining({
          dialogTitle: 'Share Bookmarks Export',
        })
      );
    });

    it('should throw error when sharing is not available', async () => {
      const mockSharing = require('expo-sharing');
      mockSharing.isAvailableAsync.mockResolvedValue(false);

      await expect(shareExportFile('/mock/file.pdf')).rejects.toThrow(
        'Sharing is not available'
      );
    });
  });

  describe('deleteExportFile', () => {
    it('should delete existing file successfully', async () => {
      (FileSystem.getInfoAsync as jest.Mock).mockResolvedValue({
        exists: true,
        modificationTime: Date.now() - 10000,
      });

      (FileSystem.deleteAsync as jest.Mock).mockResolvedValue(undefined);

      await expect(deleteExportFile('/mock/file.pdf')).resolves.not.toThrow();
      expect(FileSystem.deleteAsync).toHaveBeenCalledWith('/mock/file.pdf');
    });

    it('should handle non-existent file gracefully', async () => {
      (FileSystem.getInfoAsync as jest.Mock).mockResolvedValue({
        exists: false,
      });

      await expect(deleteExportFile('/mock/file.pdf')).resolves.not.toThrow();
      expect(FileSystem.deleteAsync).not.toHaveBeenCalled();
    });
  });

  describe('cleanupOldExports', () => {
    it('should cleanup old export files', async () => {
      const oldDate = Date.now() - (8 * 24 * 60 * 60 * 1000); // 8 days ago
      const newDate = Date.now() - (1 * 24 * 60 * 60 * 1000); // 1 day ago

      (FileSystem.readDirectoryAsync as jest.Mock).mockResolvedValue([
        'bookmarks-old.json',
        'bookmarks-new.json',
        'other-file.txt',
      ]);

      (FileSystem.getInfoAsync as jest.Mock)
        .mockResolvedValueOnce({
          exists: true,
          modificationTime: oldDate,
        })
        .mockResolvedValueOnce({
          exists: true,
          modificationTime: newDate,
        })
        .mockResolvedValueOnce({
          exists: true,
          modificationTime: oldDate,
        });

      (FileSystem.deleteAsync as jest.Mock).mockResolvedValue(undefined);

      const deleted = await cleanupOldExports(7 * 24 * 60 * 60 * 1000);

      expect(deleted).toBe(1); // Only the old file should be deleted
      expect(FileSystem.deleteAsync).toHaveBeenCalledTimes(1);
    });

    it('should handle errors during cleanup gracefully', async () => {
      (FileSystem.readDirectoryAsync as jest.Mock).mockRejectedValue(
        new Error('Permission denied')
      );

      const deleted = await cleanupOldExports();

      expect(deleted).toBe(0);
    });
  });

  describe('export options validation', () => {
    it('should exclude notes when option is disabled', async () => {
      const options: BookmarkExportOptions = {
        format: 'json',
        includeCollections: false,
        includeNotes: false,
        includeTags: true,
      };

      (FileSystem.writeStringAsStringAsync as jest.Mock).mockResolvedValue(undefined);

      const result = await exportBookmarks(mockBookmarks, [], options);

      expect(result.success).toBe(true);

      // Verify the written content doesn't include notes
      const writeCalls = FileSystem.writeStringAsStringAsync.mock.calls;
      const writtenContent = writeCalls[0][1];
      const data = JSON.parse(writtenContent);

      expect(data.bookmarks[0].notes).toBeUndefined();
    });

    it('should exclude tags when option is disabled', async () => {
      const options: BookmarkExportOptions = {
        format: 'json',
        includeCollections: false,
        includeNotes: true,
        includeTags: false,
      };

      (FileSystem.writeStringAsStringAsync as jest.Mock).mockResolvedValue(undefined);

      const result = await exportBookmarks(mockBookmarks, [], options);

      expect(result.success).toBe(true);

      // Verify the written content doesn't include tags
      const writeCalls = FileSystem.writeStringAsStringAsync.mock.calls;
      const writtenContent = writeCalls[0][1];
      const data = JSON.parse(writtenContent);

      expect(data.bookmarks[0].tags).toBeUndefined();
    });
  });
});