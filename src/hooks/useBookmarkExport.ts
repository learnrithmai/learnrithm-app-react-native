/**
 * Bookmark Export Hook
 *
 * Custom hook for managing bookmark export functionality.
 * Provides easy access to export operations and state management.
 */

import { useState, useCallback } from 'react';
import {
  QuizQuestionBookmark,
  BookmarkCollection,
} from '@/types/quizBookmarks';
import {
  BookmarkExportFormat,
  BookmarkExportOptions,
  BookmarkExportResult,
  ExportProgress,
} from '@/types/bookmarkExport';
import {
  exportBookmarks,
  shareExportFile,
  deleteExportFile,
  importBookmarks,
  generateExportPreview,
  cleanupOldExports,
  exportCollectionsBatch,
} from '@/utils/bookmarkExport';

interface UseBookmarkExportOptions {
  autoCleanup?: boolean;
  cleanupAge?: number; // in milliseconds
}

interface ExportState {
  isExporting: boolean;
  progress: ExportProgress | null;
  result: BookmarkExportResult | null;
  error: string | null;
}

export function useBookmarkExport(options: UseBookmarkExportOptions = {}) {
  const [exportState, setExportState] = useState<ExportState>({
    isExporting: false,
    progress: null,
    result: null,
    error: null,
  });

  const {
    autoCleanup = false,
    cleanupAge = 7 * 24 * 60 * 60 * 1000, // 7 days
  } = options;

  /**
   * Export bookmarks with specified options
   */
  const exportData = useCallback(async (
    bookmarks: QuizQuestionBookmark[],
    collections: BookmarkCollection[] = [],
    exportOptions: BookmarkExportOptions
  ): Promise<BookmarkExportResult | null> => {
    setExportState({
      isExporting: true,
      progress: null,
      result: null,
      error: null,
    });

    try {
      const result = await exportBookmarks(
        bookmarks,
        collections,
        exportOptions,
        (progress) => {
          setExportState(prev => ({
            ...prev,
            progress,
          }));
        }
      );

      setExportState({
        isExporting: false,
        progress: null,
        result,
        error: result.success ? null : result.error || null,
      });

      // Auto cleanup if enabled
      if (autoCleanup && result.success) {
        await cleanupOldExports(cleanupAge);
      }

      return result;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      setExportState({
        isExporting: false,
        progress: null,
        result: null,
        error: errorMessage,
      });
      return null;
    }
  }, [autoCleanup, cleanupAge]);

  /**
   * Quick export to JSON (default settings)
   */
  const exportToJSON = useCallback(async (
    bookmarks: QuizQuestionBookmark[],
    collections: BookmarkCollection[] = []
  ): Promise<BookmarkExportResult | null> => {
    const options: BookmarkExportOptions = {
      format: 'json',
      includeCollections: true,
      includeNotes: true,
      includeTags: true,
    };
    return exportData(bookmarks, collections, options);
  }, [exportData]);

  /**
   * Quick export to CSV
   */
  const exportToCSV = useCallback(async (
    bookmarks: QuizQuestionBookmark[],
    collections: BookmarkCollection[] = []
  ): Promise<BookmarkExportResult | null> => {
    const options: BookmarkExportOptions = {
      format: 'csv',
      includeCollections: false,
      includeNotes: true,
      includeTags: true,
    };
    return exportData(bookmarks, collections, options);
  }, [exportData]);

  /**
   * Quick export to PDF
   */
  const exportToPDF = useCallback(async (
    bookmarks: QuizQuestionBookmark[],
    collections: BookmarkCollection[] = []
  ): Promise<BookmarkExportResult | null> => {
    const options: BookmarkExportOptions = {
      format: 'pdf',
      includeCollections: false,
      includeNotes: true,
      includeTags: true,
    };
    return exportData(bookmarks, collections, options);
  }, [exportData]);

  /**
   * Export specific collection
   */
  const exportCollection = useCallback(async (
    collection: BookmarkCollection,
    allBookmarks: QuizQuestionBookmark[],
    format: BookmarkExportFormat = 'json'
  ): Promise<BookmarkExportResult | null> => {
    const collectionBookmarks = allBookmarks.filter(b =>
      collection.bookmarkIds.includes(b.id)
    );

    const options: BookmarkExportOptions = {
      format,
      includeCollections: true,
      includeNotes: true,
      includeTags: true,
    };

    return exportData(collectionBookmarks, [collection], options);
  }, [exportData]);

  /**
   * Export filtered bookmarks
   */
  const exportFiltered = useCallback(async (
    bookmarks: QuizQuestionBookmark[],
    collections: BookmarkCollection[] = [],
    filters: {
      topics?: string[];
      difficulties?: string[];
      dateRange?: { from: string; to: string };
    },
    format: BookmarkExportFormat = 'json'
  ): Promise<BookmarkExportResult | null> => {
    const options: BookmarkExportOptions = {
      format,
      includeCollections: true,
      includeNotes: true,
      includeTags: true,
      filterOptions: filters,
    };

    return exportData(bookmarks, collections, options);
  }, [exportData]);

  /**
   * Batch export all collections
   */
  const batchExport = useCallback(async (
    bookmarks: QuizQuestionBookmark[],
    collections: BookmarkCollection[],
    format: BookmarkExportFormat = 'json'
  ): Promise<BookmarkExportResult[]> => {
    setExportState({
      isExporting: true,
      progress: null,
      result: null,
      error: null,
    });

    try {
      const options: BookmarkExportOptions = {
        format,
        includeCollections: true,
        includeNotes: true,
        includeTags: true,
      };

      const results = await exportCollectionsBatch(
        bookmarks,
        collections,
        options,
        (progress) => {
          setExportState(prev => ({
            ...prev,
            progress,
          }));
        }
      );

      setExportState({
        isExporting: false,
        progress: null,
        result: results[results.length - 1] || null,
        error: null,
      });

      return results;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      setExportState({
        isExporting: false,
        progress: null,
        result: null,
        error: errorMessage,
      });
      return [];
    }
  }, []);

  /**
   * Share exported file
   */
  const shareFile = useCallback(async (filePath: string): Promise<boolean> => {
    try {
      await shareExportFile(filePath);
      return true;
    } catch (error) {
      setExportState(prev => ({
        ...prev,
        error: error instanceof Error ? error.message : 'Failed to share file',
      }));
      return false;
    }
  }, []);

  /**
   * Import bookmarks from file
   */
  const importData = useCallback(async (
    filePath: string,
    skipDuplicates: boolean = true
  ) => {
    try {
      const result = await importBookmarks(filePath, {
        skipDuplicates,
        validateData: true,
        preserveTimestamps: true,
      });

      return result;
    } catch (error) {
      setExportState(prev => ({
        ...prev,
        error: error instanceof Error ? error.message : 'Import failed',
      }));
      return null;
    }
  }, []);

  /**
   * Generate export preview
   */
  const generatePreview = useCallback((
    bookmarks: QuizQuestionBookmark[],
    collections: BookmarkCollection[] = [],
    options: BookmarkExportOptions
  ) => {
    return generateExportPreview(bookmarks, collections, options);
  }, []);

  /**
   * Cleanup old export files
   */
  const cleanup = useCallback(async (maxAge?: number) => {
    try {
      const deleted = await cleanupOldExports(maxAge || cleanupAge);
      return deleted;
    } catch (error) {
      setExportState(prev => ({
        ...prev,
        error: error instanceof Error ? error.message : 'Cleanup failed',
      }));
      return 0;
    }
  }, [cleanupAge]);

  /**
   * Delete specific export file
   */
  const deleteFile = useCallback(async (filePath: string): Promise<boolean> => {
    try {
      await deleteExportFile(filePath);
      return true;
    } catch (error) {
      setExportState(prev => ({
        ...prev,
        error: error instanceof Error ? error.message : 'Delete failed',
      }));
      return false;
    }
  }, []);

  /**
   * Reset export state
   */
  const reset = useCallback(() => {
    setExportState({
      isExporting: false,
      progress: null,
      result: null,
      error: null,
    });
  }, []);

  return {
    // State
    isExporting: exportState.isExporting,
    progress: exportState.progress,
    result: exportState.result,
    error: exportState.error,

    // Export operations
    exportData,
    exportToJSON,
    exportToCSV,
    exportToPDF,
    exportCollection,
    exportFiltered,
    batchExport,

    // File operations
    shareFile,
    deleteFile,

    // Import
    importData,

    // Utilities
    generatePreview,
    cleanup,
    reset,
  };
}