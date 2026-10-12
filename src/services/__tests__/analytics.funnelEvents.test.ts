/**
 * BUG-012 — funnel-event helpers on the shared analytics interface
 *
 * Verifies the NEW funnel events emit under the exact names the PM funnel
 * dashboards expect, exactly once per call, with primitive-only params
 * (Firebase rejects non-primitive param values):
 *   - course_created  (logCourseCreated — wiring hand-off documented, the two
 *     natural call sites are other agents' files this sprint)
 *   - module_completed (logModuleCompleted — wired via progressTracking)
 * and that the existing sign_up path (logRegistrationEvent → fbLogSignUp)
 * still emits the Firebase RESERVED `sign_up` event.
 */

jest.mock('@react-native-firebase/analytics', () => ({
  getAnalytics: jest.fn(() => ({})),
  setUserId: jest.fn(),
  setUserProperty: jest.fn(),
  logEvent: jest.fn().mockResolvedValue(undefined),
  logSignUp: jest.fn().mockResolvedValue(undefined),
  logPurchase: jest.fn(),
}));

jest.mock('../appsflyer', () => ({
  appsFlyerService: {
    logRegistration: jest.fn().mockResolvedValue(undefined),
    logLessonCompleted: jest.fn().mockResolvedValue(undefined),
    logSubscription: jest.fn().mockResolvedValue(undefined),
    logTutorialCompleted: jest.fn().mockResolvedValue(undefined),
    logCompleteExercise: jest.fn().mockResolvedValue(undefined),
    logCourseCompleted: jest.fn().mockResolvedValue(undefined),
    logCertificateIssued: jest.fn().mockResolvedValue(undefined),
    logPurchase: jest.fn().mockResolvedValue(undefined),
  },
}));

import {
  logEvent as fbLogEvent,
  logSignUp as fbLogSignUp,
} from '@react-native-firebase/analytics';
import {
  logCourseCreated,
  logModuleCompleted,
  logRegistrationEvent,
} from '../analytics';

describe('analytics funnel events (BUG-012)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('logCourseCreated emits course_created with course_id', async () => {
    await logCourseCreated({ courseId: 'c-77', courseName: 'Physics', lessonCount: 6 });

    expect(fbLogEvent).toHaveBeenCalledTimes(1);
    expect(fbLogEvent).toHaveBeenCalledWith(
      expect.anything(),
      'course_created',
      { course_id: 'c-77', course_name: 'Physics', lesson_count: 6 }
    );
  });

  it('logCourseCreated omits optional params when absent', async () => {
    await logCourseCreated({ courseId: 'c-78' });

    expect(fbLogEvent).toHaveBeenCalledWith(expect.anything(), 'course_created', {
      course_id: 'c-78',
    });
  });

  it('logModuleCompleted emits module_completed exactly once per call', async () => {
    await logModuleCompleted({
      moduleId: 't-9',
      courseId: 'c-77',
      moduleTitle: 'Kinematics',
    });

    expect(fbLogEvent).toHaveBeenCalledTimes(1);
    expect(fbLogEvent).toHaveBeenCalledWith(
      expect.anything(),
      'module_completed',
      { module_id: 't-9', course_id: 'c-77', module_title: 'Kinematics' }
    );
  });

  it('logRegistrationEvent emits the Firebase RESERVED sign_up event', async () => {
    await logRegistrationEvent('u-1', 'email');

    expect(fbLogSignUp).toHaveBeenCalledTimes(1);
    expect(fbLogSignUp).toHaveBeenCalledWith(expect.anything(), { method: 'email' });
  });

  it('funnel helpers never reject (Firebase failures are swallowed)', async () => {
    (fbLogEvent as jest.Mock).mockRejectedValueOnce(new Error('firebase down'));

    await expect(
      logCourseCreated({ courseId: 'c-79' })
    ).resolves.toBeUndefined();
  });
});
