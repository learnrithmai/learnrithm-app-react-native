const store: Record<string, string> = {};
jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(async (k: string) => store[k] ?? null),
    setItem: jest.fn(async (k: string, v: string) => {
      store[k] = v;
    }),
    removeItem: jest.fn(async (k: string) => {
      delete store[k];
    }),
  },
}));
const mockPost = jest.fn();
jest.mock('@/lib/api/client', () => ({ __esModule: true, default: { post: (...a: unknown[]) => mockPost(...a) } }));
const mockSchedule = jest.fn(async (_request: unknown) => 'notif-1');
const mockCancel = jest.fn(async (_id: string) => undefined);
const mockGetPermissions = jest.fn(async () => ({ granted: true, canAskAgain: true }));
const mockRequestPermissions = jest.fn(async () => ({ granted: true, canAskAgain: true }));
jest.mock('expo-notifications', () => ({
  scheduleNotificationAsync: (request: unknown) => mockSchedule(request),
  cancelScheduledNotificationAsync: (id: string) => mockCancel(id),
  getPermissionsAsync: () => mockGetPermissions(),
  requestPermissionsAsync: () => mockRequestPermissions(),
  SchedulableTriggerInputTypes: { DATE: 'date' },
}));

import { addDaysKey } from '../examMath';
import {
  DISTRACTING_APPS_KEY,
  FIRST_SESSION_KEY,
  PENDING_EXAM_KEY,
  consumeStartNowIntent,
  flushPendingExam,
  nextReminderTime,
  readDistractingApps,
  readPendingExam,
  scheduleFirstSessionReminder,
  storeDistractingApps,
  storeFirstSessionIntent,
  storePendingExam,
} from '../onboardingCarryOver';

const DATE = addDaysKey(20);

beforeEach(() => {
  Object.keys(store).forEach((k) => delete store[k]);
  jest.clearAllMocks();
  mockPost.mockResolvedValue({ data: { id: 'e1' } });
  mockGetPermissions.mockResolvedValue({ granted: true, canAskAgain: true });
});

describe('exam carry-over', () => {
  it('keeps the exam on the device and saves it once after signup', async () => {
    await storePendingExam({ subject: '  Chemistry ', examDate: DATE });
    expect(await readPendingExam()).toEqual({ subject: 'Chemistry', examDate: DATE });
    expect(mockPost).not.toHaveBeenCalled();

    const results = await Promise.all([flushPendingExam(), flushPendingExam()]);
    expect(results).toEqual([true, true]);
    expect(mockPost).toHaveBeenCalledTimes(1);
    expect(mockPost).toHaveBeenCalledWith('/study/exams', { subject: 'Chemistry', examDate: DATE });
    expect(store[PENDING_EXAM_KEY]).toBeUndefined();
    expect(await flushPendingExam()).toBe(false);
    expect(mockPost).toHaveBeenCalledTimes(1);
  });

  it('keeps it for another try when offline or signed out, and never throws', async () => {
    await storePendingExam({ subject: 'Chemistry', examDate: DATE });
    mockPost.mockRejectedValueOnce(new Error('Network Error'));
    await expect(flushPendingExam()).resolves.toBe(false);
    expect(store[PENDING_EXAM_KEY]).toBeDefined();
    mockPost.mockRejectedValueOnce({ response: { status: 401 } });
    await expect(flushPendingExam()).resolves.toBe(false);
    expect(store[PENDING_EXAM_KEY]).toBeDefined();
    await expect(flushPendingExam()).resolves.toBe(true);
  });

  it('drops an exam the server refuses, and one whose date has passed', async () => {
    await storePendingExam({ subject: 'Chemistry', examDate: DATE });
    mockPost.mockRejectedValueOnce({ response: { status: 400 } });
    await expect(flushPendingExam()).resolves.toBe(false);
    expect(store[PENDING_EXAM_KEY]).toBeUndefined();

    store[PENDING_EXAM_KEY] = JSON.stringify({ subject: 'Chemistry', examDate: '2020-01-01' });
    await expect(flushPendingExam()).resolves.toBe(false);
    expect(mockPost).toHaveBeenCalledTimes(1);
    expect(store[PENDING_EXAM_KEY]).toBeUndefined();
  });

  it('"No exam" clears anything stored, and bad input is not stored', async () => {
    await storePendingExam({ subject: 'Chemistry', examDate: DATE });
    await storePendingExam(null);
    expect(await readPendingExam()).toBeNull();
    await storePendingExam({ subject: '', examDate: DATE });
    await storePendingExam({ subject: 'Bio', examDate: '2020-01-01' });
    expect(await readPendingExam()).toBeNull();
  });
});

describe('distracting apps', () => {
  it('stay on the device: stored locally, no request made', async () => {
    await storeDistractingApps(['TikTok', 'Instagram', 'TikTok', ' ']);
    expect(JSON.parse(store[DISTRACTING_APPS_KEY])).toEqual(['TikTok', 'Instagram']);
    expect(await readDistractingApps()).toEqual(['TikTok', 'Instagram']);
    expect(mockPost).not.toHaveBeenCalled();
  });
});

describe('first session', () => {
  it('"start now" is consumed exactly once', async () => {
    await storeFirstSessionIntent('now');
    expect(await consumeStartNowIntent()).toBe(true);
    expect(await consumeStartNowIntent()).toBe(false);
    await storeFirstSessionIntent('tonight');
    expect(await consumeStartNowIntent()).toBe(false);
    expect(store[FIRST_SESSION_KEY]).toBe('tonight');
  });

  it('reminds at 7pm today, or tomorrow once 7pm is here', () => {
    expect(nextReminderTime(new Date(2026, 11, 18, 14, 0))).toEqual(new Date(2026, 11, 18, 19, 0));
    expect(nextReminderTime(new Date(2026, 11, 18, 18, 58))).toEqual(new Date(2026, 11, 19, 19, 0));
    expect(nextReminderTime(new Date(2026, 11, 31, 21, 0))).toEqual(new Date(2027, 0, 1, 19, 0));
  });

  it('schedules one local notification that opens the study session', async () => {
    const at = await scheduleFirstSessionReminder('Chemistry', new Date(2026, 11, 18, 14, 0));
    expect(at).toEqual(new Date(2026, 11, 18, 19, 0));
    const request = mockSchedule.mock.calls[0][0] as any;
    expect(request.trigger).toEqual({ type: 'date', date: new Date(2026, 11, 18, 19, 0) });
    expect(request.content.data).toMatchObject({ type: 'study_session' });
    expect(request.content.body).toContain('Chemistry');

    // choosing again replaces the earlier reminder
    await scheduleFirstSessionReminder('Chemistry', new Date(2026, 11, 18, 14, 0));
    expect(mockCancel).toHaveBeenCalledWith('notif-1');
  });

  it('asks for permission when needed and gives up quietly when refused', async () => {
    mockGetPermissions.mockResolvedValue({ granted: false, canAskAgain: true });
    mockRequestPermissions.mockResolvedValueOnce({ granted: false, canAskAgain: false });
    expect(await scheduleFirstSessionReminder('Chemistry')).toBeNull();
    expect(mockSchedule).not.toHaveBeenCalled();
    mockRequestPermissions.mockResolvedValueOnce({ granted: true, canAskAgain: true });
    expect(await scheduleFirstSessionReminder('Chemistry')).not.toBeNull();
  });
});
