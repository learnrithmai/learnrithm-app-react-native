import { Platform } from 'react-native';

jest.mock('@/lib/api/client', () => ({ __esModule: true, default: { post: jest.fn() } }));

const mockModule = {
  areActivitiesEnabled: jest.fn(() => true),
  listActivities: jest.fn(() => []),
  start: jest.fn(() => 'act-1'),
  update: jest.fn(() => Promise.resolve(true)),
  end: jest.fn(() => Promise.resolve(true)),
  endAll: jest.fn(() => Promise.resolve()),
  addListener: jest.fn(),
};
let mockNativeAvailable = true;
jest.mock('expo-modules-core', () => ({
  requireOptionalNativeModule: jest.fn(() => (mockNativeAvailable ? mockModule : null)),
}));

import apiClient from '@/lib/api/client';
import {
  __resetProgressForTests,
  cancelCourseProgress,
  completeCourseProgress,
  failCourseProgress,
  progressSurface,
  startCourseProgress,
  updateCourseProgress,
} from '../progressActivity';
import { __resetLiveActivityForTests } from '../liveActivity';

const setOS = (os: string) => Object.defineProperty(Platform, 'OS', { value: os, configurable: true });
const N = jest.requireMock('expo-notifications') as any;

describe('course progress surface', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    __resetProgressForTests();
    __resetLiveActivityForTests();
    mockNativeAvailable = true;
    mockModule.addListener.mockImplementation(() => ({ remove: jest.fn() }));
    N.scheduleNotificationAsync = jest.fn(() => Promise.resolve('id'));
    N.dismissNotificationAsync = jest.fn(() => Promise.resolve());
    N.setNotificationChannelAsync = jest.fn(() => Promise.resolve(null));
    N.AndroidImportance = { LOW: 4 };
    setOS('ios');
  });

  it('iOS: starts, updates and ends the Live Activity with a deep link to the course', async () => {
    expect(progressSurface()).toBe('live-activity');
    await startCourseProgress('job-1', 'Biology');
    expect(mockModule.start).toHaveBeenCalledWith(
      'course',
      'job-1',
      'Building your Biology course',
      expect.objectContaining({ phase: 'building', progress: 0 })
    );

    await updateCourseProgress('job-1', { percent: 60, statusText: 'Writing lessons' });
    expect(mockModule.update).toHaveBeenCalledWith(
      'act-1',
      expect.objectContaining({ progress: 0.6, statusText: 'Writing lessons', phase: 'building' })
    );

    // Never moves backwards.
    await updateCourseProgress('job-1', { percent: 40, statusText: 'Writing lessons' });
    expect(mockModule.update).toHaveBeenCalledTimes(1);

    await completeCourseProgress('job-1', 'course-9');
    expect(mockModule.end).toHaveBeenCalledWith(
      'act-1',
      expect.objectContaining({ phase: 'ready', progress: 1, deepLink: 'learnrithm://course/detail/course-9' }),
      1800
    );
  });

  it('iOS: posts the ActivityKit push token and ignores a 404', async () => {
    let listener: any;
    mockModule.addListener.mockImplementation((_e: string, l: any) => {
      listener = l;
      return { remove: jest.fn() };
    });
    (apiClient.post as jest.Mock).mockRejectedValueOnce({ response: { status: 404 } });
    await startCourseProgress('job-2', 'Physics');
    expect(mockModule.addListener).toHaveBeenCalledWith('onPushToken', expect.any(Function));

    listener({ activityId: 'act-1', pushToken: 'abcd', kind: 'course', refId: 'job-2' });
    await Promise.resolve();
    expect(apiClient.post).toHaveBeenCalledWith('/notifications/live-activity-token', {
      activityId: 'act-1',
      pushToken: 'abcd',
      kind: 'course',
      jobId: 'job-2',
    });
  });

  it('iOS: failure and cancel end the activity', async () => {
    await startCourseProgress('job-3', 'Art');
    await failCourseProgress('job-3', 'Server busy');
    expect(mockModule.end).toHaveBeenCalledWith('act-1', expect.objectContaining({ phase: 'failed', statusText: 'Server busy' }), 300);

    await startCourseProgress('job-4', 'Art');
    await cancelCourseProgress('job-4');
    expect(mockModule.end).toHaveBeenLastCalledWith('act-1', expect.anything(), 0);
  });

  it('no-ops without the native module or when the user disabled Live Activities', async () => {
    mockNativeAvailable = false;
    await expect(startCourseProgress('job-5', 'Math')).resolves.toBeUndefined();
    await expect(updateCourseProgress('job-5', { percent: 50 })).resolves.toBeUndefined();
    await expect(completeCourseProgress('job-5', 'c')).resolves.toBeUndefined();
    expect(mockModule.start).not.toHaveBeenCalled();

    mockNativeAvailable = true;
    mockModule.areActivitiesEnabled.mockReturnValueOnce(false);
    await startCourseProgress('job-6', 'Math');
    expect(mockModule.start).not.toHaveBeenCalled();
  });

  it('Android: uses an ongoing notification, then a tappable ready notification', async () => {
    setOS('android');
    expect(progressSurface()).toBe('notification');
    await startCourseProgress('job-7', 'Biology');
    expect(mockModule.start).not.toHaveBeenCalled();
    expect(N.setNotificationChannelAsync).toHaveBeenCalledWith('generation-progress', expect.objectContaining({ importance: 4 }));
    expect(N.scheduleNotificationAsync).toHaveBeenLastCalledWith(
      expect.objectContaining({
        identifier: 'progress-course-job-7',
        content: expect.objectContaining({ title: 'Building your Biology course · 0%', sticky: true }),
        trigger: { channelId: 'generation-progress' },
      })
    );

    jest.spyOn(Date, 'now').mockReturnValue(Date.now() + 10_000);
    await updateCourseProgress('job-7', { percent: 60, statusText: 'Writing lessons' });
    expect(N.scheduleNotificationAsync).toHaveBeenLastCalledWith(
      expect.objectContaining({
        content: expect.objectContaining({ title: 'Building your Biology course · 60%' }),
      })
    );

    await completeCourseProgress('job-7', 'course-1');
    expect(N.scheduleNotificationAsync).toHaveBeenLastCalledWith(
      expect.objectContaining({
        identifier: 'progress-course-job-7',
        content: expect.objectContaining({
          title: 'Your course is ready',
          sticky: false,
          data: expect.objectContaining({ destination: '/course/detail/course-1' }),
        }),
      })
    );
    (Date.now as jest.Mock).mockRestore?.();
  });

  it('Android: cancel dismisses the ongoing notification', async () => {
    setOS('android');
    await startCourseProgress('job-8', 'Biology');
    await cancelCourseProgress('job-8');
    expect(N.dismissNotificationAsync).toHaveBeenCalledWith('progress-course-job-8');
  });
});
