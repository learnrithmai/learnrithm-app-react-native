import { pollJobStatus, JobPollingController } from '../jobPolling';
import { aiApi } from '../../lib/api/aiApi';

// Mock the AI API
jest.mock('../../lib/api/aiApi');

describe('pollJobStatus', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should successfully poll completed job', async () => {
    const mockJobId = 'test-job-123';
    const mockCompletedStatus = {
      id: mockJobId,
      status: 'completed' as const,
      progress: 100,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    (aiApi.getJobStatus as jest.Mock).mockResolvedValue(mockCompletedStatus);

    const result = await pollJobStatus(mockJobId, { maxAttempts: 5 });

    expect(result.success).toBe(true);
    expect(result.jobStatus).toEqual(mockCompletedStatus);
    expect(aiApi.getJobStatus).toHaveBeenCalledTimes(1);
  });

  it('should handle failed job', async () => {
    const mockJobId = 'test-job-123';
    const mockFailedStatus = {
      id: mockJobId,
      status: 'failed' as const,
      progress: 50,
      error: 'AI generation failed',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    (aiApi.getJobStatus as jest.Mock).mockResolvedValue(mockFailedStatus);

    const result = await pollJobStatus(mockJobId, { maxAttempts: 5 });

    expect(result.success).toBe(false);
    expect(result.jobStatus).toEqual(mockFailedStatus);
    expect(result.error).toBeInstanceOf(Error);
  });

  it('should timeout after max attempts', async () => {
    const mockJobId = 'test-job-123';
    const mockPendingStatus = {
      id: mockJobId,
      status: 'pending' as const,
      progress: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    (aiApi.getJobStatus as jest.Mock).mockResolvedValue(mockPendingStatus);

    const result = await pollJobStatus(mockJobId, {
      maxAttempts: 3,
      interval: 100
    });

    expect(result.success).toBe(false);
    expect(result.error?.message).toContain('timeout');
    expect(aiApi.getJobStatus).toHaveBeenCalledTimes(3);
  });

  it('should call progress callback', async () => {
    const mockJobId = 'test-job-123';
    const progressCallback = jest.fn();

    const mockStatuses = [
      { id: mockJobId, status: 'processing' as const, progress: 25, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
      { id: mockJobId, status: 'processing' as const, progress: 50, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
      { id: mockJobId, status: 'completed' as const, progress: 100, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }
    ];

    (aiApi.getJobStatus as jest.Mock)
      .mockResolvedValueOnce(mockStatuses[0])
      .mockResolvedValueOnce(mockStatuses[1])
      .mockResolvedValueOnce(mockStatuses[2]);

    await pollJobStatus(mockJobId, {
      maxAttempts: 5,
      interval: 100,
      onProgress: progressCallback
    });

    expect(progressCallback).toHaveBeenCalledWith(25);
    expect(progressCallback).toHaveBeenCalledWith(50);
    expect(progressCallback).toHaveBeenCalledWith(100);
  });
});

describe('JobPollingController', () => {
  it('should stop polling when requested', () => {
    const controller = new JobPollingController();
    expect(controller.isStopped()).toBe(false);

    controller.stop();
    expect(controller.isStopped()).toBe(true);
  });
});
