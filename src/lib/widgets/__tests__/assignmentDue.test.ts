import { Platform } from 'react-native';

jest.mock('@/lib/api/client', () => ({
  __esModule: true,
  default: { post: jest.fn(() => Promise.resolve({})) },
  assignmentApi: { getAssignments: jest.fn() },
}));

const mockIos = {
  areActivitiesEnabled: jest.fn(() => true),
  startAssignment: jest.fn(() => 'act-a'),
  endAssignment: jest.fn(() => Promise.resolve(true)),
  addListener: jest.fn(),
};
const mockAndroid = {
  isEnabled: jest.fn(() => true),
  show: jest.fn(() => true),
  markSubmitted: jest.fn(),
  cancel: jest.fn(),
};
let mockNative = true;
jest.mock('expo-modules-core', () => ({
  requireOptionalNativeModule: jest.fn((name: string) => {
    if (!mockNative) return null;
    return name === 'LearnrithmLiveActivity' ? mockIos : name === 'LearnrithmDueNotification' ? mockAndroid : null;
  }),
}));

import apiClient, { assignmentApi } from '@/lib/api/client';
import {
  __resetAssignmentDueForTests,
  endAssignmentDueCountdown,
  refreshAssignmentDueCountdowns,
  shouldShowDueCountdown,
  startAssignmentDueCountdown,
} from '../assignmentDue';
import { __resetLiveActivityForTests } from '../liveActivity';

const setOS = (os: string) => Object.defineProperty(Platform, 'OS', { value: os, configurable: true });
const NOW = new Date(2026, 11, 18, 10, 0, 0);
const at = (h: number, m = 0, day = 18) => new Date(2026, 11, day, h, m, 0);
const dueAt = (d: Date) => Math.floor(d.getTime() / 1000);
const todays = { id: 'a1', title: 'Essay on cells', dueDate: at(17).toISOString(), status: 'assigned' };

describe('assignment due countdown', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    __resetAssignmentDueForTests();
    __resetLiveActivityForTests();
    mockNative = true;
    mockIos.addListener.mockImplementation(() => ({ remove: jest.fn() }));
    setOS('ios');
  });

  describe('shouldShowDueCountdown', () => {
    it('shows only on the due day, unsubmitted, until an hour past due', () => {
      expect(shouldShowDueCountdown(todays, NOW)).toBe(true);
      expect(shouldShowDueCountdown({ ...todays, dueDate: at(17, 0, 19).toISOString() }, NOW)).toBe(false);
      expect(shouldShowDueCountdown({ ...todays, status: 'submitted' }, NOW)).toBe(false);
      expect(shouldShowDueCountdown({ ...todays, status: 'graded' }, NOW)).toBe(false);
      expect(shouldShowDueCountdown({ ...todays, submission: { id: 's' } }, NOW)).toBe(false);
      expect(shouldShowDueCountdown({ ...todays, dueDate: at(9, 30).toISOString() }, NOW)).toBe(true); // overdue, in grace
      expect(shouldShowDueCountdown({ ...todays, dueDate: at(8, 59).toISOString() }, NOW)).toBe(false);
      expect(shouldShowDueCountdown({ ...todays, dueDate: null }, NOW)).toBe(false);
      expect(shouldShowDueCountdown({ ...todays, dueDate: 'garbage' }, NOW)).toBe(false);
    });
  });

  describe('iOS Live Activity', () => {
    it('starts with title and dueAt in epoch seconds', () => {
      expect(startAssignmentDueCountdown(todays, NOW)).toBe(true);
      expect(mockIos.startAssignment).toHaveBeenCalledWith('a1', 'Essay on cells', dueAt(at(17)));
    });

    it('does not start for a submitted or not-due-today assignment', () => {
      expect(startAssignmentDueCountdown({ ...todays, dueDate: at(17, 0, 20).toISOString() }, NOW)).toBe(false);
      expect(mockIos.startAssignment).not.toHaveBeenCalled();
      startAssignmentDueCountdown({ ...todays, status: 'submitted' }, NOW);
      expect(mockIos.startAssignment).not.toHaveBeenCalled();
      expect(mockIos.endAssignment).toHaveBeenCalledWith('a1', true);
    });

    it('ends on submit', async () => {
      startAssignmentDueCountdown(todays, NOW);
      await endAssignmentDueCountdown('a1', true);
      expect(mockIos.endAssignment).toHaveBeenCalledWith('a1', true);
    });

    it("posts the activity push token as kind 'assignment' and ignores a 404", async () => {
      let listener: any;
      mockIos.addListener.mockImplementation((_e: string, l: any) => {
        listener = l;
        return { remove: jest.fn() };
      });
      (apiClient.post as jest.Mock).mockRejectedValueOnce({ response: { status: 404 } });
      startAssignmentDueCountdown(todays, NOW);
      listener({ activityId: 'act-a', pushToken: 'tok', kind: 'assignment', refId: 'a1' });
      await Promise.resolve();
      expect(apiClient.post).toHaveBeenCalledWith('/notifications/live-activity-token', {
        activityId: 'act-a',
        pushToken: 'tok',
        kind: 'assignment',
        jobId: 'a1',
      });
    });

    it('no-ops on binaries without the assignment functions', () => {
      const { startAssignment } = mockIos as any;
      delete (mockIos as any).startAssignment;
      expect(startAssignmentDueCountdown(todays, NOW)).toBe(false);
      (mockIos as any).startAssignment = startAssignment;
    });
  });

  describe('Android pinned notification', () => {
    beforeEach(() => setOS('android'));

    it('shows the pinned countdown, then "Submitted" on submit', async () => {
      expect(startAssignmentDueCountdown(todays, NOW)).toBe(true);
      expect(mockAndroid.show).toHaveBeenCalledWith('a1', 'Essay on cells', dueAt(at(17)));
      await endAssignmentDueCountdown('a1', true);
      expect(mockAndroid.markSubmitted).toHaveBeenCalledWith('a1', 'Essay on cells');
    });

    it('cancels once it is no longer relevant', async () => {
      startAssignmentDueCountdown(todays, NOW);
      startAssignmentDueCountdown(todays, at(18, 1)); // > due + 1h
      await Promise.resolve();
      expect(mockAndroid.cancel).toHaveBeenCalledWith('a1');
    });

    it('no-ops without the native module', () => {
      mockNative = false;
      expect(startAssignmentDueCountdown(todays, NOW)).toBe(false);
      expect(mockAndroid.show).not.toHaveBeenCalled();
    });
  });

  describe('app-open refresh', () => {
    it('fetches assignments and starts only the ones due today, throttled', async () => {
      (assignmentApi.getAssignments as jest.Mock).mockResolvedValue({
        success: true,
        assignments: [todays, { id: 'a2', title: 'Later', dueDate: at(9, 0, 22).toISOString(), status: 'assigned' }],
      });
      await refreshAssignmentDueCountdowns(NOW);
      expect(mockIos.startAssignment).toHaveBeenCalledTimes(1);
      await refreshAssignmentDueCountdowns(at(10, 1));
      expect(assignmentApi.getAssignments).toHaveBeenCalledTimes(1);
    });

    it('does not hit the network without native support', async () => {
      mockNative = false;
      await refreshAssignmentDueCountdowns(NOW);
      expect(assignmentApi.getAssignments).not.toHaveBeenCalled();
    });
  });
});
