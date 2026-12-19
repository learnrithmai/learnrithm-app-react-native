const mockScanner: { isAvailable: jest.Mock; scan: jest.Mock; recognizeImage?: jest.Mock } = {
  isAvailable: jest.fn(() => true),
  scan: jest.fn(),
  recognizeImage: jest.fn(),
};
let mockNative = true;
jest.mock('expo-modules-core', () => ({
  requireOptionalNativeModule: jest.fn((name: string) =>
    mockNative && name === 'LearnrithmScanner' ? mockScanner : null
  ),
}));
const mockWrite = jest.fn((..._args: unknown[]) => Promise.resolve());
jest.mock('expo-file-system/legacy', () => ({
  cacheDirectory: 'file:///cache/',
  writeAsStringAsync: (...args: unknown[]) => mockWrite(...args),
}));

import { imageFileToNotesFile, isImageFile } from '../imageText';

const PHOTO = { uri: 'file:///pics/notes.jpg', mimeType: 'image/jpeg', name: 'notes.jpg' };

beforeEach(() => {
  jest.clearAllMocks();
  mockNative = true;
  mockScanner.recognizeImage = jest.fn();
});

describe('isImageFile', () => {
  it('detects images by mime type or extension', () => {
    expect(isImageFile({ mimeType: 'image/png' })).toBe(true);
    expect(isImageFile({ name: 'IMG_1.HEIC' })).toBe(true);
    expect(isImageFile({ mimeType: 'application/pdf', name: 'a.pdf' })).toBe(false);
  });
});

describe('imageFileToNotesFile', () => {
  it('leaves non-images alone', async () => {
    expect(await imageFileToNotesFile({ uri: 'file:///a.pdf', mimeType: 'application/pdf', name: 'a.pdf' })).toEqual({ status: 'not_image' });
    expect(mockScanner.recognizeImage).not.toHaveBeenCalled();
  });

  it('turns a photo with text into a text file', async () => {
    mockScanner.recognizeImage!.mockResolvedValue('Mitosis has four stages: prophase, metaphase, anaphase, telophase.');
    const out = await imageFileToNotesFile(PHOTO);
    expect(mockScanner.recognizeImage).toHaveBeenCalledWith(PHOTO.uri);
    expect(out.status).toBe('ready');
    if (out.status === 'ready') {
      expect(out.file.mimeType).toBe('text/plain');
      expect(out.file.uri).toMatch(/^file:\/\/\/cache\//);
    }
    expect(mockWrite).toHaveBeenCalledTimes(1);
  });

  it('reports no_text when the photo has no readable text', async () => {
    mockScanner.recognizeImage!.mockResolvedValue('');
    expect(await imageFileToNotesFile(PHOTO)).toEqual({ status: 'no_text' });
  });

  it('treats a native failure as no text, never throws', async () => {
    mockScanner.recognizeImage!.mockRejectedValue(new Error('boom'));
    expect(await imageFileToNotesFile(PHOTO)).toEqual({ status: 'no_text' });
  });

  it('is unsupported on builds without the reader', async () => {
    delete mockScanner.recognizeImage;
    expect(await imageFileToNotesFile(PHOTO)).toEqual({ status: 'unsupported' });
    mockNative = false;
    expect(await imageFileToNotesFile(PHOTO)).toEqual({ status: 'unsupported' });
  });
});
