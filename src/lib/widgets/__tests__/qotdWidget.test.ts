import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

jest.mock('@bacons/apple-targets', () => {
  const set = jest.fn();
  const ExtensionStorage: any = jest.fn().mockImplementation(() => ({ set }));
  ExtensionStorage.reloadWidget = jest.fn();
  ExtensionStorage.__set = set;
  return { ExtensionStorage };
});
jest.mock('react-native-android-widget', () => ({
  FlexWidget: 'FlexWidget',
  TextWidget: 'TextWidget',
  SvgWidget: 'SvgWidget',
  requestWidgetUpdate: jest.fn(() => Promise.resolve()),
  registerWidgetTaskHandler: jest.fn(),
}));

import {
  WIDGET_TOKEN_STORAGE_KEY,
  __resetQotdWidgetForTests,
  clearQotdWidget,
  installQotdWidgetBridge,
  syncWidgetToken,
  toWidgetPayload,
} from '../qotdWidget';
import { APP_GROUP, QOTD_API_BASE_KEY, QOTD_TOKEN_KEY, QOTD_WIDGET_KEY } from '../constants';
import { __resetWidgetDataForTests, getWidgetData, streakDoneToday, streakStatusLine } from '../widgetData';
import { QOTD_STORAGE_KEY, localDayKey, submitQotdAnswer } from '../../qotd/store';
import { widgetTaskHandler } from '../android/widgetTaskHandler';
import { QOTD_ANSWER_CLICK } from '../android/QuestionWidget';

const { ExtensionStorage } = jest.requireMock('@bacons/apple-targets');
const setOS = (os: string) => Object.defineProperty(Platform, 'OS', { value: os, configurable: true });
const json = (status: number, body: unknown) => ({ status, ok: status >= 200 && status < 300, json: async () => body });
const QUESTION = { id: '2026-12-18', question: 'Q?', options: ['a', 'b', 'c', 'd'], topic: 'Bio' };
const DAY = 24 * 60 * 60 * 1000;

let store: Record<string, string>;
let fetchMock: jest.Mock;
const appGroup = () => Object.fromEntries(ExtensionStorage.__set.mock.calls.map((c: unknown[]) => [c[0], c[1]]));

beforeEach(() => {
  jest.clearAllMocks();
  __resetQotdWidgetForTests();
  __resetWidgetDataForTests();
  setOS('ios');
  (globalThis as any).expo = { modules: { ExtensionStorage: {} } };
  store = { auth_access_token: 'session-token' };
  (AsyncStorage.getItem as jest.Mock).mockImplementation(async (k: string) => store[k] ?? null);
  (AsyncStorage.setItem as jest.Mock).mockImplementation(async (k: string, v: string) => {
    store[k] = v;
  });
  (AsyncStorage.removeItem as jest.Mock).mockImplementation(async (k: string) => {
    delete store[k];
  });
  fetchMock = jest.fn();
  (globalThis as any).fetch = fetchMock;
});

afterEach(() => {
  delete (globalThis as any).expo;
});

describe('widget token sharing (iOS App Group)', () => {
  it('on sign-in: fetches a WIDGET token with the session and shares only that', async () => {
    fetchMock.mockResolvedValue(json(200, { token: 'widget-token', expiresAt: new Date(Date.now() + 30 * DAY).toISOString() }));
    expect(await syncWidgetToken()).toBe(true);

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toMatch(/\/quiz\/question-of-the-day\/widget-token$/);
    expect(init.headers.Authorization).toBe('Bearer session-token');
    expect(ExtensionStorage).toHaveBeenCalledWith(APP_GROUP);
    expect(appGroup()).toMatchObject({ [QOTD_TOKEN_KEY]: 'widget-token', [QOTD_API_BASE_KEY]: expect.stringMatching(/^http/) });
    // The session token never goes into the shared container.
    expect(JSON.stringify(ExtensionStorage.__set.mock.calls)).not.toContain('session-token');
  });

  it('reuses a valid token, renews one with under a week left', async () => {
    store[WIDGET_TOKEN_STORAGE_KEY] = JSON.stringify({ token: 'kept', expiresAt: new Date(Date.now() + 20 * DAY).toISOString() });
    await syncWidgetToken();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(appGroup()[QOTD_TOKEN_KEY]).toBe('kept');

    store[WIDGET_TOKEN_STORAGE_KEY] = JSON.stringify({ token: 'old', expiresAt: new Date(Date.now() + 3 * DAY).toISOString() });
    fetchMock.mockResolvedValue(json(200, { token: 'renewed', expiresAt: new Date(Date.now() + 30 * DAY).toISOString() }));
    await syncWidgetToken();
    expect(appGroup()[QOTD_TOKEN_KEY]).toBe('renewed');
  });

  it('on sign-out: removes the token and the question from the App Group and storage', async () => {
    store[WIDGET_TOKEN_STORAGE_KEY] = JSON.stringify({ token: 'kept', expiresAt: 'x' });
    store[QOTD_STORAGE_KEY] = JSON.stringify({ dayKey: localDayKey(), question: QUESTION });
    await clearQotdWidget();
    expect(ExtensionStorage.__set).toHaveBeenCalledWith(QOTD_TOKEN_KEY, undefined);
    expect(ExtensionStorage.__set).toHaveBeenCalledWith(QOTD_WIDGET_KEY, undefined);
    expect(store[WIDGET_TOKEN_STORAGE_KEY]).toBeUndefined();
    expect(store[QOTD_STORAGE_KEY]).toBeUndefined();
  });

  it('does nothing without the widget build, on Android, when signed out or offline', async () => {
    delete (globalThis as any).expo;
    expect(await syncWidgetToken()).toBe(false);
    (globalThis as any).expo = { modules: { ExtensionStorage: {} } };
    setOS('android');
    expect(await syncWidgetToken()).toBe(false);
    setOS('ios');
    delete store.auth_access_token;
    expect(await syncWidgetToken()).toBe(false);
    store.auth_access_token = 't';
    fetchMock.mockRejectedValue(new TypeError('Network request failed'));
    expect(await syncWidgetToken()).toBe(false);
    expect(ExtensionStorage.__set).not.toHaveBeenCalled();
  });
});

describe('widget data', () => {
  it('mirrors the question, then the verdict and streak, into the App Group', async () => {
    installQotdWidgetBridge();
    store[QOTD_STORAGE_KEY] = JSON.stringify({ dayKey: localDayKey(), question: QUESTION });
    fetchMock.mockResolvedValue(json(200, { correct: true, correctIndex: 1, explanation: 'e', streakDays: 13, xpAwarded: 10 }));
    await submitQotdAnswer('2026-12-18', 1);

    const payload = JSON.parse(appGroup()[QOTD_WIDGET_KEY]);
    expect(payload).toEqual({
      id: '2026-12-18',
      question: 'Q?',
      options: ['a', 'b', 'c', 'd'],
      topic: 'Bio',
      dayKey: localDayKey(),
      answered: true,
      answerIndex: 1,
      correct: true,
      correctIndex: 1,
      streakDays: 13,
    });
    expect(payload).not.toHaveProperty('explanation');
    expect(ExtensionStorage.reloadWidget).toHaveBeenCalledWith('LearnrithmQuestionWidget');
    // Streak widgets flip to "done" for today.
    expect(getWidgetData()).toMatchObject({ streak: 13, streakDayKey: localDayKey() });
  });

  it('unanswered payload carries no answer key', () => {
    expect(toWidgetPayload({ dayKey: '2026-12-18', question: QUESTION })).toEqual({ ...QUESTION, dayKey: '2026-12-18', answered: false });
  });

  it('lock-screen streak line: done today vs study today, flipping at local midnight', () => {
    const data: any = { v: 1, signedIn: true, streak: 12, dailyDone: 0, dailyGoal: 0, course: null, updatedAt: 0, streakDayKey: '2026-12-18' };
    expect(streakStatusLine(data, new Date(2026, 11, 18, 23, 59))).toBe('🔥 12 · done');
    expect(streakStatusLine(data, new Date(2026, 11, 19, 0, 0))).toBe('🔥 12 · study today');
    expect(streakDoneToday({ ...data, streakDayKey: undefined }, new Date(2026, 11, 18))).toBe(false);
  });
});

describe('Android question widget', () => {
  const props = (over: Record<string, unknown>) =>
    ({ widgetInfo: { widgetName: 'QuestionOfTheDay' }, renderWidget: jest.fn(), ...over }) as any;

  beforeEach(() => setOS('android'));

  it('draws today\'s question (fetched in the headless task when nothing is stored)', async () => {
    fetchMock.mockResolvedValue(json(200, QUESTION));
    const p = props({ widgetAction: 'WIDGET_ADDED' });
    await widgetTaskHandler(p);
    expect(p.renderWidget.mock.calls[0][0].props.state.question.id).toBe('2026-12-18');
  });

  it('a tap answers from the widget and redraws with the verdict + streak', async () => {
    store[QOTD_STORAGE_KEY] = JSON.stringify({ dayKey: localDayKey(), question: QUESTION });
    fetchMock.mockResolvedValue(json(200, { correct: false, correctIndex: 2, explanation: 'e', streakDays: 7, xpAwarded: 5 }));
    const p = props({ widgetAction: 'WIDGET_CLICK', clickAction: QOTD_ANSWER_CLICK, clickActionData: { id: '2026-12-18', index: 0 } });
    await widgetTaskHandler(p);
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ id: '2026-12-18', answerIndex: 0 });
    expect(p.renderWidget.mock.calls[0][0].props.state.result).toMatchObject({ correct: false, correctIndex: 2, streakDays: 7, answerIndex: 0 });
    expect(getWidgetData()).toMatchObject({ streak: 7, streakDayKey: localDayKey() });
  });

  it('signed out: asks to sign in instead of throwing', async () => {
    delete store.auth_access_token;
    const p = props({ widgetAction: 'WIDGET_UPDATE' });
    await widgetTaskHandler(p);
    const el = p.renderWidget.mock.calls[0][0];
    expect(el.props.state).toBeNull();
    expect(el.props.message).toMatch(/Sign in/);
  });
});
