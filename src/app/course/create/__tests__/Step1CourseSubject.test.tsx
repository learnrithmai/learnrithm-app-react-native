/**
 * Step1CourseSubject tests (BUG-003, sprint 2026-10-12)
 *
 * The "name your course"-adjacent step is Step 1 — a free-text course
 * subject input. BUG-003 was that the COUNTRY step (step 5) borrowed the
 * course-naming copy; these tests pin the other half of the fix: the name
 * step itself renders the course-name UI and never country data, and what
 * the user types persists to CourseCreationContext.
 */

import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';

jest.mock('expo-router', () => ({
  useRouter: () => ({
    push: jest.fn(),
    replace: jest.fn(),
    back: jest.fn(),
  }),
}));

jest.mock('@/services/analytics', () => ({
  logCourseEvent: jest.fn().mockResolvedValue(undefined),
  ANALYTICS_PARAMS: { WIZARD_STEP: 'wizard_step' },
  PARAM_VALUES: { PLAN: { PRO: 'pro', FREE: 'free' } },
}));

// Isolation mocks: CourseCreationContext transitively imports
// @/lib/api/client via aiApi and AuthContext. client.ts is another agent's
// file mid-edit in this sprint and must not be compiled by this suite.
jest.mock('@/lib/api/aiApi', () => ({
  aiApi: { generateCourse: jest.fn(), cancelJob: jest.fn() },
}));

jest.mock('@/context/AuthContext', () => ({
  useAuth: () => ({
    usageStats: null,
    refreshUsageStats: jest.fn().mockResolvedValue(undefined),
    isPro: false,
  }),
}));

jest.mock('@/services/usageLimitNotifications', () => ({
  sendLimitReachedNotification: jest.fn(),
}));

const mockOnboardingData: { subject: string } = { subject: '' };
jest.mock('@/context/GamifiedOnboardingContext', () => ({
  useGamifiedOnboarding: () => ({ data: mockOnboardingData }),
}));

import Step1CourseSubject from '../Step1CourseSubject';
import { CourseCreationProvider, useCourseCreation } from '@/context/CourseCreationContext';
import { Text } from 'react-native';

// Renders the live context state as prefixed text so persistence assertions
// do not depend on styling details and cannot collide with screen copy
// (e.g. the "Science" suggestion pill).
const ContextProbe = () => {
  const { state } = useCourseCreation();
  return (
    <Text testID="context-probe">
      {`subject=${state.courseSubject ?? 'none'}`}
    </Text>
  );
};

const renderScreen = () =>
  render(
    <CourseCreationProvider>
      <Step1CourseSubject />
      <ContextProbe />
    </CourseCreationProvider>
  );

const probeSubject = (screen: ReturnType<typeof renderScreen>) =>
  screen.getByTestId('context-probe').props.children;

const SUBJECT_PLACEHOLDER = 'e.g., Math, Programming, History';

describe('Step1CourseSubject (course-creation step 1, the name/subject step)', () => {
  describe('renders course-name UI, not country data', () => {
    it('shows the subject header and free-text input', () => {
      const screen = renderScreen();

      // Copy as of BUG-008 (2026-10-12): the header now says this screen
      // turns the subject into a course, instead of re-asking the onboarding
      // subject question.
      expect(screen.getByText('Add a course')).toBeTruthy();
      expect(
        screen.getByText(
          "Pick the subject your course will cover. We'll build the lessons and quizzes around it."
        )
      ).toBeTruthy();

      const input = screen.UNSAFE_getByProps({ placeholder: SUBJECT_PLACEHOLDER });
      expect(input).toBeTruthy();
    });

    it('shows popular-subject suggestions, not a country list', () => {
      const screen = renderScreen();

      expect(screen.getByText('Popular subjects')).toBeTruthy();
      expect(screen.getByText('Math')).toBeTruthy();
      expect(screen.getByText('Programming')).toBeTruthy();

      // The other half of BUG-003: no country data leaks onto the name step.
      expect(screen.queryByText('Nigeria')).toBeNull();
      expect(screen.queryByText('Namibia')).toBeNull();
      expect(screen.queryByText('Search countries...')).toBeNull();
      expect(screen.queryByText('Where Are You Learning From?')).toBeNull();
    });
  });

  describe('subject persists to context', () => {
    it('starts with Continue disabled and an empty subject', () => {
      const screen = renderScreen();

      expect(probeSubject(screen)).toBe('subject=none');
      expect(screen.UNSAFE_queryByProps({ disabled: true })).toBeTruthy();
    });

    it('stores typed text in CourseCreationContext and unlocks Continue', () => {
      const screen = renderScreen();

      fireEvent.changeText(
        screen.UNSAFE_getByProps({ placeholder: SUBJECT_PLACEHOLDER }),
        'Organic Chemistry'
      );

      expect(probeSubject(screen)).toBe('subject=Organic Chemistry');
      expect(screen.UNSAFE_queryByProps({ disabled: true })).toBeNull();
    });

    it('committing a suggestion pill persists it to context', () => {
      const screen = renderScreen();

      fireEvent.press(screen.getByText('Science'));

      expect(probeSubject(screen)).toBe('subject=Science');
    });
  });

  describe('onboarding prefill', () => {
    it('prefills from the gamified-onboarding subject while the field is empty', () => {
      mockOnboardingData.subject = 'Biology';
      const screen = renderScreen();

      // Derived prefill shows in the input value…
      expect(screen.UNSAFE_getByProps({ value: 'Biology' })).toBeTruthy();
      // …and Continue is already usable.
      expect(screen.UNSAFE_queryByProps({ disabled: true })).toBeNull();

      mockOnboardingData.subject = '';
    });
  });
});
