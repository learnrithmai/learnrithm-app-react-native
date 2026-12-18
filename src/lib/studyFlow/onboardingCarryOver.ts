/**
 * What the three study-flow onboarding steps collect before the student has
 * an account, kept on the device until they are signed in:
 *
 *  - the exam (subject + date): saved to the account once after signup
 *    (flushPendingExam, called from Screen 10 like the sample-quiz carry-over
 *    and again from the dashboard exam card as a safety net);
 *  - the apps that distract them: stays on this device only. It is never
 *    sent to the backend, analytics or the ad networks.
 *  - how they want to start: now (the dashboard opens their first session
 *    once) or a reminder tonight at 7 (a local notification).
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { isValidExamDate } from './examMath';

export const PENDING_EXAM_KEY = 'lr_pending_exam';
export const DISTRACTING_APPS_KEY = 'lr_distracting_apps';
export const FIRST_SESSION_KEY = 'lr_first_session_intent';
export const FIRST_SESSION_REMINDER_ID_KEY = 'lr_first_session_reminder_id';
export const REMINDER_HOUR = 19;

export const COMMON_DISTRACTING_APPS = [
  'TikTok',
  'Instagram',
  'YouTube',
  'WhatsApp',
  'Snapchat',
  'X (Twitter)',
  'Games',
  'Netflix',
] as const;

export interface PendingExam {
  subject: string;
  /** yyyy-MM-dd */
  examDate: string;
}

export async function storePendingExam(exam: PendingExam | null): Promise<void> {
  try {
    const subject = (exam?.subject ?? '').trim().slice(0, 80);
    if (!exam || !subject || !isValidExamDate(exam.examDate)) {
      await AsyncStorage.removeItem(PENDING_EXAM_KEY);
      return;
    }
    await AsyncStorage.setItem(PENDING_EXAM_KEY, JSON.stringify({ subject, examDate: exam.examDate }));
  } catch (e) {
    console.warn('[studyOnboarding] store exam failed:', e);
  }
}

export async function readPendingExam(): Promise<PendingExam | null> {
  try {
    const raw = await AsyncStorage.getItem(PENDING_EXAM_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PendingExam;
    return parsed?.subject && parsed?.examDate ? parsed : null;
  } catch {
    return null;
  }
}

let inFlight: Promise<boolean> | null = null;

/**
 * Saves the pending exam to the signed-in account. Never throws. Resolves
 * true when an exam was created. The pending copy is kept only when the save
 * failed for a reason worth retrying (offline, signed out, server error).
 */
export function flushPendingExam(): Promise<boolean> {
  if (inFlight) return inFlight;
  inFlight = (async () => {
    try {
      const pending = await readPendingExam();
      if (!pending) return false;
      if (!isValidExamDate(pending.examDate)) {
        await AsyncStorage.removeItem(PENDING_EXAM_KEY);
        return false;
      }
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const { createExam } = require('./api') as typeof import('./api');
      await createExam({ subject: pending.subject, examDate: pending.examDate });
      await AsyncStorage.removeItem(PENDING_EXAM_KEY);
      return true;
    } catch (e) {
      const status = Number((e as { response?: { status?: number } })?.response?.status ?? 0);
      // The server refused this exam (bad date, too many): retrying will not help.
      if (status >= 400 && status < 500 && status !== 401 && status !== 408 && status !== 429) {
        await AsyncStorage.removeItem(PENDING_EXAM_KEY).catch(() => {});
      }
      return false;
    } finally {
      inFlight = null;
    }
  })();
  return inFlight;
}

// ─── distracting apps (device only) ──────────────────────────────────────────

export async function storeDistractingApps(apps: string[]): Promise<void> {
  try {
    const list = [...new Set(apps.map((a) => String(a).trim()).filter(Boolean))].slice(0, 20);
    await AsyncStorage.setItem(DISTRACTING_APPS_KEY, JSON.stringify(list));
  } catch {
    /* ignore */
  }
}

export async function readDistractingApps(): Promise<string[]> {
  try {
    const raw = await AsyncStorage.getItem(DISTRACTING_APPS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((a) => typeof a === 'string') : [];
  } catch {
    return [];
  }
}

// ─── first session ───────────────────────────────────────────────────────────

export type FirstSessionIntent = 'now' | 'tonight';

export async function storeFirstSessionIntent(intent: FirstSessionIntent): Promise<void> {
  try {
    await AsyncStorage.setItem(FIRST_SESSION_KEY, intent);
  } catch {
    /* ignore */
  }
}

/** Reads the "start now" choice once; later calls return false. */
export async function consumeStartNowIntent(): Promise<boolean> {
  try {
    const intent = await AsyncStorage.getItem(FIRST_SESSION_KEY);
    if (intent !== 'now') return false;
    await AsyncStorage.removeItem(FIRST_SESSION_KEY);
    return true;
  } catch {
    return false;
  }
}

/** Tonight at 7pm local time, or tomorrow at 7pm once that has passed. */
export function nextReminderTime(now: Date = new Date()): Date {
  const at = new Date(now.getFullYear(), now.getMonth(), now.getDate(), REMINDER_HOUR, 0, 0, 0);
  // Leave at least a few minutes: a reminder that fires at once is no reminder.
  if (at.getTime() - now.getTime() < 5 * 60_000) at.setDate(at.getDate() + 1);
  return at;
}

export function firstSessionReminderCopy(subject?: string | null): { title: string; body: string } {
  const s = (subject ?? '').trim();
  return {
    title: 'Your first study session is ready',
    body: s ? `It's 7pm. Ten focused minutes on ${s} and today counts.` : "It's 7pm. Ten focused minutes and today counts.",
  };
}

/**
 * Schedules the "tonight at 7" local notification (asking for permission if
 * it has not been asked yet). Returns the time it will fire, or null when
 * notifications are unavailable or refused. Never throws.
 */
export async function scheduleFirstSessionReminder(subject?: string | null, now: Date = new Date()): Promise<Date | null> {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const Notifications = require('expo-notifications');
    if (typeof Notifications?.scheduleNotificationAsync !== 'function') return null;
    let permission = await Notifications.getPermissionsAsync();
    if (!permission?.granted && permission?.canAskAgain !== false) {
      permission = await Notifications.requestPermissionsAsync();
    }
    if (!permission?.granted) return null;

    const previous = await AsyncStorage.getItem(FIRST_SESSION_REMINDER_ID_KEY);
    if (previous) await Notifications.cancelScheduledNotificationAsync(previous).catch(() => {});

    const at = nextReminderTime(now);
    const copy = firstSessionReminderCopy(subject);
    const id = await Notifications.scheduleNotificationAsync({
      content: { title: copy.title, body: copy.body, data: { type: 'study_session', source: 'onboarding' } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes?.DATE ?? 'date', date: at },
    });
    if (id) await AsyncStorage.setItem(FIRST_SESSION_REMINDER_ID_KEY, String(id));
    return at;
  } catch (e) {
    console.warn('[studyOnboarding] reminder not scheduled:', e);
    return null;
  }
}
