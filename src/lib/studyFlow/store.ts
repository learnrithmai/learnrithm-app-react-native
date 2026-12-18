/**
 * Keeps a guided session across the app being killed (the lock outlives the
 * app, so the lesson and the answers given so far must too). Only a session
 * that is still in progress is kept; nothing here throws.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { isResumable, type FlowState } from './flow';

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
