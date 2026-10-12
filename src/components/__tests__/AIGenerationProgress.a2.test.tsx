/**
 * AIGenerationProgress tests (A2 sprint: BUG-004 real progress + BUG-013
 * result-endpoint completion) — polls are mocked at the jobPolling boundary
 * so the component's contract (progress display, resume-on-409, single
 * cancel) is exercised directly.
 */

import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';

const pollJobStatusMock = jest.fn();

jest.mock('../../utils/jobPolling', () => ({
  pollJobStatus: (...args: any[]) => pollJobStatusMock(...args),
  JobPollingController: class {
    stop() {}
    isStopped() {
      return false;
    }
  },
}));

const getCourseResultMock = jest.fn();
const cancelJobMock = jest.fn();

jest.mock('../../lib/api/aiApi', () => ({
  aiApi: {
    getCourseResult: (...args: any[]) => getCourseResultMock(...args),
    cancelJob: (...args: any[]) => cancelJobMock(...args),
  },
}));

import { AIGenerationProgress } from '../AIGenerationProgress';

const COURSE = {
  topics: [{ title: 'Cells', subtopics: [{ title: 'Intro', theory: 'y', youtube: '', image: '', done: false }] }],
  metadata: { courseName: 'Biology', description: 'd', educationLevel: 'High School', difficulty: 'Intermediate' },
};

beforeEach(() => {
  jest.clearAllMocks();
});

const renderComponent = (overrides: Partial<Parameters<typeof AIGenerationProgress>[0]> = {}) =>
  render(
    <AIGenerationProgress
      jobId="job-1"
      onComplete={overrides.onComplete ?? jest.fn()}
      onError={overrides.onError ?? jest.fn()}
      onCancel={overrides.onCancel}
    />
  );

describe('BUG-013: completion via the result endpoint', () => {
  it('fetches and delivers the unwrapped course when the status payload has no inline result', async () => {
    pollJobStatusMock.mockResolvedValue({
      success: true,
      jobStatus: { id: 'job-1', status: 'completed', progress: { percentage: 100 } },
    });
    getCourseResultMock.mockResolvedValue(COURSE);
    const onComplete = jest.fn();

    renderComponent({ onComplete });

    await waitFor(() => expect(onComplete).toHaveBeenCalledWith(COURSE));
    expect(getCourseResultMock).toHaveBeenCalledWith('job-1');
  });

  it('delivers the inline result directly when the status payload carries it', async () => {
    pollJobStatusMock.mockResolvedValue({
      success: true,
      jobStatus: { id: 'job-1', status: 'completed', result: COURSE },
    });
    const onComplete = jest.fn();

    renderComponent({ onComplete });

    await waitFor(() => expect(onComplete).toHaveBeenCalledWith(COURSE));
    expect(getCourseResultMock).not.toHaveBeenCalled();
  });

  it('resumes polling after a 409 (job not completed yet) instead of failing the screen', async () => {
    getCourseResultMock
      .mockRejectedValueOnce({ httpStatus: 409, message: 'Job is not completed (status: processing)' })
      .mockResolvedValueOnce(COURSE);

    // First poll "completes" without a result; the 409 path re-polls and the
    // resumed poll returns the result.
    let pollCall = 0;
    pollJobStatusMock.mockImplementation(() => {
      pollCall++;
      if (pollCall === 1) {
        return Promise.resolve({
          success: true,
          jobStatus: { id: 'job-1', status: 'completed', progress: { percentage: 100 } },
        });
      }
      return Promise.resolve({
        success: true,
        jobStatus: { id: 'job-1', status: 'completed', result: COURSE },
      });
    });

    const onComplete = jest.fn();
    const onError = jest.fn();
    renderComponent({ onComplete, onError });

    await waitFor(() => expect(onComplete).toHaveBeenCalledWith(COURSE), { timeout: 5000 });
    expect(onError).not.toHaveBeenCalled();
    expect(pollJobStatusMock.mock.calls.length).toBeGreaterThanOrEqual(2);
  });
});

describe('BUG-004: real progress from job status fields', () => {
  it('shows the server percentage and never regresses on a lower later value', async () => {
    pollJobStatusMock.mockImplementation((jobId: string, opts: any) => {
      opts.onStatusChange?.('processing', { currentStepName: 'Writing lessons', percentage: 70, step: 3, totalSteps: 5 });
      opts.onProgress?.(70);
      opts.onProgress?.(25); // a late-arriving lower value must not undo the bar
      return new Promise(() => {}); // keeps polling UI mounted
    });

    const screen = renderComponent();
    await waitFor(() => expect(screen.getByText('70%')).toBeTruthy());
    expect(screen.queryByText('25%')).toBeNull();
  });

  it('surfaces the REAL pipeline stage name instead of a static line', async () => {
    pollJobStatusMock.mockImplementation((jobId: string, opts: any) => {
      opts.onStatusChange?.('processing', { currentStepName: 'Planning your lessons', percentage: 10, step: 1, totalSteps: 5 });
      return new Promise(() => {});
    });

    const screen = renderComponent();
    await waitFor(() => expect(screen.getByText('Planning your lessons')).toBeTruthy());
  });

  it('falls back to friendly copy when the job reports no stage name', async () => {
    pollJobStatusMock.mockImplementation((jobId: string, opts: any) => {
      opts.onStatusChange?.('pending', 0);
      return new Promise(() => {});
    });

    const screen = renderComponent();
    await waitFor(() => expect(screen.getByText('Queuing your course...')).toBeTruthy());
  });
});

describe('cancel double-tap protection', () => {
  it('fires cancelJob exactly once for a rapid double-tap', async () => {
    pollJobStatusMock.mockReturnValue(new Promise(() => {}));
    cancelJobMock.mockReturnValue(new Promise(() => {})); // never settles — worst case
    const onCancel = jest.fn();

    const screen = renderComponent({ onCancel });
    const cancelButton = await screen.findByText('Cancel Generation');

    fireEvent.press(cancelButton);
    fireEvent.press(cancelButton);

    expect(cancelJobMock).toHaveBeenCalledTimes(1);
  });
});

describe('failure surfacing', () => {
  it('passes the typed poll error to onError so the parent can map it', async () => {
    const typedError = Object.assign(new Error('Network error during AI generation'), {
      httpStatus: undefined,
      retryable: true,
    });
    pollJobStatusMock.mockResolvedValue({ success: false, error: typedError });

    const onError = jest.fn();
    renderComponent({ onError });

    await waitFor(() => expect(onError).toHaveBeenCalledWith(typedError));
  });
});
