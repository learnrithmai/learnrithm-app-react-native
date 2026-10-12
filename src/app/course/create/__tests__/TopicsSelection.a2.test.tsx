/**
 * TopicsSelection tests (A2 sprint) — double-tap protection on the
 * "Create Course" button (a second tap used to push the generation screen
 * twice → two identical generateCourse fires), and the topicsError banner
 * no longer hiding the selectable fallback list.
 */

jest.mock('expo-router', () => {
  const routerMock = { push: jest.fn(), replace: jest.fn(), back: jest.fn() };
  return { useRouter: () => routerMock };
});

jest.mock('@/lib/api/aiApi', () => ({
  aiApi: {
    // Force the fallback-topics path deterministically.
    generateTopics: jest.fn().mockRejectedValue(new Error('Topics generation failed')),
  },
}));

// Stable state fixture — the screen's AI-topics effect depends on the
// focusAreas ARRAY REFERENCE, so a fresh object per render would loop the
// effect forever. Defined inside the factory so hoisting can't TDZ it.
jest.mock('@/context/CourseCreationContext', () => {
  const state = {
    courseSubject: 'Mathematics',
    focusAreas: ['Algebra'],
    educationLevel: 'High School',
  };
  return {
    useCourseCreation: () => ({ state, updateMultiple: jest.fn() }),
  };
});

import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import { useRouter } from 'expo-router';
import TopicsSelection from '../TopicsSelection';

const routerMock = (useRouter as unknown as () => { push: jest.Mock; replace: jest.Mock; back: jest.Mock })();

beforeEach(() => {
  jest.clearAllMocks();
});

const renderScreen = () => render(<TopicsSelection />);

const selectThreeSubtopics = async (screen: ReturnType<typeof renderScreen>) => {
  // Wait for the fallback list (AI topics fail deterministically).
  await waitFor(() => expect(screen.getByText('Algebra')).toBeTruthy());
  fireEvent.press(screen.getByText('Algebra')); // expand the topic

  await waitFor(() => expect(screen.getByText('Introduction')).toBeTruthy());
  fireEvent.press(screen.getByText('Introduction'));
  fireEvent.press(screen.getByText('Core Concepts'));
  fireEvent.press(screen.getByText('Advanced Topics'));

  await waitFor(() => expect(screen.getByText('3 subtopics selected')).toBeTruthy());
};

describe('double-tap protection on Create Course', () => {
  // AppButton renders its title inside Pressable function-children, which
  // the suite-level react-native mock does not materialize — query and press
  // via the accessibilityLabel (AppButton defaults it to the title).
  const createButton = (screen: ReturnType<typeof renderScreen>) =>
    screen.getByLabelText('Create Course');

  it('a rapid double-tap pushes the generation screen exactly once', async () => {
    const screen = renderScreen();
    await selectThreeSubtopics(screen);

    fireEvent.press(createButton(screen));
    fireEvent.press(createButton(screen));

    await waitFor(() => expect(routerMock.push).toHaveBeenCalledTimes(1));
    expect(routerMock.push).toHaveBeenCalledWith('/course/create/CourseCreatedSuccess');
  });

  it('a single tap still navigates', async () => {
    const screen = renderScreen();
    await selectThreeSubtopics(screen);

    fireEvent.press(createButton(screen));
    await waitFor(() => expect(routerMock.push).toHaveBeenCalledTimes(1));
  });
});

describe('topics generation failure surface', () => {
  it('shows the error banner AND keeps the fallback topics selectable', async () => {
    const screen = renderScreen();

    await waitFor(() => expect(screen.getByText(/Failed to generate topics/i)).toBeTruthy());
    // The fallback list must still be present and interactive — the old
    // ternary REPLACED it with the error box, dead-ending the wizard.
    fireEvent.press(screen.getByText('Algebra'));
    await waitFor(() => expect(screen.getByText('Introduction')).toBeTruthy());
    fireEvent.press(screen.getByText('Introduction'));
    fireEvent.press(screen.getByText('Core Concepts'));
    fireEvent.press(screen.getByText('Advanced Topics'));

    await waitFor(() => expect(screen.getByText('3 subtopics selected')).toBeTruthy());
  });
});
