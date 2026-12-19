import AsyncStorage from '@react-native-async-storage/async-storage';
import { clearFailedLock, isFailedLock, loadFailedLock, saveFailedLock, STUDY_FAILED_LOCK_KEY, type FailedLock } from '../store';

jest.mock('@react-native-async-storage/async-storage', () => {
  const data = new Map<string, string>();
  return {
    __esModule: true,
    default: {
      getItem: jest.fn(async (k: string) => (data.has(k) ? data.get(k)! : null)),
      setItem: jest.fn(async (k: string, v: string) => void data.set(k, v)),
      removeItem: jest.fn(async (k: string) => void data.delete(k)),
      clear: jest.fn(async () => data.clear()),
    },
  };
});

const record: FailedLock = {
  lockSessionId: 'study-abc',
  goal: { type: 'exam', examId: 'e1' },
  title: 'Osmosis',
  minutes: 25,
  proveCorrect: 1,
  proveTotal: 3,
  passMark: 0.6,
};

describe('failed-quiz lock record', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
  });

  it('comes back for the lock that is still running', async () => {
    await saveFailedLock(record);
    expect(await loadFailedLock('study-abc')).toEqual(record);
  });

  it('is dropped when another lock (or none) is running', async () => {
    await saveFailedLock(record);
    expect(await loadFailedLock('study-other')).toBeNull();
    expect(await AsyncStorage.getItem(STUDY_FAILED_LOCK_KEY)).toBeNull();
    await saveFailedLock(record);
    expect(await loadFailedLock(null)).toBeNull();
    expect(await AsyncStorage.getItem(STUDY_FAILED_LOCK_KEY)).toBeNull();
  });

  it('ignores junk and clears', async () => {
    await AsyncStorage.setItem(STUDY_FAILED_LOCK_KEY, '{"lockSessionId":5}');
    expect(await loadFailedLock('study-abc')).toBeNull();
    await AsyncStorage.setItem(STUDY_FAILED_LOCK_KEY, 'not json');
    expect(await loadFailedLock('study-abc')).toBeNull();
    await saveFailedLock(record);
    await clearFailedLock();
    expect(await loadFailedLock('study-abc')).toBeNull();
    expect(isFailedLock(record)).toBe(true);
    expect(isFailedLock({ ...record, goal: null })).toBe(false);
  });
});
