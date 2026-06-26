/**
 * Bookmark Export Utility
 *
 * Handles PDF generation and sharing for bookmark exports using expo-print and expo-sharing
 *
 * @status Ready for production use
 * @packages expo-print@12.8.1, expo-sharing@56.0.18
 */

import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import * as FileSystem from 'expo-file-system';
import { Platform } from 'react-native';

/**
 * Bookmark data interface
 */
export interface Bookmark {
  id: string;
  title: string;
  content: string;
  createdAt: string;
  updatedAt?: string;
  tags?: string[];
  category?: string;
}

/**
 * Export options for PDF generation
 */
export interface ExportOptions {
  includeDate?: boolean;
  includeTags?: boolean;
  includeCategory?: boolean;
  pageSize?: 'letter' | 'a4';
  orientation?: 'portrait' | 'landscape';
  margins?: {
    top: number;
    right: number;
    bottom: number;
    left: number;
  };
}

/**
 * Export result with file information
 */
export interface ExportResult {
  uri: string;
  numberOfPages: number;
  base64?: string;
  size: number;
}

/**
 * Bookmark Exporter Class
 *
 * Provides comprehensive PDF generation and sharing capabilities for bookmarks
 */
export class BookmarkExporter {
  /**
   * Generate PDF from bookmarks array
   *
   * @param bookmarks - Array of bookmark objects
   * @param options - Export options for PDF generation
   * @returns Promise resolving to export result with file URI
   */
  static async generatePDF(
    bookmarks: Bookmark[],
    options: ExportOptions = {}
  ): Promise<ExportResult> {
    const {
      includeDate = true,
      includeTags = true,
      includeCategory = true,
      pageSize = 'letter',
      orientation = 'portrait',
      margins = { top: 20, right: 20, bottom: 20, left: 20 }
    } = options;

    const html = this.generateHTML(bookmarks, {
      includeDate,
      includeTags,
      includeCategory
    });

    try {
      // Set page dimensions based on page size
      const dimensions = this.getPageDimensions(pageSize);

      // Prepare print options
      const printOptions: Print.FilePrintOptions = {
        html,
        width: dimensions.width,
        height: dimensions.height,
        base64: true
      };

      // Add margins only for iOS (Android doesn't support them)
      if (Platform.OS === 'ios') {
        printOptions.margins = margins;
      }

      const result = await Print.printToFileAsync(printOptions);

      // Get file size
      const fileInfo = await FileSystem.getInfoAsync(result.uri);
      const size = fileInfo.exists && fileInfo.size ? fileInfo.size : 0;

      return {
        uri: result.uri,
        numberOfPages: result.numberOfPages,
        base64: result.base64,
        size
      };
    } catch (error) {
      console.error('Error generating PDF:', error);
      throw new Error('Failed to generate PDF from bookmarks');
    }
  }

  /**
   * Share PDF via native share dialog
   *
   * @param uri - Local file URI to share
   * @param dialogTitle - Optional title for share dialog
   * @returns Promise that resolves when share dialog is shown
   */
  static async sharePDF(
    uri: string,
    dialogTitle: string = 'Share Bookmark PDF'
  ): Promise<void> {
    try {
      const isAvailable = await Sharing.isAvailableAsync();

      if (!isAvailable) {
        throw new Error('Sharing is not available on this platform');
      }

      await Sharing.shareAsync(uri, {
        mimeType: 'application/pdf',
        dialogTitle
      });
    } catch (error) {
      console.error('Error sharing PDF:', error);
      throw new Error('Failed to share PDF');
    }
  }

  /**
   * Export and share bookmarks in one operation
   *
   * @param bookmarks - Array of bookmark objects
   * @param options - Export options for PDF generation
   * @returns Promise that resolves when export and share is complete
   */
  static async exportAndShare(
    bookmarks: Bookmark[],
    options: ExportOptions = {}
  ): Promise<void> {
    try {
      const result = await this.generatePDF(bookmarks, options);
      await this.sharePDF(result.uri);
    } catch (error) {
      console.error('Export and share failed:', error);
      throw error;
    }
  }

  /**
   * Generate HTML template for bookmarks
   *
   * @param bookmarks - Array of bookmark objects
   * @param options - Display options for HTML generation
   * @returns HTML string for PDF generation
   */
  private static generateHTML(
    bookmarks: Bookmark[],
    options: {
      includeDate: boolean;
      includeTags: boolean;
      includeCategory: boolean;
    }
  ): string {
    const { includeDate, includeTags, includeCategory } = options;

    return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>My Bookmarks</title>
  <style>
    * {
      margin: 0;
      padding: 0;
      box-sizing: border-box;
    }

    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif;
      line-height: 1.6;
      color: #333;
      background: #f5f5f5;
      padding: 20px;
    }

    .container {
      max-width: 800px;
      margin: 0 auto;
      background: white;
      padding: 40px;
      border-radius: 12px;
      box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
    }

    .header {
      text-align: center;
      margin-bottom: 30px;
      padding-bottom: 20px;
      border-bottom: 3px solid #007AFF;
    }

    .header h1 {
      color: #007AFF;
      font-size: 32px;
      font-weight: 700;
      margin-bottom: 8px;
    }

    .header .subtitle {
      color: #666;
      font-size: 14px;
      font-style: italic;
    }

    .stats {
      display: flex;
      justify-content: center;
      gap: 20px;
      margin-bottom: 30px;
      padding: 15px;
      background: #f0f7ff;
      border-radius: 8px;
    }

    .stat-item {
      text-align: center;
    }

    .stat-value {
      font-size: 24px;
      font-weight: bold;
      color: #007AFF;
    }

    .stat-label {
      font-size: 12px;
      color: #666;
      text-transform: uppercase;
    }

    .bookmark {
      margin-bottom: 20px;
      padding: 20px;
      border: 1px solid #e0e0e0;
      border-radius: 8px;
      background: #fafafa;
      page-break-inside: avoid;
    }

    .bookmark:last-child {
      margin-bottom: 0;
    }

    .bookmark-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      margin-bottom: 12px;
    }

    .bookmark-title {
      font-size: 18px;
      font-weight: 600;
      color: #007AFF;
      flex: 1;
      line-height: 1.4;
    }

    .bookmark-meta {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
      margin-bottom: 12px;
    }

    .tag {
      display: inline-block;
      padding: 4px 10px;
      background: #e3f2fd;
      color: #1976d2;
      border-radius: 12px;
      font-size: 11px;
      font-weight: 500;
    }

    .category {
      display: inline-block;
      padding: 4px 10px;
      background: #f3e5f5;
      color: #7b1fa2;
      border-radius: 12px;
      font-size: 11px;
      font-weight: 500;
    }

    .bookmark-content {
      color: #444;
      line-height: 1.6;
      font-size: 14px;
    }

    .bookmark-date {
      font-size: 11px;
      color: #999;
      margin-top: 12px;
      font-style: italic;
    }

    .footer {
      margin-top: 40px;
      padding-top: 20px;
      border-top: 1px solid #e0e0e0;
      text-align: center;
      color: #666;
      font-size: 12px;
    }

    .footer p {
      margin: 4px 0;
    }

    .footer a {
      color: #007AFF;
      text-decoration: none;
    }

    @media print {
      body {
        background: white;
        padding: 0;
      }

      .container {
        box-shadow: none;
        border-radius: 0;
      }

      .bookmark {
        page-break-inside: avoid;
      }
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>My Bookmarks</h1>
      <div class="subtitle">
        Generated on ${new Date().toLocaleDateString('en-US', {
          weekday: 'long',
          year: 'numeric',
          month: 'long',
          day: 'numeric'
        })}
      </div>
    </div>

    <div class="stats">
      <div class="stat-item">
        <div class="stat-value">${bookmarks.length}</div>
        <div class="stat-label">Total Bookmarks</div>
      </div>
      <div class="stat-item">
        <div class="stat-value">${new Set(bookmarks.map(b => b.category).filter(Boolean)).size}</div>
        <div class="stat-label">Categories</div>
      </div>
      <div class="stat-item">
        <div class="stat-value">${new Set(bookmarks.flatMap(b => b.tags || []).filter(Boolean)).size}</div>
        <div class="stat-label">Unique Tags</div>
      </div>
    </div>

    ${bookmarks.map(bookmark => `
      <div class="bookmark">
        <div class="bookmark-header">
          <div class="bookmark-title">${this.escapeHtml(bookmark.title || 'Untitled')}</div>
        </div>

        ${(includeCategory && bookmark.category) ? `
          <div class="bookmark-meta">
            <span class="category">${this.escapeHtml(bookmark.category)}</span>
          </div>
        ` : ''}

        ${((includeTags && bookmark.tags) || (includeCategory && bookmark.category)) ? `
          <div class="bookmark-meta">
            ${(includeTags && bookmark.tags && bookmark.tags.length > 0) ? bookmark.tags.map(tag =>
              `<span class="tag">${this.escapeHtml(tag)}</span>`
            ).join('') : ''}
          </div>
        ` : ''}

        <div class="bookmark-content">
          ${this.escapeHtml(bookmark.content || 'No content available')}
        </div>

        ${includeDate && bookmark.createdAt ? `
          <div class="bookmark-date">
            Created: ${new Date(bookmark.createdAt).toLocaleDateString('en-US', {
              year: 'numeric',
              month: 'long',
              day: 'numeric',
              hour: '2-digit',
              minute: '2-digit'
            })}
          </div>
        ` : ''}
      </div>
    `).join('')}

    <div class="footer">
      <p>Exported from <a href="https://learnrithm.com">Learnrithm</a></p>
      <p>© ${new Date().getFullYear()} Learnrithm. All rights reserved.</p>
    </div>
  </div>
</body>
</html>`;
  }

  /**
   * Get page dimensions for different paper sizes
   *
   * @param pageSize - Paper size ('letter' or 'a4')
   * @returns Object with width and height in pixels at 72 PPI
   */
  private static getPageDimensions(pageSize: 'letter' | 'a4'): { width: number; height: number } {
    const sizes = {
      letter: { width: 612, height: 792 },   // 8.5" x 11" at 72 PPI
      a4: { width: 595, height: 842 }        // 210mm x 297mm at 72 PPI
    };

    return sizes[pageSize];
  }

  /**
   * Escape HTML special characters to prevent XSS
   *
   * @param text - Text to escape
   * @returns Escaped HTML string
   */
  private static escapeHtml(text: string): string {
    const map: { [key: string]: string } = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#039;'
    };

    return text.replace(/[&<>"']/g, (m) => map[m]);
  }

  /**
   * Clean up temporary PDF file
   *
   * @param uri - File URI to delete
   * @returns Promise that resolves when file is deleted
   */
  static async cleanup(uri: string): Promise<void> {
    try {
      await FileSystem.deleteAsync(uri, { idempotent: true });
    } catch (error) {
      console.warn('Could not delete temporary file:', uri);
    }
  }

  /**
   * Export bookmarks to JSON format
   *
   * @param bookmarks - Array of bookmark objects
   * @param pretty - Whether to pretty-print JSON (default: true)
   * @returns JSON string of bookmarks
   */
  static exportToJSON(bookmarks: Bookmark[], pretty: boolean = true): string {
    try {
      return JSON.stringify(bookmarks, null, pretty ? 2 : 0);
    } catch (error) {
      console.error('Error exporting to JSON:', error);
      throw new Error('Failed to export bookmarks to JSON');
    }
  }

  /**
   * Save JSON export to file
   *
   * @param bookmarks - Array of bookmark objects
   * @param filename - Optional filename (default: 'bookmarks.json')
   * @returns Promise resolving to file URI
   */
  static async saveJSON(
    bookmarks: Bookmark[],
    filename: string = 'bookmarks.json'
  ): Promise<string> {
    try {
      const json = this.exportToJSON(bookmarks);
      const fileUri = FileSystem.cacheDirectory + filename;
      await FileSystem.writeAsStringAsync(fileUri, json);
      return fileUri;
    } catch (error) {
      console.error('Error saving JSON:', error);
      throw new Error('Failed to save bookmarks as JSON');
    }
  }
}

/**
 * Default export for convenience
 */
export default BookmarkExporter;
