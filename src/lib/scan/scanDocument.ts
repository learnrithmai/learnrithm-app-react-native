/**
 * scanDocument(): one capture step for "Snap your notes".
 *
 * With the native module it opens the platform document scanner (automatic
 * edge detection, perspective correction, multi-page, enhance filters) and
 * returns one image per page, the text recognised on each page, and a
 * combined PDF. Without it (current store builds until the next native
 * release, Expo Go, web) it falls back to the document picker the app
 * already uses, limited to the types the upload endpoint can read.
 */
import { getScannerModule } from './native';
import type { ScanOptions, ScanResult, ScannedPage, ScanUploadFile } from './types';

export const DEFAULT_MAX_PAGES = 20;

/** Types POST /quiz/upload-document extracts text from. */
export const PICKER_FALLBACK_TYPES = [
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'text/plain',
];

export function normalizePages(raw: unknown): ScannedPage[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((p) => p && typeof p.uri === 'string' && p.uri.length > 0)
    .map((p) => ({
      uri: p.uri,
      text: typeof p.text === 'string' ? p.text.trim() : '',
      ...(typeof p.width === 'number' ? { width: p.width } : {}),
      ...(typeof p.height === 'number' ? { height: p.height } : {}),
    }));
}

async function pickDocument(): Promise<ScanResult> {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const DocumentPicker = require('expo-document-picker');
  const result = await DocumentPicker.getDocumentAsync({
    type: PICKER_FALLBACK_TYPES,
    copyToCacheDirectory: true,
  });
  const asset = result?.assets?.[0];
  if (!result || result.canceled || !asset) return { status: 'cancelled' };
  const file: ScanUploadFile = {
    uri: asset.uri,
    name: asset.name || 'document.pdf',
    mimeType: asset.mimeType || 'application/pdf',
    ...(typeof asset.size === 'number' ? { size: asset.size } : {}),
  };
  return { status: 'picked', file };
}

export async function scanDocument(options: ScanOptions = {}): Promise<ScanResult> {
  const native = getScannerModule();
  let available = false;
  try {
    available = Boolean(native?.isAvailable());
  } catch {
    available = false;
  }

  if (native && available) {
    try {
      const result = await native.scan({
        maxPages: options.maxPages ?? DEFAULT_MAX_PAGES,
        recognizeText: true,
      });
      if (!result || result.cancelled) return { status: 'cancelled' };
      const pages = normalizePages(result.pages);
      if (pages.length === 0) return { status: 'cancelled' };
      return { status: 'scanned', pages, ...(result.pdfUri ? { pdfUri: result.pdfUri } : {}) };
    } catch (error: any) {
      // Scanner could not start on this device (no Play services, low RAM,
      // simulator without a camera): use the picker instead of failing.
      const code = error?.code;
      if (code !== 'ERR_SCANNER_UNAVAILABLE' && code !== 'ERR_SCANNER_NO_UI') throw error;
    }
  }

  if (options.noFallback) return { status: 'cancelled' };
  return pickDocument();
}
