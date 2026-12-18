/**
 * scan → a file ready for the existing upload endpoints, in one call.
 * Used by every "Scan notes" entry point (quiz, course, Kito chat).
 */
import { pagesToNotesFile, titleFromNotes } from './notesFile';
import { scanDocument } from './scanDocument';
import type { ScanOptions, ScanUploadFile } from './types';

export type ScanNotesOutcome =
  | { status: 'cancelled' }
  /** Scanned fine but no text could be read from the pages. */
  | { status: 'no_text'; pageCount: number }
  | {
      status: 'ready';
      /** Upload this through quizApi.uploadDocument / chatService.uploadAndExtractFile. */
      file: ScanUploadFile;
      title: string;
      pageCount: number;
      /** 'scan' = native scanner, 'picker' = fallback document picker. */
      source: 'scan' | 'picker';
    };

export async function scanNotesToFile(options: ScanOptions = {}): Promise<ScanNotesOutcome> {
  const result = await scanDocument(options);
  if (result.status === 'cancelled') return { status: 'cancelled' };

  if (result.status === 'picked') {
    const title = result.file.name.replace(/\.[a-z0-9]+$/i, '') || 'Document';
    return { status: 'ready', file: result.file, title, pageCount: 1, source: 'picker' };
  }

  const notes = await pagesToNotesFile(result.pages);
  if (!notes) return { status: 'no_text', pageCount: result.pages.length };
  const { text, pageCount, ...file } = notes;
  return { status: 'ready', file, title: titleFromNotes(text), pageCount, source: 'scan' };
}

export const NO_TEXT_MESSAGE =
  "We couldn't read any text on those pages. Try again with better light, and keep the whole page in the frame.";
