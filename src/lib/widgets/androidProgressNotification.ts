/**
 * Android stand-in for the iOS Live Activity: one ongoing ("sticky")
 * notification per job, re-posted under the same identifier as progress moves
 * ("Building your Biology course · 60%"), then replaced by a normal,
 * tappable "ready" notification that deep-links to the course.
 *
 * Limitation: expo-notifications has no Android progress-bar style, so the
 * percentage is in the text (plus a text bar). The channel is LOW importance
 * so updates don't buzz or pop up.
 */
import { Platform } from 'react-native';
import { ANDROID_PROGRESS_CHANNEL_ID } from './constants';
import type { ProgressPhase, ProgressState } from './types';

type NotificationsModule = typeof import('expo-notifications');

function getNotifications(): NotificationsModule | null {
  if (Platform.OS !== 'android') return null;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('expo-notifications');
  } catch {
    return null;
  }
}

let channelReady: Promise<void> | null = null;

function ensureChannel(N: NotificationsModule): Promise<void> {
  if (!channelReady) {
    channelReady = N.setNotificationChannelAsync(ANDROID_PROGRESS_CHANNEL_ID, {
      name: 'Course & quiz progress',
      description: 'Shows progress while Learnrithm builds your course or quiz.',
      importance: N.AndroidImportance.LOW,
      vibrationPattern: null,
      enableVibrate: false,
      showBadge: false,
    })
      .then(() => undefined)
      .catch(() => {
        channelReady = null;
      });
  }
  return channelReady;
}

export function progressNotificationId(kind: string, refId: string) {
  return `progress-${kind}-${refId}`;
}

export function textBar(percent: number, width = 10): string {
  const filled = Math.round((Math.max(0, Math.min(100, percent)) / 100) * width);
  return '▰'.repeat(filled) + '▱'.repeat(width - filled);
}

export interface AndroidProgressNotice {
  kind: string;
  refId: string;
  title: string;
  phase: ProgressPhase;
  state: ProgressState;
  /** Router path opened on tap, e.g. /course/detail/<id>. */
  destination?: string;
}

/** Returns false when notifications aren't available (non-Android, no module). */
export async function showAndroidProgressNotification(n: AndroidProgressNotice): Promise<boolean> {
  const N = getNotifications();
  if (!N) return false;
  try {
    await ensureChannel(N);
    const pct = Math.round(Math.max(0, Math.min(100, n.state.percent)));
    const building = n.phase === 'building';
    const title = building
      ? `${n.title} · ${pct}%`
      : n.phase === 'ready'
        ? n.kind === 'quiz'
          ? 'Your quiz is ready'
          : 'Your course is ready'
        : `${n.title} — failed`;
    const body = building
      ? `${textBar(pct)}  ${n.state.statusText || 'Working on it…'}`
      : n.state.statusText || (n.phase === 'ready' ? 'Tap to open' : 'Tap to try again');

    await N.scheduleNotificationAsync({
      identifier: progressNotificationId(n.kind, n.refId),
      content: {
        title,
        body,
        sticky: building,
        autoDismiss: !building,
        sound: false,
        data: {
          type: 'generation_progress',
          kind: n.kind,
          refId: n.refId,
          ...(n.destination ? { destination: n.destination } : {}),
        },
      },
      trigger: { channelId: ANDROID_PROGRESS_CHANNEL_ID },
    });
    return true;
  } catch (error) {
    console.warn('[widgets] progress notification failed:', error);
    return false;
  }
}

export async function dismissAndroidProgressNotification(kind: string, refId: string): Promise<void> {
  const N = getNotifications();
  if (!N) return;
  try {
    await N.dismissNotificationAsync(progressNotificationId(kind, refId));
  } catch {
    /* already gone */
  }
}
