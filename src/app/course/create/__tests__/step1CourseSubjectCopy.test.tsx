/**
 * BUG-008 regression tests — the post-onboarding subject screen must say
 * what it actually does.
 *
 * Reported (Android): "User chose a subject (technology) during onboarding,
 * but a later screen asks for a subject again — unclear whether it means
 * 'add your first course'."
 *
 * The "later screen" is the course-create wizard's Step 1
 * (src/app/course/create/Step1CourseSubject.tsx, reached from the dashboard's
 * "Create your first course" CTA). Its old copy — title "Begin Your Learning
 * Journey", subtitle "What subject will you master first?" — was a near-echo
 * of onboarding Screen 3 ("Which subject or topic do you want to master
 * first?"), so it read as the same question being asked again. The copy now
 * says what the step does: the subject picked here becomes a course.
 *
 * The flow itself is honest and stays: Step 1 prefills the subject chosen in
 * onboarding, so the learner confirms rather than re-answers.
 */

import React, { useEffect } from 'react';
import { render } from '@testing-library/react-native';

import { courseCopy } from '@/constants/courseCopy';
import { ONBOARDING_COPY } from '@/constants/onboarding';
import { GamifiedOnboardingProvider } from '@/context/GamifiedOnboardingContext';
import Step1CourseSubject from '../Step1CourseSubject';

// The global AsyncStorage mock returns undefined from setItem, which crashes
// the real GamifiedOnboardingProvider's persist effect (.catch on undefined).
// Swap in a promise-returning in-memory store.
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
  };
  return { __esModule: true, ...impl, default: impl };
});

// The wizard's own state is D1/boundary territory — pin the hook contract
// Step 1 consumes (fresh wizard: nothing committed yet).
jest.mock('@/context/CourseCreationContext', () => {
  const update = jest.fn();
  return {
    useCourseCreation: () => ({
      state: { courseSubject: null, currentStep: 1, totalSteps: 8 },
      update,
      goToStep: jest.fn(),
    }),
  };
});

jest.mock('expo-router', () => ({
  useRouter: () => ({
    push: jest.fn(),
    back: jest.fn(),
    replace: jest.fn(),
  }),
}));

jest.mock('@/services/analytics', () => ({
  logCourseEvent: jest.fn(() => Promise.resolve()),
  ANALYTICS_PARAMS: { WIZARD_STEP: 'wizard_step' },
}));

// Reanimated: the global setup mock lacks an Animated default export, which
// Step 1's styles-dependent siblings need; provide a complete file-local one.
jest.mock('react-native-reanimated', () => {
  const React = require('react');
  const animated = (tag: string) => (props: any) =>
    React.createElement(tag, props, props.children);
  const Anim = Object.assign(anim => anim, {
    View: animated('animated-view'),
    Text: animated('animated-text'),
    createAnimatedComponent: (c: any) => c,
  });
  return { __esModule: true, default: Anim, FadeInUp: { delay: () => ({ duration: () => ({}) }) } };
});

const collectText = (node: any): string => {
  if (node == null) return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(collectText).join('');
  if (node.children) return collectText(node.children);
  return '';
};

/** Harness: writes the onboarding subject exactly like onboarding Screen 3
 *  does, then renders the wizard step inside the REAL onboarding provider so
 *  the prefill path (courseSubject ?? onboardingSubject) is exercised. */
const Harness: React.FC<{ subject: string }> = ({ subject }) => {
  const { updateData } = require('@/context/GamifiedOnboardingContext').useGamifiedOnboarding();
  useEffect(() => {
    updateData('subject', subject);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return null;
};

describe('BUG-008 — courseCopy.step1 says what the screen does', () => {
  it('the step is framed as adding a course, not as a subject question', () => {
    expect(courseCopy.step1.title).toMatch(/add a course|add your (first )?course/i);
  });

  it('the subtitle explains the subject becomes a course', () => {
    expect(courseCopy.step1.subtitle).toMatch(/course/i);
    expect(courseCopy.step1.subtitle).toMatch(/subject/i);
  });

  it('no longer echoes the onboarding Screen 3 subject question', () => {
    // The exact phrase that made the two screens read as the same question.
    expect(courseCopy.step1.subtitle.toLowerCase()).not.toContain('master first');
    expect(courseCopy.step1.subtitle).not.toBe(ONBOARDING_COPY.screen3.headline);
    // And it is not the old confusing pair either.
    expect(courseCopy.step1.subtitle).not.toBe('What subject will you master first?');
    expect(courseCopy.step1.title).not.toBe('Begin Your Learning Journey');
  });
});

describe('BUG-008 — flow: subject chosen in onboarding carries into the course step', () => {
  it('renders the course framing with the onboarding subject ("technology") prefilled', () => {
    const utils = render(
      <GamifiedOnboardingProvider>
        <Harness subject="technology" />
        <Step1CourseSubject />
      </GamifiedOnboardingProvider>
    );

    const text = collectText(utils.toJSON());

    // The screen says what it does (the "add a course" framing).
    expect(text).toContain('Add a course');
    // …and it is NOT the onboarding question again.
    expect(text).not.toContain('What subject will you master first?');

    // The already-chosen subject is carried over — confirm, not re-answer.
    const input = utils.getByDisplayValue('technology');
    expect(input).toBeTruthy();
  });
});
