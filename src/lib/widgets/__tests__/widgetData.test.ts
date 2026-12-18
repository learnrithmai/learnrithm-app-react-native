import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

jest.mock('@bacons/apple-targets', () => {
  const set = jest.fn();
  const ExtensionStorage: any = jest.fn().mockImplementation(() => ({ set }));
  ExtensionStorage.reloadWidget = jest.fn();
  ExtensionStorage.__set = set;
  return { ExtensionStorage };
});

import {
  __resetWidgetDataForTests,
  clearWidgetData,
  pickContinueCourse,
  updateWidgetData,
  localDayKey,
} from '../widgetData';
import { getAndroidWidgetLib, getIosExtensionStorage, getLiveActivityModule } from '../native';

const { ExtensionStorage } = jest.requireMock('@bacons/apple-targets');

const setOS = (os: string) => Object.defineProperty(Platform, 'OS', { value: os, configurable: true });

describe('widget data bridge', () => {
  beforeEach(() => {
    __resetWidgetDataForTests();
    jest.clearAllMocks();
    (AsyncStorage.getItem as jest.Mock).mockResolvedValue(null);
    (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);
    delete (globalThis as any).expo;
    setOS('ios');
  });

  it('no-ops safely without native modules (store build / Expo Go)', async () => {
    expect(getIosExtensionStorage()).toBeNull();
    expect(getLiveActivityModule()).toBeNull();
    setOS('android');
    expect(getAndroidWidgetLib()).toBeNull();
    await expect(updateWidgetData({ streak: 3 }, { immediate: true })).resolves.toBeUndefined();
    expect(ExtensionStorage).not.toHaveBeenCalled();
  });

  it('writes the expected JSON shape to the App Group and reloads widgets on iOS', async () => {
    (globalThis as any).expo = { modules: { ExtensionStorage: {} } };
    updateWidgetData({ streak: 5 });
    updateWidgetData({ dailyDone: 2, dailyGoal: 5 });
    await updateWidgetData(
      { course: { id: 'c1', title: 'Biology', nextLesson: 3, totalLessons: 8, progress: 25 } },
      { immediate: true }
    );

    expect(ExtensionStorage).toHaveBeenCalledWith('group.com.learnrithm.learnrithmai.widgets');
    expect(ExtensionStorage.__set).toHaveBeenCalledTimes(1); // debounced into one write
    const [key, json] = ExtensionStorage.__set.mock.calls[0];
    expect(key).toBe('widgetData');
    expect(JSON.parse(json)).toEqual({
      v: 1,
      signedIn: true,
      streak: 5,
      dailyDone: 2,
      dailyGoal: 5,
      dayKey: localDayKey(),
      course: { id: 'c1', title: 'Biology', nextLesson: 3, totalLessons: 8, progress: 25 },
      updatedAt: expect.any(Number),
    });
    expect(ExtensionStorage.reloadWidget).toHaveBeenCalled();
    expect(AsyncStorage.setItem).toHaveBeenCalledWith('learnrithm_widget_data', json);
  });

  it('skips the write when nothing changed', async () => {
    (globalThis as any).expo = { modules: { ExtensionStorage: {} } };
    await updateWidgetData({ streak: 1 }, { immediate: true });
    await updateWidgetData({ streak: 1 }, { immediate: true });
    expect(ExtensionStorage.__set).toHaveBeenCalledTimes(1);
  });

  it('clears everything on logout', async () => {
    (globalThis as any).expo = { modules: { ExtensionStorage: {} } };
    await updateWidgetData({ streak: 9, course: { id: 'x', title: 'T' } }, { immediate: true });
    await clearWidgetData();
    const json = ExtensionStorage.__set.mock.calls.at(-1)[1];
    expect(JSON.parse(json)).toMatchObject({ signedIn: false, streak: 0, course: null });
  });

  it('picks the unfinished course and estimates the next lesson', () => {
    expect(pickContinueCourse([])).toBeNull();
    expect(
      pickContinueCourse([
        { id: 'done', title: 'Done', lessons: 4, progress: 100, completed: true },
        { id: 'c2', title: 'Chemistry', lessons: 10, progress: 35 },
      ])
    ).toEqual({ id: 'c2', title: 'Chemistry', nextLesson: 4, totalLessons: 10, progress: 35 });
    expect(pickContinueCourse([{ id: 'n', title: 'New', lessons: 0, progress: 0 }])).toMatchObject({ nextLesson: 1 });
  });
});

describe('exam countdown on the widgets', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { examDaysLeft, examLine, examTodayLine, localDayKey: dayKey } = require('../widgetData');
  const NOW = new Date(2026, 11, 18, 22, 0);
  const exam = { subject: 'Chemistry', examDate: '2026-12-30', readiness: 62, todayMinutes: 25, todayTitle: 'Electrolysis' };

  it('counts the days down on the local calendar', () => {
    expect(examDaysLeft(exam, NOW)).toBe(12);
    expect(examDaysLeft(exam, new Date(2026, 11, 30, 9, 0))).toBe(0);
    expect(examDaysLeft(exam, new Date(2026, 11, 31, 0, 1))).toBeNull();
    expect(examDaysLeft(null, NOW)).toBeNull();
    expect(examDaysLeft({ ...exam, examDate: 'soon' }, NOW)).toBeNull();
  });

  it('writes the exam line, and nothing without an exam', () => {
    expect(examLine({ exam }, NOW)).toBe('Chemistry exam in 12 days');
    expect(examLine({ exam }, new Date(2026, 11, 29, 9, 0))).toBe('Chemistry exam tomorrow');
    expect(examLine({ exam }, new Date(2026, 11, 30, 9, 0))).toBe('Chemistry exam today');
    expect(examLine({ exam: null }, NOW)).toBe('');
    expect(examLine({}, NOW)).toBe('');
    expect(examLine({ exam }, new Date(2027, 0, 5))).toBe('');
  });

  it("shows today's session until it is done, and again the next day", () => {
    expect(examTodayLine({ exam }, NOW)).toBe('Today: 25 min');
    const done = { ...exam, todayDoneKey: dayKey(NOW) };
    expect(examTodayLine({ exam: done }, NOW)).toBe('Today: done');
    expect(examTodayLine({ exam: done }, new Date(2026, 11, 19, 8, 0))).toBe('Today: 25 min');
    expect(examTodayLine({ exam: null }, NOW)).toBe('');
  });
});
