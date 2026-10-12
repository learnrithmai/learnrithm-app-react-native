/**
 * BUG-017 regression tests — onboarding must never claim a quiz was taken.
 *
 * Reported: "After choosing a course (e.g. Law) in the NEW onboarding, the
 * app later says the user took a quiz on that course, although the user
 * never took one."
 *
 * Root cause (fixed here): Screen10's intro headline had a fallback branch
 * that said "Saw you took a quiz on {subject}" whenever `sampleResult` was
 * null — i.e. exactly when the learner SKIPPED the Screen 5 sample quiz (or
 * it failed to load). The honest state for a skip is "the learner chose the
 * subject on Screen 3", which is what the fallback now says.
 *
 * These tests pin the contract from both ends:
 *  1. STORAGE: a new user who completes onboarding without taking the Screen 5
 *     sample persists NO quiz record — the persisted `@learnrithm/onboarding_data`
 *     payload (what Screen10 reads back) carries `sampleResult: null` and no
 *     other quiz-shaped fields.
 *  2. READER: Screen10 only ever mentions a quiz when `sampleResult` is a real
 *     result, and then shows the real score; on a skip it credits the chosen
 *     subject and contains NO "took a quiz" / "You scored" claim anywhere
 *     (intro AND roadmap phases).
 */

import React, { useEffect } from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { GamifiedOnboardingProvider } from '@/context/GamifiedOnboardingContext';
import { ONBOARDING_STORAGE_KEYS } from '@/constants/onboarding';
import Screen10CourseReady from '../Screen10_CourseReady';

// ── Module mocks (file-local; the jest.setup.js globals stay for RN core) ──

// The global AsyncStorage mock returns undefined from setItem, which crashes
// the provider's persist effect (.catch on undefined). Swap in a promise-
// returning in-memory store whose contents mirror what a real device holds.
jest.mock('@react-native-async-storage/async-storage', () => {
  const store = new Map<string, string>();
  const impl = {
    getItem: jest.fn((key: string) => Promise.resolve(store.get(key) ?? null)),
    setItem: jest.fn((key: string, value: string) => {
      store.set(key, value);
      return Promise.resolve();
    }),
    removeItem: jest.fn((key: string) => {
      store.delete(key);
      return Promise.resolve();
    }),
    clear: jest.fn(() => {
      store.clear();
      return Promise.resolve();
    }),
    __store: store,
  };
  return { __esModule: true, ...impl, default: impl };
});

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), replace: jest.fn(), back: jest.fn() },
}));

// The global haptics mock's jest.fn()s return undefined; handleGenerate calls
// .catch on impactAsync's result, so these must resolve like the real SDK.
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  selectionAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}));

jest.mock('react-native-reanimated', () => {
  const React = require('react');
  const animated = (tag: string) => (props: any) =>
    React.createElement(tag, props, props.children);
  const AnimatedView = animated('animated-view');
  const AnimatedText = animated('animated-text');
  const Anim = Object.assign(anim => anim, {
    View: AnimatedView,
    Text: AnimatedText,
    ScrollView: animated('animated-scrollview'),
    createAnimatedComponent: (c: any) => c,
  });
  const animBuilder = () => ({
    delay: () => animBuilder(),
    duration: () => animBuilder(),
    springify: () => animBuilder(),
    damping: () => animBuilder(),
    mass: () => animBuilder(),
    stiffness: () => animBuilder(),
  });
  return {
    __esModule: true,
    default: Anim,
    View: AnimatedView,
    Text: AnimatedText,
    FadeInUp: animBuilder(),
    FadeIn: animBuilder(),
    FadeInDown: animBuilder(),
    FadeOut: animBuilder(),
  };
});

jest.mock('@/services/analytics', () => ({
  logOnboardingEvent: jest.fn(() => Promise.resolve()),
  logQuizEvent: jest.fn(() => Promise.resolve()),
  ANALYTICS_PARAMS: {
    STEP_NUMBER: 'step_number',
    STEP_NAME: 'step_name',
    SUBJECT: 'subject',
    SCORE: 'score',
    TOTAL: 'total',
    SECONDS: 'seconds',
  },
}));

jest.mock('@/hooks/useScreenTimeTracking', () => ({
  useScreenTimeTracking: jest.fn(),
}));

jest.mock('@/services/remoteConfig', () => ({
  isHardPaywall: jest.fn(() => false),
}));

jest.mock('@/lib/api/client', () => ({
  courseApi: {
    generateRoadmap: jest.fn(() =>
      Promise.resolve({
        topics: [
          { id: 't1', title: 'Foundations of Law', subtopics: ['Overview'] },
        ],
      })
    ),
  },
}));

jest.mock('@/lib/api/onboardingContextApi', () => ({
  submitOnboardingContextSafe: jest.fn(),
}));

// ── Helpers ────────────────────────────────────────────────────────────────

/** Recursively join every string in an RNTL element tree (nested <Text>
 *  splits text across nodes — plain getByText is fragile against that). */
const collectText = (node: any): string => {
  if (node == null) return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(collectText).join('');
  if (node.children) return collectText(node.children);
  return '';
};

const screenText = ({ toJSON }: { toJSON: () => any }): string =>
  collectText(toJSON());

/** Simulates exactly what a real user's taps write into the context:
 *  Screen 3 → updateData('subject', …); Screen 5 (only when the learner
 *  actually finished the sample) → setSampleResult(...). */
const Harness: React.FC<{
  subject?: string;
  sampleResult?: { subject: string; correct: number; total: number } | null;
}> = ({ subject, sampleResult = undefined }) => {
  const { updateData, setSampleResult } = require('@/context/GamifiedOnboardingContext').useGamifiedOnboarding();

  useEffect(() => {
    if (subject !== undefined) updateData('subject', subject);
    if (sampleResult !== undefined) setSampleResult(sampleResult);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return null;
};

const persistedOnboardingData = (): any => {
  const calls = (AsyncStorage.setItem as jest.Mock).mock.calls.filter(
    ([key]: [string]) => key === ONBOARDING_STORAGE_KEYS.ONBOARDING_DATA
  );
  expect(calls.length).toBeGreaterThan(0);
  return JSON.parse(calls[calls.length - 1][1]);
};

const renderOnboardingEnd = (props: {
  subject?: string;
  sampleResult?: { subject: string; correct: number; total: number } | null;
}) =>
  render(
    <GamifiedOnboardingProvider>
      <Harness {...props} />
      <Screen10CourseReady />
    </GamifiedOnboardingProvider>
  );

// ── Storage: a new user's persisted onboarding state ───────────────────────

describe('BUG-017 — persisted onboarding state has no fabricated quiz record', () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    await AsyncStorage.clear();
  });

  it('a new user who chose a subject but skipped the Screen 5 sample persists sampleResult: null and no other quiz fields', async () => {
    const utils = renderOnboardingEnd({ subject: 'Law' });

    // The headline must already be honest (reader assertion, detailed below).
    await waitFor(() => expect(screenText(utils)).toContain('You chose'));

    const persisted = persistedOnboardingData();

    // The ONLY quiz-shaped field is sampleResult, and it is null — nothing
    // was taken, so nothing is claimed.
    expect(persisted.sampleResult).toBeNull();

    const quizShapedKeys = Object.keys(persisted).filter((key) =>
      /quiz|sample|score/i.test(key)
    );
    expect(quizShapedKeys).toEqual(['sampleResult']);

    // And the subject is the real answer the learner typed on Screen 3.
    expect(persisted.subject).toBe('Law');
  });

  it('a learner who DID take the sample persists the real score, and nothing else', async () => {
    const utils = renderOnboardingEnd({
      subject: 'Law',
      sampleResult: { subject: 'Law', correct: 2, total: 3 },
    });

    await waitFor(() => expect(screenText(utils)).toContain('You scored 2/3'));

    const persisted = persistedOnboardingData();
    expect(persisted.sampleResult).toEqual({
      subject: 'Law',
      correct: 2,
      total: 3,
    });
  });
});

// ── Reader: Screen 10 only claims real quiz data ───────────────────────────

describe('BUG-017 — Screen10 never claims a quiz was taken', () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    // Each test simulates a DIFFERENT user — start from an empty device so
    // the provider's mount load can never resurrect a previous test's state.
    await AsyncStorage.clear();
  });

  it('skipped sample (the reported bug: chose Law, never took a quiz) → headline credits the choice, no quiz claim', async () => {
    const utils = renderOnboardingEnd({ subject: 'Law' });

    await waitFor(() => expect(screenText(utils)).toContain('You chose'));

    const text = screenText(utils);
    expect(text).toContain('You chose');
    expect(text).toContain('Law');
    expect(text).toContain(
      "let's take a course on it so you understand it better"
    );

    // THE regression: no fabricated quiz activity anywhere on the screen.
    expect(text).not.toMatch(/took a quiz/i);
    expect(text).not.toMatch(/you scored/i);
    expect(text).not.toMatch(/quiz result/i);
  });

  it('taken sample → headline cites the REAL score from the taken quiz', async () => {
    const utils = renderOnboardingEnd({
      subject: 'Law',
      sampleResult: { subject: 'Law', correct: 2, total: 3 },
    });

    await waitFor(() => expect(screenText(utils)).toContain('You scored 2/3'));

    const text = screenText(utils);
    expect(text).toContain('You scored 2/3');
    expect(text).toContain('Law');
    // Score must never leak a wrong total/correct pair.
    expect(text).not.toContain('You scored 3/3');
  });

  it('roadmap phase after a skipped sample: no score chip and still no quiz claim', async () => {
    const utils = renderOnboardingEnd({ subject: 'Law' });

    await waitFor(() => expect(screenText(utils)).toContain('You chose'));

    // Press via the CTA's accessibility label: AppButton renders its label
    // through a Pressable function-child, which the test-env RN mock renders
    // as a bare host element — the label prop is the stable handle.
    fireEvent.press(utils.getByLabelText('Generate my topics'));

    // Roadmap arrives (mocked) and the honest choice credit is gone with it.
    await waitFor(() =>
      expect(screenText(utils)).toContain('Foundations of Law')
    );

    const text = screenText(utils);
    expect(text).not.toMatch(/took a quiz/i);
    expect(text).not.toMatch(/you scored/i);
    // The score chip ("Built from your X/Y on …") only exists for real
    // sample results — a skip must render none.
    expect(text).not.toMatch(/built from your/i);
  });

  it('roadmap phase after a taken sample: the score chip shows the real result', async () => {
    const utils = renderOnboardingEnd({
      subject: 'Law',
      sampleResult: { subject: 'Law', correct: 2, total: 3 },
    });

    await waitFor(() => expect(screenText(utils)).toContain('You scored 2/3'));

    // Same accessibility-label press as above (host-mock Pressable).
    fireEvent.press(utils.getByLabelText('Generate my topics'));

    await waitFor(() =>
      expect(screenText(utils)).toContain('Built from your 2/3')
    );
    expect(screenText(utils)).not.toMatch(/took a quiz/i);
  });

  it('degenerate case (no subject at all): still no fabricated quiz claim', async () => {
    const utils = renderOnboardingEnd({});

    await waitFor(() => expect(screenText(utils)).toContain('your subject'));

    const text = screenText(utils);
    expect(text).not.toMatch(/took a quiz/i);
    expect(text).not.toMatch(/you scored/i);
  });
});
