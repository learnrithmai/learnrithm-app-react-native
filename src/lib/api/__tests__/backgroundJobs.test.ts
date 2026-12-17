/**
 * Background generation resume logic: start → jobId → poll, resume a
 * persisted job instead of re-POSTing, wake on foreground, sync fallback.
 */
const store = new Map<string, string>();
jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(async (k: string) => store.get(k) ?? null),
    setItem: jest.fn(async (k: string, v: string) => void store.set(k, v)),
    removeItem: jest.fn(async (k: string) => void store.delete(k)),
  },
}));

let appStateHandler: ((s: string) => void) | null = null;
jest.mock('react-native', () => ({
  AppState: {
    addEventListener: jest.fn((_e: string, h: (s: string) => void) => {
      appStateHandler = h;
      return { remove: () => { appStateHandler = null; } };
    }),
  },
}));

import {
  runBackgroundJob,
  resumeBackgroundJob,
  jobStorageKey,
  persistJob,
  loadPersistedJob,
  BackgroundJobError,
  __resetBackgroundJobsForTests,
} from '../backgroundJobs';

const fast = { pollIntervalMs: 1 };

beforeEach(() => {
  store.clear();
  __resetBackgroundJobsForTests();
});

describe('runBackgroundJob', () => {
  it('starts a job, persists its id, polls to the result and clears it', async () => {
    const key = jobStorageKey('topics', { courseName: 'Bio' });
    const start = jest.fn(async () => ({ jobId: 'job_1', status: 'pending' }));
    const statuses = [{ status: 'processing' }, { status: 'completed', result: { topics: [1] } }];
    const getStatus = jest.fn(async () => {
      expect(store.get(key)).toContain('job_1'); // persisted while running
      return statuses.shift() as any;
    });

    await expect(runBackgroundJob(key, { start, getStatus }, fast)).resolves.toEqual({ topics: [1] });
    expect(start).toHaveBeenCalledTimes(1);
    expect(getStatus).toHaveBeenCalledWith('job_1');
    expect(store.has(key)).toBe(false);
  });

  it('resumes a persisted job instead of POSTing again (app was killed)', async () => {
    const key = jobStorageKey('quiz', { topic: 'Math' });
    await persistJob(key, 'job_old');
    const start = jest.fn();
    const getStatus = jest.fn(async () => ({ status: 'completed', result: { questions: [] } }) as any);

    await expect(runBackgroundJob(key, { start, getStatus }, fast)).resolves.toEqual({ questions: [] });
    expect(start).not.toHaveBeenCalled();
    expect(getStatus).toHaveBeenCalledWith('job_old');
  });

  it('shares one run between concurrent identical calls (no double generation)', async () => {
    const key = jobStorageKey('topics', { a: 1 });
    const start = jest.fn(async () => ({ jobId: 'job_2' }));
    const getStatus = jest.fn(async () => ({ status: 'completed', result: 'ok' }) as any);
    const [a, b] = await Promise.all([
      runBackgroundJob(key, { start, getStatus }, fast),
      runBackgroundJob(key, { start, getStatus }, fast),
    ]);
    expect(a).toBe('ok');
    expect(b).toBe('ok');
    expect(start).toHaveBeenCalledTimes(1);
  });

  it('returns the body directly when the server answered synchronously', async () => {
    const key = jobStorageKey('topics', { old: true });
    const getStatus = jest.fn();
    await expect(
      runBackgroundJob(key, { start: async () => ({ topics: ['x'] }), getStatus }, fast),
    ).resolves.toEqual({ topics: ['x'] });
    expect(getStatus).not.toHaveBeenCalled();
  });

  it('surfaces a failed job with the original HTTP status and forgets it', async () => {
    const key = jobStorageKey('quiz', { q: 1 });
    const getStatus = jest.fn(async () => ({
      status: 'failed',
      error: 'Quota reached',
      errorDetails: { httpStatus: 403, body: { error: 'Quota reached', requiresUpgrade: true } },
    }) as any);
    const err: any = await runBackgroundJob(key, { start: async () => ({ jobId: 'j' }), getStatus }, fast).catch((e: any) => e);
    expect(err).toBeInstanceOf(BackgroundJobError);
    expect(err.response).toEqual({ status: 403, data: { error: 'Quota reached', requiresUpgrade: true } });
    expect(err.httpStatus).toBe(403);
    expect(store.has(key)).toBe(false);
  });

  it('keeps polling through transient network errors', async () => {
    const key = jobStorageKey('quiz', { q: 2 });
    let n = 0;
    const getStatus = jest.fn(async () => {
      n++;
      if (n < 3) throw new Error('Network Error');
      return { status: 'completed', result: 42 } as any;
    });
    await expect(runBackgroundJob(key, { start: async () => ({ jobId: 'j' }), getStatus }, fast)).resolves.toBe(42);
  });

  it('starts fresh when a persisted job is gone on the server (404)', async () => {
    const key = jobStorageKey('topics', { gone: 1 });
    await persistJob(key, 'job_expired');
    const start = jest.fn(async () => ({ jobId: 'job_new' }));
    const getStatus = jest.fn(async (id: string) => {
      if (id === 'job_expired') throw Object.assign(new Error('nf'), { response: { status: 404 } });
      return { status: 'completed', result: 'fresh' } as any;
    });
    await expect(runBackgroundJob(key, { start, getStatus }, fast)).resolves.toBe('fresh');
    expect(start).toHaveBeenCalledTimes(1);
  });

  it('wakes the poll immediately when the app returns to the foreground', async () => {
    const key = jobStorageKey('topics', { fg: 1 });
    const statuses = [{ status: 'processing' }, { status: 'completed', result: 'done' }];
    const getStatus = jest.fn(async () => statuses.shift() as any);
    const p = runBackgroundJob(key, { start: async () => ({ jobId: 'j' }), getStatus }, { pollIntervalMs: 60_000 });
    await new Promise((r) => setTimeout(r, 10));
    expect(getStatus).toHaveBeenCalledTimes(1);
    appStateHandler?.('active');
    await expect(p).resolves.toBe('done');
  });
});

describe('resumeBackgroundJob', () => {
  it('returns null when nothing is persisted', async () => {
    await expect(resumeBackgroundJob(jobStorageKey('x', 1), jest.fn())).resolves.toBeNull();
  });

  it('resumes a persisted job', async () => {
    const key = jobStorageKey('x', 2);
    await persistJob(key, 'job_r');
    await expect(
      resumeBackgroundJob(key, async () => ({ status: 'completed', result: 'r' }) as any, fast),
    ).resolves.toBe('r');
  });

  it('drops stale persisted jobs', async () => {
    const key = jobStorageKey('x', 3);
    store.set(key, JSON.stringify({ jobId: 'old', startedAt: 0 }));
    await expect(loadPersistedJob(key)).resolves.toBeNull();
    expect(store.has(key)).toBe(false);
  });
});
