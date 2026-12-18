import { Platform } from 'react-native';

const mockScanner = {
  isAvailable: jest.fn(() => true),
  scan: jest.fn(),
};
let mockNative = true;
jest.mock('expo-modules-core', () => ({
  requireOptionalNativeModule: jest.fn((name: string) =>
    mockNative && name === 'LearnrithmScanner' ? mockScanner : null
  ),
}));

const mockGetDocumentAsync = jest.fn();
jest.mock('expo-document-picker', () => ({
  getDocumentAsync: (...args: unknown[]) => mockGetDocumentAsync(...args),
}));

const mockWrite = jest.fn((..._args: unknown[]) => Promise.resolve());
jest.mock('expo-file-system/legacy', () => ({
  cacheDirectory: 'file:///cache/',
  writeAsStringAsync: (...args: unknown[]) => mockWrite(...args),
}));

const mockUploadDocument = jest.fn();
const mockGenerateQuiz = jest.fn();
jest.mock('@/lib/api/client', () => ({
  __esModule: true,
  quizApi: {
    uploadDocument: (...args: unknown[]) => mockUploadDocument(...args),
    generateQuiz: (...args: unknown[]) => mockGenerateQuiz(...args),
  },
}));

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: { setItem: jest.fn(() => Promise.resolve()), getItem: jest.fn(() => Promise.resolve(null)) },
}));

import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  combinePageText,
  hasUsableText,
  isScannerAvailable,
  notesFileName,
  pagesToNotesFile,
  scanDocument,
  scanNotesToFile,
  scanNotesToQuiz,
  titleFromNotes,
  MAX_NOTES_CHARS,
  PICKER_FALLBACK_TYPES,
} from '../index';

const PAGE_1 = 'Photosynthesis converts light energy into chemical energy.';
const PAGE_2 = 'The Calvin cycle fixes carbon dioxide into glucose.';

beforeEach(() => {
  jest.clearAllMocks();
  mockNative = true;
  mockScanner.isAvailable.mockReturnValue(true);
  (Platform as any).OS = 'ios';
});

describe('scanDocument', () => {
  it('returns pages, text and the combined PDF from the native scanner', async () => {
    mockScanner.scan.mockResolvedValue({
      cancelled: false,
      pages: [
        { uri: 'file:///p1.jpg', text: `  ${PAGE_1}  `, width: 100, height: 200 },
        { uri: 'file:///p2.jpg', text: PAGE_2 },
      ],
      pdfUri: 'file:///scan.pdf',
    });
    const result = await scanDocument({ maxPages: 5 });
    expect(mockScanner.scan).toHaveBeenCalledWith({ maxPages: 5, recognizeText: true });
    expect(result).toEqual({
      status: 'scanned',
      pages: [
        { uri: 'file:///p1.jpg', text: PAGE_1, width: 100, height: 200 },
        { uri: 'file:///p2.jpg', text: PAGE_2 },
      ],
      pdfUri: 'file:///scan.pdf',
    });
    expect(mockGetDocumentAsync).not.toHaveBeenCalled();
  });

  it('reports a cancelled scan without opening the picker', async () => {
    mockScanner.scan.mockResolvedValue({ cancelled: true, pages: [] });
    expect(await scanDocument()).toEqual({ status: 'cancelled' });
    expect(mockGetDocumentAsync).not.toHaveBeenCalled();
  });

  it('drops pages with no image and treats an empty scan as cancelled', async () => {
    mockScanner.scan.mockResolvedValue({ cancelled: false, pages: [{ text: 'orphan' }, null] });
    expect(await scanDocument()).toEqual({ status: 'cancelled' });
  });

  it('falls back to the document picker when the native module is missing', async () => {
    mockNative = false;
    mockGetDocumentAsync.mockResolvedValue({
      canceled: false,
      assets: [{ uri: 'file:///notes.pdf', name: 'notes.pdf', mimeType: 'application/pdf', size: 12 }],
    });
    expect(isScannerAvailable()).toBe(false);
    const result = await scanDocument();
    expect(mockGetDocumentAsync).toHaveBeenCalledWith({ type: PICKER_FALLBACK_TYPES, copyToCacheDirectory: true });
    expect(result).toEqual({
      status: 'picked',
      file: { uri: 'file:///notes.pdf', name: 'notes.pdf', mimeType: 'application/pdf', size: 12 },
    });
  });

  it('only offers file types the upload endpoint can read in the fallback', () => {
    expect(PICKER_FALLBACK_TYPES.some((t) => t.startsWith('image/'))).toBe(false);
  });

  it('falls back when the device cannot start the scanner', async () => {
    mockScanner.scan.mockRejectedValue(Object.assign(new Error('no play services'), { code: 'ERR_SCANNER_UNAVAILABLE' }));
    mockGetDocumentAsync.mockResolvedValue({ canceled: true, assets: null });
    expect(await scanDocument()).toEqual({ status: 'cancelled' });
    expect(mockGetDocumentAsync).toHaveBeenCalledTimes(1);
  });

  it('falls back when the scanner reports itself unsupported', async () => {
    mockScanner.isAvailable.mockReturnValue(false);
    mockGetDocumentAsync.mockResolvedValue({ canceled: true });
    await scanDocument();
    expect(mockScanner.scan).not.toHaveBeenCalled();
    expect(mockGetDocumentAsync).toHaveBeenCalled();
  });

  it('surfaces unexpected scanner failures', async () => {
    mockScanner.scan.mockRejectedValue(Object.assign(new Error('disk full'), { code: 'ERR_SCANNER_FAILED' }));
    await expect(scanDocument()).rejects.toThrow('disk full');
    expect(mockGetDocumentAsync).not.toHaveBeenCalled();
  });

  it('never opens the picker with noFallback, and does nothing on web', async () => {
    mockNative = false;
    expect(await scanDocument({ noFallback: true })).toEqual({ status: 'cancelled' });
    (Platform as any).OS = 'web';
    mockNative = true;
    expect(isScannerAvailable()).toBe(false);
    expect(mockGetDocumentAsync).not.toHaveBeenCalled();
  });
});

describe('page handling', () => {
  it('keeps a single page as plain text', () => {
    expect(combinePageText([{ text: ` ${PAGE_1}\n` }])).toBe(PAGE_1);
  });

  it('joins pages in order with page markers and skips blank pages', () => {
    expect(combinePageText([{ text: PAGE_1 }, { text: '   ' }, { text: PAGE_2 }])).toBe(
      `--- Page 1 ---\n${PAGE_1}\n\n--- Page 3 ---\n${PAGE_2}`
    );
  });

  it('caps the text at what the backend keeps', () => {
    const long = 'a'.repeat(MAX_NOTES_CHARS + 500);
    expect(combinePageText([{ text: long }])).toHaveLength(MAX_NOTES_CHARS);
  });

  it('needs enough readable text', () => {
    expect(hasUsableText([{ text: 'x y z' }])).toBe(false);
    expect(hasUsableText([{ text: PAGE_1 }])).toBe(true);
    expect(combinePageText([])).toBe('');
  });

  it('names the quiz from the first real line', () => {
    expect(titleFromNotes(`--- Page 1 ---\n\n  Cell   Biology \nMitochondria`)).toBe('Cell Biology');
    expect(titleFromNotes('')).toBe('Scanned notes');
    expect(titleFromNotes('x'.repeat(80))).toHaveLength(60);
  });

  it('writes all pages into one text/plain file', async () => {
    const now = new Date(2026, 0, 5, 9, 7);
    expect(notesFileName(now)).toBe('Scanned notes 2026-01-05-0907.txt');
    const file = await pagesToNotesFile(
      [
        { uri: 'a', text: PAGE_1 },
        { uri: 'b', text: PAGE_2 },
      ],
      { now }
    );
    expect(file).toMatchObject({
      uri: 'file:///cache/Scanned-notes-2026-01-05-0907.txt',
      name: 'Scanned notes 2026-01-05-0907.txt',
      mimeType: 'text/plain',
      pageCount: 2,
    });
    expect(mockWrite).toHaveBeenCalledWith(
      'file:///cache/Scanned-notes-2026-01-05-0907.txt',
      `--- Page 1 ---\n${PAGE_1}\n\n--- Page 2 ---\n${PAGE_2}`,
      { encoding: 'utf8' }
    );
  });

  it('writes nothing when the pages have no readable text', async () => {
    expect(await pagesToNotesFile([{ uri: 'a', text: '' }])).toBeNull();
    expect(mockWrite).not.toHaveBeenCalled();
  });
});

describe('scanNotesToFile / scanNotesToQuiz', () => {
  it('reports no_text for a scan the device could not read', async () => {
    mockScanner.scan.mockResolvedValue({ cancelled: false, pages: [{ uri: 'file:///p1.jpg', text: '' }] });
    expect(await scanNotesToFile()).toEqual({ status: 'no_text', pageCount: 1 });
  });

  it('passes a picked document straight through', async () => {
    mockNative = false;
    mockGetDocumentAsync.mockResolvedValue({
      canceled: false,
      assets: [{ uri: 'file:///Biology notes.pdf', name: 'Biology notes.pdf', mimeType: 'application/pdf' }],
    });
    expect(await scanNotesToFile()).toEqual({
      status: 'ready',
      file: { uri: 'file:///Biology notes.pdf', name: 'Biology notes.pdf', mimeType: 'application/pdf' },
      title: 'Biology notes',
      pageCount: 1,
      source: 'picker',
    });
  });

  it('scans, uploads through the existing endpoint, generates and stores the quiz', async () => {
    mockScanner.scan.mockResolvedValue({
      cancelled: false,
      pages: [
        { uri: 'file:///p1.jpg', text: PAGE_1 },
        { uri: 'file:///p2.jpg', text: PAGE_2 },
      ],
    });
    mockUploadDocument.mockResolvedValue({ success: true, extractedText: 'EXTRACTED' });
    mockGenerateQuiz.mockResolvedValue({ questions: [{ q: 1 }, { q: 2 }, { q: 3 }] });
    const stages: string[] = [];

    const outcome = await scanNotesToQuiz({ numberOfQuestions: 3, onStage: (s) => stages.push(s) });

    expect(stages).toEqual(['scanning', 'reading', 'generating']);
    expect(mockUploadDocument).toHaveBeenCalledTimes(1);
    expect(mockUploadDocument.mock.calls[0][0]).toMatchObject({ mimeType: 'text/plain' });
    expect(mockUploadDocument.mock.calls[0][0].name).toMatch(/^Scanned notes .*\.txt$/);
    expect(mockGenerateQuiz).toHaveBeenCalledWith(
      expect.objectContaining({ topic: 'EXTRACTED', numberOfQuestions: 3 })
    );
    expect(outcome).toMatchObject({ status: 'created', questionCount: 3, title: PAGE_1 });
    if (outcome.status !== 'created') throw new Error('unreachable');
    expect(outcome.route).toBe(`/quiz/${outcome.quizId}?questionCount=3&mode=solo`);
    expect(AsyncStorage.setItem).toHaveBeenCalledWith(`solo-quiz-${outcome.quizId}`, expect.any(String));
  });

  it('uploads nothing when the scan is cancelled or the limit check says no', async () => {
    mockScanner.scan.mockResolvedValue({ cancelled: true });
    expect(await scanNotesToQuiz()).toEqual({ status: 'cancelled' });

    mockScanner.scan.mockResolvedValue({ cancelled: false, pages: [{ uri: 'file:///p1.jpg', text: PAGE_1 }] });
    expect(await scanNotesToQuiz({ beforeGenerate: () => false })).toEqual({ status: 'cancelled' });
    expect(mockUploadDocument).not.toHaveBeenCalled();
    expect(mockGenerateQuiz).not.toHaveBeenCalled();
  });
});
