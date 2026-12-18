/**
 * Question of the day → widgets.
 *
 *  - iOS: mirrors the question / verdict into the App Group (decoded by
 *    targets/widgets/QuestionWidget.swift) and shares a WIDGET TOKEN there so
 *    the widget's AppIntent can answer on its own. That token is NOT the
 *    session: the backend issues it for the two question-of-the-day routes
 *    only (30 days), so the session access/refresh tokens never leave the
 *    app's own storage. Written on sign-in / app start, removed on sign-out.
 *  - Android: redraws the QuestionOfTheDay widget; its taps run in the app's
 *    headless JS with the normal session, so nothing is shared.
 *
 * Every call no-ops without the native widget build.
 */
import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { authedRequest, QOTD_API_BASE } from '../qotd/api';
import { clearQotdState, localDayKey, onQotdChange } from '../qotd/store';
import type { QotdState } from '../qotd/types';
import { ANDROID_WIDGETS, APP_GROUP, QOTD_API_BASE_KEY, QOTD_TOKEN_KEY, QOTD_WIDGET_KEY } from './constants';
import { getAndroidWidgetLib, getIosExtensionStorage } from './native';
import { updateWidgetData } from './widgetData';

export const WIDGET_TOKEN_STORAGE_KEY = 'qotd_widget_token_v1';
const RENEW_BEFORE_MS = 7 * 24 * 60 * 60 * 1000;
const QOTD_WIDGET_KIND = 'LearnrithmQuestionWidget';

interface StoredToken {
  token: string;
  expiresAt: string;
}

/** JSON the Swift widget decodes (QotdWidgetData). Keep names in sync. */
export function toWidgetPayload(state: QotdState) {
  const r = state.result;
  return {
    id: state.question.id,
    question: state.question.question,
    options: state.question.options,
    topic: state.question.topic,
    dayKey: state.dayKey,
    answered: Boolean(r),
    ...(r
      ? { answerIndex: r.answerIndex, correct: r.correct, correctIndex: r.correctIndex, streakDays: r.streakDays }
      : {}),
  };
}

function iosSet(key: string, value: string | undefined, reload = true) {
  const ExtensionStorage = getIosExtensionStorage();
  if (!ExtensionStorage) return false;
  try {
    new ExtensionStorage(APP_GROUP).set(key, value);
    if (reload) ExtensionStorage.reloadWidget(QOTD_WIDGET_KIND);
    return true;
  } catch (error) {
    console.warn('[widgets] question write failed:', error);
    return false;
  }
}

function redrawAndroid(state: QotdState | null) {
  const lib = getAndroidWidgetLib();
  if (!lib) return;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { QuestionWidget } = require('./android/QuestionWidget');
    lib
      .requestWidgetUpdate({
        widgetName: ANDROID_WIDGETS.question,
        renderWidget: () => React.createElement(QuestionWidget, { state }),
        widgetNotFound: () => {},
      })
      ?.catch?.(() => {});
  } catch (error) {
    console.warn('[widgets] question redraw failed:', error);
  }
}

export function mirrorQotdToWidgets(state: QotdState | null) {
  if (Platform.OS === 'ios') iosSet(QOTD_WIDGET_KEY, state ? JSON.stringify(toWidgetPayload(state)) : undefined);
  if (Platform.OS === 'android') redrawAndroid(state);
  // Answering is today's activity: the streak widgets flip to "done" at once.
  if (state?.result && state.result.streakDays > 0) {
    updateWidgetData({ streak: state.result.streakDays, streakDayKey: localDayKey() }).catch(() => {});
  }
}

let unsubscribe: (() => void) | null = null;

/** Keep the widgets in step with the shared question state. Idempotent. */
export function installQotdWidgetBridge() {
  if (unsubscribe) return;
  unsubscribe = onQotdChange(mirrorQotdToWidgets);
}

/**
 * iOS: make sure the widget holds a valid widget token (fetch or renew when
 * it has under a week left). Returns true when one is in the App Group.
 */
export async function syncWidgetToken(now: number = Date.now()): Promise<boolean> {
  if (Platform.OS !== 'ios' || !getIosExtensionStorage()) return false;
  try {
    let stored: StoredToken | null = null;
    try {
      const raw = await AsyncStorage.getItem(WIDGET_TOKEN_STORAGE_KEY);
      stored = raw ? (JSON.parse(raw) as StoredToken) : null;
    } catch {
      stored = null;
    }
    const expires = stored?.expiresAt ? Date.parse(stored.expiresAt) : 0;
    if (!stored?.token || !(expires - now > RENEW_BEFORE_MS)) {
      const fresh = await authedRequest<StoredToken>('/quiz/question-of-the-day/widget-token', { method: 'POST', body: {} });
      if (!fresh?.token) return false;
      stored = { token: fresh.token, expiresAt: fresh.expiresAt };
      await AsyncStorage.setItem(WIDGET_TOKEN_STORAGE_KEY, JSON.stringify(stored));
    }
    iosSet(QOTD_API_BASE_KEY, QOTD_API_BASE, false);
    return iosSet(QOTD_TOKEN_KEY, stored.token);
  } catch {
    return false; // offline / signed out — the widget shows "Open Learnrithm"
  }
}

/** Sign-out: remove the widget token and the question from every surface. */
export async function clearQotdWidget(): Promise<void> {
  try {
    await AsyncStorage.removeItem(WIDGET_TOKEN_STORAGE_KEY);
  } catch {
    /* ignore */
  }
  if (Platform.OS === 'ios') {
    iosSet(QOTD_TOKEN_KEY, undefined, false);
    iosSet(QOTD_WIDGET_KEY, undefined);
  }
  await clearQotdState(); // → listeners redraw the Android widget as signed out
  if (Platform.OS === 'android' && !unsubscribe) redrawAndroid(null);
}

/** Test-only. */
export function __resetQotdWidgetForTests() {
  unsubscribe?.();
  unsubscribe = null;
}
