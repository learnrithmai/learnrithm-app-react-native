/**
 * Background generation (start → jobId → poll → resume).
 *
 * Topics and quiz generation used to be one long HTTP request. When the
 * student left the app, iOS dropped the socket within seconds, the work was
 * lost, and the retry made the server generate a second time. Now:
 *
 *  1. POST with `async: true` → the server answers 202 `{ jobId }` at once and
 *     keeps generating even if the app goes away (push when done).
 *  2. The jobId is persisted in AsyncStorage under a key derived from the
 *     request, then GET /ai/jobs/:jobId is polled until completed / failed.
 *  3. If the app is backgrounded, polling pauses with JS; when it returns to
 *     the foreground (AppState 'active') the poll wakes immediately. If the
 *     app was killed, calling the same request again (screen re-mount) finds
 *     the persisted jobId and resumes polling instead of re-POSTing — no
 *     double generation.
 *
 * Backward compatible: if the server answers without a jobId (a backend that
 * predates async mode), that body is returned as the synchronous result.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppState, type AppStateStatus } from 'react-native';

export const BG_JOB_PREFIX = 'bg_job:';
/** A persisted job older than this is forgotten (server keeps jobs ~24h). */
export const BG_JOB_MAX_AGE_MS = 6 * 60 * 60 * 1000;
const DEFAULT_POLL_MS = 2000;
/** Give up waiting (job keeps its id persisted; a later call resumes it). */
const DEFAULT_MAX_WAIT_MS = 15 * 60 * 1000;
/** Consecutive poll network errors tolerated before giving up this wait. */
const MAX_POLL_ERRORS = 30;

export interface PersistedJob {
  jobId: string;
  startedAt: number;
}

export interface JobStatusPayload {
  status: 'pending' | 'processing' | 'completed' | 'failed';
  result?: unknown;
  error?: string;
  errorDetails?: { httpStatus: number; body: unknown };
}

export interface BackgroundJobTransport {
  /** POST the generation request (body already contains `async: true`). */
  start: () => Promise<unknown>;
  /** GET /ai/jobs/:jobId → status payload. */
  getStatus: (jobId: string) => Promise<JobStatusPayload>;
}

export interface RunOptions {
  pollIntervalMs?: number;
  maxWaitMs?: number;
}

/** Small stable string hash (djb2) — keys are per request, not secrets. */
export const hashKey = (value: unknown): string => {
  const s = typeof value === 'string' ? value : JSON.stringify(value ?? null);
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
};

export const jobStorageKey = (kind: string, request: unknown): string =>
  `${BG_JOB_PREFIX}${kind}:${hashKey(request)}`;

export async function loadPersistedJob(key: string, now = Date.now()): Promise<PersistedJob | null> {
  try {
    const raw = await AsyncStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PersistedJob;
    if (!parsed?.jobId || now - (parsed.startedAt || 0) > BG_JOB_MAX_AGE_MS) {
      await AsyncStorage.removeItem(key);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export async function persistJob(key: string, jobId: string): Promise<void> {
  try {
    await AsyncStorage.setItem(key, JSON.stringify({ jobId, startedAt: Date.now() }));
  } catch {
    // Non-fatal: we lose resume-after-kill, generation still works.
  }
}

export async function clearPersistedJob(key: string): Promise<void> {
  try {
    await AsyncStorage.removeItem(key);
  } catch {
    // ignore
  }
}

/** Error shaped like an axios error so existing callers keep working. */
export class BackgroundJobError extends Error {
  response?: { status: number; data: unknown };
  httpStatus?: number;
  serverMessage?: string;
  retryable?: boolean;
  retryAfterMs: number | null = null;
  code?: string;
  constructor(message: string, details?: { httpStatus: number; body: unknown }) {
    super(message);
    this.name = 'BackgroundJobError';
    if (details) {
      this.response = { status: details.httpStatus, data: details.body };
      this.httpStatus = details.httpStatus;
      this.retryable = details.httpStatus >= 500 || details.httpStatus === 429;
    } else {
      this.retryable = true;
    }
    this.serverMessage = message;
  }
}

// ---- foreground wake-up -------------------------------------------------------

const waiters = new Set<() => void>();
let appStateSub: { remove: () => void } | null = null;

const ensureAppStateListener = () => {
  if (appStateSub) return;
  appStateSub = AppState.addEventListener('change', (state: AppStateStatus) => {
    if (state === 'active') {
      const ws = Array.from(waiters);
      waiters.clear();
      ws.forEach((w) => w());
    }
  });
};

/** Sleep that ends early when the app returns to the foreground. */
const sleepOrForeground = (ms: number) =>
  new Promise<void>((resolve) => {
    const done = () => {
      clearTimeout(timer);
      waiters.delete(done);
      resolve();
    };
    const timer = setTimeout(done, ms);
    waiters.add(done);
  });

// ---- core ---------------------------------------------------------------------

const inFlight = new Map<string, Promise<unknown>>();

const extractJobId = (body: unknown): string | null => {
  if (body && typeof body === 'object') {
    const id = (body as { jobId?: unknown }).jobId;
    if (typeof id === 'string' && id) return id;
  }
  return null;
};

export async function pollJob<T>(
  key: string,
  jobId: string,
  getStatus: BackgroundJobTransport['getStatus'],
  opts: RunOptions = {},
): Promise<T> {
  ensureAppStateListener();
  const interval = opts.pollIntervalMs ?? DEFAULT_POLL_MS;
  const deadline = Date.now() + (opts.maxWaitMs ?? DEFAULT_MAX_WAIT_MS);
  let errors = 0;

  for (;;) {
    let status: JobStatusPayload | null = null;
    try {
      status = await getStatus(jobId);
      errors = 0;
    } catch (err: any) {
      const httpStatus = err?.response?.status ?? err?.httpStatus;
      if (httpStatus === 404 || httpStatus === 401 || httpStatus === 403) {
        await clearPersistedJob(key);
        throw err;
      }
      // Offline / transient: keep the job persisted and keep trying.
      errors++;
      if (errors >= MAX_POLL_ERRORS) throw err;
    }

    if (status?.status === 'completed') {
      await clearPersistedJob(key);
      return status.result as T;
    }
    if (status?.status === 'failed') {
      await clearPersistedJob(key);
      throw new BackgroundJobError(status.error || 'Generation failed', status.errorDetails);
    }
    if (Date.now() > deadline) {
      throw new BackgroundJobError('Still generating — we will notify you when it is ready.');
    }
    await sleepOrForeground(interval);
  }
}

/**
 * Run (or resume) a background generation identified by `key`. Concurrent
 * calls with the same key share one run; a persisted job is resumed instead
 * of re-POSTing.
 */
export function runBackgroundJob<T>(
  key: string,
  transport: BackgroundJobTransport,
  opts: RunOptions = {},
): Promise<T> {
  const existing = inFlight.get(key);
  if (existing) return existing as Promise<T>;

  const run = (async () => {
    const persisted = await loadPersistedJob(key);
    if (persisted) {
      try {
        return await pollJob<T>(key, persisted.jobId, transport.getStatus, opts);
      } catch (err: any) {
        // Lost job (404 after server retention) → start fresh below; a real
        // generation failure is surfaced to the caller as before.
        const httpStatus = err?.response?.status ?? err?.httpStatus;
        if (!(httpStatus === 404 && !(err instanceof BackgroundJobError))) throw err;
      }
    }

    const body = await transport.start();
    const jobId = extractJobId(body);
    if (!jobId) return body as T; // server answered synchronously
    await persistJob(key, jobId);
    return pollJob<T>(key, jobId, transport.getStatus, opts);
  })().finally(() => inFlight.delete(key));

  inFlight.set(key, run);
  return run;
}

/** Resume a persisted job for `key` if there is one; null otherwise. */
export async function resumeBackgroundJob<T>(
  key: string,
  getStatus: BackgroundJobTransport['getStatus'],
  opts: RunOptions = {},
): Promise<T | null> {
  const existing = inFlight.get(key);
  if (existing) return existing as Promise<T>;
  const persisted = await loadPersistedJob(key);
  if (!persisted) return null;
  const run = pollJob<T>(key, persisted.jobId, getStatus, opts).finally(() => inFlight.delete(key));
  inFlight.set(key, run);
  return run;
}

/** Test hook. */
export const __resetBackgroundJobsForTests = () => {
  inFlight.clear();
  waiters.clear();
  appStateSub?.remove();
  appStateSub = null;
};
