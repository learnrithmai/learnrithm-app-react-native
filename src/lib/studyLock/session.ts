/**
 * Study lock — a timed focus session.
 *
 *  - iOS (native build): the apps the student picked are shielded with the
 *    Screen Time API until the timer ends; a Live Activity shows the countdown.
 *  - Android (native build): pinned countdown notification, optional Do Not
 *    Disturb, a "Back to studying?" nudge when they leave the app, and a Quick
 *    Settings tile that starts a 10 minute session.
 *  - No native module (current store builds, Expo Go, web): the same session
 *    runs as a plain in-app timer. Every native call here is feature-detected.
 *
 * The session is stored in AsyncStorage so it survives the app being killed.
 * A finished session is credited exactly once (see completeStudySession).
 * Nothing in this file throws.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { getLiveActivityModule } from '@/lib/widgets/native';
import {
  getStudyLockModule,
  type ScreenTimeStatus,
  type SelectionSummary,
  type StudyLockNativeModule,
} from './native';

export const STUDY_DURATIONS = [10, 25, 45] as const;
export type StudyDuration = (typeof STUDY_DURATIONS)[number];

export const STUDY_SESSION_KEY = 'study_lock_session';
export const STUDY_AWARDED_KEY = 'study_lock_awarded_ids';
export const STUDY_PREFS_KEY = 'study_lock_prefs';
const AWARDED_KEEP = 30;
/** A session counts as finished this close to its end (timer rounding). */
const FINISH_TOLERANCE_MS = 1500;

export interface StudySession {
  id: string;
  minutes: number;
  /** Epoch ms. */
  startedAt: number;
  endsAt: number;
  courseTitle?: string;
  courseId?: string;
  /** iOS: the chosen apps are blocked for this session. */
  shielding: boolean;
  /** Android: Do Not Disturb is on for this session. */
  dnd: boolean;
  source: 'app' | 'tile';
}

export interface StudyLockPrefs {
  minutes: StudyDuration;
  useDnd: boolean;
}

export interface StudyLockCapabilities {
  /** The native module is in this binary. */
  native: boolean;
  /** iOS Screen Time app blocking is available. */
  appBlocking: boolean;
  /** Android Do Not Disturb + Quick Settings tile are available. */
  androidFocus: boolean;
}

export interface CompleteResult {
  session: StudySession;
  /** True only the first time this session is credited. */
  awarded: boolean;
  xp: number;
  /** Settles once the server has counted today (never rejects). Refresh progress after it. */
  credited: Promise<void>;
}

/** Longer sessions pay a little more per minute. */
export function xpForMinutes(minutes: number): number {
  if (!Number.isFinite(minutes) || minutes <= 0) return 0;
  if (minutes >= 45) return 60;
  if (minutes >= 25) return 30;
  if (minutes >= 10) return 10;
  return Math.floor(minutes);
}

export function remainingMs(session: Pick<StudySession, 'endsAt'>, now: number = Date.now()): number {
  return Math.max(0, session.endsAt - now);
}

export function isSessionFinished(session: Pick<StudySession, 'endsAt'>, now: number = Date.now()): boolean {
  return now >= session.endsAt - FINISH_TOLERANCE_MS;
}

/** "12:05" */
export function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

export function describeSelection(summary: SelectionSummary | null | undefined): string {
  if (!summary) return 'Choose apps to block';
  const parts: string[] = [];
  if (summary.apps) parts.push(`${summary.apps} app${summary.apps === 1 ? '' : 's'}`);
  if (summary.categories) parts.push(`${summary.categories} categor${summary.categories === 1 ? 'y' : 'ies'}`);
  if (summary.websites) parts.push(`${summary.websites} website${summary.websites === 1 ? '' : 's'}`);
  return parts.length ? parts.join(', ') : 'Choose apps to block';
}

function mod(): StudyLockNativeModule | null {
  try {
    const m = getStudyLockModule();
    return m && m.isSupported() ? m : null;
  } catch {
    return null;
  }
}

export function getStudyLockCapabilities(): StudyLockCapabilities {
  const m = mod();
  return {
    native: Boolean(m),
    appBlocking: Platform.OS === 'ios' && Boolean(m?.pickApps),
    androidFocus: Platform.OS === 'android' && Boolean(m),
  };
}

// --- iOS: Screen Time ---------------------------------------------------------

export function getScreenTimeStatus(): ScreenTimeStatus | null {
  try {
    return mod()?.authorizationStatus?.() ?? null;
  } catch {
    return null;
  }
}

export function getBlockedSelection(): SelectionSummary | null {
  try {
    return mod()?.selectionSummary?.() ?? null;
  } catch {
    return null;
  }
}

/**
 * Asks for Screen Time access if needed, then shows the system app picker.
 * Returns the new selection, 'denied' if access was refused, or null if the
 * picker was cancelled / is unavailable.
 */
export async function chooseAppsToBlock(): Promise<SelectionSummary | 'denied' | null> {
  const m = mod();
  if (!m?.pickApps || !m.requestAuthorization) return null;
  try {
    let status = m.authorizationStatus?.() ?? 'notDetermined';
    if (status !== 'approved') status = await m.requestAuthorization();
    if (status !== 'approved') return 'denied';
    return (await m.pickApps()) ?? null;
  } catch {
    return null;
  }
}

// --- Android: Do Not Disturb + tile --------------------------------------------

export function hasDndAccess(): boolean {
  try {
    return Boolean(mod()?.hasDndAccess?.());
  } catch {
    return false;
  }
}

export function openDndSettings(): boolean {
  try {
    return Boolean(mod()?.openDndSettings?.());
  } catch {
    return false;
  }
}

export async function requestAddQuickTile(): Promise<boolean> {
  try {
    return Boolean(await mod()?.requestAddTile?.());
  } catch {
    return false;
  }
}

// --- Storage ---------------------------------------------------------------------

async function readJson<T>(key: string): Promise<T | null> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

async function writeJson(key: string, value: unknown): Promise<void> {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* ignore */
  }
}

function isValidSession(s: unknown): s is StudySession {
  const v = s as StudySession | null;
  return Boolean(v && typeof v.id === 'string' && v.id && Number.isFinite(v.endsAt) && Number.isFinite(v.startedAt));
}

export async function loadStudyLockPrefs(): Promise<StudyLockPrefs> {
  const saved = await readJson<Partial<StudyLockPrefs>>(STUDY_PREFS_KEY);
  const minutes = STUDY_DURATIONS.includes(saved?.minutes as StudyDuration) ? (saved!.minutes as StudyDuration) : 25;
  return { minutes, useDnd: Boolean(saved?.useDnd) };
}

export async function saveStudyLockPrefs(prefs: StudyLockPrefs): Promise<void> {
  await writeJson(STUDY_PREFS_KEY, prefs);
}

// --- Lifecycle -------------------------------------------------------------------

export interface StartOptions {
  minutes: number;
  courseTitle?: string;
  courseId?: string;
  /** Android: turn on Do Not Disturb if access was granted. */
  useDnd?: boolean;
}

function newSessionId(now: number): string {
  return `study-${now.toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

/** Starts a session (replacing any running one). Works with or without the native module. */
export async function startStudySession(options: StartOptions, now: number = Date.now()): Promise<StudySession> {
  const minutes = Math.max(1, Math.round(options.minutes));
  const courseTitle = (options.courseTitle ?? '').trim() || undefined;
  const session: StudySession = {
    id: newSessionId(now),
    minutes,
    startedAt: now,
    endsAt: now + minutes * 60_000,
    courseTitle,
    courseId: options.courseId || undefined,
    shielding: false,
    dnd: false,
    source: 'app',
  };

  const m = mod();
  if (m) {
    try {
      const result =
        Platform.OS === 'android'
          ? m.start(session.id, minutes, courseTitle ?? null, Boolean(options.useDnd))
          : m.start(session.id, minutes, courseTitle ?? null);
      if (result?.ok) {
        // One clock for the shield / notification and the in-app timer.
        if (Number.isFinite(result.endsAt) && result.endsAt > 0) session.endsAt = Math.round(result.endsAt * 1000);
        session.shielding = Boolean(result.shielding);
        session.dnd = Boolean(result.dnd);
      }
    } catch (error) {
      console.warn('[studyLock] native start failed:', error);
    }
  }

  startCountdownSurface(session);
  await writeJson(STUDY_SESSION_KEY, session);
  return session;
}

/** iOS Live Activity with the session countdown (Android pins its own notification natively). */
function startCountdownSurface(session: StudySession): void {
  if (Platform.OS !== 'ios') return;
  try {
    const live = getLiveActivityModule();
    if (!live?.startStudySession || !live.areActivitiesEnabled()) return;
    const title = session.courseTitle ? `Studying ${session.courseTitle}` : 'Study session';
    live.startStudySession(session.id, title, Math.floor(session.endsAt / 1000));
  } catch {
    /* ignore */
  }
}

async function endCountdownSurface(completed: boolean): Promise<void> {
  if (Platform.OS !== 'ios') return;
  try {
    await getLiveActivityModule()?.endStudySession?.(completed);
  } catch {
    /* ignore */
  }
}

function endNative(completed: boolean): void {
  const m = mod();
  if (!m) return;
  try {
    if (Platform.OS === 'android') m.end(completed);
    else m.end();
  } catch {
    /* ignore */
  }
}

/**
 * The current session: the stored one, or one the native side started on its
 * own (Android Quick Settings tile). It may already be past its end time —
 * pass it to completeStudySession to credit it.
 */
export async function getCurrentStudySession(): Promise<StudySession | null> {
  const stored = await readJson<StudySession>(STUDY_SESSION_KEY);
  let native = null;
  try {
    native = mod()?.getActive() ?? null;
  } catch {
    native = null;
  }
  if (isValidSession(stored)) {
    // A newer native session (tile tapped while an old one was stored) wins.
    if (!native || native.sessionId === stored.id || native.startedAt * 1000 <= stored.startedAt) return stored;
  }
  if (!native?.sessionId || !(native.endsAt > 0)) return null;
  const startedAt = Math.round(native.startedAt * 1000);
  const endsAt = Math.round(native.endsAt * 1000);
  const adopted: StudySession = {
    id: native.sessionId,
    minutes: Math.max(1, Math.round((endsAt - startedAt) / 60_000)),
    startedAt,
    endsAt,
    courseTitle: native.course?.trim() || undefined,
    shielding: Platform.OS === 'ios' && !native.expired,
    dnd: Boolean(native.dnd),
    source: native.source === 'tile' ? 'tile' : 'app',
  };
  await writeJson(STUDY_SESSION_KEY, adopted);
  return adopted;
}

const crediting = new Set<string>();

/**
 * Finishes the current session once its time is up. Returns null when there
 * is no session or it is still running. `awarded` is true only the first time
 * a given session is credited, however many times this is called (timer tick,
 * app resume and screen re-mount can all race here).
 */
export async function completeStudySession(now: number = Date.now()): Promise<CompleteResult | null> {
  const session = await getCurrentStudySession();
  if (!session || !isSessionFinished(session, now)) return null;
  const xp = xpForMinutes(session.minutes);
  if (crediting.has(session.id)) return { session, awarded: false, xp, credited: Promise.resolve() };
  crediting.add(session.id);
  try {
    const ledger = (await readJson<string[]>(STUDY_AWARDED_KEY)) ?? [];
    const already = Array.isArray(ledger) && ledger.includes(session.id);
    if (!already) {
      await writeJson(STUDY_AWARDED_KEY, [...(Array.isArray(ledger) ? ledger : []), session.id].slice(-AWARDED_KEEP));
    }
    endNative(true);
    await endCountdownSurface(true);
    try {
      await AsyncStorage.removeItem(STUDY_SESSION_KEY);
    } catch {
      /* ignore */
    }
    const credited = already ? Promise.resolve() : creditDailyGoal();
    if (!already) reportAchievement();
    return { session, awarded: !already, xp, credited };
  } finally {
    crediting.delete(session.id);
  }
}

/** Focus achievements ("Locked In", "Deep Focus"). Once per session; never throws. */
function reportAchievement(): void {
  try {
    // Lazy, like the API client below: keeps this bridge light for tests.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { reportProgress } = require('@/lib/achievements/store');
    Promise.resolve(reportProgress({ type: 'study_lock_session_completed' })).catch(() => {});
  } catch {
    /* achievements are never allowed to break a session */
  }
}

/**
 * A finished session is study activity for today: it credits the day on the
 * server (the idempotent daily check-in that advances the streak and the
 * daily-goal ring). Best-effort; the backend ignores repeats.
 */
async function creditDailyGoal(): Promise<void> {
  try {
    // Lazy: keeps the bridge importable without the API client (tests, widgets).
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { quizApi } = require('@/lib/api/client');
    await quizApi.completeDailyTask('daily_login');
  } catch {
    /* offline or signed out: the dashboard check-in covers it next time */
  }
}

/**
 * Ends the lock for a guided session (src/lib/studyFlow) — at time-up, or
 * early because the exit quiz was passed. The server has already credited the
 * XP, streak and daily goal for these, so unlike completeStudySession this
 * does no check-in; it only lifts the lock, clears the stored session and
 * counts the session towards the focus achievements, once. A session counted
 * here is never credited again by completeStudySession (same ledger).
 * Returns true the first time a given session is counted.
 */
export async function finishGuidedStudySession(
  sessionId?: string | null,
  opts: { keepLock?: boolean } = {}
): Promise<boolean> {
  const stored = await readJson<StudySession>(STUDY_SESSION_KEY);
  const id = sessionId || (isValidSession(stored) ? stored.id : null);
  // keepLock: the exit quiz was not passed and time remains, so the apps stay
  // blocked until the timer ends; the session is still counted (once) now.
  if (!opts.keepLock) {
    endNative(true);
    await endCountdownSurface(true);
    try {
      await AsyncStorage.removeItem(STUDY_SESSION_KEY);
    } catch {
      /* ignore */
    }
  }
  if (!id || crediting.has(id)) return false;
  crediting.add(id);
  try {
    const ledger = (await readJson<string[]>(STUDY_AWARDED_KEY)) ?? [];
    const list = Array.isArray(ledger) ? ledger : [];
    if (list.includes(id)) return false;
    await writeJson(STUDY_AWARDED_KEY, [...list, id].slice(-AWARDED_KEEP));
    // A failed exit quiz is not a finished session: no "Locked In" over the fail screen.
    if (!opts.keepLock) reportAchievement();
    return true;
  } finally {
    crediting.delete(id);
  }
}

/** "I give up": lifts the lock now. No XP. */
export async function giveUpStudySession(): Promise<void> {
  endNative(false);
  await endCountdownSurface(false);
  try {
    await AsyncStorage.removeItem(STUDY_SESSION_KEY);
  } catch {
    /* ignore */
  }
}

/** Test-only reset. */
export function __resetStudyLockForTests() {
  crediting.clear();
}
