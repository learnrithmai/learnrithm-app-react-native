export * from './types';
export { getScannerModule, isScannerAvailable } from './native';
export { scanDocument, normalizePages, DEFAULT_MAX_PAGES, PICKER_FALLBACK_TYPES } from './scanDocument';
export {
  combinePageText,
  countUsableChars,
  hasUsableText,
  notesFileName,
  pagesToNotesFile,
  titleFromNotes,
  MIN_USABLE_TEXT_CHARS,
  MAX_NOTES_CHARS,
} from './notesFile';
export { scanNotesToFile, NO_TEXT_MESSAGE, type ScanNotesOutcome } from './scanNotes';
export {
  scanNotesToQuiz,
  createQuizFromNotesFile,
  type ScanQuizOutcome,
  type ScanQuizStage,
  type ScanQuizOptions,
} from './scanToQuiz';
export { imageFileToNotesFile, isImageFile, NO_IMAGE_TEXT_MESSAGE, type ImageTextOutcome } from './imageText';
