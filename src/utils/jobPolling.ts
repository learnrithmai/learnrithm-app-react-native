import { aiApi, AIApiError } from '../lib/api/aiApi';
import { JobStatus, JobProgress } from '../types/ai';

export interface PollingOptions {
  interval?: number; // Polling interval in milliseconds (default: 2000)
  maxAttempts?: number; // Maximum polling attempts (default: 150 = 5 minutes)
  onProgress?: (progress: number) => void; // Progress callback
  onStatusChange?: (status: string, progress?: number | JobProgress) => void; // Status change callback
  onError?: (error: Error) => void; // Error callback
  maxConsecutiveErrors?: number; // Network-error tolerance before giving up (default: 10 = 20s of dead network)
}

export interface PollingResult {
  success: boolean;
  jobStatus?: JobStatus;
  error?: Error;
}

/**
 * Last-resort completion check (BUG-013 client half).
 *
 * A poll failure means only that the STATUS REQUEST failed — the job itself
 * keeps running server-side. So before this module ever reports failure
 * (consecutive-error abort or attempt-budget timeout), it asks the result
 * endpoint directly: 200 → the job finished while our polls were blind and
 * we ADOPT the result instead of declaring failure; 409 → still running,
 * safe to resume polling; 404 → the job is genuinely gone.
 */
const probeCompletedResult = async (
  jobId: string
): Promise<{ completed: boolean; result?: any; inProgress: boolean }> => {
  try {
    const result = await aiApi.getCourseResult(jobId);
    return { completed: true, result, inProgress: false };
  } catch (error) {
    const aiError = error as AIApiError;
    // 409 = "Job is not completed (status: …)" — the job is alive and
    // still working; any other outcome (404 unknown, network dead) is not
    // proof of completion.
    return { completed: false, inProgress: aiError?.httpStatus === 409 };
  }
};

const completedJobStatus = (jobId: string, result: any): JobStatus => ({
  id: jobId,
  status: 'completed',
  progress: 100,
  result,
} as JobStatus);

/**
 * Poll job status until completion or failure
 */
export const pollJobStatus = async (
  jobId: string,
  options: PollingOptions = {}
): Promise<PollingResult> => {
  const {
    interval = 2000,
    maxAttempts = 150,
    onProgress,
    onStatusChange,
    onError,
    maxConsecutiveErrors = 10
  } = options;

  let attempts = 0;
  let lastStatus = '';
  let consecutiveErrors = 0;

  const emitFailure = async (
    err: Error,
    cause: 'consecutive-errors' | 'timeout',
    knownProbe?: Awaited<ReturnType<typeof probeCompletedResult>>
  ): Promise<PollingResult> => {
    // Never declare failure while the job may have finished server-side.
    const probe = knownProbe ?? await probeCompletedResult(jobId);
    if (probe.completed) {
      return {
        success: true,
        jobStatus: completedJobStatus(jobId, probe.result)
      };
    }

    // The attempt budget ran out but the job is demonstrably still running
    // (result endpoint says in-progress) — keep waiting rather than failing
    // a healthy generation. Bounded: one extra interval per extension, still
    // subject to the probe going 409 forever → the caller's UI timeout.
    if (cause === 'timeout' && probe.inProgress) {
      await new Promise(resolve => setTimeout(resolve, interval));
      const secondProbe = await probeCompletedResult(jobId);
      if (secondProbe.completed) {
        return {
          success: true,
          jobStatus: completedJobStatus(jobId, secondProbe.result)
        };
      }
    }

    if (onError) {
      onError(err);
    }
    return {
      success: false,
      error: err
    };
  };

  while (attempts < maxAttempts) {
    try {
      const jobStatus = await aiApi.getJobStatus(jobId);
      consecutiveErrors = 0; // a successful poll proves the network is alive

      // Call progress callback if provided
      if (onProgress && jobStatus.progress !== undefined) {
        // Handle both number and object progress formats
        const progressValue = typeof jobStatus.progress === 'number'
          ? jobStatus.progress
          : jobStatus.progress.percentage || 0;
        onProgress(progressValue);
      }

      // Call status change callback if status changed. The progress payload
      // rides along so the UI can show the REAL pipeline stage
      // (`currentStepName`) instead of a static line (BUG-004). The change
      // key includes the stage name — stages advance while the status stays
      // "processing", and the user should see that movement.
      const statusKey = `${jobStatus.status}:${typeof jobStatus.progress === 'object' && jobStatus.progress !== null ? jobStatus.progress.currentStepName || '' : ''}`;
      if (onStatusChange && statusKey !== lastStatus) {
        onStatusChange(jobStatus.status, jobStatus.progress);
        lastStatus = statusKey;
      }

      // Check if job is complete
      if (jobStatus.status === 'completed') {
        // The result endpoint (A1) is authoritative — when the status
        // payload carries no inline result, fetch it before reporting
        // success so the caller always receives the actual course.
        if (!jobStatus.result) {
          const probe = await probeCompletedResult(jobId);
          if (probe.completed) {
            return {
              success: true,
              jobStatus: { ...jobStatus, result: probe.result }
            };
          }
          if (!jobStatus.progress) {
            console.warn('Job completed but no result found in status');
          }
        }

        return {
          success: true,
          jobStatus
        };
      }

      // Check if job failed
      if (jobStatus.status === 'failed') {
        const error = new Error(jobStatus.error || 'Job failed without error message');
        if (onError) {
          onError(error);
        }
        return {
          success: false,
          jobStatus,
          error
        };
      }

      // Check for unknown statuses
      if (!['pending', 'processing', 'completed', 'failed'].includes(jobStatus.status)) {
        console.warn('Unknown job status:', jobStatus.status);
      }

      // Wait before next poll
      await new Promise(resolve => setTimeout(resolve, interval));
      attempts++;

    } catch (error) {
      const err = error as Error;
      console.error(`Polling attempt ${attempts + 1} failed:`, err);

      consecutiveErrors++;

      // Any error during a status POLL is transient by definition — the job
      // is running server-side and only the poll request failed. African/Asian
      // mobile networks drop requests constantly; the old substring check
      // ("Network"/"timeout") aborted the whole generation on any transient
      // 502/503, which is the main cause of the 65% failure rate. Instead:
      // tolerate up to maxConsecutiveErrors in a row (20s of dead network at
      // the default 2s interval). When the tolerance IS exhausted, the
      // emitFailure probe checks the result endpoint first — a job that
      // completed while polls were failing is adopted, never reported as
      // failed; a job the probe finds still in progress (409) gets its
      // error tolerance reset and polling resumes.
      if (consecutiveErrors >= maxConsecutiveErrors) {
        const probe = await probeCompletedResult(jobId);
        if (probe.completed) {
          return {
            success: true,
            jobStatus: completedJobStatus(jobId, probe.result)
          };
        }
        if (probe.inProgress) {
          // The server is alive and the job is healthy — our polls were the
          // only thing failing. Reset and keep going instead of declaring
          // failure while the generation continues succeeding server-side.
          consecutiveErrors = 0;
          await new Promise(resolve => setTimeout(resolve, interval));
          attempts++;
          continue;
        }

        return emitFailure(err, 'consecutive-errors', probe);
      }

      await new Promise(resolve => setTimeout(resolve, interval));
      attempts++;
    }
  }

  // Max attempts reached — probe before reporting a timeout, because a job
  // that finished while the app was backgrounded (timers pause in RN
  // background, but the budget can still lapse across foreground/background
  // flips) is COMPLETE, not "took too long".
  const timeoutError = new Error('Job polling timeout - operation took too long');
  return emitFailure(timeoutError, 'timeout');
};

/**
 * Cancel ongoing job polling
 */
export class JobPollingController {
  private shouldStop = false;

  stop(): void {
    this.shouldStop = true;
  }

  isStopped(): boolean {
    return this.shouldStop;
  }
}
