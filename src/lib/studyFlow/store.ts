/**
 * Keeps a guided session across the app being killed (the lock outlives the
 * app, so the lesson and the answers given so far must too). Only a session
 * that is still in progress is kept; nothing here throws.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { isResumable, type FlowState } from './flow';
import type { StudyGoal } from './types';

export const STUDY_FLOW_KEY = 'study_flow_state';
/** A saved session older than this is dropped (its plan is stale). */
const MAX_AGE_MS = 6 * 60 * 60 * 1000;

export async function saveFlow(state: FlowState, lockSessionId: string | null): Promise<void> {
  try {
    if (!isResumable(state)) {
      await AsyncStorage.removeItem(STUDY_FLOW_KEY);
      return;
    }
    await AsyncStorage.setItem(STUDY_FLOW_KEY, JSON.stringify({ state, lockSessionId, savedAt: Date.now() }));
  } catch {
    /* ignore */
  }
}

export async function loadFlow(now: number = Date.now()): Promise<{ state: FlowState; lockSessionId: string | null } | null> {
  try {
    const raw = await AsyncStorage.getItem(STUDY_FLOW_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { state?: unknown; lockSessionId?: string | null; savedAt?: number };
    if (!isResumable(parsed?.state) || !(now - Number(parsed.savedAt ?? 0) < MAX_AGE_MS)) {
      await AsyncStorage.removeItem(STUDY_FLOW_KEY);
      return null;
    }
    return { state: parsed.state, lockSessionId: parsed.lockSessionId ?? null };
  } catch {
    return null;
  }
}

export async function clearFlow(): Promise<void> {
  try {
    await AsyncStorage.removeItem(STUDY_FLOW_KEY);
  } catch {
    /* ignore */
  }
}

// ─── a failed exit quiz whose lock is still running ──────────────────────────

export const STUDY_FAILED_LOCK_KEY = 'study_flow_failed_lock';

/**
 * The exit quiz was not passed and time remains, so the lock stays on after
 * the summary is closed. This remembers why, so coming back to the screen
 * says "you didn't pass, 4:12 left, retry" instead of a bare countdown.
 */
export interface FailedLock {
  /** The lock (src/lib/studyLock) session this belongs to. */
  lockSessionId: string;
  goal: StudyGoal;
  title: string;
  minutes: number;
  proveCorrect: number;
  proveTotal: number;
  passMark: number;
}

export function isFailedLock(value: unknown): value is FailedLock {
  const v = value as FailedLock | null;
  return Boolean(
    v &&
      typeof v === 'object' &&
      typeof v.lockSessionId === 'string' &&
      v.lockSessionId &&
      v.goal &&
      typeof v.goal.type === 'string' &&
      typeof v.title === 'string' &&
      Number.isFinite(v.minutes)
  );
}

export async function saveFailedLock(record: FailedLock): Promise<void> {
  try {
    await AsyncStorage.setItem(STUDY_FAILED_LOCK_KEY, JSON.stringify(record));
  } catch {
    /* ignore */
  }
}

/** The record for the lock that is running now; a record for any other lock is dropped. */
export async function loadFailedLock(currentLockId: string | null | undefined): Promise<FailedLock | null> {
  try {
    const raw = await AsyncStorage.getItem(STUDY_FAILED_LOCK_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    if (!isFailedLock(parsed) || !currentLockId || parsed.lockSessionId !== currentLockId) {
      await AsyncStorage.removeItem(STUDY_FAILED_LOCK_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export async function clearFailedLock(): Promise<void> {
  try {
    await AsyncStorage.removeItem(STUDY_FAILED_LOCK_KEY);
  } catch {
    /* ignore */
  }
}
