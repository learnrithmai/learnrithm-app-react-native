/**
 * Home-screen widget data: merge patches from wherever the app already loads
 * the numbers (useUserProgress, DailyTasksCard, dashboard courses), persist,
 * and ask the OS to redraw.
 *
 *  - iOS: JSON string in the App Group UserDefaults (@bacons/apple-targets'
 *    ExtensionStorage), then WidgetCenter reloadAllTimelines.
 *  - Android: AsyncStorage (read by the headless widget task handler) and
 *    requestWidgetUpdate for each widget.
 *
 * Safe everywhere: without the native modules every write is a no-op apart
 * from the AsyncStorage copy.
 */
import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { ANDROID_WIDGETS, ANDROID_WIDGET_STORAGE_KEY, APP_GROUP, WIDGET_DATA_KEY } from './constants';
import { getAndroidWidgetLib, getIosExtensionStorage } from './native';
import type { WidgetCourse, WidgetData, WidgetDataPatch, WidgetExam } from './types';

export const EMPTY_WIDGET_DATA: WidgetData = {
  v: 1,
  signedIn: false,
  streak: 0,
  dailyDone: 0,
  dailyGoal: 0,
  course: null,
  updatedAt: 0,
};

let current: WidgetData = { ...EMPTY_WIDGET_DATA };
let loaded = false;
let flushTimer: ReturnType<typeof setTimeout> | null = null;
let lastFlushedJson = '';

/** Local calendar day, yyyy-MM-dd. */
export function localDayKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Daily progress only counts on the day it was written. */
export function dailyDoneToday(data: WidgetData, now: Date = new Date()): number {
  if (!data.dayKey) return data.dailyDone;
  return data.dayKey === localDayKey(now) ? data.dailyDone : 0;
}

/** Has the streak been kept today? (false again after local midnight) */
export function streakDoneToday(data: WidgetData, now: Date = new Date()): boolean {
  return Boolean(data.streakDayKey) && data.streakDayKey === localDayKey(now);
}

/** "🔥 12 · done" / "🔥 12 · study today" — the lock-screen line. */
export function streakStatusLine(data: WidgetData, now: Date = new Date()): string {
  return `🔥 ${data.streak} · ${streakDoneToday(data, now) ? 'done' : 'study today'}`;
}

/** Local day key of the server's last streak activity, or undefined. */
export function streakDayKeyFrom(lastActive: string | null | undefined): string | undefined {
  if (!lastActive) return undefined;
  const t = Date.parse(lastActive);
  return Number.isFinite(t) ? localDayKey(new Date(t)) : undefined;
}

/** Whole local days until the exam (0 = today); null with no exam, a bad date or a past one. */
export function examDaysLeft(exam: WidgetExam | null | undefined, now: Date = new Date()): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(exam?.examDate ?? '');
  if (!m) return null;
  const days = Math.round(
    (Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) - Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) /
      86_400_000
  );
  return days >= 0 ? days : null;
}

/** "Chemistry exam in 12 days" — the widgets' exam line; '' when there is nothing to show. */
export function examLine(data: Pick<WidgetData, 'exam'>, now: Date = new Date()): string {
  const days = examDaysLeft(data.exam, now);
  const subject = (data.exam?.subject ?? '').trim();
  if (days == null || !subject) return '';
  return `${subject} exam ${days === 0 ? 'today' : days === 1 ? 'tomorrow' : `in ${days} days`}`;
}

/** "Today: 25 min" / "Today: done" — '' without an exam session. */
export function examTodayLine(data: Pick<WidgetData, 'exam'>, now: Date = new Date()): string {
  const exam = data.exam;
  if (!exam || examDaysLeft(exam, now) == null) return '';
  if (exam.todayDoneKey && exam.todayDoneKey === localDayKey(now)) return 'Today: done';
  return exam.todayMinutes && exam.todayMinutes > 0 ? `Today: ${exam.todayMinutes} min` : '';
}

/**
 * Refresh the exam shown on the widgets from GET /study/today (the dashboard
 * exam card and the study flow call this). Never throws.
 */
export async function syncExamWidget(
  today?: {
    exam: { subject: string; examDate: string; readiness: number } | null;
    session: { minutes: number; title: string; done: boolean } | null;
  } | null
): Promise<void> {
  try {
    let data = today;
    if (data === undefined) {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      data = await (require('@/lib/studyFlow/api') as typeof import('@/lib/studyFlow/api')).getStudyToday();
    }
    if (!data) return;
    const exam: WidgetExam | null = data.exam
      ? {
          subject: data.exam.subject,
          examDate: data.exam.examDate,
          readiness: data.exam.readiness,
          todayMinutes: data.session?.minutes,
          todayTitle: data.session?.title,
          todayDoneKey: data.session?.done ? localDayKey() : undefined,
        }
      : null;
    await updateWidgetData({ exam });
  } catch {
    /* offline or signed out: the widgets keep the last exam */
  }
}

export function nextLessonLine(course: WidgetCourse): string {
  if ((course.progress ?? 0) >= 100) return 'Completed — review anytime';
  if (course.nextLesson) {
    return course.totalLessons
      ? `Lesson ${course.nextLesson} of ${course.totalLessons} is next`
      : `Lesson ${course.nextLesson} is next`;
  }
  return 'Tap to continue';
}

/**
 * Pick the course to "continue": the most recently updated unfinished one,
 * else the most recent. Next lesson is estimated from progress % — the
 * dashboard endpoint only returns a percentage and a lesson count.
 */
export function pickContinueCourse(
  courses: { id: string; title: string; lessons?: number; progress?: number; completed?: boolean }[]
): WidgetCourse | null {
  if (!Array.isArray(courses) || courses.length === 0) return null;
  const chosen = courses.find((c) => !c.completed && (c.progress ?? 0) < 100) ?? courses[0];
  if (!chosen?.id) return null;
  const total = chosen.lessons && chosen.lessons > 0 ? chosen.lessons : undefined;
  const progress = Math.max(0, Math.min(100, Math.round(chosen.progress ?? 0)));
  const nextLesson = total
    ? Math.min(total, Math.floor((progress / 100) * total) + 1)
    : progress === 0
      ? 1
      : undefined;
  return { id: String(chosen.id), title: chosen.title || 'Your course', nextLesson, totalLessons: total, progress };
}

export async function readStoredWidgetData(): Promise<WidgetData> {
  try {
    const raw = await AsyncStorage.getItem(ANDROID_WIDGET_STORAGE_KEY);
    if (!raw) return { ...EMPTY_WIDGET_DATA };
    const parsed = JSON.parse(raw);
    return { ...EMPTY_WIDGET_DATA, ...parsed, v: 1 };
  } catch {
    return { ...EMPTY_WIDGET_DATA };
  }
}

/** Fields patched before the stored copy finished loading (they win). */
let preLoadPatch: Partial<WidgetData> = {};

async function ensureLoaded() {
  if (loaded) return;
  loaded = true;
  const stored = await readStoredWidgetData();
  current = { ...stored, ...preLoadPatch, v: 1 };
  preLoadPatch = {};
  notifyListeners();
}

export function getWidgetData(): WidgetData {
  return current;
}

type WidgetDataListener = (data: WidgetData) => void;
const listeners = new Set<WidgetDataListener>();

/** In-app observers of the same data (home-screen quick actions). */
export function subscribeWidgetData(listener: WidgetDataListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function notifyListeners() {
  listeners.forEach((listener) => {
    try {
      listener(current);
    } catch {
      /* a listener must never break a widget write */
    }
  });
}

/**
 * Merge a patch and schedule a (debounced) write + reload. Returns a promise
 * that resolves once written, for tests and callers that care.
 */
export function updateWidgetData(patch: WidgetDataPatch, opts: { immediate?: boolean } = {}): Promise<void> {
  const clean: WidgetDataPatch = {};
  (Object.keys(patch) as (keyof WidgetDataPatch)[]).forEach((k) => {
    if (patch[k] !== undefined) (clean as any)[k] = patch[k];
  });
  const applied: Partial<WidgetData> = { ...clean, signedIn: clean.signedIn ?? true };
  if (clean.dailyDone !== undefined || clean.dailyGoal !== undefined) {
    applied.dayKey = clean.dayKey ?? localDayKey();
  }
  current = { ...current, ...applied, v: 1 };
  if (!loaded) preLoadPatch = { ...preLoadPatch, ...applied };
  notifyListeners();
  return scheduleFlush(opts.immediate ? 0 : 300);
}

/** Wipe widget data (logout / account switch) so nobody sees the last user's course. */
export function clearWidgetData(): Promise<void> {
  current = { ...EMPTY_WIDGET_DATA };
  preLoadPatch = {};
  loaded = true;
  notifyListeners();
  return scheduleFlush(0);
}

let pendingFlush: Promise<void> | null = null;
let resolvePending: (() => void) | null = null;

function scheduleFlush(delayMs: number): Promise<void> {
  if (flushTimer) clearTimeout(flushTimer);
  if (!pendingFlush) {
    pendingFlush = new Promise<void>((resolve) => {
      resolvePending = resolve;
    });
  }
  const promise = pendingFlush;
  flushTimer = setTimeout(() => {
    flushTimer = null;
    const done = resolvePending;
    pendingFlush = null;
    resolvePending = null;
    flushWidgetData().finally(() => done?.());
  }, delayMs);
  return promise;
}

export async function flushWidgetData(): Promise<void> {
  try {
    await ensureLoaded();
    current = { ...current, updatedAt: Date.now() };
    const { updatedAt: _ignored, ...comparable } = current;
    const comparableJson = JSON.stringify(comparable);
    if (comparableJson === lastFlushedJson) return; // nothing changed
    lastFlushedJson = comparableJson;
    const json = JSON.stringify(current);

    if (Platform.OS === 'android' || Platform.OS === 'ios') {
      try {
        await AsyncStorage.setItem(ANDROID_WIDGET_STORAGE_KEY, json);
      } catch {
        /* storage full / unavailable — widgets just keep old data */
      }
    }

    if (Platform.OS === 'ios') writeIos(json);
    if (Platform.OS === 'android') redrawAndroid(current);
  } catch (error) {
    console.warn('[widgets] flush failed:', error);
  }
}

function writeIos(json: string) {
  const ExtensionStorage = getIosExtensionStorage();
  if (!ExtensionStorage) return;
  try {
    new ExtensionStorage(APP_GROUP).set(WIDGET_DATA_KEY, json);
    ExtensionStorage.reloadWidget();
  } catch (error) {
    console.warn('[widgets] iOS write failed:', error);
  }
}

function redrawAndroid(data: WidgetData) {
  const lib = getAndroidWidgetLib();
  if (!lib) return;
  try {
    // Lazy: these files import the widget library.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { StreakGoalWidget } = require('./android/StreakGoalWidget');
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { ContinueLearningWidget } = require('./android/ContinueLearningWidget');
    const noop = () => {};
    lib
      .requestWidgetUpdate({
        widgetName: ANDROID_WIDGETS.streak,
        renderWidget: () => React.createElement(StreakGoalWidget, { data }),
        widgetNotFound: noop,
      })
      ?.catch?.(noop);
    lib
      .requestWidgetUpdate({
        widgetName: ANDROID_WIDGETS.continueLearning,
        renderWidget: () => React.createElement(ContinueLearningWidget, { data }),
        widgetNotFound: noop,
      })
      ?.catch?.(noop);
  } catch (error) {
    console.warn('[widgets] Android redraw failed:', error);
  }
}

/** Test-only reset. */
export function __resetWidgetDataForTests() {
  current = { ...EMPTY_WIDGET_DATA };
  loaded = false;
  preLoadPatch = {};
  lastFlushedJson = '';
  if (flushTimer) clearTimeout(flushTimer);
  flushTimer = null;
  pendingFlush = null;
  resolvePending = null;
}
