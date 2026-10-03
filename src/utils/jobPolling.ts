import { aiApi } from '../lib/api/aiApi';
import { JobStatus } from '../types/ai';

export interface PollingOptions {
  interval?: number; // Polling interval in milliseconds (default: 2000)
  maxAttempts?: number; // Maximum polling attempts (default: 150 = 5 minutes)
  onProgress?: (progress: number) => void; // Progress callback
  onStatusChange?: (status: string) => void; // Status change callback
  onError?: (error: Error) => void; // Error callback
  maxConsecutiveErrors?: number; // Network-error tolerance before giving up (default: 10 = 20s of dead network)
}

export interface PollingResult {
  success: boolean;
  jobStatus?: JobStatus;
  error?: Error;
}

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

      // Call status change callback if status changed
      if (onStatusChange && jobStatus.status !== lastStatus) {
        onStatusChange(jobStatus.status);
        lastStatus = jobStatus.status;
      }

      // Check if job is complete
      if (jobStatus.status === 'completed') {
        // Check if we have a result or need to fetch it separately
        if (!jobStatus.result && !jobStatus.progress) {
          console.warn('Job completed but no result found in status');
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
      // the default 2s interval) before giving up.
      if (consecutiveErrors >= maxConsecutiveErrors) {
        if (onError) {
          onError(err);
        }
        return {
          success: false,
          error: err
        };
      }

      await new Promise(resolve => setTimeout(resolve, interval));
      attempts++;
    }
  }

  // Max attempts reached
  const timeoutError = new Error('Job polling timeout - operation took too long');
  if (onError) {
    onError(timeoutError);
  }

  return {
    success: false,
    error: timeoutError
  };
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
