import axios from 'axios';
import { API_BASE_URL } from './client';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  AICourseGenerationRequest,
  AICourseGenerationResponse,
  JobStatus,
  GeneratedCourse
} from '../../types/ai';
import { parseApiError, shouldRetry, getRetryDelay } from '../../utils/errorHandler';
import { runBackgroundJob, jobStorageKey, type JobStatusPayload } from './backgroundJobs';

// Get authentication token
const getAuthToken = async (): Promise<string | null> => {
  try {
    return await AsyncStorage.getItem('auth_access_token');
  } catch (error) {
    console.error('Error getting auth token:', error);
    return null;
  }
};

// Create axios instance for AI API
const aiApiInstance = axios.create({
  baseURL: API_BASE_URL,
  timeout: 120000, // 2 minutes for AI operations
});

// Request interceptor to add auth token
aiApiInstance.interceptors.request.use(
  async (config) => {
    const token = await getAuthToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

/**
 * Error shape attached to every failure leaving this module.
 *
 * The old interceptor REPLACED the axios error with `new Error(message)`,
 * destroying `error.response.status` — so once A1 shipped the typed backend
 * contract (409 duplicate-dedup, 409 in-progress on the result endpoint,
 * 429 + Retry-After, retryable 502 `{error, retryable, message, detail}`),
 * the client could not tell any of them apart and surfaced everything as a
 * generic "AI generation failed". We now keep the original error and ATTACH
 * the typed fields (BUG-013 client surfaces).
 */
export interface AIApiError extends Error {
  /** HTTP status, undefined for network-level failures (offline, timeout). */
  httpStatus?: number;
  /** Stable coarse classification for analytics + UI mapping. */
  code?: string;
  /** Whether a retry can plausibly succeed (server `retryable` or 5xx/429). */
  retryable?: boolean;
  /** Milliseconds to wait before retrying, from the Retry-After header. */
  retryAfterMs?: number | null;
  /** The server's own message/error string, verbatim. */
  serverMessage?: string;
}

const RETRY_AFTER_CAP_MS = 60_000; // backend caps its Retry-After at 60s

const readRetryAfterMs = (headers: any): number | null => {
  const raw = headers?.['retry-after'] ?? headers?.['Retry-After'];
  if (raw === undefined || raw === null) return null;
  const seconds = Number(raw);
  if (!Number.isFinite(seconds) || seconds < 0) return null;
  return Math.min(seconds * 1000, RETRY_AFTER_CAP_MS);
};

const toAIApiError = (error: any): AIApiError => {
  const err = (error instanceof Error ? error : new Error(String(error))) as AIApiError;

  if (error.response) {
    const status: number = error.response.status;
    const data = error.response.data || {};
    const serverMessage: string | undefined =
      (typeof data.message === 'string' && data.message) ||
      (typeof data.error === 'string' && data.error) ||
      undefined;

    err.httpStatus = status;
    err.serverMessage = serverMessage;
    err.code = parseApiError(error).code;
    // Server-sent `retryable` wins (A1's typed 502); fall back to the
    // coarse heuristic for the rest of the API.
    err.retryable =
      typeof data.retryable === 'boolean' ? data.retryable : status >= 500 || status === 429;
    err.retryAfterMs = readRetryAfterMs(error.response.headers);
    err.message = serverMessage || parseApiError(error).message;
  } else if (error.request) {
    // Request made but no response — offline / dropped connection.
    err.code = 'NETWORK_ERROR';
    err.retryable = true;
    err.retryAfterMs = null;
    err.message = 'Network error during AI generation';
  } else {
    err.code = 'CLIENT_ERROR';
    err.retryable = false;
    err.retryAfterMs = null;
    err.message = 'Failed to initiate AI generation';
  }

  return err;
};

// Response interceptor: attach typed diagnostics, keep the original error
// object so callers can read httpStatus/retryable/retryAfterMs (see above).
aiApiInstance.interceptors.response.use(
  (response) => response,
  (error) => {
    const aiError = toAIApiError(error);
    if (__DEV__) {
      console.error('AI API Error:', aiError.httpStatus ?? 'network', aiError.message);
    }
    return Promise.reject(aiError);
  }
);

export type GenerationErrorKind =
  | 'rate_limited'
  | 'duplicate'
  | 'quota'
  | 'retryable'
  | 'permanent'
  | 'network'
  | 'unknown';

export interface DescribedGenerationError {
  kind: GenerationErrorKind;
  /** Honest, specific user-facing copy — never a generic "something failed". */
  message: string;
  retryable: boolean;
  /** Seconds the user should wait (429 Retry-After), null when not rate-limited. */
  retryAfterSeconds: number | null;
  httpStatus?: number;
}

/**
 * Map a thrown error (usually an AIApiError) to the UI contract for BUG-013 /
 * BUG-004 error surfaces: specific copy + an explicit retry affordance with
 * the server's Retry-After, instead of one generic failure string.
 */
export const describeGenerationError = (error: any): DescribedGenerationError => {
  const status: number | undefined = error?.httpStatus;
  const retryable: boolean = error?.retryable ?? false;
  const retryAfterSeconds =
    error?.retryAfterMs != null && error.retryAfterMs > 0
      ? Math.ceil(error.retryAfterMs / 1000)
      : null;

  if (status === 429 || error?.code === 'RATE_LIMIT') {
    return {
      kind: 'rate_limited',
      message:
        retryAfterSeconds != null
          ? `You're doing that a bit too quickly. Try again in ${retryAfterSeconds}s.`
          : "You're doing that a bit too quickly. Please wait a few seconds and try again.",
      retryable: true,
      retryAfterSeconds,
      httpStatus: status,
    };
  }

  if (status === 409) {
    return {
      kind: 'duplicate',
      message: 'This was just submitted and is already in progress. Give it a few seconds.',
      retryable: true,
      retryAfterSeconds,
      httpStatus: status,
    };
  }

  if (status === 403) {
    return {
      kind: 'quota',
      message: "You've reached your free course limit. Upgrade to Pro for unlimited courses.",
      retryable: false,
      retryAfterSeconds: null,
      httpStatus: status,
    };
  }

  if (status === undefined) {
    return {
      kind: 'network',
      message:
        error?.message ||
        'Unable to reach the server. Check your internet connection and try again.',
      retryable: true,
      retryAfterSeconds: null,
    };
  }

  if (retryable) {
    return {
      kind: 'retryable',
      // A1's typed 502 carries an honest message ("The AI service is busy
      // right now. Please try again in a few seconds.") — prefer it.
      message: error?.serverMessage || error?.message || 'The AI service is busy. Please try again in a few seconds.',
      retryable: true,
      retryAfterSeconds,
      httpStatus: status,
    };
  }

  return {
    kind: 'permanent',
    message: error?.message || 'Something went wrong. Please try again.',
    retryable: false,
    retryAfterSeconds: null,
    httpStatus: status,
  };
};

/** Attach the parsed error's code + HTTP status to the thrown Error so
 *  callers (analytics, UI) can log WHY generation failed. Now wraps the
 *  typed AIApiError fields instead of flattening them away. */
const throwWithDiagnostics = (error: AIApiError): never => {
  const err: AIApiError = error instanceof Error ? error : new Error(String(error));
  if (err.httpStatus === undefined) {
    const described = describeGenerationError(error);
    err.code = described.kind;
  }
  throw err;
};

/**
 * In-flight generation de-duplication (double-tap protection).
 *
 * Concurrent identical generateCourse/generateTopics calls share ONE request:
 * a double-tapped button or a re-mounted screen used to fire two POSTs; with
 * A1's 5s server dedup the second now 409s pointlessly. Keyed by the
 * serialized request body — different bodies never collide.
 */
const inFlightGenerations = new Map<string, Promise<any>>();

const shareInFlight = <T>(key: string, run: () => Promise<T>): Promise<T> => {
  const existing = inFlightGenerations.get(key);
  if (existing) return existing as Promise<T>;

  const promise = run().finally(() => {
    inFlightGenerations.delete(key);
  });
  inFlightGenerations.set(key, promise);
  return promise;
};

/** The server's write-dedup window (requestDedup.ts WRITE_DEDUP_WINDOW_MS). */
const SERVER_DEDUP_WINDOW_MS = 5000;

export const aiApi = {
  // Generate course using AI
  generateCourse: (data: any, retries = 3): Promise<AICourseGenerationResponse> =>
    shareInFlight(`generate-course:${JSON.stringify(data)}`, () =>
      generateWithRetry('/ai/generate-course', data, retries, 'Course generation')
    ),

  // Generate topics only — same retry policy as generateCourse; a single
  // network blip here previously dead-ended the TopicsSelection screen.
  //
  // Background mode: the server runs generation as a job (`async: true`) so
  // it survives the app being backgrounded/closed; the jobId is persisted and
  // a re-mount with the same request resumes polling instead of re-POSTing.
  generateTopics: (data: Partial<AICourseGenerationRequest>, retries = 3): Promise<any> =>
    shareInFlight(`generate-topics:${JSON.stringify(data)}`, () =>
      runBackgroundJob(jobStorageKey('topics', data), {
        start: () => generateWithRetry('/ai/generate-topics', { ...data, async: true }, retries, 'Topics generation'),
        getStatus: (jobId) => aiApi.getJobStatus(jobId) as unknown as Promise<JobStatusPayload>,
      })
    ),

  // Check job status
  getJobStatus: async (jobId: string): Promise<JobStatus> => {
    try {
      const response = await aiApiInstance.get(`/ai/jobs/${jobId}`);

      if (!response.data) {
        throw new Error('Empty response from job status API');
      }

      // The backend status payload keys the id as `jobId` (course-generation-
      // controller.ts responseData) while the client JobStatus type expects
      // `id` — normalize so callers can rely on `id` either way.
      const data = response.data;
      if (data.id === undefined && data.jobId !== undefined) {
        data.id = data.jobId;
      }

      return data;
    } catch (error) {
      throw toAIApiError(error);
    }
  },

  // Get generated course result.
  // A1's GET /ai/jobs/:jobId/result returns 200 `{jobId, status, result}` /
  // 409 in-progress / 404 unknown. UNWRAP `result` — the old code returned
  // the whole envelope, which extractTopics() cannot read, so a job that
  // completed server-side still died client-side with "No topics found"
  // (the client half of BUG-013).
  getCourseResult: async (jobId: string): Promise<GeneratedCourse> => {
    try {
      const response = await aiApiInstance.get(`/ai/jobs/${jobId}/result`);

      if (!response.data) {
        throw new Error('Empty response from course result API');
      }

      const data = response.data;
      if (data && data.result !== undefined && data.result !== null) {
        return data.result;
      }
      // Older payload shapes (raw course object) pass through untouched.
      return data;
    } catch (error: any) {
      const aiError = toAIApiError(error);
      if (__DEV__ && aiError.httpStatus !== 409) {
        // 409 = job not completed yet — an expected poll race, not an error.
        console.error('Course result fetch error:', aiError.httpStatus ?? 'network', aiError.message);
      }
      throw aiError;
    }
  },

  // Cancel job
  cancelJob: async (jobId: string): Promise<void> => {
    try {
      await aiApiInstance.delete(`/ai/jobs/${jobId}`);
    } catch (error) {
      throw toAIApiError(error);
    }
  }
};

/**
 * POST with retry — single-fire per logical request, dedup-aware.
 *
 * Retry policy against A1's server:
 *  - Concurrent identical calls never reach here twice (shareInFlight).
 *  - 409 "Duplicate request" (our own retry landed inside the server's 5s
 *    write-dedup window because the first 202 response was lost): NOT a
 *    failure — wait out the dedup window and re-fire once. The job created
 *    by the lost request is unrecoverable (its id never reached us), so one
 *    bounded re-fire is the only way to obtain a pollable jobId.
 *  - 429: honor the server's Retry-After header, else exponential backoff.
 *  - Transient network / 5xx: exponential backoff, up to `retries` attempts.
 *  - Everything else (400/401/403/404): fail immediately with typed fields.
 */
const generateWithRetry = async (
  path: string,
  data: any,
  retries: number,
  label: string
): Promise<any> => {
  let lastError: AIApiError | undefined;
  let duplicateRefired = false;

  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const response = await aiApiInstance.post(path, data);
      return response.data;
    } catch (error) {
      lastError = toAIApiError(error);

      console.error(`${label} attempt ${attempt + 1} failed:`, lastError.httpStatus ?? 'network', lastError.message);

      // 409 = our previous fire DID land and is in progress server-side.
      // Never counts against the retry budget; one window-length backoff,
      // then a single re-fire to obtain a pollable jobId.
      if (lastError.httpStatus === 409) {
        if (!duplicateRefired) {
          duplicateRefired = true;
          const waitMs = lastError.retryAfterMs ?? SERVER_DEDUP_WINDOW_MS;
          await new Promise(resolve => setTimeout(resolve, waitMs));
          attempt--; // this re-fire does not consume a retry slot
          continue;
        }
        throwWithDiagnostics(lastError);
      }

      if (attempt < retries && shouldRetry(
        {
          code: lastError.code || 'UNKNOWN_ERROR',
          message: lastError.message,
          retryable: !!lastError.retryable,
        },
        attempt
      )) {
        // Honor the server's Retry-After when it sent one (429), else backoff.
        const delay = lastError.httpStatus === 429 && lastError.retryAfterMs
          ? lastError.retryAfterMs
          : getRetryDelay(attempt);
        await new Promise(resolve => setTimeout(resolve, delay));
      } else {
        throwWithDiagnostics(lastError);
      }
    }
  }

  throw lastError;
};
