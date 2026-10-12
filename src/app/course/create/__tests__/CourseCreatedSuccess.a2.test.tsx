/**
 * CourseCreatedSuccess tests (A2 sprint: BUG-013 error surfaces, BUG-004,
 * double-tap retry protection).
 *
 * client.ts is C1's file mid-edit in this sprint — it is mocked (quizApi +
 * API_BASE_URL) so this suite never compiles it; aiApi stays REAL except for
 * the network functions, so the screen is tested against the actual
 * describeGenerationError mapping.
 */

jest.mock('axios', () => {
  const instance = {
    post: jest.fn(),
    get: jest.fn(),
    delete: jest.fn(),
    interceptors: { request: { use: jest.fn() }, response: { use: jest.fn() } },
  };
  return { __esModule: true, default: { create: jest.fn(() => instance) } };
});

jest.mock('@/lib/api/client', () => ({
  API_BASE_URL: 'https://test-api.example.com/api/v2',
  quizApi: {
    createCourse: jest.fn(),
    getCourse: jest.fn(),
    generateQuiz: jest.fn(),
  },
}));

jest.mock('@/services/analytics', () => ({
  logCourseEvent: jest.fn().mockResolvedValue(undefined),
  ANALYTICS_PARAMS: {
    COURSE_ID: 'course_id',
    COURSE_SUBJECT: 'course_subject',
    LESSON_COUNT: 'lesson_count',
    SUBJECT: 'subject',
    ERROR_TYPE: 'error_type',
    ERROR_CODE: 'error_code',
    HTTP_STATUS: 'http_status',
    FAILURE_PHASE: 'failure_phase',
    USER_PLAN: 'user_plan',
  },
  PARAM_VALUES: {
    PLAN: { PRO: 'pro', FREE: 'free' },
    FAILURE_PHASE: { INITIATE: 'initiate', JOB_FAILED: 'job_failed', CREATE_COURSE: 'create_course' },
  },
}));

jest.mock('@/context/AuthContext', () => ({
  useAuth: () => ({
    usageStats: { remainingCourses: 3, coursesGenerated: 2 },
    refreshUsageStats: jest.fn().mockResolvedValue(undefined),
    isPro: false,
  }),
}));

jest.mock('@/services/usageLimitNotifications', () => ({
  sendLimitReachedNotification: jest.fn().mockResolvedValue(undefined),
  checkAndSendUsageWarning: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('expo-router', () => {
  const routerMock = { push: jest.fn(), replace: jest.fn(), back: jest.fn() };
  return {
    useRouter: () => routerMock,
    useLocalSearchParams: () => ({}),
  };
});

// AIGenerationProgress is stubbed — its internals have their own suite.
jest.mock('@/components/AIGenerationProgress', () => ({
  AIGenerationProgress: ({ jobId }: { jobId: string }) => {
    const { Text } = require('react-native');
    return <Text testID="ai-progress-stub">{`AI_PROGRESS:${jobId}`}</Text>;
  },
}));

jest.mock('@/components/FirstActionTracker', () => ({
  FirstActionTracker: ({ children }: { children: React.ReactNode }) => children,
}));

jest.mock('@/components/RefreshAdBank', () => ({
  __esModule: true,
  default: () => null,
}));

jest.mock('@/components/ChatAdBanner', () => ({
  TpcMessage: {},
}));

// Real aiApi (real describeGenerationError mapping) with the network
// functions swapped for jest.fns the tests control. cancelJob resolves so
// the screen's unmount cleanup (`cancelJob(...).catch`) always has a promise.
jest.mock('@/lib/api/aiApi', () => {
  const actual = jest.requireActual('@/lib/api/aiApi');
  return {
    ...actual,
    aiApi: {
      ...actual.aiApi,
      generateCourse: jest.fn(),
      cancelJob: jest.fn().mockResolvedValue(undefined),
    },
  };
});

import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import { useRouter } from 'expo-router';
import CourseCreatedSuccess from '../CourseCreatedSuccess';
import { aiApi } from '@/lib/api/aiApi';

const generateCourseMock = aiApi.generateCourse as jest.Mock;
// The same router mock instance the factory handed the screen.
const routerMock = (useRouter as unknown as () => { push: jest.Mock; replace: jest.Mock; back: jest.Mock })();

jest.mock('@/context/CourseCreationContext', () => ({
  useCourseCreation: () => ({
    state: {
      courseSubject: 'Biology',
      focusAreas: ['Cells'],
      educationLevel: 'High School',
      difficultyLevel: 'Intermediate',
      country: { name: 'Nigeria', code: 'NG', flag: '' },
      schoolName: 'CSS',
      curriculum: 'WAEC',
      learningMaterials: null,
      selectedSubtopics: [{ id: 't1', name: 'Cells', subtopics: ['Intro', 'Parts'] }],
    },
    updateMultiple: jest.fn(),
    reset: jest.fn(),
  }),
}));

const typedError = (fields: Record<string, any>) => Object.assign(new Error(fields.message || 'error'), fields);

beforeEach(() => {
  jest.clearAllMocks();
  generateCourseMock.mockReset();
});

const renderScreen = () => render(<CourseCreatedSuccess />);

describe('generation initiation', () => {
  it('auto-fires exactly one generation on mount and reaches the progress view', async () => {
    generateCourseMock.mockResolvedValue({ success: true, jobId: 'job-1', status: 'pending', message: 'ok' });

    const screen = renderScreen();
    await waitFor(() => expect(screen.getByTestId('ai-progress-stub')).toBeTruthy());

    expect(generateCourseMock).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('ai-progress-stub').props.children).toBe('AI_PROGRESS:job-1');
  });
});

describe('BUG-013: typed error surfaces', () => {
  // AppButton's label lives inside Pressable function-children, which the
  // suite-level react-native mock renders as a string host — so queries and
  // presses go through the button's accessibilityLabel, and disabled-state
  // through accessibilityState.
  const retryButton = (screen: ReturnType<typeof renderScreen>) =>
    screen.getByLabelText('Try generating the course again');

  it('retryable 502 shows the honest AI-busy message with an enabled Try Again', async () => {
    generateCourseMock.mockRejectedValueOnce(
      typedError({
        httpStatus: 502,
        retryable: true,
        serverMessage: 'The AI service is busy right now. Please try again in a few seconds.',
        message: 'The AI service is busy right now. Please try again in a few seconds.',
      })
    );

    const screen = renderScreen();
    await waitFor(() => expect(screen.getByText('Generation Failed')).toBeTruthy());

    expect(screen.getByText(/AI service is busy/i)).toBeTruthy();
    const button = retryButton(screen);
    expect(button.props.accessibilityState.disabled).toBe(false);
  });

  it('429 with Retry-After disables retry behind a real countdown, then re-enables', async () => {
    // Real timers — RNTL waitFor drives on intervals, which never fire under
    // jest fake timers and hang the test.
    generateCourseMock.mockRejectedValueOnce(
      typedError({ httpStatus: 429, retryable: true, retryAfterMs: 3000, message: 'Too fast' })
    );

    const screen = renderScreen();
    await waitFor(() => expect(screen.getByText('Generation Failed')).toBeTruthy());
    expect(screen.getByText(/try again in 3s/i)).toBeTruthy();
    expect(retryButton(screen).props.accessibilityState.disabled).toBe(true);

    // ~3s later the countdown elapses and retry unlocks.
    await waitFor(
      () => expect(retryButton(screen).props.accessibilityState.disabled).toBe(false),
      { timeout: 6000 }
    );
  }, 15000);

  it('403 quota shows the upgrade path instead of a retry promise', async () => {
    generateCourseMock.mockRejectedValueOnce(typedError({ httpStatus: 403, retryable: false, message: 'denied' }));

    const screen = renderScreen();
    await waitFor(() => expect(screen.getByText('Course Limit Reached')).toBeTruthy());

    expect(screen.getByText(/free course limit/i)).toBeTruthy();
    const upgrade = screen.getByLabelText('Upgrade for unlimited courses');
    expect(screen.queryByLabelText('Try generating the course again')).toBeNull();

    fireEvent.press(upgrade);
    expect(routerMock.push).toHaveBeenCalledWith('/pricing');
  });

  it('429 countdown message surfaces the wait in the body copy too', async () => {
    generateCourseMock.mockRejectedValueOnce(
      typedError({ httpStatus: 429, retryable: true, retryAfterMs: 45_000, message: 'Too fast' })
    );

    const screen = renderScreen();
    await waitFor(() => expect(screen.getByText(/try again in 45s/i)).toBeTruthy());
  });
});

describe('double-tap protection on Try Again', () => {
  it('a rapid double-tap on Try Again re-fires generation exactly once', async () => {
    // First attempt fails (auto-init); the retry hangs pending so both taps
    // land while the request is in flight.
    generateCourseMock
      .mockRejectedValueOnce(typedError({ httpStatus: 502, retryable: true, message: 'busy' }))
      .mockReturnValueOnce(new Promise(() => {}));

    const screen = renderScreen();
    await waitFor(() =>
      expect(screen.getByLabelText('Try generating the course again')).toBeTruthy()
    );

    const button = screen.getByLabelText('Try generating the course again');
    fireEvent.press(button);
    fireEvent.press(button);

    // 1 auto-init fire + exactly 1 retry fire (the retry's API call lands
    // after logCourseEvent's await — poll for it, then assert no third call
    // arrived from the second tap).
    await waitFor(() => expect(generateCourseMock).toHaveBeenCalledTimes(2));
    await new Promise((resolve) => setTimeout(resolve, 25));
    expect(generateCourseMock).toHaveBeenCalledTimes(2);
  });

  it('after a successful retry start, the progress view replaces the error card', async () => {
    generateCourseMock
      .mockRejectedValueOnce(typedError({ httpStatus: 502, retryable: true, message: 'busy' }))
      .mockResolvedValueOnce({ success: true, jobId: 'job-2', status: 'pending', message: 'ok' });

    const screen = renderScreen();
    await waitFor(() =>
      expect(screen.getByLabelText('Try generating the course again')).toBeTruthy()
    );

    fireEvent.press(screen.getByLabelText('Try generating the course again'));
    await waitFor(() => expect(screen.getByTestId('ai-progress-stub').props.children).toBe('AI_PROGRESS:job-2'));
  });
});
