/**
 * Platform-neutral "long job in progress" surface:
 *  - iOS: Live Activity (Lock Screen + Dynamic Island).
 *  - Android: ongoing progress notification, then a tappable "ready" one.
 *  - Elsewhere / without native support: no-op.
 *
 * Used by course generation (kind "course") and reusable for quiz generation
 * (kind "quiz"). All calls are fire-and-forget safe: they never throw.
 */
import { Platform } from 'react-native';
import { courseDeepLink, courseRoute } from './constants';
import {
  dismissAndroidProgressNotification,
  showAndroidProgressNotification,
} from './androidProgressNotification';
import { endLiveActivity, startLiveActivity, updateLiveActivity } from './liveActivity';
import type { ProgressKind, ProgressState } from './types';

interface Tracked {
  kind: ProgressKind;
  refId: string;
  title: string;
  /** iOS activity id; null when no activity could be started. */
  activityId: string | null;
  lastPercent: number;
  lastStatus: string;
  lastSentAt: number;
  ended: boolean;
}

const tracked = new Map<string, Tracked>();
const key = (kind: string, refId: string) => `${kind}:${refId}`;

/** Android re-posts are throttled: only on a 5-point move or a new status line, at most every 1.5s. */
const ANDROID_MIN_STEP = 5;
const ANDROID_MIN_INTERVAL_MS = 1500;

const FALLBACK_LINK = 'learnrithm://dashboard';

export type ProgressSurface = 'live-activity' | 'notification' | 'none';

export function progressSurface(): ProgressSurface {
  if (Platform.OS === 'ios') return 'live-activity';
  if (Platform.OS === 'android') return 'notification';
  return 'none';
}

export function courseActivityTitle(subject?: string | null): string {
  const s = (subject || '').trim();
  return s ? `Building your ${s} course` : 'Building your course';
}

export async function startProgress(
  kind: ProgressKind,
  refId: string,
  title: string,
  state: ProgressState = { percent: 0 }
): Promise<void> {
  if (!refId) return;
  const k = key(kind, refId);
  const existing = tracked.get(k);
  if (existing && !existing.ended) return; // already running (screen re-mount)

  const entry: Tracked = {
    kind,
    refId,
    title,
    activityId: null,
    lastPercent: state.percent,
    lastStatus: state.statusText ?? '',
    lastSentAt: Date.now(),
    ended: false,
  };
  tracked.set(k, entry);

  try {
    if (Platform.OS === 'ios') {
      entry.activityId = startLiveActivity(kind, refId, title, state, FALLBACK_LINK);
    } else if (Platform.OS === 'android') {
      await showAndroidProgressNotification({ kind, refId, title, phase: 'building', state });
    }
  } catch {
    /* never block the caller */
  }
}

export async function updateProgress(kind: ProgressKind, refId: string, state: ProgressState): Promise<void> {
  const entry = tracked.get(key(kind, refId));
  if (!entry || entry.ended) return;
  // Never move backwards (mirrors the in-app bar's monotonic guard).
  const percent = Math.max(entry.lastPercent, Math.min(100, state.percent));
  const statusText = state.statusText ?? entry.lastStatus;
  const next = { ...state, percent, statusText };

  try {
    if (Platform.OS === 'ios') {
      if (!entry.activityId) return;
      if (percent === entry.lastPercent && statusText === entry.lastStatus) return;
      entry.lastPercent = percent;
      entry.lastStatus = statusText;
      await updateLiveActivity(entry.activityId, 'building', next, FALLBACK_LINK);
    } else if (Platform.OS === 'android') {
      const now = Date.now();
      const moved = percent - entry.lastPercent >= ANDROID_MIN_STEP || statusText !== entry.lastStatus;
      if (!moved || now - entry.lastSentAt < ANDROID_MIN_INTERVAL_MS) return;
      entry.lastPercent = percent;
      entry.lastStatus = statusText;
      entry.lastSentAt = now;
      await showAndroidProgressNotification({
        kind,
        refId,
        title: entry.title,
        phase: 'building',
        state: next,
      });
    }
  } catch {
    /* ignore */
  }
}

/**
 * Job finished. `deepLink` (learnrithm://...) is used on iOS, `destination`
 * (router path) on Android. The ready state stays visible for a while so the
 * user can tap it.
 */
export async function completeProgress(
  kind: ProgressKind,
  refId: string,
  target: { deepLink?: string; destination?: string; statusText?: string } = {}
): Promise<void> {
  const entry = tracked.get(key(kind, refId));
  if (!entry || entry.ended) return;
  entry.ended = true;
  const state: ProgressState = { percent: 100, statusText: target.statusText ?? 'Tap to open' };
  try {
    if (Platform.OS === 'ios' && entry.activityId) {
      await endLiveActivity(entry.activityId, 'ready', state, target.deepLink ?? FALLBACK_LINK, 30 * 60);
    } else if (Platform.OS === 'android') {
      await showAndroidProgressNotification({
        kind,
        refId,
        title: entry.title,
        phase: 'ready',
        state,
        destination: target.destination,
      });
    }
  } catch {
    /* ignore */
  } finally {
    tracked.delete(key(kind, refId));
  }
}

export async function failProgress(kind: ProgressKind, refId: string, message?: string): Promise<void> {
  const entry = tracked.get(key(kind, refId));
  if (!entry || entry.ended) return;
  entry.ended = true;
  const state: ProgressState = {
    percent: entry.lastPercent,
    statusText: message || 'Something went wrong — open the app to try again',
  };
  try {
    if (Platform.OS === 'ios' && entry.activityId) {
      await endLiveActivity(entry.activityId, 'failed', state, FALLBACK_LINK, 5 * 60);
    } else if (Platform.OS === 'android') {
      // The user is in the app looking at the error card; just clear the ongoing notice.
      await dismissAndroidProgressNotification(kind, refId);
    }
  } catch {
    /* ignore */
  } finally {
    tracked.delete(key(kind, refId));
  }
}

/** User cancelled: remove everything immediately. */
export async function cancelProgress(kind: ProgressKind, refId: string): Promise<void> {
  const entry = tracked.get(key(kind, refId));
  if (!entry) return;
  entry.ended = true;
  try {
    if (Platform.OS === 'ios' && entry.activityId) {
      await endLiveActivity(entry.activityId, 'failed', { percent: entry.lastPercent, statusText: 'Cancelled' }, FALLBACK_LINK, 0);
    } else if (Platform.OS === 'android') {
      await dismissAndroidProgressNotification(kind, refId);
    }
  } catch {
    /* ignore */
  } finally {
    tracked.delete(key(kind, refId));
  }
}

// ---- Course-generation convenience wrappers ------------------------------

export const startCourseProgress = (jobId: string, subject?: string | null) =>
  startProgress('course', jobId, courseActivityTitle(subject), { percent: 0, statusText: 'Getting started…' });

export const updateCourseProgress = (jobId: string, state: ProgressState) =>
  updateProgress('course', jobId, state);

export const completeCourseProgress = (jobId: string, courseId: string | null) =>
  completeProgress('course', jobId, courseId
    ? { deepLink: courseDeepLink(courseId), destination: courseRoute(courseId) }
    : {});

export const failCourseProgress = (jobId: string, message?: string) => failProgress('course', jobId, message);
export const cancelCourseProgress = (jobId: string) => cancelProgress('course', jobId);

export function isTrackingProgress(kind: ProgressKind, refId: string): boolean {
  const e = tracked.get(key(kind, refId));
  return Boolean(e && !e.ended);
}

/** Test-only reset. */
export function __resetProgressForTests() {
  tracked.clear();
}
