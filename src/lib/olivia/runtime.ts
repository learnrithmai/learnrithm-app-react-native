/**
 * Real dependencies for OliviaSession: the Anam SDK over react-native-webrtc,
 * expo-audio routing, the avatar API and the native bridge. Kept apart from
 * session.ts so the state machine stays free of native imports.
 */
import '@/services/anam/setup'; // registerGlobals() must run before createClient()
import { PermissionsAndroid, Platform } from 'react-native';
import { mediaDevices } from 'react-native-webrtc';
import { createClient } from '@anam-ai/js-sdk';
import { avatarApi } from '@/lib/api/avatarApi';
import { getOliviaNative } from './native';
import { OliviaSession, type OliviaDeps } from './session';

/**
 * Picture in Picture for her video when the app is backgrounded (iOS 15+,
 * react-native-webrtc's RTCView `iosPIP`). On unless EXPO_PUBLIC_OLIVIA_PIP
 * is "false"; only used on binaries that can run the session in the
 * background at all.
 */
export const OLIVIA_PIP_FLAG = process.env.EXPO_PUBLIC_OLIVIA_PIP !== 'false';

/**
 * Starting a session without opening the app (iOS 18 AudioRecordingIntent /
 * Control Center control). Investigated, not built: the WebRTC stack and the
 * session live in the React Native runtime, which is not up when an intent
 * launches the app headlessly. Leave false.
 */
export const OLIVIA_HEADLESS_START = false;

export function isOliviaPipSupported(hasNativeBackground: boolean): boolean {
  if (!OLIVIA_PIP_FLAG || Platform.OS !== 'ios' || !hasNativeBackground) return false;
  return parseInt(String(Platform.Version), 10) >= 15;
}

async function applyAudio(speaker: boolean, background: boolean): Promise<boolean> {
  if (Platform.OS !== 'ios') return true;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { setAudioModeAsync } = require('expo-audio');
    await setAudioModeAsync({
      allowsRecording: true, // keep the mic live (playAndRecord category)
      playsInSilentMode: true, // mute switch must not silence the teacher
      shouldRouteThroughEarpiece: !speaker,
      shouldPlayInBackground: background,
      ...(background ? { allowsBackgroundRecording: true } : {}),
      interruptionMode: 'doNotMix',
    });
    return true;
  } catch (e: any) {
    console.log('[Tutor] speaker routing unavailable:', e?.message);
    return false;
  }
}

/** Give the normal app audio mode back when the session ends. */
async function restoreAudio(): Promise<void> {
  if (Platform.OS !== 'ios') return;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { setAudioModeAsync } = require('expo-audio');
    await setAudioModeAsync({
      allowsRecording: false,
      playsInSilentMode: true,
      shouldRouteThroughEarpiece: true,
      shouldPlayInBackground: false,
      interruptionMode: 'mixWithOthers',
    });
  } catch {}
}

export function createOliviaDeps(): OliviaDeps {
  const native = getOliviaNative();
  return {
    startSession: (input) => avatarApi.startTutorSession(input),
    settleSession: (sessionId) => avatarApi.settleTutorSession(sessionId),
    requestMicPermission: async () => {
      if (Platform.OS !== 'android') return true;
      const granted = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.RECORD_AUDIO!);
      return granted === PermissionsAndroid.RESULTS.GRANTED;
    },
    getUserMedia: () => mediaDevices.getUserMedia({ audio: true } as any),
    createClient: (token) => createClient(token) as any,
    applyAudio,
    restoreAudio,
    native,
    pipEnabled: isOliviaPipSupported(Boolean(native)),
  };
}

export function createOliviaSession(): OliviaSession {
  return new OliviaSession(createOliviaDeps());
}
