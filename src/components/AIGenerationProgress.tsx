import React, { useEffect, useState } from 'react';
import { View, Text, ActivityIndicator, StyleSheet, TouchableOpacity } from 'react-native';
import { pollJobStatus, JobPollingController } from '../utils/jobPolling';
import { aiApi } from '../lib/api/aiApi';
import { GeneratedCourse } from '../types/ai';

interface AIGenerationProgressProps {
  jobId: string;
  onComplete: (result: GeneratedCourse) => void;
  onError: (error: Error) => void;
  onCancel?: () => void;
}

export const AIGenerationProgress: React.FC<AIGenerationProgressProps> = ({
  jobId,
  onComplete,
  onError,
  onCancel
}) => {
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState('Starting AI generation...');
  const [isCancelling, setIsCancelling] = useState(false);

  useEffect(() => {
    const controller = new JobPollingController();

    const pollJob = async () => {
      console.log('Starting to poll job:', jobId);
      try {
        const result = await pollJobStatus(jobId, {
          interval: 2000,
          maxAttempts: 150,
          onProgress: (progressValue) => {
            console.log('Progress update:', progressValue);
            setProgress(progressValue);
          },
          onStatusChange: (newStatus) => {
            console.log('Status change:', newStatus);
            setStatus(getStatusMessage(newStatus));
          },
          onError: (error) => {
            console.error('Polling error:', error);
          }
        });

        console.log('PollJob result:', result);

        if (result.success && result.jobStatus) {
          console.log('Job completed successfully, fetching course result for jobId:', jobId);
          console.log('Job status details:', result.jobStatus);

          // Check if result is already included in job status
          if (result.jobStatus.result) {
            console.log('Course result found in job status:', result.jobStatus.result);
            onComplete(result.jobStatus.result);
          } else {
            // Fetch the actual course result from separate endpoint
            console.log('Fetching course result from endpoint...');
            try {
              const courseResult = await aiApi.getCourseResult(jobId);
              console.log('Course result fetched:', courseResult);
              onComplete(courseResult);
            } catch (fetchError) {
              console.error('Error fetching course result:', fetchError);
              // Try to use any available result data
              if (result.jobStatus) {
                console.log('Using job status data as fallback');
                onComplete(result.jobStatus as any);
              } else {
                onError(fetchError as Error);
              }
            }
          }
        } else if (result.error) {
          console.log('Job failed with error:', result.error);
          onError(result.error);
        }
      } catch (error) {
        console.error('PollJob error:', error);
        onError(error as Error);
      }
    };

    pollJob();

    return () => {
      console.log('Cleaning up polling for job:', jobId);
      controller.stop();
    };
  }, [jobId, onComplete, onError]);

  const handleCancel = async () => {
    if (onCancel && !isCancelling) {
      setIsCancelling(true);
      try {
        await aiApi.cancelJob(jobId);
        onCancel();
      } catch (error) {
        console.error('Error cancelling job:', error);
        setIsCancelling(false);
      }
    }
  };

  const getStatusMessage = (jobStatus: string): string => {
    switch (jobStatus) {
      case 'pending':
        return 'Queuing your course...';
      case 'processing':
        return 'Generating AI content...';
      case 'completed':
        return 'Course generated successfully!';
      case 'failed':
        return 'Generation failed. Please try again.';
      default:
        return 'Processing...';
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
