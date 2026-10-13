/**
 * BUG-006 — "After finishing a module, the user cannot move to the next
 * module. Buttons do not respond; cannot go back or forward. The screen is
 * stuck."
 *
 * Integration tests for src/app/course/lesson/index.tsx (module/lesson flow)
 * plus the real QuizModal it mounts for checkpoint quizzes.
 *
 * Covered failure modes:
 *  1. Happy path: last lesson of module N → checkpoint quiz → Continue →
 *     module N+1 lesson loads (router.replace + AsyncStorage handoff).
 *  2. quizConfig identity churn: parent re-renders while the checkpoint is
 *     open used to re-fire quiz GENERATION (spinner mid-save). Must be
 *     memoized — generateTopicQuiz is called exactly once.
 *  3. Checkpoint generation fails → the full-screen modal must be escapable
 *     ("Back to Lesson"), must NOT alert-block the close, and the skip bar
 *     must be gone (skipping a null quiz used to crash).
 *  4. Loaded + required checkpoint: Close/back always EXITS cleanly
 *     (BUG-026: the old alert-block trapped testers) — no completion is
 *     granted and Next re-offers the checkpoint.
 *  5. Dead end: getNextStep returns no nextTopicId → the screen must exit to
 *     course detail (not sit on a no-op "Completed" button) and re-sync the
 *     progress hook.
 *  6. Rapid double-tap on Next → the completion flow runs once.
 *  7. The screen stays interactive during the completion save (back/breadcrumb
 *     nav works while the next-step request is in flight).
 *  8. Final lesson of the final module → final-quiz trigger surfaces.
 *  9. Skip Quiz on a loaded checkpoint (validator allows) → confirm submits
 *     answered-so-far, completion IS granted, post-quiz Continue appears.
 * 10. Hardware back during checkpoint LOADING escapes cleanly (skip bar
 *     hidden) and Next re-offers the checkpoint.
 */

import React from 'react';
import { render, fireEvent, waitFor, act } from '@testing-library/react-native';
import CourseLessonScreen from '../index';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Alert } from 'react-native';
import { quizApi } from '@/lib/api/client';
import { progressTracking } from '@/services/progressTracking';

// Generous waitFor timeout: the sprint machine runs several jest workers
// in parallel; RTL's 1s default is too tight under that load.
const WAIT = { timeout: 10000 };

// ── expo-router ─────────────────────────────────────────────────────────────
const mockRouter = {
  push: jest.fn(),
  replace: jest.fn(),
  back: jest.fn(),
  navigate: jest.fn(),
};
jest.mock('expo-router', () => ({
  useRouter: () => mockRouter,
}));

// ── API client ──────────────────────────────────────────────────────────────
jest.mock('@/lib/api/client', () => ({
  quizApi: {
    getCourse: jest.fn(),
    getCourseTopics: jest.fn(),
    getNextStep: jest.fn(),
    completeTopic: jest.fn(),
    generateTopicQuiz: jest.fn(),
    getNextRecommendation: jest.fn(),
  },
}));

// ── progressTracking service (called directly by the screen) ────────────────
jest.mock('@/services/progressTracking', () => ({
  progressTracking: {
    updateTopicProgress: jest.fn(async () => null),
    completeLesson: jest.fn(async () => undefined),
    completeQuiz: jest.fn(async () => undefined),
    isFinalTopic: jest.fn(async () => false),
    shouldTriggerFinalQuiz: jest.fn(async () => false),
    isFinalQuizCompleted: jest.fn(async () => false),
  },
}));

// ── useProgressTracking hook (controllable topicProgress) ───────────────────
let mockProgressHook: any;
jest.mock('@/hooks/useProgressTracking', () => ({
  __esModule: true,
  // The screen uses the NAMED export.
  useProgressTracking: () => mockProgressHook,
  default: () => mockProgressHook,
}));

// ── useStreakTracker ────────────────────────────────────────────────────────
jest.mock('@/hooks/useStreakTracker', () => {
  const impl = () => ({
    streakState: { freezeActive: false },
    freezeInventory: [],
    processAnswer: jest.fn(async () => ({ success: true })),
    activateFreeze: jest.fn(),
    resetStreak: jest.fn(async () => undefined),
    getCurrentStreak: jest.fn(() => 0),
  });
  return {
    __esModule: true,
    useStreakTracker: impl,
    default: impl,
  };
});

// ── auth + misc services ────────────────────────────────────────────────────
jest.mock('@/context/AuthContext', () => ({
  useAuth: () => ({ isPro: true }),
}));
jest.mock('@/services/theoryStorageService', () => ({
  TheoryStorageService: { getTheory: jest.fn(async () => null) },
}));

// ── presentational deps ─────────────────────────────────────────────────────
jest.mock('react-native-webview', () => ({ WebView: 'WebView' }));
jest.mock('@/components/MarkdownMathRenderer', () => ({
  MarkdownMathRenderer: (props: any) => {
    const React = require('react');
    const { Text } = require('react-native');
    return React.createElement(Text, null, props.content || '');
  },
}));
jest.mock('@/components/MarkdownMathErrorBoundary', () => ({
  MarkdownMathErrorBoundary: (props: any) => props.children,
}));
jest.mock('@/components/FinalQuizTrigger', () => ({
  __esModule: true,
  default: (props: any) => {
    const React = require('react');
    const { Text } = require('react-native');
    return props.visible
      ? React.createElement(Text, null, 'FINAL_QUIZ_TRIGGER_VISIBLE')
      : null;
  },
}));
jest.mock('@/components/CourseCompletionModal', () => ({
  __esModule: true,
  default: () => null,
}));
jest.mock('@/components/quiz/QuizStreakTracker', () => ({
  __esModule: true,
  default: () => null,
}));
jest.mock('@/components/RefreshAdBank', () => ({
  __esModule: true,
  default: () => null,
}));
jest.mock('@/components/TutorCTACard', () => ({
  __esModule: true,
  default: () => null,
}));
jest.mock('@/components/QuizTimer', () => ({ QuizTimer: 'QuizTimer' }));

// QuizModal's question surface — stub so tests can drive answers.
jest.mock('@/components/quiz/QuizQuestionExperience', () => ({
  QuizQuestionExperience: (props: any) => {
    const React = require('react');
    const { Text, TouchableOpacity, View } = require('react-native');
    return React.createElement(
      View,
      null,
      React.createElement(Text, null, `Q:${props.question.question}`),
      props.question.options.map((opt: string, i: number) =>
        React.createElement(
          TouchableOpacity,
          { key: i, accessibilityLabel: `Answer ${i}`, onPress: () => props.onSelectAnswer(i) },
          React.createElement(Text, null, opt)
        )
      ),
      props.showFeedback
        ? React.createElement(
            TouchableOpacity,
            { accessibilityLabel: 'Quiz Next', onPress: props.onNext },
            React.createElement(Text, null, props.isLastQuestion ? 'Finish Quiz' : 'Next Question')
          )
        : null
    );
  },
}));

// QuizModal's util deps — permissive so the happy path runs.
jest.mock('@/utils/quizSkipValidation', () => ({
  validateSkipPermission: jest.fn(() => ({ canSkip: true, errors: [], warnings: [] })),
  checkQuizRequirements: jest.fn(() => ({ meetsRequirements: true, errors: [] })),
  validateSkipConfirmation: jest.fn(() => ({ isValid: true, errors: [] })),
  generateSkipWarning: jest.fn(() => []),
  calculateProjectedScore: jest.fn(() => 50),
}));
jest.mock('@/utils/i18n/quizFormatters', () => ({
  formatPercentage: jest.fn((v: number) => `${v}%`),
  formatTimeRemaining: jest.fn((s: number) => `${s}s`),
  formatNumberPerTotal: jest.fn((a: number, b: number) => `${a}/${b}`),
}));
jest.mock('@/constants/quizData', () => ({
  calculatePoints: jest.fn(() => 10),
}));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (k: string) => k }),
}));

// reanimated — setup-file mock lacks Animated.View/Easing, which this screen
// uses directly. Full local re-mock.
jest.mock('react-native-reanimated', () => {
  const React = require('react');
  const mkAnim: () => any = () => ({
    delay: jest.fn(() => mkAnim()),
    duration: jest.fn(() => mkAnim()),
    easing: jest.fn(() => mkAnim()),
    springify: jest.fn(() => mkAnim()),
  });
  const R = (props: any) => {
    const { entering, exiting, style, ...rest } = props;
    const flatStyle = Array.isArray(style)
      ? Object.assign({}, ...style.filter(Boolean))
      : style;
    return React.createElement('reanimated-view', { ...rest, style: flatStyle });
  };
  const RT = (props: any) => {
    const { entering, exiting, style, ...rest } = props;
    return React.createElement('reanimated-text', rest, props.children);
  };
  return {
    __esModule: true,
    default: { View: R, Text: RT, ScrollView: R, createAnimatedComponent: (c: any) => c },
    View: R,
    Text: RT,
    useAnimatedStyle: (s: any) => s,
    useSharedValue: (v: any) => ({ value: v }),
    withTiming: (v: any) => v,
    withSpring: (v: any) => v,
    FadeIn: mkAnim(),
    FadeInDown: mkAnim(),
    FadeInUp: mkAnim(),
    FadeOut: mkAnim(),
    FadeOutDown: mkAnim(),
    FadeOutUp: mkAnim(),
    SlideInDown: mkAnim(),
    SlideOutDown: mkAnim(),
    Easing: {
      bezier: () => ({}),
      linear: () => ({}),
      ease: () => ({}),
      poly: () => () => ({}),
      elastic: () => () => ({}),
      back: () => () => ({}),
      bounce: () => () => ({}),
      steps: () => () => ({}),
      in: (e: any) => e,
      out: (e: any) => e,
      inOut: (e: any) => e,
    },
  };
});

// ── fixtures ────────────────────────────────────────────────────────────────
const COURSE_ID = 'course-1';

// Two modules × two lessons. Lesson A1 is on screen at start.
const TOPICS = [
  { id: 'a1', title: 'Lesson A1', moduleIndex: 0, lessonIndex: 0, theory: 'Theory A1', hasQuiz: true, quizRequired: true, lessonCompleted: false },
  { id: 'a2', title: 'Lesson A2', moduleIndex: 0, lessonIndex: 1, theory: 'Theory A2', hasQuiz: true, quizRequired: true, lessonCompleted: false },
  { id: 'b1', title: 'Module 2 Lesson 1', moduleIndex: 1, lessonIndex: 0, theory: 'Theory B1', hasQuiz: true, quizRequired: true, lessonCompleted: false },
  { id: 'b2', title: 'Module 2 Lesson 2', moduleIndex: 1, lessonIndex: 1, theory: 'Theory B2', hasQuiz: true, quizRequired: true, lessonCompleted: false },
];

const LESSON_A1 = { id: 'a1', courseId: COURSE_ID, title: 'Lesson A1', content: 'Content A1', theory: 'Theory A1', youtubeVideoId: '' };

const QUIZ = {
  questions: [
    { question: 'What is 2+2?', options: ['3', '4', '5', '6'], correctAnswer: 1, explanation: 'basic' },
  ],
};

function setupApi(opts: {
  topics?: any[];
  nextStep?: any;
  topicProgress?: any[];
  generateQuiz?: any;
} = {}) {
  const topics = opts.topics ?? TOPICS;
  (quizApi.getCourse as jest.Mock).mockResolvedValue({
    success: true,
    course: { id: COURSE_ID, title: 'Algebra', metadata: {} },
  });
  (quizApi.getCourseTopics as jest.Mock).mockResolvedValue({
    success: true,
    topics,
    source: 'test',
  });
  (quizApi.getNextStep as jest.Mock).mockResolvedValue(
    opts.nextStep ?? { success: true, action: 'quiz', quizTopicId: 'a1', quizTopicContent: 'Theory A1', nextTopicId: 'b1', nextTopicTitle: 'Module 2 Lesson 1', nextTopicContent: 'Theory B1' }
  );
  (quizApi.completeTopic as jest.Mock).mockResolvedValue({ success: true });
  (quizApi.generateTopicQuiz as jest.Mock).mockResolvedValue(
    'generateQuiz' in opts ? opts.generateQuiz : QUIZ
  );
  (quizApi.getNextRecommendation as jest.Mock).mockResolvedValue({ success: false });

  mockProgressHook = {
    topics: opts.topicProgress ?? [
      { id: 'a1', status: 'in_progress', quizRequired: true, quizStatus: 'not_started', lessonCompleted: false },
    ],
    courseProgress: null,
    refreshProgress: jest.fn(async () => undefined),
  };

  const store = new Map<string, string>([
    ['currentLessonData', JSON.stringify(LESSON_A1)],
  ]);
  (AsyncStorage.getItem as jest.Mock).mockImplementation(async (k: string) => store.get(k) ?? null);
  (AsyncStorage.setItem as jest.Mock).mockImplementation(async (k: string, v: string) => {
    store.set(k, v);
  });
  (AsyncStorage.removeItem as jest.Mock).mockImplementation(async (k: string) => {
    store.delete(k);
  });
}

async function renderLessonScreen(contentText = 'Content A1') {
  const utils = render(<CourseLessonScreen />);
  await waitFor(() => expect(utils.getByText(contentText)).toBeTruthy(), WAIT);
  // The screen's loadData effect re-runs when lesson?.id hydrates
  // (undefined → id), flashing "Loading lesson..." a second time. Wait it
  // out so presses below never race the transient loading screen.
  await waitFor(() => expect(utils.queryByText('Loading lesson...')).toBeNull(), WAIT);
  return utils;
}

/** Simulate Android hardware back on the CHECKPOINT modal: walk up from a
 *  node inside the quiz modal to the enclosing RN Modal's onRequestClose
 *  (other modals on this screen — topics sheet, premium — have their own).
 *  Wrapped in act: onClose runs host setStates synchronously and must flush
 *  before the assertions below poll the tree. */
async function fireQuizHardwareBack(screen: any) {
  let node: any = screen.getByLabelText('Close quiz');
  while (node && typeof node.props.onRequestClose !== 'function') {
    node = node.parent;
  }
  expect(node).toBeTruthy();
  await act(async () => {
    node.props.onRequestClose();
  });
}

// ── tests ───────────────────────────────────────────────────────────────────
beforeEach(() => {
  jest.clearAllMocks();
  (global as any).alert = jest.fn();
  (Alert.alert as jest.Mock).mockClear();
});

describe('BUG-006: stuck module navigation', () => {
  it('1. happy path: finish module checkpoint → Continue button opens the next module lesson', async () => {
    setupApi();
    const screen = await renderLessonScreen();

    // Open the checkpoint quiz via Next.
    fireEvent.press(screen.getByLabelText('Go to next lesson'));
    await waitFor(() => expect(screen.getByText('Q:What is 2+2?')).toBeTruthy(), WAIT);

    // Answer correctly → feedback → finish → results → continue.
    fireEvent.press(screen.getByLabelText('Answer 1'));
    fireEvent.press(screen.getByLabelText('Quiz Next'));
    fireEvent.press(screen.getByText('Continue to Next Lesson'));

    // Post-quiz: explicit Continue to module 2 appears, Prev/Next still present.
    const continueBtn = await screen.findByLabelText('Continue to next lesson', {}, WAIT);
    expect(continueBtn).toBeTruthy();
    expect(screen.getByLabelText('Go to previous lesson')).toBeTruthy();

    // Continue → hands the next module's lesson to the lesson screen.
    fireEvent.press(continueBtn);
    await waitFor(() => {
      expect(mockRouter.replace).toHaveBeenCalledWith('/course/lesson');
    }, WAIT);
    const handoff = (AsyncStorage.setItem as jest.Mock).mock.calls.find(
      ([k]) => k === 'currentLessonData'
    );
    expect(handoff).toBeTruthy();
    expect(handoff![1]).toContain('"b1"');
  });

  it('2. quiz generation runs exactly once — no re-generation on parent re-render mid-save', async () => {
    setupApi();
    const screen = await renderLessonScreen();

    fireEvent.press(screen.getByLabelText('Go to next lesson'));
    await waitFor(() => expect(screen.getByText('Q:What is 2+2?')).toBeTruthy(), WAIT);
    expect(quizApi.generateTopicQuiz).toHaveBeenCalledTimes(1);

    fireEvent.press(screen.getByLabelText('Answer 1'));
    fireEvent.press(screen.getByLabelText('Quiz Next'));
    fireEvent.press(screen.getByText('Continue to Next Lesson'));

    await screen.findByLabelText('Continue to next lesson', {}, WAIT);

    // BUG-006 regression: the lesson screen re-renders while the modal is open
    // (completion status, progress refresh). A non-memoized quizConfig made
    // QuizModal regenerate the quiz (spinner mid-save, extra AI calls).
    expect(quizApi.generateTopicQuiz).toHaveBeenCalledTimes(1);
  });

  it('3. checkpoint generation fails → modal is escapable, close is not alert-blocked, skip bar hidden', async () => {
    setupApi();
    (quizApi.generateTopicQuiz as jest.Mock).mockRejectedValue(new Error('AI generation failed'));
    const screen = await renderLessonScreen();

    fireEvent.press(screen.getByLabelText('Go to next lesson'));

    // In-screen failure state with explicit escapes.
    await waitFor(() => expect(screen.getByText('Quiz failed to load')).toBeTruthy(), WAIT);
    expect(screen.getByLabelText('Back to Lesson')).toBeTruthy();
    expect(screen.queryByText('Skip Quiz')).toBeNull();

    // The escape must NOT be blocked by the required-quiz rule (this trap was
    // the hard freeze: full-screen modal, close refused, no way back).
    // Alert.alert here is QuizModal's legitimate generation-failure notice;
    // the close-block uses the global alert, which must stay silent.
    fireEvent.press(screen.getByLabelText('Back to Lesson'));
    expect((global as any).alert).not.toHaveBeenCalled();

    // Screen is usable again: Next can be tapped to retry the checkpoint.
    fireEvent.press(screen.getByLabelText('Go to next lesson'));
    await waitFor(() => expect(quizApi.getNextStep).toHaveBeenCalledTimes(2), WAIT);
  });

  it('4. loaded + required checkpoint: Close/back always exits — no completion, Next re-offers', async () => {
    setupApi();
    const screen = await renderLessonScreen();

    fireEvent.press(screen.getByLabelText('Go to next lesson'));
    await waitFor(() => expect(screen.getByText('Q:What is 2+2?')).toBeTruthy(), WAIT);

    // BUG-026: the old build alert-blocked Close for a required checkpoint
    // ("This quiz is required…"), stranding testers on the quiz screen.
    // Close must now exit cleanly and grant NO quiz completion — only the
    // quiz's own complete/submit path may call completeQuiz. (completeLesson
    // fires when the checkpoint OPENS — pre-existing host behavior, not the
    // close's doing.) Next must re-offer the same checkpoint.
    fireEvent.press(screen.getByLabelText('Close quiz'));
    expect((global as any).alert).not.toHaveBeenCalled();
    expect(progressTracking.completeQuiz).not.toHaveBeenCalled();

    fireEvent.press(screen.getByLabelText('Go to next lesson'));
    await waitFor(() => expect(quizApi.getNextStep).toHaveBeenCalledTimes(2), WAIT);
    await waitFor(() => expect(screen.getByText('Q:What is 2+2?')).toBeTruthy(), WAIT);
  });

  it('5. dead end (no nextTopicId, no quiz) → screen exits to course detail instead of freezing', async () => {
    setupApi({
      nextStep: { success: true },
      topicProgress: [
        { id: 'a1', status: 'in_progress', quizRequired: false, quizStatus: 'not_started', lessonCompleted: false },
      ],
    });
    const screen = await renderLessonScreen();

    fireEvent.press(screen.getByLabelText('Go to next lesson'));

    await waitFor(() => {
      expect(mockRouter.replace).toHaveBeenCalledWith(`/course/detail/${COURSE_ID}`);
    }, WAIT);
    // Progress hook re-synced so the completed-lesson guard is accurate.
    expect(mockProgressHook.refreshProgress).toHaveBeenCalled();
  });

  it('6. rapid double-tap on Next runs the completion flow once', async () => {
    setupApi();
    let resolveNextStep: (v: any) => void = () => {};
    (quizApi.getNextStep as jest.Mock).mockReturnValue(
      new Promise((resolve) => {
        resolveNextStep = resolve;
      })
    );

    const screen = await renderLessonScreen();
    const next = screen.getByLabelText('Go to next lesson');

    fireEvent.press(next);
    fireEvent.press(next); // second tap before any re-render

    resolveNextStep({ success: true, action: 'quiz', quizTopicId: 'a1', nextTopicId: 'b1' });
    await waitFor(() => expect(quizApi.getNextStep).toHaveBeenCalledTimes(1), WAIT);
    // Drain the full chain (checkpoint modal opens, quiz generates) so this
    // test's async work does not leak into the next test's render.
    await screen.findByText('Q:What is 2+2?', {}, WAIT);
  });

  it('7. screen stays navigable while the completion save is in flight', async () => {
    setupApi();
    let resolveNextStep: (v: any) => void = () => {};
    (quizApi.getNextStep as jest.Mock).mockReturnValue(
      new Promise((resolve) => {
        resolveNextStep = resolve;
      })
    );

    const screen = await renderLessonScreen();
    fireEvent.press(screen.getByLabelText('Go to next lesson'));

    // "Completing..." in flight — breadcrumb navigation still works.
    fireEvent.press(screen.getByText('Courses'));
    expect(mockRouter.replace).toHaveBeenCalledWith('/courses');

    resolveNextStep({ success: true });
    await waitFor(() => expect(progressTracking.completeLesson).toHaveBeenCalled(), WAIT);
    // Drain the completion chain to its final navigation.
    await waitFor(() => {
      expect(mockRouter.replace).toHaveBeenCalledWith(`/course/detail/${COURSE_ID}`);
    }, WAIT);
  });

  it('8. course-end edge: final lesson, no next step, no final quiz available → exits to course detail', async () => {
    setupApi({
      topics: [
        { id: 'b2', title: 'Module 2 Lesson 2', moduleIndex: 1, lessonIndex: 1, theory: 'Theory B2', hasQuiz: true, quizRequired: true, lessonCompleted: false },
      ],
      nextStep: { success: true },
      topicProgress: [
        { id: 'b2', status: 'in_progress', quizRequired: true, quizStatus: 'not_started', lessonCompleted: false },
      ],
    });
    (AsyncStorage.getItem as jest.Mock).mockImplementation(async (k: string) =>
      k === 'currentLessonData'
        ? JSON.stringify({ id: 'b2', courseId: COURSE_ID, title: 'Module 2 Lesson 2', content: 'Content B2', theory: 'Theory B2' })
        : null
    );
    (progressTracking.isFinalTopic as jest.Mock).mockResolvedValue(true);
    (progressTracking.shouldTriggerFinalQuiz as jest.Mock).mockResolvedValue(false);
    (progressTracking.isFinalQuizCompleted as jest.Mock).mockResolvedValue(true);

    const screen = await renderLessonScreen('Content B2');
    // No next lesson → the button renders as "Finish" (a11y: Finish course).
    fireEvent.press(screen.getByLabelText('Finish course'));

    // Final lesson with nothing left to open: the screen must leave the
    // dead-end instead of sitting on a no-op button.
    await waitFor(() => {
      expect(mockRouter.replace).toHaveBeenCalledWith(`/course/detail/${COURSE_ID}`);
    }, WAIT);
    expect(screen.queryByText('FINAL_QUIZ_TRIGGER_VISIBLE')).toBeNull();
  });

  it('9. Skip Quiz on a loaded checkpoint (validator allows) submits and completes → Continue appears', async () => {
    setupApi();
    const screen = await renderLessonScreen();

    fireEvent.press(screen.getByLabelText('Go to next lesson'));
    await waitFor(() => expect(screen.getByText('Q:What is 2+2?')).toBeTruthy(), WAIT);

    // Skip validation is mocked permissive → the confirm dialog opens and
    // confirming submits the answers so far (submit-early semantics — the
    // preserved completion grant for a validated skip).
    fireEvent.press(screen.getByText('Skip Quiz'));
    fireEvent.press(screen.getByText('skipValidation.confirmSkipButton'));

    await waitFor(() => expect(progressTracking.completeQuiz).toHaveBeenCalled(), WAIT);
    // The checkpoint modal is gone and the post-quiz Continue drives nav.
    await waitFor(() => expect(screen.queryByText('Q:What is 2+2?')).toBeNull(), WAIT);
    expect(await screen.findByLabelText('Continue to next lesson', {}, WAIT)).toBeTruthy();
  });

  it('10. hardware back during checkpoint LOADING escapes cleanly and Next re-offers', async () => {
    setupApi();
    // Generation hangs — the modal sits on the spinner with no skip bar.
    // (Once-queue: jest.clearAllMocks keeps implementations, so a plain
    // mockReturnValue would hang the Next re-offer below.)
    (quizApi.generateTopicQuiz as jest.Mock).mockReturnValueOnce(new Promise(() => {}));
    const screen = await renderLessonScreen();

    fireEvent.press(screen.getByLabelText('Go to next lesson'));
    // Cheap waits: assert the generation call, then the settled loading UI
    // (full-tree text scans are slow under parallel jest workers).
    await waitFor(() => expect(quizApi.generateTopicQuiz).toHaveBeenCalledTimes(1), WAIT);
    await waitFor(() => expect(screen.queryByText('Skip Quiz')).toBeNull(), WAIT);

    // BUG-026: hardware back must escape the loading modal even though the
    // checkpoint is required — the old host blocked every close path, and a
    // close never grants quiz completion.
    await fireQuizHardwareBack(screen);
    expect((global as any).alert).not.toHaveBeenCalled();
    expect(progressTracking.completeQuiz).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.queryByText('Loading quiz...')).toBeNull(), WAIT);

    // The lesson is intact; Next re-enters the checkpoint flow.
    fireEvent.press(screen.getByLabelText('Go to next lesson'));
    await waitFor(() => expect(quizApi.getNextStep).toHaveBeenCalledTimes(2), WAIT);
    await waitFor(() => expect(quizApi.generateTopicQuiz).toHaveBeenCalledTimes(2), WAIT);
  });
});
