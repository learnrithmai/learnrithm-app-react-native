/**
 * Turns scanned pages into ONE file the existing upload endpoint can read.
 *
 * POST /quiz/upload-document takes a single file (multer `.single('document')`,
 * 10 MB) and only extracts text from PDF / DOCX / TXT: an image upload comes
 * back with `extractedText: null`, and an image-only (scanned) PDF is
 * rejected as "no readable text". So the page text is recognised on the
 * device by the scanner and sent as one `text/plain` file, pages in order.
 * Nothing changes on the backend.
 */
import type { ScannedPage, ScanUploadFile } from './types';

/** Mirrors the backend's MIN_USABLE_TEXT_CHARS so we fail before uploading. */
export const MIN_USABLE_TEXT_CHARS = 20;
/** Backend truncates extracted text at 50,000 characters. */
export const MAX_NOTES_CHARS = 50_000;

export function countUsableChars(text: string): number {
  return text.replace(/\s/g, '').length;
}

/** Pages joined in scan order; page markers only when there is more than one page. */
export function combinePageText(pages: Pick<ScannedPage, 'text'>[]): string {
  const withText = pages
    .map((page, index) => ({ index, text: (page.text || '').trim() }))
    .filter((page) => page.text.length > 0);
  if (withText.length === 0) return '';
  const multi = pages.length > 1;
  const joined = withText
    .map((page) => (multi ? `--- Page ${page.index + 1} ---\n${page.text}` : page.text))
    .join('\n\n');
  return joined.length > MAX_NOTES_CHARS ? joined.slice(0, MAX_NOTES_CHARS) : joined;
}

export function hasUsableText(pages: Pick<ScannedPage, 'text'>[]): boolean {
  return countUsableChars(combinePageText(pages)) >= MIN_USABLE_TEXT_CHARS;
}

/** A short human title from the first line of the notes, e.g. for the quiz name. */
export function titleFromNotes(text: string, fallback = 'Scanned notes'): string {
  const line = text
    .split('\n')
    .map((l) => l.trim())
    .find((l) => l.length >= 3 && !l.startsWith('--- Page'));
  if (!line) return fallback;
  const clean = line.replace(/\s+/g, ' ');
  return clean.length > 60 ? `${clean.slice(0, 57).trimEnd()}...` : clean;
}

export function notesFileName(now: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  const stamp = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}`;
  return `Scanned notes ${stamp}.txt`;
}

export type TextFileWriter = (fileName: string, content: string) => Promise<string>;

/** Writes into the app cache; returns the file:// URI. */
const writeToCache: TextFileWriter = async (fileName, content) => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const FileSystem = require('expo-file-system/legacy');
  const uri = `${FileSystem.cacheDirectory}${fileName.replace(/[^\w.-]+/g, '-')}`;
  await FileSystem.writeAsStringAsync(uri, content, { encoding: 'utf8' });
  return uri;
};

/**
 * Null when the scan has no readable text (blank page, photo of a diagram).
 */
export async function pagesToNotesFile(
  pages: ScannedPage[],
  opts: { writer?: TextFileWriter; now?: Date } = {}
): Promise<(ScanUploadFile & { text: string; pageCount: number }) | null> {
  const text = combinePageText(pages);
  if (countUsableChars(text) < MIN_USABLE_TEXT_CHARS) return null;
  const name = notesFileName(opts.now);
  const uri = await (opts.writer ?? writeToCache)(name, text);
  return { uri, name, mimeType: 'text/plain', size: text.length, text, pageCount: pages.length };
}
