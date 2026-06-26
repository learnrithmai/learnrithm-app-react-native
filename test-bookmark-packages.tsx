/**
 * Test file to verify expo-print and expo-sharing installation
 * This file tests basic imports and functionality for bookmark export
 */

import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';

// Test 1: Verify imports work
console.log('expo-print imported successfully');
console.log('expo-sharing imported successfully');

// Test 2: Check if methods are available
const printMethods = [
  'printAsync',
  'printToFileAsync',
  'getAvailablePrintersAsync'
];

const sharingMethods = [
  'isAvailableAsync',
  'shareAsync'
];

console.log('Available Print methods:', printMethods.filter(method => typeof (Print as any)[method] === 'function'));
console.log('Available Sharing methods:', sharingMethods.filter(method => typeof (Sharing as any)[method] === 'function'));

// Test 3: Basic HTML to PDF conversion test
const testHTML = `
  <html>
    <head>
      <style>
        body { font-family: Arial, sans-serif; padding: 20px; }
        h1 { color: #333; }
        .bookmark { margin: 10px 0; padding: 10px; border: 1px solid #ddd; }
      </style>
    </head>
    <body>
      <h1>Bookmarks Test</h1>
      <div class="bookmark">
        <h3>Test Bookmark 1</h3>
        <p>This is a test bookmark content</p>
      </div>
    </body>
  </html>
`;

// Example usage function (commented out for testing)
export async function generateBookmarkPDF(bookmarks: any[]) {
  try {
    const html = generateBookmarkHTML(bookmarks);
    const file = await Print.printToFileAsync({ html });
    return file.uri;
  } catch (error) {
    console.error('Error generating PDF:', error);
    throw error;
  }
}

export async function shareBookmarkPDF(uri: string) {
  try {
    const isAvailable = await Sharing.isAvailableAsync();
    if (!isAvailable) {
      throw new Error('Sharing is not available on this platform');
    }
    await Sharing.shareAsync(uri);
  } catch (error) {
    console.error('Error sharing PDF:', error);
    throw error;
  }
}

function generateBookmarkHTML(bookmarks: any[]): string {
  return `
    <html>
      <head>
        <style>
          body { font-family: Arial, sans-serif; padding: 20px; background: #f5f5f5; }
          .container { max-width: 800px; margin: 0 auto; background: white; padding: 20px; }
          h1 { color: #333; border-bottom: 2px solid #007AFF; padding-bottom: 10px; }
          .bookmark { margin: 15px 0; padding: 15px; border: 1px solid #ddd; border-radius: 8px; }
          .bookmark-title { font-size: 18px; font-weight: bold; color: #007AFF; }
          .bookmark-content { margin-top: 10px; color: #666; }
          .bookmark-date { font-size: 12px; color: #999; margin-top: 5px; }
        </style>
      </head>
      <body>
        <div class="container">
          <h1>My Bookmarks</h1>
          ${bookmarks.map(bookmark => `
            <div class="bookmark">
              <div class="bookmark-title">${bookmark.title || 'Untitled'}</div>
              <div class="bookmark-content">${bookmark.content || 'No content'}</div>
              <div class="bookmark-date">${bookmark.createdAt || new Date().toLocaleDateString()}</div>
            </div>
          `).join('')}
        </div>
      </body>
    </html>
  `;
}

export { Print, Sharing, testHTML };
