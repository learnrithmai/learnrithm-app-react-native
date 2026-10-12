/**
 * Step5Country tests (BUG-003 + "cannot select country", sprint 2026-10-12)
 *
 * Root cause being guarded here: the country step (step 5 of the wizard)
 * rendered the courseCopy.step5 header copy "Name Your Course" / "Give your
 * learning journey a meaningful title" above a list of countries — users saw
 * a "Name your course" screen full of countries and could not tell the
 * screen asked for a country.
 *
 *  - the step now shows COUNTRY copy (never "Name Your Course")
 *  - tapping a country persists it to CourseCreationContext (Continue unlocks)
 *  - a search with no matches shows an empty state instead of a bare blank list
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

import Step5Country from '../Step5Country';
import { CourseCreationProvider, useCourseCreation } from '@/context/CourseCreationContext';
import { Text } from 'react-native';

// Renders the live context state as prefixed text so persistence assertions
// do not depend on styling details and cannot collide with screen copy.
const ContextProbe = () => {
  const { state } = useCourseCreation();
  return (
    <Text testID="context-probe">
      {`country=${state.country ? state.country.code : 'none'}`}
    </Text>
  );
};

const renderScreen = () =>
  render(
    <CourseCreationProvider>
      <Step5Country />
      <ContextProbe />
    </CourseCreationProvider>
  );

const probeCountry = (screen: ReturnType<typeof renderScreen>) =>
  String(screen.getByTestId('context-probe').props.children).replace(/^country=/, '');

describe('Step5Country (course-creation step 5)', () => {
  describe('labels — each step shows its own data', () => {
    it('shows country copy, not course-name copy', () => {
      const screen = renderScreen();

      expect(screen.getByText('Where Are You Learning From?')).toBeTruthy();
      expect(
        screen.getByText('Select your country so your course fits your region')
      ).toBeTruthy();
      // The regression: a course-naming header above the country list.
      expect(screen.queryByText('Name Your Course')).toBeNull();
      expect(screen.queryByText('Give your learning journey a meaningful title')).toBeNull();
    });

    it('renders the country list (including Namibia) with a country search box', () => {
      const screen = renderScreen();

      expect(screen.getByPlaceholderText('Search countries...')).toBeTruthy();
      expect(screen.getByText('Nigeria')).toBeTruthy();
      expect(screen.getByText('Namibia')).toBeTruthy();
    });
  });

  describe('country selection persists to context', () => {
    it('stores the tapped country and unlocks Continue', () => {
      const screen = renderScreen();

      // Before selection Continue is disabled (country === null).
      expect(screen.UNSAFE_queryByProps({ disabled: true })).toBeTruthy();

      fireEvent.press(screen.getByTestId('country-option-NG'));

      // Persisted to CourseCreationContext…
      expect(probeCountry(screen)).toBe('NG');
      // …Continue is enabled…
      expect(screen.UNSAFE_queryByProps({ disabled: true })).toBeNull();
    });

    it('can select Namibia (regression: was missing from the list)', () => {
      const screen = renderScreen();

      fireEvent.press(screen.getByTestId('country-option-NA'));

      expect(probeCountry(screen)).toBe('NA');
    });

    it('replaces a previous selection when a second country is tapped', () => {
      const screen = renderScreen();

      fireEvent.press(screen.getByTestId('country-option-NG'));
      fireEvent.press(screen.getByTestId('country-option-KE'));

      expect(probeCountry(screen)).toBe('KE');
    });
  });

  describe('search + empty state', () => {
    it('filters by name while typing', () => {
      const screen = renderScreen();

      fireEvent.changeText(screen.getByPlaceholderText('Search countries...'), 'nigeria');

      expect(screen.getByText('Nigeria')).toBeTruthy();
      expect(screen.queryByText('Namibia')).toBeNull();
    });

    it('shows an empty state instead of a bare blank list when nothing matches', () => {
      const screen = renderScreen();

      fireEvent.changeText(screen.getByPlaceholderText('Search countries...'), 'atlantis');

      expect(screen.queryByText('Nigeria')).toBeNull();
      expect(screen.getByTestId('countries-empty-state')).toBeTruthy();
      expect(screen.getByText('No countries found')).toBeTruthy();
    });

    it('restores the full list after clearing the search', () => {
      const screen = renderScreen();
      const search = screen.getByPlaceholderText('Search countries...');

      fireEvent.changeText(search, 'atlantis');
      expect(screen.queryByText('Nigeria')).toBeNull();
      expect(screen.queryByTestId('countries-empty-state')).toBeTruthy();

      fireEvent.changeText(search, '');
      expect(screen.queryByText('Nigeria')).toBeTruthy();
      expect(screen.queryByText('Namibia')).toBeTruthy();
      expect(screen.queryByTestId('countries-empty-state')).toBeNull();
    });
  });
});
