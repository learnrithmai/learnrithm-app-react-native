import React, { useEffect, useRef, useState } from 'react';
import { View, Text, ActivityIndicator, StyleSheet, TouchableOpacity } from 'react-native';
import { pollJobStatus, JobPollingController } from '../utils/jobPolling';
import { aiApi, AIApiError } from '../lib/api/aiApi';
import { GeneratedCourse, JobProgress } from '../types/ai';

interface AIGenerationProgressProps {
  jobId: string;
  onComplete: (result: GeneratedCourse) => void;
  onError: (error: Error) => void;
  onCancel?: () => void;
  /** Mirrors the bar + status line (drives the Live Activity / Android progress notification). */
  onProgressUpdate?: (percent: number, statusText: string) => void;
}

const readStepName = (progress: number | JobProgress | undefined): string | undefined =>
  progress && typeof progress === 'object' ? progress.currentStepName || undefined : undefined;

export const AIGenerationProgress: React.FC<AIGenerationProgressProps> = ({
  jobId,
  onComplete,
  onError,
  onCancel,
  onProgressUpdate,
}) => {
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState('Starting AI generation...');
  const [isCancelling, setIsCancelling] = useState(false);
  // Synchronous double-tap guard — the isCancelling state update lags one
  // render, so two rapid presses could both pass the `!isCancelling` check
  // and fire cancelJob twice.
  const isCancellingRef = useRef(false);
  // Monotonic guard (BUG-004): a server progress blip (or a stage that
  // reports a lower percentage than the last) must never visibly UNDO the
  // bar — regressions read as "it's broken" and users abandon.
  const progressRef = useRef(0);
  const onProgressUpdateRef = useRef(onProgressUpdate);
  useEffect(() => {
    onProgressUpdateRef.current = onProgressUpdate;
  }, [onProgressUpdate]);

  useEffect(() => {
    try {
      onProgressUpdateRef.current?.(progress, status);
    } catch {
      // a listener must never break the progress screen
    }
  }, [progress, status]);

  useEffect(() => {
    const controller = new JobPollingController();
    let cancelled = false;

    /**
     * Fetch the finished course from GET /ai/jobs/:jobId/result. If the job
     * races to "not completed yet" (409 — e.g. we got here via the polling
     * rescue path), resume polling instead of failing a job the server says
     * is alive. Bounded to a few resumes; anything else propagates.
     */
    const fetchResultWithResume = async (): Promise<GeneratedCourse> => {
      const maxResumes = 3;
      for (let resume = 0; ; resume++) {
        try {
          return await aiApi.getCourseResult(jobId);
        } catch (fetchError) {
          const aiError = fetchError as AIApiError;
          if (aiError?.httpStatus === 409 && resume < maxResumes && !cancelled) {
            await new Promise(resolve => setTimeout(resolve, 2000));
            const result = await pollJobStatus(jobId, {
              interval: 2000,
              maxAttempts: 60,
              onProgress: (progressValue) => {
                progressRef.current = Math.max(progressRef.current, progressValue);
                setProgress(progressRef.current);
              },
              onStatusChange: (newStatus, progress) => {
                setStatus(getStatusMessage(newStatus, readStepName(progress)));
              },
            });
            if (result.success && result.jobStatus?.result) {
              return result.jobStatus.result;
            }
            continue; // re-attempt the result fetch
          }
          throw fetchError;
        }
      }
    };

    const pollJob = async () => {
      try {
        const result = await pollJobStatus(jobId, {
          interval: 2000,
          maxAttempts: 150,
          onProgress: (progressValue) => {
            progressRef.current = Math.max(progressRef.current, progressValue);
            setProgress(progressRef.current);
          },
          onStatusChange: (newStatus, progress) => {
            setStatus(getStatusMessage(newStatus, readStepName(progress)));
          },
          onError: (error) => {
            console.error('Polling error:', error);
          }
        });

        if (cancelled) return;

        if (result.success && result.jobStatus) {
          // Check if result is already included in job status
          if (result.jobStatus.result) {
            onComplete(result.jobStatus.result);
          } else {
            // Fetch the actual course result from the result endpoint
            // (now exists server-side — previously a 404 turned a finished
            // generation into a client-side failure, BUG-013).
            try {
              const courseResult = await fetchResultWithResume();
              if (!cancelled) onComplete(courseResult);
            } catch (fetchError) {
              console.error('Error fetching course result:', fetchError);
              // Try to use any available result data
              if (result.jobStatus) {
                onComplete(result.jobStatus as any);
              } else {
                onError(fetchError as Error);
              }
            }
          }
        } else if (result.error) {
          onError(result.error);
        }
      } catch (error) {
        console.error('PollJob error:', error);
        if (!cancelled) onError(error as Error);
      }
    };

    pollJob();

    return () => {
      cancelled = true;
      controller.stop();
    };
  }, [jobId]);

  const handleCancel = async () => {
    if (onCancel && !isCancelling && !isCancellingRef.current) {
      isCancellingRef.current = true;
      setIsCancelling(true);
      try {
        await aiApi.cancelJob(jobId);
        onCancel();
      } catch (error) {
        console.error('Error cancelling job:', error);
        isCancellingRef.current = false;
        setIsCancelling(false);
      }
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.content}>
        <ActivityIndicator size="large" color="#4F46E5" />
        <Text style={styles.title}>Creating Your Course</Text>
        <Text style={styles.status}>{status}</Text>

        <View style={styles.progressContainer}>
          <View style={styles.progressBar}>
            <View
              style={[
                styles.progressFill,
                { width: `${Math.min(progress, 100)}%` }
              ]}
            />
          </View>
          <Text style={styles.progressText}>{Math.round(progress)}%</Text>
        </View>

        <Text style={styles.subtitle}>
          This may take a few minutes. Our AI is crafting personalized content for you.
        </Text>

        {onCancel && (
          <TouchableOpacity
            style={styles.cancelButton}
            onPress={handleCancel}
            disabled={isCancelling}
          >
            <Text style={styles.cancelButtonText}>
              {isCancelling ? 'Cancelling...' : 'Cancel Generation'}
            </Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
};

/**
 * REAL progress copy (BUG-004). When the job reports a named pipeline stage
 * (`progress.currentStepName` from the backend job manager), show it — the
 * user sees genuine movement instead of one static line for two minutes.
 */
const getStatusMessage = (jobStatus: string, stepName?: string | null): string => {
  const stageSuffix = stepName ? ` — ${stepName}` : '';
  switch (jobStatus) {
    case 'pending':
      return `Queuing your course...${stageSuffix}`;
    case 'processing':
      return stepName ? stepName : `Generating AI content...${stageSuffix}`;
    case 'completed':
      return 'Course generated successfully!';
    case 'failed':
      return 'Generation failed. Please try again.';
    default:
      return 'Processing...';
  }
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F9FAFB',
    padding: 20,
  },
  content: {
    alignItems: 'center',
    maxWidth: 400,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1F2937',
    marginTop: 20,
    marginBottom: 10,
  },
  status: {
    fontSize: 16,
    color: '#6B7280',
    marginBottom: 20,
    textAlign: 'center',
  },
  progressContainer: {
    width: '100%',
    marginBottom: 10,
  },
  progressBar: {
    height: 8,
    backgroundColor: '#E5E7EB',
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#4F46E5',
    borderRadius: 4,
  },
  progressText: {
    fontSize: 14,
    color: '#6B7280',
    textAlign: 'center',
    marginTop: 8,
  },
  subtitle: {
    fontSize: 14,
    color: '#9CA3AF',
    textAlign: 'center',
    marginBottom: 20,
    lineHeight: 20,
  },
  cancelButton: {
    backgroundColor: '#FEE2E2',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 8,
    minWidth: 200,
  },
  cancelButtonText: {
    color: '#DC2626',
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
  },
});
