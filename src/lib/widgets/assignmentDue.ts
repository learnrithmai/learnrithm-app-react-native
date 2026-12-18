/**
 * "Assignment due today" countdown:
 *  - iOS: Live Activity (Lock Screen + Dynamic Island) with a system-ticked timer.
 *  - Android: pinned notification with a chronometer counting down to dueAt.
 *  - Without the native module (older binaries, Expo Go, web): no-op.
 *
 * Shown on the due day while the assignment isn't submitted; ended on submit,
 * and dropped once it is more than an hour past due. The iOS activity's push
 * token goes to the backend (kind 'assignment', jobId = assignmentId) through
 * the shared token listener in liveActivity.ts. Never throws.
 */
import { Platform } from 'react-native';
import { ensureLiveActivityTokenListener } from './liveActivity';
import { getDueNotificationModule, getLiveActivityModule } from './native';

export const ASSIGNMENT_DUE_GRACE_SECONDS = 60 * 60;

const SUBMITTED_STATUSES = new Set(['submitted', 'grading', 'graded', 'passed', 'failed']);

export interface DueAssignmentLike {
  id?: string;
  _id?: string;
  title?: string;
  dueDate?: string | number | Date | null;
  status?: string;
  submission?: unknown;
}

/** Shown ids → title, so submit can show "Submitted ✓" with the right title. */
const active = new Map<string, string>();

function toEpochSeconds(due: DueAssignmentLike['dueDate']): number | null {
  if (due == null || due === '') return null;
  const ms = due instanceof Date ? due.getTime() : typeof due === 'number' ? due : Date.parse(due);
  return Number.isFinite(ms) ? Math.floor(ms / 1000) : null;
}

export function isAssignmentSubmitted(a: DueAssignmentLike): boolean {
  return Boolean(a.submission) || SUBMITTED_STATUSES.has(String(a.status ?? '').toLowerCase());
}

/** Due on the local calendar day of `now`, and not more than the grace hour past due. */
export function shouldShowDueCountdown(a: DueAssignmentLike, now: Date = new Date()): boolean {
  if (isAssignmentSubmitted(a)) return false;
  const dueAt = toEpochSeconds(a.dueDate);
  if (dueAt == null) return false;
  const nowS = Math.floor(now.getTime() / 1000);
  if (nowS >= dueAt + ASSIGNMENT_DUE_GRACE_SECONDS) return false;
  const due = new Date(dueAt * 1000);
  return (
    due.getFullYear() === now.getFullYear() &&
    due.getMonth() === now.getMonth() &&
    due.getDate() === now.getDate()
  );
}

/** Start (or refresh) the countdown for one assignment. Returns true if shown. */
export function startAssignmentDueCountdown(a: DueAssignmentLike, now: Date = new Date()): boolean {
  const id = String(a.id ?? a._id ?? '');
  if (!id) return false;
  if (!shouldShowDueCountdown(a, now)) {
    // Submitted or expired since we showed it: clear it.
    if (active.has(id) || isAssignmentSubmitted(a)) void endAssignmentDueCountdown(id, isAssignmentSubmitted(a));
    return false;
  }
  const dueAt = toEpochSeconds(a.dueDate)!;
  const title = (a.title || '').trim() || 'Assignment due today';
  try {
    if (Platform.OS === 'ios') {
      const mod = getLiveActivityModule();
      if (!mod?.startAssignment || !mod.areActivitiesEnabled()) return false;
      ensureLiveActivityTokenListener();
      const activityId = mod.startAssignment(id, title, dueAt);
      if (!activityId) return false;
    } else if (Platform.OS === 'android') {
      const mod = getDueNotificationModule();
      if (!mod) return false;
      if (!mod.show(id, title, dueAt)) return false;
    } else {
      return false;
    }
    active.set(id, title);
    return true;
  } catch (error) {
    console.warn('[widgets] assignment countdown start failed:', error);
    return false;
  }
}

/** App open / assignment list loaded: show today's unsubmitted ones, clear the rest. */
export function syncAssignmentDueCountdowns(list: DueAssignmentLike[], now: Date = new Date()): void {
  if (!Array.isArray(list)) return;
  for (const a of list) startAssignmentDueCountdown(a, now);
}

/** Submitted (shows "Submitted" briefly) or no longer relevant (removed now). */
export async function endAssignmentDueCountdown(assignmentId: string, submitted = true): Promise<void> {
  if (!assignmentId) return;
  const title = active.get(assignmentId) ?? 'Assignment';
  active.delete(assignmentId);
  try {
    if (Platform.OS === 'ios') {
      const mod = getLiveActivityModule();
      if (mod?.endAssignment) await mod.endAssignment(assignmentId, submitted);
    } else if (Platform.OS === 'android') {
      const mod = getDueNotificationModule();
      if (!mod) return;
      if (submitted) mod.markSubmitted(assignmentId, title);
      else mod.cancel(assignmentId);
    }
  } catch {
    /* ignore */
  }
}

/** Test-only reset. */
export function __resetAssignmentDueForTests() {
  active.clear();
  lastRefreshAt = 0;
}

const REFRESH_MIN_INTERVAL_MS = 10 * 60 * 1000;
let lastRefreshAt = 0;

/**
 * App open (dashboard): fetch the student's assignments and sync the
 * countdowns. Skipped entirely when no native surface exists, and throttled
 * so dashboard re-focuses don't refetch.
 */
export async function refreshAssignmentDueCountdowns(now: Date = new Date()): Promise<void> {
  const hasNative =
    (Platform.OS === 'ios' && Boolean(getLiveActivityModule()?.startAssignment)) ||
    (Platform.OS === 'android' && Boolean(getDueNotificationModule()));
  if (!hasNative) return;
  if (now.getTime() - lastRefreshAt < REFRESH_MIN_INTERVAL_MS) return;
  lastRefreshAt = now.getTime();
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { assignmentApi } = require('@/lib/api/client');
    const res = await assignmentApi.getAssignments();
    const list = Array.isArray(res?.assignments) ? res.assignments : [];
    syncAssignmentDueCountdowns(list, now);
  } catch {
    lastRefreshAt = 0;
  }
}
