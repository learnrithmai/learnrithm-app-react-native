/**
 * A photo picked from the gallery → a text file the server can read.
 * The server reads PDF, Word and text but not images, so the phone reads the
 * photo's text on the device (Apple Vision / Google ML Kit), same as the
 * document scanner does for its pages.
 */
import { getScannerModule } from './native';
import { pagesToNotesFile, titleFromNotes } from './notesFile';
import type { ScanUploadFile } from './types';

export type ImageTextOutcome =
  /** Not an image: upload the file as it is. */
  | { status: 'not_image' }
  /** This build has no on-device reader (older build, web): upload as it is. */
  | { status: 'unsupported' }
  /** An image, but no readable text on it. */
  | { status: 'no_text' }
  | { status: 'ready'; file: ScanUploadFile; title: string };

export function isImageFile(file: { mimeType?: string | null; name?: string | null }): boolean {
  if (file.mimeType && /^image\//i.test(file.mimeType)) return true;
  return /\.(jpe?g|png|heic|heif|webp|gif|bmp|tiff?)$/i.test(file.name ?? '');
}

export async function imageFileToNotesFile(file: {
  uri: string;
  mimeType?: string | null;
  name?: string | null;
}): Promise<ImageTextOutcome> {
  if (!isImageFile(file)) return { status: 'not_image' };
  const native = getScannerModule();
  if (!native || typeof native.recognizeImage !== 'function') return { status: 'unsupported' };
  let text = '';
  try {
    text = (await native.recognizeImage(file.uri)) ?? '';
  } catch {
    text = '';
  }
  const notes = await pagesToNotesFile([{ uri: file.uri, text }]);
  if (!notes) return { status: 'no_text' };
  const { text: notesText, pageCount: _pageCount, ...uploadFile } = notes;
  return { status: 'ready', file: uploadFile, title: titleFromNotes(notesText) };
}

export const NO_IMAGE_TEXT_MESSAGE =
  "We couldn't read any text in that photo. Try a clearer photo, or use Scan notes with camera.";
