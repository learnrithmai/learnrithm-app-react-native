/**
 * iOS Live Activity wrapper around modules/learnrithm-live-activity.
 * Every function no-ops (returns null/false) when the native module is not
 * in the binary or the user disabled Live Activities.
 *
 * Push tokens: each activity is requested with pushType .token; whenever iOS
 * issues/rotates its token we POST it so the backend can keep updating the
 * activity over APNs while the app is closed. 404s (endpoint not deployed
 * yet) and other failures are ignored.
 */
import apiClient from '@/lib/api/client';
import { LIVE_ACTIVITY_TOKEN_ENDPOINT } from './constants';
import { getLiveActivityModule, type ProgressStateRecord } from './native';
import type { ProgressKind, ProgressPhase, ProgressState } from './types';

let tokenSubscription: { remove(): void } | null = null;
const sentTokens = new Set<string>();

export function isLiveActivitySupported(): boolean {
  const mod = getLiveActivityModule();
  if (!mod) return false;
  try {
    return Boolean(mod.areActivitiesEnabled());
  } catch {
    return false;
  }
}

export function toRecord(phase: ProgressPhase, state: ProgressState, deepLink: string): ProgressStateRecord {
  const record: ProgressStateRecord = {
    progress: Math.max(0, Math.min(1, (state.percent || 0) / 100)),
    statusText: state.statusText ?? '',
    phase,
    deepLink,
  };
  if (typeof state.completed === 'number') record.completed = state.completed;
  if (typeof state.total === 'number') record.total = state.total;
  return record;
}

export async function postLiveActivityToken(payload: {
  activityId: string;
  pushToken: string;
  kind: string;
  jobId: string;
}): Promise<void> {
  const key = `${payload.activityId}:${payload.pushToken}`;
  if (sentTokens.has(key)) return;
  sentTokens.add(key);
  try {
    await apiClient.post(LIVE_ACTIVITY_TOKEN_ENDPOINT, payload);
  } catch (error: any) {
    const status = error?.response?.status;
    if (status !== 404) {
      // Allow a retry on the next token event for transient failures.
      sentTokens.delete(key);
      console.warn('[widgets] live-activity token upload failed:', status ?? error?.message);
    }
  }
}

export function ensureLiveActivityTokenListener() {
  if (tokenSubscription) return;
  const mod = getLiveActivityModule();
  if (!mod?.addListener) return;
  try {
    tokenSubscription = mod.addListener('onPushToken', (e) => {
      if (!e?.activityId || !e?.pushToken) return;
      postLiveActivityToken({
        activityId: e.activityId,
        pushToken: e.pushToken,
        kind: e.kind,
        jobId: e.refId,
      });
    });
  } catch {
    tokenSubscription = null;
  }
}

export function startLiveActivity(
  kind: ProgressKind,
  refId: string,
  title: string,
  state: ProgressState,
  deepLink: string
): string | null {
  const mod = getLiveActivityModule();
  if (!mod) return null;
  try {
    if (!mod.areActivitiesEnabled()) return null;
    ensureLiveActivityTokenListener();
    return mod.start(kind, refId, title, toRecord('building', state, deepLink)) ?? null;
  } catch (error) {
    console.warn('[widgets] Live Activity start failed:', error);
    return null;
  }
}

export async function updateLiveActivity(
  activityId: string,
  phase: ProgressPhase,
  state: ProgressState,
  deepLink: string
): Promise<boolean> {
  const mod = getLiveActivityModule();
  if (!mod) return false;
  try {
    return await mod.update(activityId, toRecord(phase, state, deepLink));
  } catch {
    return false;
  }
}

export async function endLiveActivity(
  activityId: string,
  phase: ProgressPhase,
  state: ProgressState,
  deepLink: string,
  dismissAfterSeconds: number
): Promise<boolean> {
  const mod = getLiveActivityModule();
  if (!mod) return false;
  try {
    return await mod.end(activityId, toRecord(phase, state, deepLink), dismissAfterSeconds);
  } catch {
    return false;
  }
}

export async function endAllLiveActivities(kind: ProgressKind | null = null): Promise<void> {
  const mod = getLiveActivityModule();
  if (!mod) return;
  try {
    await mod.endAll(kind);
  } catch {
    /* ignore */
  }
}

/** Test-only reset. */
export function __resetLiveActivityForTests() {
  tokenSubscription?.remove();
  tokenSubscription = null;
  sentTokens.clear();
}
