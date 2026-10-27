/**
 * Daily-tasks reminder — schedule-builder regression test.
 *
 * Locks the trigger contract of scheduleDailyTasksReminder: the recurring
 * reminder must be a CALENDAR trigger with repeats:true (the only repeatable
 * shape in expo-notifications). A DATE trigger never repeats — it fires once
 * regardless of a repeats flag — so the builder's shape is the regression
 * surface here.
 */

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn().mockResolvedValue(null),
  setItem: jest.fn().mockResolvedValue(undefined),
  removeItem: jest.fn().mockResolvedValue(undefined),
}));

// In-memory stand-in for the lazily-required expo-notifications module. The
// service guards on `typeof mod.scheduleNotificationAsync === 'function'`, so
// exposing that one function is enough for the happy path.
const mockScheduleNotificationAsync = jest.fn().mockResolvedValue('notif-1');
const mockGetPermissionsAsync = jest.fn().mockResolvedValue({ granted: true });
const mockCancelScheduledNotificationAsync = jest.fn().mockResolvedValue(undefined);

jest.mock('expo-notifications', () => ({
  scheduleNotificationAsync: mockScheduleNotificationAsync,
  getPermissionsAsync: mockGetPermissionsAsync,
  cancelScheduledNotificationAsync: mockCancelScheduledNotificationAsync,
  __esModule: true,
}));

import {
  buildDailyTasksTrigger,
  scheduleDailyTasksReminder,
} from '../dailyTasksNotificationService';

describe('buildDailyTasksTrigger', () => {
  it('produces a repeating CALENDAR trigger at the requested local time', () => {
    const trigger = buildDailyTasksTrigger(9, 30);

    expect(trigger).toEqual({
      type: 'calendar',
      hour: 9,
      minute: 30,
      repeats: true,
      channelId: 'default',
    });
  });

  it('never produces a DATE trigger (a date trigger cannot repeat)', () => {
    const trigger = buildDailyTasksTrigger(21, 5);

    expect(trigger.type).toBe('calendar');
    expect((trigger as Record<string, unknown>).date).toBeUndefined();
    expect(trigger.repeats).toBe(true);
  });

  it('keeps the default channel id', () => {
    expect(buildDailyTasksTrigger(0, 0).channelId).toBe('default');
  });
});

describe('scheduleDailyTasksReminder', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockScheduleNotificationAsync.mockClear().mockResolvedValue('notif-1');
    mockGetPermissionsAsync.mockClear().mockResolvedValue({ granted: true });
  });

  it('schedules with the CALENDAR trigger built by buildDailyTasksTrigger', async () => {
    await scheduleDailyTasksReminder({ hour: 8, minute: 15 });

    expect(mockGetPermissionsAsync).toHaveBeenCalled();
    expect(mockScheduleNotificationAsync).toHaveBeenCalledTimes(1);
    const { trigger } = mockScheduleNotificationAsync.mock.calls[0][0];
    expect(trigger).toEqual({
      type: 'calendar',
      hour: 8,
      minute: 15,
      repeats: true,
      channelId: 'default',
    });
  });

  it('falls back to the 9:00 default when no params are passed', async () => {
    await scheduleDailyTasksReminder();

    const { trigger } = mockScheduleNotificationAsync.mock.calls[0][0];
    expect(trigger.hour).toBe(9);
    expect(trigger.minute).toBe(0);
    expect(trigger.type).toBe('calendar');
    expect(trigger.repeats).toBe(true);
  });
});
