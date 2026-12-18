/**
 * Feature detection for modules/learnrithm-study-lock. Returns null when the
 * running binary does not contain it (current store builds, Expo Go, web,
 * tests), so every caller falls back to the plain in-app focus timer.
 */
import { Platform } from 'react-native';

export interface SelectionSummary {
  apps: number;
  categories: number;
  websites: number;
}

export type ScreenTimeStatus = 'approved' | 'denied' | 'notDetermined';

export interface NativeStartResult {
  ok: boolean;
  /** Epoch seconds. */
  endsAt: number;
  /** iOS: the chosen apps are shielded. */
  shielding?: boolean;
  /** iOS: why shielding is off — 'unauthorized' | 'noSelection' | 'schedule'. */
  reason?: string;
  /** Android: the pinned countdown notification is showing. */
  pinned?: boolean;
  /** Android: Do Not Disturb was switched on for the session. */
  dnd?: boolean;
}

export interface NativeActiveSession {
  sessionId: string;
  /** Epoch seconds. */
  startedAt: number;
  endsAt: number;
  course: string;
  expired: boolean;
  /** Android: 'app' | 'tile'. */
  source?: string;
  dnd?: boolean;
}

export interface StudyLockNativeModule {
  isSupported(): boolean;
  /** iOS takes (id, minutes, course); Android takes (id, minutes, course, useDnd). */
  start(sessionId: string, minutes: number, course: string | null, useDnd?: boolean): NativeStartResult;
  /** iOS takes no argument; Android takes (completed). */
  end(completed?: boolean): void;
  getActive(): NativeActiveSession | null;

  // iOS (Screen Time API)
  authorizationStatus?(): ScreenTimeStatus;
  requestAuthorization?(): Promise<ScreenTimeStatus>;
  selectionSummary?(): SelectionSummary;
  pickApps?(): Promise<SelectionSummary | null>;

  // Android
  canPostNotifications?(): boolean;
  hasDndAccess?(): boolean;
  openDndSettings?(): boolean;
  requestAddTile?(): Promise<boolean>;
}

export function getStudyLockModule(): StudyLockNativeModule | null {
  if (Platform.OS !== 'ios' && Platform.OS !== 'android') return null;
  try {
    // Lazy so merely importing this file never touches expo-modules-core.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { requireOptionalNativeModule } = require('expo-modules-core');
    return requireOptionalNativeModule('LearnrithmStudyLock') as StudyLockNativeModule | null;
  } catch {
    return null;
  }
}
