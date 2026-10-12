/**
 * ComprehensiveQuiz tests (A2 sprint, BUG-018 — quiz doesn't generate after
 * course choice): the final-quiz screen must surface A1's typed quiz
 * generation failure (retryable 502 "AI is busy", 429 + Retry-After) with an
 * explicit Try Again affordance whose reload is single-flight (a double-tap
 * re-fires generation exactly once).
 *
 * client.ts is C1's file mid-edit — mocked; aiApi is REAL except network
 * fns, so describeGenerationError's mapping is exercised for real.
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
    getCourse: jest.fn(),
    generateTopicQuiz: jest.fn(),
  },
}));

// Real aiApi (real describeGenerationError) with network fns swapped.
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

jest.mock('@/services/progressTracking', () => ({
  progressTracking: {
    getOverallProgress: jest.fn().mockResolvedValue({
      overallProgress: 80,
      completedTopics: 4,
      completedQuizzes: 4,
      totalTopics: 5,
    }),
    getCourseTopics: jest.fn().mockResolvedValue([
      { id: 't1', title: 'Cells', order: 1 },
      { id: 't2', title: 'Genetics', order: 2 },
    ]),
    markFinalQuizCompleted: jest.fn().mockResolvedValue(undefined),
  },
  TopicProgress: {},
  CourseProgress: {},
}));

jest.mock('expo-router', () => {
  const routerMock = { push: jest.fn(), replace: jest.fn(), back: jest.fn() };
  return {
    useRouter: () => routerMock,
    useLocalSearchParams: () => ({ courseId: 'course-1' }),
  };
});

jest.mock('react-native-progress', () => ({ Bar: 'Progress.Bar' }));

jest.mock('@/components/quiz/ExplanationVideo', () => ({
  ExplanationVideo: () => null,
}));

jest.mock('@/components/QuizShareButton', () => ({
  QuizShareButton: () => null,
}));

import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import { Animated } from 'react-native';
import { quizApi } from '@/lib/api/client';
import ComprehensiveQuizScreen from '../[courseId]';

// The suite-level react-native mock lacks Animated.parallel/loop — add the
// bits this screen's intro animation needs so the happy path can render.
const animatedMock = Animated as any;
if (typeof animatedMock.parallel !== 'function') {
  animatedMock.parallel = (animations: any[]) => ({
    start: (cb?: (result: { finished: boolean }) => void) => {
      animations.forEach((a) => a?.start?.());
      cb?.({ finished: true });
    },
  });
}
if (typeof animatedMock.loop !== 'function') {
  animatedMock.loop = (animation: any) => ({
    start: () => animation?.start?.(),
    stop: () => {},
  });
}

const getCourseMock = quizApi.getCourse as jest.Mock;
const generateTopicQuizMock = quizApi.generateTopicQuiz as jest.Mock;

const typedError = (fields: Record<string, any>) => Object.assign(new Error(fields.message || 'error'), fields);

const quizBusyError = () =>
  typedError({
    httpStatus: 502,
    retryable: true,
    serverMessage: 'The AI service is busy right now. Please try again in a few seconds.',
    message: 'The AI service is busy right now. Please try again in a few seconds.',
  });

beforeEach(() => {
  jest.clearAllMocks();
  getCourseMock.mockResolvedValue({
    success: true,
    course: { id: 'course-1', title: 'Biology', content: JSON.stringify({ sections: [] }) },
  });
  generateTopicQuizMock.mockRejectedValue(quizBusyError());
});

const renderScreen = () => render(<ComprehensiveQuizScreen />);

const reachErrorCard = async (screen: ReturnType<typeof renderScreen>) => {
  await waitFor(() => expect(screen.getByText('Error')).toBeTruthy(), { timeout: 5000 });
};

describe('BUG-018: typed quiz-generation failure surface', () => {
  it('retryable 502 shows the honest AI-busy message with a Try Again affordance', async () => {
    const screen = renderScreen();
    await reachErrorCard(screen);

    expect(screen.getByText(/AI service is busy/i)).toBeTruthy();
    expect(screen.getByLabelText('Try generating the quiz again')).toBeTruthy();
    expect(screen.getByLabelText('Go Back')).toBeTruthy();
  });

  it('429 with Retry-After shows the countdown copy and a disabled retry', async () => {
    generateTopicQuizMock.mockRejectedValue(
      typedError({ httpStatus: 429, retryable: true, retryAfterMs: 45_000, message: 'Too fast' })
    );

    const screen = renderScreen();
    await reachErrorCard(screen);

    expect(screen.getByText(/try again in 45s/i)).toBeTruthy();
    expect(screen.getByLabelText('Try generating the quiz again').props.accessibilityState.disabled).toBe(true);
  });

  it('a genuinely failed load (course missing) offers no retry promise', async () => {
    getCourseMock.mockResolvedValue({ success: false });

    const screen = renderScreen();
    await reachErrorCard(screen);

    expect(screen.getByText('Course not found')).toBeTruthy();
    expect(screen.queryByLabelText('Try generating the quiz again')).toBeNull();
    expect(screen.getByLabelText('Go Back')).toBeTruthy();
  });
});

describe('retry single-flight (no double-fire)', () => {
  it('a rapid double-tap on Try Again re-runs generation exactly once', async () => {
    const screen = renderScreen();
    await reachErrorCard(screen);

    // Per load: 1 combined + 2 per-topic generateTopicQuiz calls.
    expect(generateTopicQuizMock).toHaveBeenCalledTimes(3);
    const callsAfterFirstLoad = generateTopicQuizMock.mock.calls.length;

    // First press starts a reload whose getCourse hangs pending — the second
    // tap must be swallowed by the single-flight guard.
    getCourseMock.mockReturnValueOnce(new Promise(() => {}));
    const retryButton = screen.getByLabelText('Try generating the quiz again');
    fireEvent.press(retryButton);
    fireEvent.press(retryButton);

    // The retry started (getCourse consumed the pending promise).
    await waitFor(() => expect(getCourseMock.mock.calls.length).toBe(2));
    // No third-fire from the double tap; generation calls unchanged while
    // the reload is stuck on getCourse.
    expect(generateTopicQuizMock.mock.calls.length).toBe(callsAfterFirstLoad);

    // Release the reload → generation fires once more (3 more calls).
    // (The pending promise never resolves in this test; use a separate
    // reload assertion below for the full path.)
  });

  it('a single retry re-runs the full generation chain', async () => {
    const screen = renderScreen();
    await reachErrorCard(screen);
    expect(generateTopicQuizMock).toHaveBeenCalledTimes(3);

    fireEvent.press(screen.getByLabelText('Try generating the quiz again'));

    // Reload completes and fails again (generation keeps 502ing): 3 more.
    await waitFor(() => expect(generateTopicQuizMock).toHaveBeenCalledTimes(6), { timeout: 5000 });
    expect(screen.getByText(/AI service is busy/i)).toBeTruthy();
  });
});

describe('happy path sanity', () => {
  it('successful generation reaches the quiz intro', async () => {
    generateTopicQuizMock.mockImplementation(async (topicId: string) => ({
      questions: [
        {
          id: `${topicId}-q1`,
          question: 'What is a cell?',
          options: ['Unit of life', 'A rock'],
          correctAnswer: 0,
          explanation: 'Cells are the basic unit of life.',
        },
      ],
    }));

    const screen = renderScreen();
    await waitFor(() => expect(screen.getByText('Final Course Quiz')).toBeTruthy(), { timeout: 5000 });
    expect(screen.getByText('Biology')).toBeTruthy();
  });
});
