export interface ScannedPage {
  /** file:// URI of the cropped, perspective-corrected page image (JPEG). */
  uri: string;
  /** Text recognised on the device for this page ('' when nothing was found). */
  text: string;
  width?: number;
  height?: number;
}

/** A file in the shape the existing upload endpoints take ({ uri, name, mimeType }). */
export interface ScanUploadFile {
  uri: string;
  name: string;
  mimeType: string;
  size?: number;
}

export type ScanResult =
  | { status: 'cancelled' }
  | {
      /** Came from the native document scanner. */
      status: 'scanned';
      pages: ScannedPage[];
      /** All pages combined into one PDF of images, when the platform gives one. */
      pdfUri?: string;
    }
  | {
      /** Native scanner missing from this build: the document picker was used instead. */
      status: 'picked';
      file: ScanUploadFile;
    };

export interface ScanOptions {
  /** Default 20. */
  maxPages?: number;
  /** Skip the picker fallback (caller only wants a real scan). */
  noFallback?: boolean;
}

export interface NativeScanResult {
  cancelled: boolean;
  pages?: { uri: string; text?: string; width?: number; height?: number }[];
  pdfUri?: string | null;
}

export interface ScannerNativeModule {
  isAvailable(): boolean;
  scan(options: { maxPages?: number; recognizeText?: boolean }): Promise<NativeScanResult>;
  /** On-device text from one image file. Missing on builds made before it existed. */
  recognizeImage?(uri: string): Promise<string>;
}
