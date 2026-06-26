/**
 * Bookmark Export Utilities
 *
 * Comprehensive export functionality for bookmarked questions.
 * Supports JSON, CSV, and PDF export formats with advanced options.
 */

import * as FileSystem from 'expo-file-system';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import {
  QuizQuestionBookmark,
  BookmarkCollection,
} from '@/types/quizBookmarks';
import {
  BookmarkExportFormat,
  BookmarkExportOptions,
  BookmarkExportResult,
  BookmarkExportData,
  ExportedBookmark,
  ExportedCollection,
  ExportMetadata,
  CSVExportOptions,
  PDFExportOptions,
  BookmarkImportResult,
  BookmarkImportOptions,
  ExportValidationResult,
  ExportValidationError,
} from '@/types/bookmarkExport';

// ============================================================================
// VERSION AND METADATA
// ============================================================================

const EXPORT_VERSION = '1.0.0';
const APP_VERSION = '1.0.0'; // This should match your app version

// ============================================================================
// EXPORT PROGRESS CALLBACK
// ============================================================================

export interface ExportProgress {
  current: number;
  total: number;
  stage: 'preparing' | 'processing' | 'generating' | 'finalizing';
  message: string;
}

export type ExportProgressCallback = (progress: ExportProgress) => void;

// ============================================================================
// MAIN EXPORT FUNCTION
// ============================================================================

/**
 * Export bookmarks with specified format and options
 */
export async function exportBookmarks(
  bookmarks: QuizQuestionBookmark[],
  collections: BookmarkCollection[] = [],
  options: BookmarkExportOptions,
  onProgress?: ExportProgressCallback
): Promise<BookmarkExportResult> {
  try {
    // Validate input
    const validation = validateExportData(bookmarks, collections, options);
    if (!validation.isValid) {
      return {
        success: false,
        format: options.format,
        fileName: '',
        size: 0,
        bookmarkCount: 0,
        collectionCount: 0,
        error: validation.errors.map(e => e.message).join(', '),
      };
    }

    // Notify progress
    onProgress?.({
      current: 0,
      total: bookmarks.length,
      stage: 'preparing',
      message: 'Preparing export data...'
    });

    // Apply filters if specified
    let filteredBookmarks = [...bookmarks];
    if (options.filterOptions) {
      filteredBookmarks = applyExportFilters(bookmarks, options.filterOptions);
    }

    // Notify progress
    onProgress?.({
      current: 0,
      total: filteredBookmarks.length,
      stage: 'processing',
      message: 'Processing bookmarks...'
    });

    // Prepare export data
    const exportData: BookmarkExportData = {
      version: EXPORT_VERSION,
      exportDate: new Date().toISOString(),
      format: options.format,
      bookmarks: prepareExportedBookmarks(
        filteredBookmarks,
        collections,
        options
      ),
      collections: options.includeCollections
        ? prepareExportedCollections(collections)
        : undefined,
      metadata: prepareExportMetadata(filteredBookmarks, collections),
    };

    // Notify progress
    onProgress?.({
      current: filteredBookmarks.length,
      total: filteredBookmarks.length,
      stage: 'generating',
      message: `Generating ${options.format.toUpperCase()} file...`
    });

    // Generate file based on format
    let fileContent: string;
    let fileName: string;
    let fileSize: number = 0;

    switch (options.format) {
      case 'json':
        ({ content: fileContent, fileName } = await exportToJSON(exportData));
        break;
      case 'csv':
        ({ content: fileContent, fileName } = await exportToCSV(exportData));
        break;
      case 'pdf':
        ({ content: fileContent, fileName } = await exportToPDF(exportData));
        break;
      default:
        throw new Error(`Unsupported export format: ${options.format}`);
    }

    // Calculate file size
    fileSize = fileContent.length;

    // Notify progress
    onProgress?.({
      current: filteredBookmarks.length,
      total: filteredBookmarks.length,
      stage: 'finalizing',
      message: 'Finalizing export...'
    });

    // Write file to device
    const filePath = await writeExportFile(fileContent, fileName);

    return {
      success: true,
      format: options.format,
      filePath,
      fileName,
      size: fileSize,
      bookmarkCount: filteredBookmarks.length,
      collectionCount: options.includeCollections ? collections.length : 0,
    };

  } catch (error) {
    return {
      success: false,
      format: options.format,
      fileName: '',
      size: 0,
      bookmarkCount: 0,
      collectionCount: 0,
      error: error instanceof Error ? error.message : 'Unknown error occurred',
    };
  }
}

// ============================================================================
// JSON EXPORT
// ============================================================================

/**
 * Export bookmarks to JSON format
 */
async function exportToJSON(exportData: BookmarkExportData): Promise<{
  content: string;
  fileName: string;
}> {
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const fileName = `bookmarks-${timestamp}.json`;
  const content = JSON.stringify(exportData, null, 2);

  return { content, fileName };
}

// ============================================================================
// CSV EXPORT
// ============================================================================

/**
 * Export bookmarks to CSV format
 */
async function exportToCSV(exportData: BookmarkExportData): Promise<{
  content: string;
  fileName: string;
}> {
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const fileName = `bookmarks-${timestamp}.csv`;

  const csvOptions: CSVExportOptions = {
    delimiter: ',',
    includeHeader: true,
    quoteFields: true,
    encoding: 'utf-8',
  };

  const content = generateCSVContent(exportData, csvOptions);

  return { content, fileName };
}

/**
 * Generate CSV content from export data
 */
function generateCSVContent(
  exportData: BookmarkExportData,
  options: CSVExportOptions
): string {
  const headers = [
    'Question',
    'Option A',
    'Option B',
    'Option C',
    'Option D',
    'Correct Answer',
    'Explanation',
    'Difficulty',
    'Topic',
    'Subject',
    'Points',
    'Bookmarked At',
    'Last Reviewed At',
    'Review Count',
    'Notes',
    'Tags',
    'Collection',
  ];

  const rows = exportData.bookmarks.map(bookmark => {
    const optionsArray = bookmark.options || ['', '', '', ''];
    return [
      bookmark.question,
      optionsArray[0] || '',
      optionsArray[1] || '',
      optionsArray[2] || '',
      optionsArray[3] || '',
      typeof bookmark.correctAnswer === 'number'
        ? optionsArray[bookmark.correctAnswer]
        : bookmark.correctAnswer,
      bookmark.explanation || '',
      bookmark.difficulty,
      bookmark.topic || '',
      bookmark.subject || '',
      bookmark.points?.toString() || '',
      bookmark.bookmarkedAt,
      bookmark.lastReviewedAt || '',
      bookmark.reviewCount.toString(),
      bookmark.notes || '',
      bookmark.tags?.join('; ') || '',
      bookmark.collectionName || '',
    ];
  });

  const csvLines: string[] = [];

  // Add header if requested
  if (options.includeHeader) {
    csvLines.push(headers.map(h => `"${h}"`).join(options.delimiter));
  }

  // Add data rows
  rows.forEach(row => {
    const csvRow = row.map(cell => {
      const cellStr = String(cell);
      if (options.quoteFields) {
        // Escape quotes by doubling them
        const escaped = cellStr.replace(/"/g, '""');
        return `"${escaped}"`;
      }
      return cellStr;
    });
    csvLines.push(csvRow.join(options.delimiter));
  });

  return csvLines.join('\n');
}

// ============================================================================
// PDF EXPORT
// ============================================================================

/**
 * Export bookmarks to PDF format
 */
async function exportToPDF(exportData: BookmarkExportData): Promise<{
  content: string;
  fileName: string;
}> {
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const fileName = `bookmarks-${timestamp}.pdf`;

  const pdfOptions: PDFExportOptions = {
    pageSize: 'A4',
    orientation: 'portrait',
    includeTableOfContents: true,
    groupByTopic: true,
    includeAnswers: true,
    fontSize: 12,
    margins: {
      top: 20,
      bottom: 20,
      left: 15,
      right: 15,
    },
  };

  const htmlContent = generatePDFHTML(exportData, pdfOptions);

  // Generate PDF using expo-print
  const { uri } = await Print.printToFileAsync({ html: htmlContent });

  // Read the file content
  const fileContent = await FileSystem.readAsStringAsync(uri);

  return {
    content: fileContent,
    fileName,
  };
}

/**
 * Generate HTML content for PDF export
 */
function generatePDFHTML(
  exportData: BookmarkExportData,
  options: PDFExportOptions
): string {
  const { bookmarks, metadata } = exportData;

  // Group bookmarks by topic if requested
  let groupedBookmarks: Record<string, typeof bookmarks> = {};
  if (options.groupByTopic) {
    groupedBookmarks = bookmarks.reduce((groups, bookmark) => {
      const topic = bookmark.topic || 'Uncategorized';
      if (!groups[topic]) {
        groups[topic] = [];
      }
      groups[topic].push(bookmark);
      return groups;
    }, {} as Record<string, typeof bookmarks>);
  } else {
    groupedBookmarks = { 'All Bookmarks': bookmarks };
  }

  // Generate HTML
  let html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <title>Bookmarked Questions Export</title>
  <style>
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      font-size: ${options.fontSize}px;
      margin: ${options.margins.top}px ${options.margins.right}px ${options.margins.bottom}px ${options.margins.left}px;
      line-height: 1.6;
    }
    h1 { color: #333; border-bottom: 2px solid #007AFF; padding-bottom: 10px; }
    h2 { color: #007AFF; margin-top: 30px; }
    h3 { color: #555; margin-top: 20px; }
    .metadata { background: #f5f5f5; padding: 15px; border-radius: 8px; margin: 20px 0; }
    .metadata-item { margin: 5px 0; }
    .metadata-label { font-weight: bold; color: #333; }
    .question-card {
      border: 1px solid #ddd;
      border-radius: 8px;
      padding: 15px;
      margin: 15px 0;
      background: #fff;
    }
    .question-text { font-weight: bold; color: #333; margin-bottom: 10px; }
    .options { margin: 10px 0; }
    .option { padding: 5px 0; }
    .correct-answer { color: #28a745; font-weight: bold; }
    .explanation {
      background: #e7f3ff;
      padding: 10px;
      border-radius: 5px;
      margin: 10px 0;
      font-style: italic;
    }
    .metadata-row { display: flex; flex-wrap: wrap; gap: 15px; margin: 10px 0; }
    .metadata-item { flex: 1; min-width: 150px; }
    .metadata-label { font-weight: bold; color: #666; }
    .notes {
      background: #fff3cd;
      padding: 10px;
      border-radius: 5px;
      margin: 10px 0;
      border-left: 4px solid #ffc107;
    }
    .tags { display: flex; gap: 5px; flex-wrap: wrap; margin-top: 10px; }
    .tag {
      background: #007AFF;
      color: white;
      padding: 4px 10px;
      border-radius: 15px;
      font-size: 0.9em;
    }
    .toc { background: #f8f9fa; padding: 20px; border-radius: 8px; margin: 20px 0; }
    .toc-item { margin: 8px 0; }
    .toc-link { color: #007AFF; text-decoration: none; }
    @media print {
      body { margin: 0; }
      .question-card { break-inside: avoid; }
    }
  </style>
</head>
<body>
  <h1>Bookmarked Questions</h1>

  <div class="metadata">
    <div class="metadata-item">
      <span class="metadata-label">Export Date:</span>
      <span>${new Date(exportData.exportDate).toLocaleDateString()}</span>
    </div>
    <div class="metadata-item">
      <span class="metadata-label">Total Questions:</span>
      <span>${metadata.totalBookmarks}</span>
    </div>
    <div class="metadata-item">
      <span class="metadata-label">Version:</span>
      <span>${exportData.version}</span>
    </div>
  </div>
`;

  // Add table of contents if requested
  if (options.includeTableOfContents && Object.keys(groupedBookmarks).length > 1) {
    html += `
  <div class="toc">
    <h2>Table of Contents</h2>
`;
    Object.keys(groupedBookmarks).forEach(topic => {
      const topicSlug = topic.toLowerCase().replace(/\s+/g, '-');
      html += `
    <div class="toc-item">
      <a href="#${topicSlug}" class="toc-link">${topic}</a>
      (${groupedBookmarks[topic].length} questions)
    </div>`;
    });
    html += `
  </div>`;
  }

  // Add questions grouped by topic
  Object.entries(groupedBookmarks).forEach(([topic, topicBookmarks]) => {
    const topicSlug = topic.toLowerCase().replace(/\s+/g, '-');
    html += `
  <h2 id="${topicSlug}">${topic} (${topicBookmarks.length})</h2>`;

    topicBookmarks.forEach((bookmark, index) => {
      html += `
  <div class="question-card">
    <div class="question-text">Q${index + 1}: ${bookmark.question}</div>

    <div class="options">`;

      // Add options
      bookmark.options?.forEach((option, optIndex) => {
        const isCorrect = typeof bookmark.correctAnswer === 'number'
          ? optIndex === bookmark.correctAnswer
          : option === bookmark.correctAnswer;

        html += `
      <div class="option ${isCorrect ? 'correct-answer' : ''}">
        ${String.fromCharCode(65 + optIndex)}. ${option}
      </div>`;
      });

      html += `
    </div>`;

      // Add explanation if available
      if (bookmark.explanation && options.includeAnswers) {
        html += `
    <div class="explanation">
      <strong>Explanation:</strong> ${bookmark.explanation}
    </div>`;
      }

      // Add metadata
      html += `
    <div class="metadata-row">
      <div class="metadata-item">
        <span class="metadata-label">Difficulty:</span>
        <span>${bookmark.difficulty}</span>
      </div>`;

      if (bookmark.points) {
        html += `
      <div class="metadata-item">
        <span class="metadata-label">Points:</span>
        <span>${bookmark.points}</span>
      </div>`;
      }

      html += `
      <div class="metadata-item">
        <span class="metadata-label">Reviewed:</span>
        <span>${bookmark.reviewCount} times</span>
      </div>
    </div>`;

      // Add notes if available
      if (bookmark.notes) {
        html += `
    <div class="notes">
      <strong>Notes:</strong> ${bookmark.notes}
    </div>`;
      }

      // Add tags if available
      if (bookmark.tags && bookmark.tags.length > 0) {
        html += `
    <div class="tags">
      ${bookmark.tags.map(tag => `<span class="tag">${tag}</span>`).join('')}
    </div>`;
      }

      html += `
  </div>`;
    });
  });

  html += `
</body>
</html>`;

  return html;
}

// ============================================================================
// FILE OPERATIONS
// ============================================================================

/**
 * Write export file to device storage
 */
async function writeExportFile(
  content: string,
  fileName: string
): Promise<string> {
  const directory = FileSystem.documentDirectory!;
  const filePath = `${directory}${fileName}`;

  await FileSystem.writeAsStringAsync(filePath, content, {
    encoding: FileSystem.EncodingType.UTF8,
  });

  return filePath;
}

/**
 * Share exported file
 */
export async function shareExportFile(filePath: string): Promise<void> {
  const isAvailable = await Sharing.isAvailableAsync();
  if (!isAvailable) {
    throw new Error('Sharing is not available on this device');
  }

  await Sharing.shareAsync(filePath, {
    mimeType: 'application/octet-stream',
    dialogTitle: 'Share Bookmarks Export',
  });
}

/**
 * Delete export file
 */
export async function deleteExportFile(filePath: string): Promise<void> {
  try {
    const fileInfo = await FileSystem.getInfoAsync(filePath);
    if (fileInfo.exists) {
      await FileSystem.deleteAsync(filePath);
    }
  } catch (error) {
    console.warn('Failed to delete export file:', error);
  }
}

// ============================================================================
// IMPORT FUNCTIONALITY
// ============================================================================

/**
 * Import bookmarks from JSON file
 */
export async function importBookmarks(
  filePath: string,
  options: BookmarkImportOptions = {
    skipDuplicates: true,
    validateData: true,
    preserveTimestamps: true,
  }
): Promise<BookmarkImportResult> {
  try {
    // Read file content
    const content = await FileSystem.readAsStringAsync(filePath);
    const data = JSON.parse(content) as BookmarkExportData;

    // Validate import data
    if (options.validateData) {
      const validation = validateImportData(data);
      if (!validation.isValid) {
        return {
          success: false,
          bookmarksImported: 0,
          collectionsImported: 0,
          duplicatesSkipped: 0,
          errors: validation.errors.map(e => e.message),
          warnings: validation.warnings,
        };
      }
    }

    const importedBookmarks: QuizQuestionBookmark[] = [];
    const importedCollections: BookmarkCollection[] = [];
    let duplicatesSkipped = 0;
    const errors: string[] = [];
    const warnings: string[] = [];

    // Import bookmarks
    for (const exportedBookmark of data.bookmarks) {
      try {
        const bookmark: QuizQuestionBookmark = {
          id: exportedBookmark.id,
          questionId: exportedBookmark.questionId,
          quizId: exportedBookmark.quizId,
          question: exportedBookmark.question,
          options: exportedBookmark.options,
          correctAnswer: exportedBookmark.correctAnswer,
          explanation: exportedBookmark.explanation,
          difficulty: exportedBookmark.difficulty,
          topic: exportedBookmark.topic,
          subject: exportedBookmark.subject,
          points: exportedBookmark.points,
          bookmarkedAt: options.preserveTimestamps
            ? exportedBookmark.bookmarkedAt
            : new Date().toISOString(),
          lastReviewedAt: exportedBookmark.lastReviewedAt,
          reviewCount: exportedBookmark.reviewCount,
          notes: exportedBookmark.notes,
          tags: exportedBookmark.tags,
          collectionId: exportedBookmark.collectionName ? undefined : undefined, // Will be resolved with collections
        };

        importedBookmarks.push(bookmark);
      } catch (error) {
        errors.push(
          `Failed to import bookmark ${exportedBookmark.id}: ${error instanceof Error ? error.message : 'Unknown error'}`
        );
      }
    }

    // Import collections if available
    if (data.collections) {
      for (const exportedCollection of data.collections) {
        try {
          const collection: BookmarkCollection = {
            id: exportedCollection.id,
            name: exportedCollection.name,
            description: exportedCollection.description,
            topic: exportedCollection.topic,
            subject: exportedCollection.subject,
            bookmarkIds: [], // Will be populated from bookmarks
            createdAt: options.preserveTimestamps
              ? exportedCollection.createdAt
              : new Date().toISOString(),
            updatedAt: options.preserveTimestamps
              ? exportedCollection.updatedAt
              : new Date().toISOString(),
            color: exportedCollection.color,
            icon: exportedCollection.icon,
            isPublic: false,
          };

          importedCollections.push(collection);
        } catch (error) {
          errors.push(
            `Failed to import collection ${exportedCollection.id}: ${error instanceof Error ? error.message : 'Unknown error'}`
          );
        }
      }
    }

    return {
      success: true,
      bookmarksImported: importedBookmarks.length,
      collectionsImported: importedCollections.length,
      duplicatesSkipped,
      errors,
      warnings,
    };

  } catch (error) {
    return {
      success: false,
      bookmarksImported: 0,
      collectionsImported: 0,
      duplicatesSkipped: 0,
      errors: [error instanceof Error ? error.message : 'Unknown error occurred'],
      warnings: [],
    };
  }
}

// ============================================================================
// EXPORT PREVIEW
// ============================================================================

/**
 * Generate preview of export data
 */
export function generateExportPreview(
  bookmarks: QuizQuestionBookmark[],
  collections: BookmarkCollection[],
  options: BookmarkExportOptions
): {
  totalBookmarks: number;
  totalCollections: number;
  estimatedFileSize: number;
  sampleData: ExportedBookmark[];
  topics: string[];
  difficulties: string[];
} {
  const filteredBookmarks = options.filterOptions
    ? applyExportFilters(bookmarks, options.filterOptions)
    : bookmarks;

  const estimatedSize = calculateEstimatedFileSize(
    filteredBookmarks.length,
    options.format,
    options.includeCollections,
    collections.length
  );

  const topics = Array.from(
    new Set(filteredBookmarks.map(b => b.topic).filter(Boolean) as string[])
  );

  const difficulties = Array.from(
    new Set(filteredBookmarks.map(b => b.difficulty))
  );

  const sampleData = filteredBookmarks.slice(0, 3).map(bookmark =>
    prepareExportedBookmark(bookmark, collections, options)
  );

  return {
    totalBookmarks: filteredBookmarks.length,
    totalCollections: options.includeCollections ? collections.length : 0,
    estimatedFileSize: estimatedSize,
    sampleData,
    topics,
    difficulties,
  };
}

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

/**
 * Validate export data
 */
function validateExportData(
  bookmarks: QuizQuestionBookmark[],
  collections: BookmarkCollection[],
  options: BookmarkExportOptions
): ExportValidationResult {
  const errors: ExportValidationError[] = [];
  const warnings: string[] = [];

  if (!bookmarks || bookmarks.length === 0) {
    errors.push({
      field: 'bookmarks',
      message: 'No bookmarks to export',
      code: 'EMPTY_DATA',
    });
  }

  if (options.includeCollections && (!collections || collections.length === 0)) {
    warnings.push('No collections to export');
  }

  // Check for large datasets
  if (bookmarks.length > 1000) {
    warnings.push('Large dataset detected. Export may take longer.');
  }

  return {
    isValid: errors.length === 0,
    errors,
    warnings,
  };
}

/**
 * Validate import data
 */
function validateImportData(data: BookmarkExportData): ExportValidationResult {
  const errors: ExportValidationError[] = [];
  const warnings: string[] = [];

  if (!data.version) {
    errors.push({
      field: 'version',
      message: 'Missing version information',
      code: 'MISSING_VERSION',
    });
  }

  if (!data.bookmarks || data.bookmarks.length === 0) {
    errors.push({
      field: 'bookmarks',
      message: 'No bookmarks found in import data',
      code: 'EMPTY_DATA',
    });
  }

  // Validate bookmark structure
  data.bookmarks?.forEach((bookmark, index) => {
    if (!bookmark.question) {
      errors.push({
        field: `bookmarks[${index}].question`,
        message: 'Bookmark missing question text',
        code: 'INVALID_STRUCTURE',
      });
    }
    if (!bookmark.options || bookmark.options.length === 0) {
      errors.push({
        field: `bookmarks[${index}].options`,
        message: 'Bookmark missing options',
        code: 'INVALID_STRUCTURE',
      });
    }
  });

  return {
    isValid: errors.length === 0,
    errors,
    warnings,
  };
}

/**
 * Apply export filters to bookmarks
 */
function applyExportFilters(
  bookmarks: QuizQuestionBookmark[],
  filters: Exclude<BookmarkExportOptions['filterOptions'], undefined>
): QuizQuestionBookmark[] {
  let filtered = [...bookmarks];

  if (filters.topics && filters.topics.length > 0) {
    filtered = filtered.filter(b =>
      filters.topics!.includes(b.topic || '')
    );
  }

  if (filters.difficulties && filters.difficulties.length > 0) {
    filtered = filtered.filter(b =>
      filters.difficulties!.includes(b.difficulty)
    );
  }

  if (filters.dateRange) {
    const fromDate = new Date(filters.dateRange.from);
    const toDate = new Date(filters.dateRange.to);
    filtered = filtered.filter(b => {
      const bookmarkDate = new Date(b.bookmarkedAt);
      return bookmarkDate >= fromDate && bookmarkDate <= toDate;
    });
  }

  return filtered;
}

/**
 * Prepare exported bookmark data
 */
function prepareExportedBookmarks(
  bookmarks: QuizQuestionBookmark[],
  collections: BookmarkCollection[],
  options: BookmarkExportOptions
): ExportedBookmark[] {
  return bookmarks.map(bookmark =>
    prepareExportedBookmark(bookmark, collections, options)
  );
}

/**
 * Prepare single exported bookmark
 */
function prepareExportedBookmark(
  bookmark: QuizQuestionBookmark,
  collections: BookmarkCollection[],
  options: BookmarkExportOptions
): ExportedBookmark {
  const collection = bookmark.collectionId
    ? collections.find(c => c.id === bookmark.collectionId)
    : null;

  return {
    id: bookmark.id,
    questionId: bookmark.questionId,
    quizId: bookmark.quizId,
    question: bookmark.question,
    options: bookmark.options,
    correctAnswer: bookmark.correctAnswer,
    explanation: bookmark.explanation,
    difficulty: bookmark.difficulty,
    topic: bookmark.topic,
    subject: bookmark.subject,
    points: bookmark.points,
    bookmarkedAt: bookmark.bookmarkedAt,
    lastReviewedAt: bookmark.lastReviewedAt,
    reviewCount: bookmark.reviewCount,
    notes: options.includeNotes ? bookmark.notes : undefined,
    tags: options.includeTags ? bookmark.tags : undefined,
    collectionName: collection?.name,
  };
}

/**
 * Prepare exported collections
 */
function prepareExportedCollections(
  collections: BookmarkCollection[]
): ExportedCollection[] {
  return collections.map(collection => ({
    id: collection.id,
    name: collection.name,
    description: collection.description,
    topic: collection.topic,
    subject: collection.subject,
    bookmarkCount: collection.bookmarkIds.length,
    createdAt: collection.createdAt,
    updatedAt: collection.updatedAt,
    color: collection.color,
    icon: collection.icon,
  }));
}

/**
 * Prepare export metadata
 */
function prepareExportMetadata(
  bookmarks: QuizQuestionBookmark[],
  collections: BookmarkCollection[]
): ExportMetadata {
  const topics = Array.from(
    new Set(bookmarks.map(b => b.topic).filter(Boolean) as string[])
  ).sort();

  const subjects = Array.from(
    new Set(bookmarks.map(b => b.subject).filter(Boolean) as string[])
  ).sort();

  const difficulties = Array.from(
    new Set(bookmarks.map(b => b.difficulty))
  ).sort();

  return {
    totalBookmarks: bookmarks.length,
    totalCollections: collections.length,
    topics,
    subjects,
    difficulties,
    exportDate: new Date().toISOString(),
    appVersion: APP_VERSION,
  };
}

/**
 * Calculate estimated file size
 */
function calculateEstimatedFileSize(
  bookmarkCount: number,
  format: BookmarkExportFormat,
  includeCollections: boolean,
  collectionCount: number
): number {
  const baseSize = 1000; // Base metadata size in bytes
  const bookmarkSize = 500; // Average size per bookmark in bytes
  const collectionSize = 200; // Average size per collection in bytes

  let estimatedSize = baseSize + (bookmarkCount * bookmarkSize);

  if (includeCollections) {
    estimatedSize += collectionCount * collectionSize;
  }

  // Format-specific multipliers
  switch (format) {
    case 'json':
      return estimatedSize * 1.5; // JSON is larger due to formatting
    case 'csv':
      return estimatedSize * 0.8; // CSV is more compact
    case 'pdf':
      return estimatedSize * 2.5; // PDF includes formatting overhead
    default:
      return estimatedSize;
  }
}

// ============================================================================
// BATCH EXPORT
// ============================================================================

/**
 * Export multiple collections separately
 */
export async function exportCollectionsBatch(
  bookmarks: QuizQuestionBookmark[],
  collections: BookmarkCollection[],
  options: BookmarkExportOptions,
  onProgress?: ExportProgressCallback
): Promise<BookmarkExportResult[]> {
  const results: BookmarkExportResult[] = [];

  // Export all bookmarks first
  const allResult = await exportBookmarks(
    bookmarks,
    collections,
    options,
    onProgress
  );
  results.push(allResult);

  // Export each collection separately
  for (let i = 0; i < collections.length; i++) {
    const collection = collections[i];
    const collectionBookmarks = bookmarks.filter(b =>
      collection.bookmarkIds.includes(b.id)
    );

    const collectionOptions = {
      ...options,
      filterOptions: {
        ...options.filterOptions,
      },
    };

    const result = await exportBookmarks(
      collectionBookmarks,
      [collection],
      collectionOptions,
      (progress) => {
        onProgress?.({
          ...progress,
          message: `Exporting collection ${i + 1}/${collections.length}: ${collection.name}`,
        });
      }
    );

    results.push(result);
  }

  return results;
}

// ============================================================================
// EXPORT CLEANUP
// ============================================================================

/**
 * Clean up old export files
 */
export async function cleanupOldExports(
  maxAge: number = 7 * 24 * 60 * 60 * 1000 // 7 days default
): Promise<number> {
  try {
    const directory = FileSystem.documentDirectory!;
    const files = await FileSystem.readDirectoryAsync(directory);

    const bookmarkFiles = files.filter(file =>
      file.startsWith('bookmarks-') &&
      (file.endsWith('.json') || file.endsWith('.csv') || file.endsWith('.pdf'))
    );

    let deletedCount = 0;
    const now = Date.now();

    for (const file of bookmarkFiles) {
      const filePath = `${directory}${file}`;
      const fileInfo = await FileSystem.getInfoAsync(filePath);

      if (fileInfo.exists && fileInfo.modificationTime) {
        const fileAge = now - fileInfo.modificationTime;
        if (fileAge > maxAge) {
          await FileSystem.deleteAsync(filePath);
          deletedCount++;
        }
      }
    }

    return deletedCount;
  } catch (error) {
    console.warn('Failed to cleanup old exports:', error);
    return 0;
  }
}