/**
 * Bookmark Export Types
 *
 * Type definitions for bookmark export functionality.
 * Supports multiple export formats and configurations.
 */

import { QuizQuestionBookmark, BookmarkCollection } from './quizBookmarks';

// ============================================================================
// EXPORT FORMAT TYPES
// ============================================================================

export type BookmarkExportFormat = 'json' | 'csv' | 'pdf';

export interface BookmarkExportOptions {
  format: BookmarkExportFormat;
  includeCollections: boolean;
  includeNotes: boolean;
  includeTags: boolean;
  compress?: boolean;
  filterOptions?: {
    topics?: string[];
    difficulties?: string[];
    dateRange?: {
      from: string;
      to: string;
    };
  };
}

// ============================================================================
// EXPORT RESULT TYPES
// ============================================================================

export interface BookmarkExportResult {
  success: boolean;
  format: BookmarkExportFormat;
  filePath?: string;
  fileName: string;
  size: number;
  bookmarkCount: number;
  collectionCount: number;
  error?: string;
}

export interface BookmarkExportData {
  version: string;
  exportDate: string;
  format: BookmarkExportFormat;
  bookmarks: ExportedBookmark[];
  collections?: ExportedCollection[];
  metadata: ExportMetadata;
}

export interface ExportedBookmark {
  id: string;
  questionId: string | number;
  quizId: string;
  question: string;
  options: string[];
  correctAnswer: string | number;
  explanation?: string;
  difficulty: string;
  topic?: string;
  subject?: string;
  points?: number;
  bookmarkedAt: string;
  lastReviewedAt?: string;
  reviewCount: number;
  notes?: string;
  tags?: string[];
  collectionName?: string;
}

export interface ExportedCollection {
  id: string;
  name: string;
  description?: string;
  topic?: string;
  subject?: string;
  bookmarkCount: number;
  createdAt: string;
  updatedAt: string;
  color?: string;
  icon?: string;
}

export interface ExportMetadata {
  totalBookmarks: number;
  totalCollections: number;
  topics: string[];
  subjects: string[];
  difficulties: string[];
  exportDate: string;
  appVersion: string;
}

// ============================================================================
// CSV EXPORT TYPES
// ============================================================================

export interface CSVExportOptions {
  delimiter: ',' | ';' | '\t';
  includeHeader: boolean;
  quoteFields: boolean;
  encoding: 'utf-8' | 'utf-16';
}

// ============================================================================
// PDF EXPORT TYPES
// ============================================================================

export interface PDFExportOptions {
  pageSize: 'A4' | 'Letter' | 'Legal';
  orientation: 'portrait' | 'landscape';
  includeTableOfContents: boolean;
  groupByTopic: boolean;
  includeAnswers: boolean;
  fontSize: number;
  margins: {
    top: number;
    bottom: number;
    left: number;
    right: number;
  };
}

// ============================================================================
// IMPORT TYPES
// ============================================================================

export interface BookmarkImportResult {
  success: boolean;
  bookmarksImported: number;
  collectionsImported: number;
  duplicatesSkipped: number;
  errors: string[];
  warnings: string[];
}

export interface BookmarkImportOptions {
  skipDuplicates: boolean;
  validateData: boolean;
  preserveTimestamps: boolean;
}

// ============================================================================
// VALIDATION TYPES
// ============================================================================

export interface ExportValidationError {
  field: string;
  message: string;
  code: string;
}

export interface ExportValidationResult {
  isValid: boolean;
  errors: ExportValidationError[];
  warnings: string[];
}
