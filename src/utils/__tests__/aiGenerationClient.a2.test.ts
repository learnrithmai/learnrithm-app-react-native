/**
 * A2 sprint tests (BUG-013 client, BUG-004, BUG-018, double-tap) —
 * aiApi + jobPolling against A1's server contract:
 *
 *   POST /ai/generate-course       202 {success, jobId} / 409 dedup / 429 + Retry-After
 *   GET  /ai/jobs/:jobId           {jobId, status, progress, result?}
 *   GET  /ai/jobs/:jobId/result    200 {jobId, status, result} / 409 in-progress / 404
 *
 * client.ts is C1's file mid-edit in this sprint — it is mocked so this
 * suite never compiles it.
 */

jest.mock('axios', () => {
  const instance = {
    post: jest.fn(),
    get: jest.fn(),
    delete: jest.fn(),
    interceptors: {
      request: { use: jest.fn() },
      response: { use: jest.fn() },
    },
  };
  return { __esModule: true, default: { create: jest.fn(() => instance) } };
});

jest.mock('../../lib/api/client', () => ({
  API_BASE_URL: 'https://test-api.example.com/api/v2',
}));

import axios from 'axios';
import { aiApi, describeGenerationError, AIApiError } from '../../lib/api/aiApi';
import { pollJobStatus } from '../jobPolling';

const mockAxios = axios.create as jest.Mock;
const instance = mockAxios.mock.results[0].value;
const mockPost = instance.post as jest.Mock;
const mockGet = instance.get as jest.Mock;

const REQUEST = { course: 'Biology', subtopic: 'Cells', educationLevel: 'High School' };

const COURSE = {
  topics: [{ title: 'Cells', subtopics: [{ title: 'Intro', theory: 'y', youtube: '', image: '', done: false }] }],
  metadata: { courseName: 'Biology', description: 'd', educationLevel: 'High School', difficulty: 'Intermediate' },
};

const networkError = () => ({ request: {}, message: 'Network Error' });
const statusError = (status: number, data: any, headers: any = {}) => ({
  response: { status, data, headers },
  config: {},
});

beforeEach(() => {
  jest.clearAllMocks();
});

describe('double-tap protection: identical concurrent generateCourse calls share one POST', () => {
  it('fires the API once for two concurrent identical calls and gives both the same jobId', async () => {
    mockPost.mockImplementation(
      () =>
        new Promise((resolve) =>
          setTimeout(() => resolve({ data: { success: true, jobId: 'job-1', status: 'pending', message: 'ok' } }), 30)
        )
    );

    const p1 = aiApi.generateCourse(REQUEST);
    const p2 = aiApi.generateCourse(REQUEST);
    const [r1, r2] = await Promise.all([p1, p2]);

    expect(mockPost).toHaveBeenCalledTimes(1);
    expect(r1.jobId).toBe('job-1');
    expect(r2.jobId).toBe('job-1');
  });

  it('still fires separately for different request bodies', async () => {
    mockPost.mockResolvedValue({ data: { success: true, jobId: 'job-x', status: 'pending', message: 'ok' } });

    await Promise.all([aiApi.generateCourse(REQUEST), aiApi.generateCourse({ ...REQUEST, course: 'Chemistry' })]);

    expect(mockPost).toHaveBeenCalledTimes(2);
  });

  it('allows a later identical call after the first settles (no stale dedup)', async () => {
    mockPost.mockResolvedValue({ data: { success: true, jobId: 'job-1', status: 'pending', message: 'ok' } });

    await aiApi.generateCourse(REQUEST);
    await aiApi.generateCourse(REQUEST);

    expect(mockPost).toHaveBeenCalledTimes(2);
  });
});

describe('409 duplicate-dedup handling in the retry loop', () => {
  it('treats a 409 as in-progress: waits out the dedup window and re-fires once to obtain a jobId', async () => {
    jest.useFakeTimers();
    try {
      mockPost
        .mockRejectedValueOnce(networkError()) // attempt 1 response lost
        .mockRejectedValueOnce(statusError(409, { success: false, error: 'Duplicate request' })) // landed in dedup window
        .mockResolvedValueOnce({ data: { success: true, jobId: 'job-9', status: 'pending', message: 'ok' } });

      const promise = aiApi.generateCourse(REQUEST);
      await jest.advanceTimersByTimeAsync(2_000); // transient-error backoff
      await jest.advanceTimersByTimeAsync(5_000); // server dedup window
      await expect(promise).resolves.toMatchObject({ jobId: 'job-9' });

      // 3 POSTs, not a failure: the 409 did not kill the generation.
      expect(mockPost).toHaveBeenCalledTimes(3);
    } finally {
      jest.useRealTimers();
    }
  });

  it('gives up with a typed 409 error after the single re-fire 409s again', async () => {
    jest.useFakeTimers();
    try {
      mockPost
        .mockRejectedValueOnce(networkError())
        .mockRejectedValue(statusError(409, { error: 'Duplicate request' }));

      const promise = aiApi.generateCourse(REQUEST);
      // Attach the rejection handler BEFORE advancing — otherwise jest sees
      // the rejection as unhandled mid-timer-advance.
      const assertion = expect(promise).rejects.toMatchObject({ httpStatus: 409 });
      await jest.advanceTimersByTimeAsync(7_000);
      await assertion;
      expect(mockPost).toHaveBeenCalledTimes(3);
    } finally {
      jest.useRealTimers();
    }
  });
});

describe('429 Retry-After is honored', () => {
  it('waits the server-sent Retry-After instead of a fixed backoff', async () => {
    jest.useFakeTimers();
    try {
      mockPost
        .mockRejectedValueOnce(statusError(429, { error: 'Too many' }, { 'retry-after': '7' }))
        .mockResolvedValueOnce({ data: { success: true, jobId: 'job-2', status: 'pending', message: 'ok' } });

      const promise = aiApi.generateCourse(REQUEST);
      await jest.advanceTimersByTimeAsync(6_999);
      expect(mockPost).toHaveBeenCalledTimes(1); // not yet
      await jest.advanceTimersByTimeAsync(1);
      await expect(promise).resolves.toMatchObject({ jobId: 'job-2' });
      expect(mockPost).toHaveBeenCalledTimes(2);
    } finally {
      jest.useRealTimers();
    }
  });
});

describe('typed error surfaces (describeGenerationError)', () => {
  it('maps a retryable 502 to an honest retryable message with the server copy', () => {
    const err = {
      httpStatus: 502,
      retryable: true,
      serverMessage: 'The AI service is busy right now. Please try again in a few seconds.',
      message: 'The AI service is busy right now. Please try again in a few seconds.',
    } as AIApiError;

    const d = describeGenerationError(err);
    expect(d.kind).toBe('retryable');
    expect(d.retryable).toBe(true);
    expect(d.message).toContain('AI service is busy');
  });

  it('maps 429 + Retry-After to a countdown surface', () => {
    const err = { httpStatus: 429, retryable: true, retryAfterMs: 30_000, message: 'x' } as AIApiError;
    const d = describeGenerationError(err);
    expect(d.kind).toBe('rate_limited');
    expect(d.retryAfterSeconds).toBe(30);
    expect(d.message).toContain('30s');
  });

  it('maps 409 to duplicate (in-progress) and 403 to quota', () => {
    expect(describeGenerationError({ httpStatus: 409 } as AIApiError).kind).toBe('duplicate');
    const quota = describeGenerationError({ httpStatus: 403, retryable: false } as AIApiError);
    expect(quota.kind).toBe('quota');
    expect(quota.retryable).toBe(false);
    expect(quota.message).toContain('free course limit');
  });

  it('maps a response-less error to retryable network', () => {
    const d = describeGenerationError({ message: 'Network error during AI generation' });
    expect(d.kind).toBe('network');
    expect(d.retryable).toBe(true);
  });
});

describe('result endpoint contract', () => {
  it('unwraps GET /ai/jobs/:jobId/result to the course (not the envelope)', async () => {
    mockGet.mockResolvedValue({ data: { jobId: 'j1', status: 'completed', result: COURSE } });
    const result = await aiApi.getCourseResult('j1');
    expect(result).toEqual(COURSE);
    expect(result.topics).toHaveLength(1);
  });

  it('keeps 409 in-progress distinguishable on the result endpoint', async () => {
    mockGet.mockRejectedValue(statusError(409, { error: 'Job is not completed (status: processing)' }));
    await expect(aiApi.getCourseResult('j1')).rejects.toMatchObject({ httpStatus: 409 });
  });

  it('normalizes the status payload key jobId → id', async () => {
    mockGet.mockResolvedValue({
      data: { jobId: 'j1', status: 'processing', progress: { percentage: 40, currentStepName: 'Planning' } },
    });
    const status = await aiApi.getJobStatus('j1');
    expect(status.id).toBe('j1');
    expect(status.status).toBe('processing');
  });
});

describe('pollJobStatus never declares failure while the server job succeeds', () => {
  const statusUrl = (url: string) => /\/jobs\/[^/]+$/.test(url);
  const resultUrl = (url: string) => url.endsWith('/result');

  it('rescues a completed job after consecutive poll errors (offline mid-poll)', async () => {
    mockGet.mockImplementation((url: string) => {
      if (resultUrl(url)) return Promise.resolve({ data: { jobId: 'j1', status: 'completed', result: COURSE } });
      if (statusUrl(url)) return Promise.reject(networkError());
      return Promise.reject(networkError());
    });

    const onProgress = jest.fn();
    const result = await pollJobStatus('j1', {
      interval: 5,
      maxAttempts: 50,
      maxConsecutiveErrors: 3,
      onProgress,
    });

    expect(result.success).toBe(true);
    expect(result.jobStatus?.status).toBe('completed');
    expect(result.jobStatus?.result).toEqual(COURSE);
  });

  it('resumes polling when the probe finds the job still in progress (409) instead of failing', async () => {
    let statusCalls = 0;
    let resultCalls = 0;
    mockGet.mockImplementation((url: string) => {
      if (resultUrl(url)) {
        resultCalls++;
        if (resultCalls === 1) {
          return Promise.reject(statusError(409, { error: 'Job is not completed (status: processing)' }));
        }
        return Promise.resolve({ data: { jobId: 'j1', status: 'completed', result: COURSE } });
      }
      statusCalls++;
      if (statusCalls <= 3) return Promise.reject(networkError());
      // after the resume, the poll sees completion without an inline result
      return Promise.resolve({
        data: { jobId: 'j1', status: 'completed', progress: { percentage: 100 } },
      });
    });

    const result = await pollJobStatus('j1', { interval: 5, maxAttempts: 50, maxConsecutiveErrors: 3 });

    expect(result.success).toBe(true);
    expect(result.jobStatus?.result).toEqual(COURSE);
  });

  it('reports success (not timeout) when the job completed while the app was backgrounded', async () => {
    mockGet.mockImplementation((url: string) => {
      if (resultUrl(url)) return Promise.resolve({ data: { jobId: 'j1', status: 'completed', result: COURSE } });
      return Promise.reject(networkError());
    });

    const result = await pollJobStatus('j1', { interval: 5, maxAttempts: 2, maxConsecutiveErrors: 10 });

    expect(result.success).toBe(true);
    expect(result.jobStatus?.result).toEqual(COURSE);
  });

  it('still reports failure when the job genuinely failed', async () => {
    mockGet.mockImplementation((url: string) => {
      if (resultUrl(url)) return Promise.reject(statusError(404, { error: 'Job not found' }));
      return Promise.resolve({ data: { jobId: 'j1', status: 'failed', error: 'AI provider exploded' } });
    });

    const onError = jest.fn();
    const result = await pollJobStatus('j1', { interval: 5, maxAttempts: 10, onError });

    expect(result.success).toBe(false);
    expect(result.error?.message).toBe('AI provider exploded');
    expect(onError).toHaveBeenCalled();
  });

  it('fetches the result via the result endpoint when status completes without an inline result', async () => {
    mockGet.mockImplementation((url: string) => {
      if (resultUrl(url)) return Promise.resolve({ data: { jobId: 'j1', status: 'completed', result: COURSE } });
      return Promise.resolve({
        data: { jobId: 'j1', status: 'completed', progress: { percentage: 100 } },
      });
    });

    const result = await pollJobStatus('j1', { interval: 5, maxAttempts: 10 });
    expect(result.success).toBe(true);
    expect(result.jobStatus?.result).toEqual(COURSE);
  });
});
