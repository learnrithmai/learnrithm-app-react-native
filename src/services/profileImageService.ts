/**
 * Profile picture pick + upload glue for the Profile screen (BUG-014).
 *
 * Root causes fixed here (previously inline in src/app/profile.tsx):
 *
 * 1. The upload fetch set `Content-Type: multipart/form-data` manually.
 *    React Native generates the full header (including the `boundary=`) for a
 *    FormData body ONLY when no Content-Type header was provided. A manual
 *    header without the boundary makes the backend's multer fail to parse the
 *    body -> `req.file` is undefined -> 400 "No file provided".
 *
 * 2. The PNG/JPG check used the URI file extension. Android returns
 *    `content://media/external/images/media/123` style URIs with no extension,
 *    so `uri.split('.').pop()` returned the whole URI and EVERY Android photo
 *    was rejected with "Invalid File Type" before the upload ever started.
 *    The OS-reported `asset.mimeType` is now used instead, with the extension
 *    kept only as a fallback.
 *
 * 3. No photo-library permission was requested before launching the picker.
 *
 * Backend contract (backend/src/controllers/user-controller.ts uploadProfileImage):
 *   POST {API}/user/image-upload  (multipart field "file", 5MB max)
 *   -> 200 { success: true, imageUrl: <string>, message }
 *   -> 400 { success: false, error }
 *
 * NOTE ON TYPES: outcomes are FLAT objects (`picked`/`uploaded` booleans) on
 * purpose. The repo compiles TypeScript non-strict (strict:false) with TS
 * 6.0.3, which currently loses cross-module discriminated-union narrowing —
 * a union result type here would make every `result.reason` access a TS2339
 * compile error in profile.tsx.
 */

import * as ImagePicker from 'expo-image-picker';
import authService from '@/lib/api/authService';

/** Must stay in sync with backend user-controller.ts (5MB). */
export const MAX_PROFILE_IMAGE_BYTES = 5 * 1024 * 1024;

const ALLOWED_MIME_TYPES = ['image/png', 'image/jpeg', 'image/jpg'];

export type PickedProfileImage = {
  uri: string;
  mimeType: string;
  fileName: string;
  fileSize: number | null;
};

export type PickProfileImageResult = {
  /** true when an image is available in `image`; false on cancel/failure. */
  picked: boolean;
  image?: PickedProfileImage;
  reason?: 'canceled' | 'permission-denied' | 'invalid-type' | 'too-large' | 'picker-error';
  /** User-facing message for the failure reason. */
  message?: string;
};

export type UploadProfileImageResult = {
  /** true when the backend accepted the image (`imageUrl` set). */
  uploaded: boolean;
  imageUrl?: string;
  error?: string;
};

/** Best-effort mime type from a file URI (extension fallback only). */
function mimeFromUri(uri: string): string | null {
  const path = uri.split('?')[0].split('#')[0];
  const ext = path.split('.').pop()?.toLowerCase();
  if (ext === 'png') return 'image/png';
  if (ext === 'jpg' || ext === 'jpeg') return 'image/jpeg';
  return null;
}

export async function requestLibraryPermission(): Promise<boolean> {
  const response = await ImagePicker.requestMediaLibraryPermissionsAsync();
  return response.status === 'granted';
}

/**
 * Ask for photo-library access, launch the picker, and validate the selected
 * asset. Never throws; cancelled picks are reported as `reason: 'canceled'`
 * so the caller can stay silent.
 */
export async function pickProfileImage(): Promise<PickProfileImageResult> {
  let permissionGranted = true;
  try {
    permissionGranted = await requestLibraryPermission();
  } catch {
    // If the permission module is unavailable let the picker surface its own
    // error path; most launchers fall back to a system prompt.
  }
  if (!permissionGranted) {
    return {
      picked: false,
      reason: 'permission-denied',
      message:
        'Photo library access is needed to choose a profile picture. Enable it in Settings.',
    };
  }

  let result: ImagePicker.ImagePickerResult;
  try {
    result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: false,
      quality: 1,
    });
  } catch (error) {
    return {
      picked: false,
      reason: 'picker-error',
      message: error instanceof Error ? error.message : undefined,
    };
  }

  if (result.canceled) {
    return { picked: false, reason: 'canceled' };
  }

  const asset = result.assets && result.assets[0];
  if (!asset || !asset.uri) {
    return {
      picked: false,
      reason: 'picker-error',
      message: 'No image was selected.',
    };
  }

  // Prefer the OS-reported mime type; Android content:// URIs have no
  // extension so the old extension-only check rejected every Android photo.
  const mimeType = (asset.mimeType || '').toLowerCase() || mimeFromUri(asset.uri);
  if (!mimeType || !ALLOWED_MIME_TYPES.includes(mimeType)) {
    return {
      picked: false,
      reason: 'invalid-type',
      message: 'Please select a PNG or JPG image file.',
    };
  }

  if (typeof asset.fileSize === 'number' && asset.fileSize > MAX_PROFILE_IMAGE_BYTES) {
    return {
      picked: false,
      reason: 'too-large',
      message: 'That image is larger than 5MB. Please choose a smaller photo.',
    };
  }

  const rawName = asset.fileName || asset.uri.split('/').pop() || 'profile';
  const defaultExt = mimeType === 'image/png' ? 'png' : 'jpg';
  const fileName = rawName.includes('.') ? rawName : `${rawName}.${defaultExt}`;

  return {
    picked: true,
    image: {
      uri: asset.uri,
      mimeType,
      fileName,
      fileSize: typeof asset.fileSize === 'number' ? asset.fileSize : null,
    },
  };
}

/**
 * Upload the picked image. Deliberately does NOT set a Content-Type header:
 * React Native adds "multipart/form-data; boundary=..." itself for FormData
 * bodies, and a manual header without the boundary breaks the backend parser.
 *
 * SDK 57 GOTCHA (the "Unsupported FormDataPart implementation" error): the
 * global fetch is now Expo's WinterCG implementation, whose FormData converter
 * accepts strings/Blobs/bytes()-objects only — the RN `{uri,name,type}`
 * convention throws (expo/winter convertFormData.ts). So the local file is
 * read into a Blob first (RN fetch reads local file:// uris), which also
 * carries the mime type into the multipart part.
 */
export async function uploadProfileImage(
  image: PickedProfileImage
): Promise<UploadProfileImageResult> {
  try {
    const fileResponse = await fetch(image.uri);
    const blob = await fileResponse.blob();

    const formData = new FormData();
    formData.append('file', blob, image.fileName || 'profile.jpg');

    const apiUrl =
      process.env.EXPO_PUBLIC_API_URL || 'http://localhost:5000/api/v2';
    const accessToken = await authService.getAccessToken();

    const response = await fetch(`${apiUrl}/user/image-upload`, {
      method: 'POST',
      headers: accessToken
        ? { Authorization: `Bearer ${accessToken}` }
        : undefined,
      body: formData,
    });

    let payload: any = null;
    try {
      payload = await response.json();
    } catch {
      // Non-JSON body; fall through to the status-based error below.
    }

    if (!response.ok) {
      return {
        uploaded: false,
        error: (payload && payload.error) || `Upload failed (${response.status})`,
      };
    }
    if (!payload || !payload.success || !payload.imageUrl) {
      return {
        uploaded: false,
        error: (payload && payload.error) || 'Upload failed',
      };
    }

    return { uploaded: true, imageUrl: payload.imageUrl };
  } catch (error) {
    return {
      uploaded: false,
      error:
        error instanceof Error
          ? error.message
          : 'Failed to upload profile picture. Please try again.',
    };
  }
}
