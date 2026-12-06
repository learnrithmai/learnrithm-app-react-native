/// <reference types="jest" />
/**
 * AdDock — structural test.
 *
 * The dock is the double banner mounted below the onboarding/auth Stacks.
 * These tests lock its contract by invoking the component directly and
 * inspecting the element tree (react-test-renderer's create() silently
 * renders nothing under React 19, so it is deliberately not used):
 *
 *  - EXACTLY two ChatAdBanners per dock (the "2 slots per screen" ask).
 *  - Slot A is keyed by pathname and carries the per-screen context (fresh AI
 *    phrasing per step); slot B is context-less and unkeyed (persistent,
 *    preloaded creative).
 *  - The per-screen context map covers every onboarding + signup route.
 *
 * ChatAdBanner itself is mocked — its HTML/builder behavior is covered by
 * ChatAdBanner.test.ts and the live harness (scripts/test-hola-ad*.mjs).
 */

const mockPathnameCases: { current: string } = { current: '/onboarding/Screen1_GradeCheck' };

jest.mock('@/components/ChatAdBanner', () => ({
  __esModule: true,
  // Stub only to break the react-native-webview import chain; assertions read
  // the element props AdDock passes, not render output.
  default: () => null,
}));

jest.mock('expo-router', () => ({
  usePathname: () => mockPathnameCases.current,
}));

jest.mock('react-native', () => ({
  StyleSheet: { create: (s: unknown) => s },
  View: 'View',
  useWindowDimensions: () => ({ width: 411, height: 914 }),
}));

// theme.ts pulls Dimensions/Platform at module scope — AdDock only uses Spacing.
jest.mock('@/styles/theme', () => ({
  Spacing: { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 },
  Colors: { background: { primary: '#FAF9F6' } },
}));

import AdDock from '@/components/AdDock';

type DockChild = { key: string | null; props: { messages?: unknown[]; context?: string } };

/** Invoke the component directly and return its two slot elements. */
function renderDock(): DockChild[] {
  const tree = (AdDock as (props: Record<string, never>) => {
    props: { children: DockChild | DockChild[] };
  })({});
  const { children } = tree.props;
  return Array.isArray(children) ? children : [children];
}

describe('AdDock (two slots per screen)', () => {
  it('renders exactly two ChatAdBanners', () => {
    expect(renderDock()).toHaveLength(2);
  });

  it('slot A is keyed by pathname and carries the screen context; slot B is unkeyed and context-less', () => {
    mockPathnameCases.current = '/onboarding/Screen1_GradeCheck';
    const [slotA, slotB] = renderDock();
    expect(slotA.key).toBe('/onboarding/Screen1_GradeCheck');
    expect(slotA.props.context).toBe('user is picking their grade level during onboarding');
    expect(slotB.key).toBeNull();
    expect(slotB.props.context).toBeUndefined();
  });

  it('resolves a distinct context per onboarding screen', () => {
    const cases: [string, string][] = [
      ['/onboarding/Screen4_PainPoints', 'user is describing their study struggles'],
      ['/onboarding/Screen9_Signup', 'user is finishing onboarding signup'],
      ['/onboarding/Screen10_CourseReady', 'user just got their personalized course ready'],
      ['/onboarding/Screen11_MeetYourTeacher', 'user is meeting their AI tutor'],
    ];
    for (const [pathname, expected] of cases) {
      mockPathnameCases.current = pathname;
      const [slotA] = renderDock();
      expect(slotA.key).toBe(pathname);
      expect(slotA.props.context).toBe(expected);
    }
  });

  it('resolves contexts on the auth/signup path too', () => {
    const cases: [string, string][] = [
      ['/WelcomeScreen', 'user just opened the app for the first time'],
      ['/AuthChoiceScreen', 'user just opened the app for the first time'],
      ['/signup/SignupStepNameEmail', 'user is creating their account'],
      ['/signup/SignupStepDiscoveryReferral', 'user is creating their account'],
    ];
    for (const [pathname, expected] of cases) {
      mockPathnameCases.current = pathname;
      const [slotA] = renderDock();
      expect(slotA.props.context).toBe(expected);
    }
  });

  it('resolves contexts on the course creation wizard path', () => {
    const cases: [string, string][] = [
      ['/course/create/Step1CourseSubject', 'user is choosing a course subject'],
      ['/course/create/Step4DifficultyLevel', 'user is picking course difficulty'],
      ['/course/create/Step8LearningMaterials', 'user is uploading learning materials'],
      ['/course/create/TopicsSelection', 'user is picking course topics'],
      ['/course/create/CourseCreatedSuccess', 'user just created their course'],
    ];
    for (const [pathname, expected] of cases) {
      mockPathnameCases.current = pathname;
      const [slotA] = renderDock();
      expect(slotA.key).toBe(pathname);
      expect(slotA.props.context).toBe(expected);
    }
  });

  it('passes no context for unknown routes (backend degrades gracefully)', () => {
    mockPathnameCases.current = '/somewhere/else';
    const [slotA] = renderDock();
    expect(slotA.props.context).toBeUndefined();
  });
});
