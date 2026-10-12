/**
 * BUG-014 tests — profile picture pick + upload glue.
 *
 * Covers: upload success (FormData built, NO manual Content-Type header, auth
 * header present), cancelled pick, invalid file type (including Android
 * content:// URIs with no extension), oversize pre-check (no request sent),
 * and backend/network error paths.
 */

import {
  pickProfileImage,
  uploadProfileImage,
  MAX_PROFILE_IMAGE_BYTES,
} from '../profileImageService';

// --- Mocks -------------------------------------------------------------

jest.mock('expo-image-picker', () => ({
  requestMediaLibraryPermissionsAsync: jest.fn(),
  launchImageLibraryAsync: jest.fn(),
}));

jest.mock('@/lib/api/authService', () => ({
  __esModule: true,
  default: {
    getAccessToken: jest.fn(),
  },
}));

import * as ImagePicker from 'expo-image-picker';
import authService from '@/lib/api/authService';

const requestPermission = ImagePicker.requestMediaLibraryPermissionsAsync as jest.Mock;
const launchPicker = ImagePicker.launchImageLibraryAsync as jest.Mock;
const getAccessToken = authService.getAccessToken as jest.Mock;

// Deterministic FormData stub so we can inspect the appended file part
// (jsdom's FormData would coerce the RN-style {uri, name, type} object).
class MockFormData {
  parts: Record<string, any> = {};
  append(key: string, value: any) {
    this.parts[key] = value;
  }
}

const realFetch = global.fetch;

beforeEach(() => {
  jest.clearAllMocks();
  (global as any).FormData = MockFormData;
  process.env.EXPO_PUBLIC_API_URL = 'https://api.example.com/api/v2';
  getAccessToken.mockResolvedValue('token-123');
  requestPermission.mockResolvedValue({ status: 'granted' });
});

afterEach(() => {
  global.fetch = realFetch;
});

function mockFetchOnce(payload: any, ok = true, status = 200) {
  return jest.fn().mockResolvedValue({
    ok,
    status,
    json: async () => payload,
  }) as any;
}

/** Upload flow now makes TWO fetch calls: (1) read the local file:// uri into
 *  a Blob (SDK 57 expo/fetch rejects RN's {uri} FormData convention), (2) the
 *  multipart upload. Queue: [localFileResponse, uploadResponse]. */
function mockFetchQueue(localFileResponse: any, uploadResponse: any) {
  let call = 0;
  return jest.fn().mockImplementation(() => {
    call += 1;
    if (call === 1) {
      return Promise.resolve({
        ok: true,
        blob: async () => new Blob(['fake-image-bytes'], { type: 'image/jpeg' }),
      });
    }
    return Promise.resolve({
      ok: uploadResponse.ok ?? true,
      status: uploadResponse.status ?? 200,
      json: uploadResponse.json ?? (async () => uploadResponse.jsonPayload),
    });
  }) as any;
}

const UPLOAD_OK = { jsonPayload: { success: true, imageUrl: 'data:image/jpeg;base64,AAA' } };

// --- pickProfileImage ---------------------------------------------------

describe('pickProfileImage', () => {
  it('denies the pick when photo-library permission is not granted', async () => {
    requestPermission.mockResolvedValue({ status: 'denied' });

    const result = await pickProfileImage();

    expect(result).toMatchObject({ picked: false, reason: 'permission-denied' });
    expect(launchPicker).not.toHaveBeenCalled();
  });

  it('reports a cancelled pick without an error message', async () => {
    launchPicker.mockResolvedValue({ canceled: true, assets: null });

    const result = await pickProfileImage();

    expect(result).toEqual({ picked: false, reason: 'canceled' });
  });

  it('accepts a regular iOS file URI with extension', async () => {
    launchPicker.mockResolvedValue({
      canceled: false,
      assets: [
        {
          uri: 'file:///var/mobile/Library/ImagePicker/ABC.jpg',
          mimeType: 'image/jpeg',
          fileName: 'ABC.jpg',
          fileSize: 120_000,
        },
      ],
    });

    const result = await pickProfileImage();

    expect(result.picked).toBe(true);
    expect(result.image).toMatchObject({
      uri: 'file:///var/mobile/Library/ImagePicker/ABC.jpg',
      mimeType: 'image/jpeg',
      fileName: 'ABC.jpg',
    });
  });

  it('accepts an Android content:// URI with no extension (BUG-014 Android rejection)', async () => {
    // Old code did uri.split('.').pop() -> whole URI -> "Invalid File Type".
    launchPicker.mockResolvedValue({
      canceled: false,
      assets: [
        {
          uri: 'content://media/external/images/media/123',
          mimeType: 'image/jpeg',
          fileName: null,
          fileSize: 200_000,
        },
      ],
    });

    const result = await pickProfileImage();

    expect(result.picked).toBe(true);
    expect(result.image?.mimeType).toBe('image/jpeg');
    expect(result.image?.fileName).toContain('.jpg');
  });

  it('falls back to the URI extension when the picker reports no mimeType', async () => {
    launchPicker.mockResolvedValue({
      canceled: false,
      assets: [{ uri: 'file:///tmp/photo.PNG', fileSize: 1_000 }],
    });

    const result = await pickProfileImage();

    expect(result.picked).toBe(true);
    expect(result.image?.mimeType).toBe('image/png');
  });

  it('rejects unsupported file types', async () => {
    launchPicker.mockResolvedValue({
      canceled: false,
      assets: [
        { uri: 'file:///tmp/movie.gif', mimeType: 'image/gif', fileSize: 1_000 },
      ],
    });

    const result = await pickProfileImage();

    expect(result).toMatchObject({ picked: false, reason: 'invalid-type' });
  });

  it('rejects images larger than the 5MB backend cap before any request', async () => {
    launchPicker.mockResolvedValue({
      canceled: false,
      assets: [
        {
          uri: 'file:///tmp/huge.jpg',
          mimeType: 'image/jpeg',
          fileSize: MAX_PROFILE_IMAGE_BYTES + 1,
        },
      ],
    });

    const result = await pickProfileImage();

    expect(result).toMatchObject({ picked: false, reason: 'too-large' });
  });

  it('survives a picker crash', async () => {
    launchPicker.mockRejectedValue(new Error('launcher unavailable'));

    const result = await pickProfileImage();

    expect(result).toMatchObject({ picked: false, reason: 'picker-error' });
  });
});

// --- uploadProfileImage ---------------------------------------------------

describe('uploadProfileImage', () => {
  const image = {
    uri: 'file:///tmp/pic.jpg',
    mimeType: 'image/jpeg',
    fileName: 'pic.jpg',
    fileSize: 10_000,
  };

  it('POSTs multipart FormData (Blob part) with auth and WITHOUT a manual Content-Type header', async () => {
    const fetchMock = mockFetchQueue(
      { ok: true }, // local file read
      UPLOAD_OK
    );
    global.fetch = fetchMock;

    const result = await uploadProfileImage(image);

    expect(result).toEqual({
      uploaded: true,
      imageUrl: 'data:image/jpeg;base64,AAA',
    });
    // two calls: local file:// read into a Blob, then the upload
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[0][0]).toBe(image.uri);

    const [url, init] = fetchMock.mock.calls[1];
    expect(url).toBe('https://api.example.com/api/v2/user/image-upload');
    expect(init.method).toBe('POST');
    // Root cause of BUG-014: a manual "multipart/form-data" header (without
    // the boundary) made multer unable to parse the body. It must never be
    // set by hand.
    expect(init.headers).toBeDefined();
    expect(Object.keys(init.headers)).not.toContain('Content-Type');
    expect(Object.keys(init.headers)).not.toContain('content-type');
    expect(init.headers.Authorization).toBe('Bearer token-123');

    expect(init.body).toBeInstanceOf(MockFormData);
    // SDK 57: the part must be a Blob (the RN {uri,name,type} convention
    // throws "Unsupported FormDataPart implementation" in expo/fetch)
    expect(init.body.parts.file).toBeInstanceOf(Blob);
  });

  it('surfaces backend error payloads', async () => {
    global.fetch = mockFetchQueue(
      { ok: true },
      { ok: false, status: 400, jsonPayload: { success: false, error: 'File size too large. Maximum size is 5MB.' } }
    );

    const result = await uploadProfileImage(image);

    expect(result).toEqual({
      uploaded: false,
      error: 'File size too large. Maximum size is 5MB.',
    });
  });

  it('surfaces a success:false payload with HTTP 200', async () => {
    global.fetch = mockFetchQueue({ ok: true }, { jsonPayload: { success: false, error: 'No file provided' } });

    const result = await uploadProfileImage(image);

    expect(result).toMatchObject({ uploaded: false, error: 'No file provided' });
  });

  it('handles network failures without throwing', async () => {
    global.fetch = jest.fn().mockRejectedValue(new Error('Network request failed'));

    const result = await uploadProfileImage(image);

    expect(result).toMatchObject({ uploaded: false, error: 'Network request failed' });
  });

  it('handles a non-JSON error body', async () => {
    global.fetch = mockFetchQueue(
      { ok: true },
      {
        ok: false,
        status: 502,
        json: async () => {
          throw new Error('Unexpected token');
        },
      }
    );

    const result = await uploadProfileImage(image);

    expect(result).toMatchObject({ uploaded: false, error: 'Upload failed (502)' });
  });
});
