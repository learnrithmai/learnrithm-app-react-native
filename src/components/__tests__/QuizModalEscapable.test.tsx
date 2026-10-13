/**
 * BUG-006 + BUG-026 — QuizModal escape contract.
 *
 * The checkpoint quiz mounts as a FULL-SCREEN RN Modal over the lesson
 * screen. On shipped builds 1.0.3/1.0.4 it could be inescapable:
 *  - Close/back was refused by the host when the checkpoint was "required"
 *    (nothing to complete + no way out = frozen screen);
 *  - the "Skip Quiz" bar denied skips below 3 answered questions with a bare
 *    alert and no exit — combined with the blocked Close the learner was
 *    stuck ("Skip quiz does not respond … cannot go back");
 *  - skipping crashed on `state.quiz.questions` (unhandled rejection) and
 *    left the modal open;
 *  - Android hardware back did nothing (no onRequestClose).
 *
 * Contract under test:
 *  - onClose always receives `{ quizFailedToLoad, skipped? }`; hardware back
 *    (onRequestClose) and ✕ Close fire it in EVERY modal state (loading,
 *    loaded, loadFailed);
 *  - a denied skip shows its reason AND an "Exit Quiz" button that calls
 *    onClose({ skipped: true }) — exit is always available, no completion;
 *  - a validated skip confirm submits partial results via onComplete (the
 *    host counts that as completion — preserved submit-early semantics).
 */

import React from 'react';
import { render, fireEvent, waitFor, act } from '@testing-library/react-native';
import { Alert } from 'react-native';
import { QuizModal } from '../QuizModal';
import { quizApi } from '@/lib/api/client';
import { validateSkipPermission } from '@/utils/quizSkipValidation';

jest.mock('@/lib/api/client', () => ({
  quizApi: {
    generateTopicQuiz: jest.fn(),
    generateComprehensiveQuiz: jest.fn(),
  },
}));

jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (k: string) => k }),
}));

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

jest.mock('@/components/QuizTimer', () => ({ QuizTimer: 'QuizTimer' }));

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

const CONFIG = {
  quizType: 'topic' as const,
  topicId: 'a1',
  topicsCovered: [],
  theoryContent: 'theory',
};

const QUIZ = {
  questions: [
    { question: 'What is 2+2?', options: ['3', '4', '5', '6'], correctAnswer: 1, explanation: 'basic' },
  ],
};

function renderModal(onClose: jest.Mock) {
  return render(
    <QuizModal visible quizConfig={CONFIG} onClose={onClose} onComplete={jest.fn()} canSkip />
  );
}

/** Simulate Android hardware back: walk up from a known node inside the
 *  quiz modal to the enclosing Modal and fire its onRequestClose. Wrapped in
 *  act so the onClose-driven setStates flush before assertions poll. */
async function fireHardwareBack(from: any) {
  let node = from;
  while (node && typeof node.props.onRequestClose !== 'function') {
    node = node.parent;
  }
  expect(node).toBeTruthy();
  await act(async () => {
    node.props.onRequestClose();
  });
}

/** Grab a button out of a shown Alert (RN alerts are not in the tree). */
function alertButton(title: string) {
  for (const call of (Alert.alert as jest.Mock).mock.calls) {
    const buttons = call[2] as any[] | undefined;
    const button = buttons?.find((b) => b.text === title);
    if (button) return button;
  }
  throw new Error(`Alert button "${title}" was not shown`);
}

beforeEach(() => {
  jest.clearAllMocks();
  (global as any).alert = jest.fn();
});

describe('QuizModal escape contract (BUG-006)', () => {
  it('reports quizFailedToLoad=false when the quiz loaded and Close is pressed', async () => {
    (quizApi.generateTopicQuiz as jest.Mock).mockResolvedValue(QUIZ);
    const onClose = jest.fn();
    const screen = renderModal(onClose);

    await waitFor(() => expect(screen.getByText('Q:What is 2+2?')).toBeTruthy());

    fireEvent.press(screen.getByLabelText('Close quiz'));
    expect(onClose).toHaveBeenCalledWith({ quizFailedToLoad: false });
  });

  it('failed generation: shows an explicit escape, hides the skip bar, reports quizFailedToLoad=true', async () => {
    (quizApi.generateTopicQuiz as jest.Mock).mockRejectedValue(new Error('AI down'));
    const onClose = jest.fn();
    const screen = renderModal(onClose);

    await waitFor(() => expect(screen.getByText('Quiz failed to load')).toBeTruthy());

    // Nothing to skip — the skip bar must be gone (it used to crash on a
    // null quiz via handleComplete → state.quiz.questions).
    expect(screen.queryByText('Skip Quiz')).toBeNull();

    fireEvent.press(screen.getByLabelText('Back to Lesson'));
    expect(onClose).toHaveBeenCalledWith({ quizFailedToLoad: true });
  });

  it('failed generation: Retry re-runs generation and recovers', async () => {
    (quizApi.generateTopicQuiz as jest.Mock)
      .mockRejectedValueOnce(new Error('AI down'))
      .mockResolvedValueOnce(QUIZ);
    const onClose = jest.fn();
    const screen = renderModal(onClose);

    await waitFor(() => expect(screen.getByText('Quiz failed to load')).toBeTruthy());

    fireEvent.press(screen.getByLabelText('Try Again'));
    await waitFor(() => expect(screen.getByText('Q:What is 2+2?')).toBeTruthy());
    expect(quizApi.generateTopicQuiz).toHaveBeenCalledTimes(2);
    expect(onClose).not.toHaveBeenCalled();
  });

  it('skip with a null quiz (API resolves empty) alerts instead of crashing on state.quiz.questions', async () => {
    // Generation resolves to garbage (no questions) — quiz stays null-ish.
    (quizApi.generateTopicQuiz as jest.Mock).mockResolvedValue(null);
    const onComplete = jest.fn();
    const onClose = jest.fn();
    const screen = render(
      <QuizModal visible quizConfig={CONFIG} onClose={onClose} onComplete={onComplete} canSkip />
    );

    // loading finishes; quiz null but loadFailed false (no throw) — bare
    // "No quiz available" state. The skip bar is gated on canSkip.
    await waitFor(() => expect(screen.getByText('No quiz available')).toBeTruthy());

    const unhandled: unknown[] = [];
    const onUnhandled = (reason: unknown) => unhandled.push(reason);
    process.on('unhandledRejection', onUnhandled);

    fireEvent.press(screen.getByText('Skip Quiz'));
    // Confirm button label comes from i18n (mocked as raw key).
    fireEvent.press(screen.getByText('skipValidation.confirmSkipButton'));

    await waitFor(() => {
      // Null-guard: alert path instead of the old TypeError crash.
      expect(Alert.alert).toHaveBeenCalled();
      expect(onClose).toHaveBeenCalledWith({ quizFailedToLoad: true });
    });
    // Give any (old-code) unhandled rejection a tick to surface.
    await new Promise((r) => setTimeout(r, 20));
    process.off('unhandledRejection', onUnhandled);
    expect(unhandled).toEqual([]);
  });
});

describe('QuizModal skip + back contract (BUG-026)', () => {
  it('hardware back exits while the quiz is still LOADING (no skip bar yet)', async () => {
    // Generation never resolves — the modal sits on the spinner.
    // (Once: jest.clearAllMocks keeps implementations, so a plain
    // mockReturnValue would hang every later test in this file.)
    (quizApi.generateTopicQuiz as jest.Mock).mockReturnValueOnce(new Promise(() => {}));
    const onClose = jest.fn();
    const screen = renderModal(onClose);

    expect(await screen.findByText('Loading quiz...')).toBeTruthy();
    // Nothing to skip while loading — the bar must be hidden.
    expect(screen.queryByText('Skip Quiz')).toBeNull();

    await fireHardwareBack(screen.getByLabelText('Quiz header'));
    expect(onClose).toHaveBeenCalledWith({ quizFailedToLoad: false });
  });

  it('hardware back exits the LOADED quiz and the LOAD-FAILED state', async () => {
    (quizApi.generateTopicQuiz as jest.Mock).mockResolvedValue(QUIZ);
    const onClose = jest.fn();
    const screen = renderModal(onClose);
    await waitFor(() => expect(screen.getByText('Q:What is 2+2?')).toBeTruthy());

    await fireHardwareBack(screen.getByLabelText('Quiz header'));
    expect(onClose).toHaveBeenCalledWith({ quizFailedToLoad: false });

    onClose.mockClear();
    (quizApi.generateTopicQuiz as jest.Mock).mockRejectedValue(new Error('AI down'));
    const failed = render(
      <QuizModal visible quizConfig={CONFIG} onClose={onClose} onComplete={jest.fn()} canSkip />
    );
    await waitFor(() => expect(failed.getByText('Quiz failed to load')).toBeTruthy());
    await fireHardwareBack(failed.getByLabelText('Quiz header'));
    expect(onClose).toHaveBeenCalledWith({ quizFailedToLoad: true });
  });

  it('denied skip explains why AND offers Exit Quiz — exit closes with skipped:true, no completion', async () => {
    (quizApi.generateTopicQuiz as jest.Mock).mockResolvedValue(QUIZ);
    // Two skip presses below → two denied results, then the default
    // permissive impl resumes (mockReturnValueOnce does not leak).
    (validateSkipPermission as jest.Mock)
      .mockReturnValueOnce({
        canSkip: false,
        errors: ['You must answer at least 3 questions before skipping'],
        warnings: [],
      })
      .mockReturnValueOnce({
        canSkip: false,
        errors: ['You must answer at least 3 questions before skipping'],
        warnings: [],
      });
    const onComplete = jest.fn();
    const onClose = jest.fn();
    const screen = render(
      <QuizModal visible quizConfig={CONFIG} onClose={onClose} onComplete={onComplete} canSkip />
    );
    await waitFor(() => expect(screen.getByText('Q:What is 2+2?')).toBeTruthy());

    // The old build: this tap alerted and left the user trapped. Now the
    // deny alert must carry an escape button.
    fireEvent.press(screen.getByText('Skip Quiz'));
    await waitFor(() => expect(Alert.alert).toHaveBeenCalled());
    expect((Alert.alert as jest.Mock).mock.calls[0][1]).toContain('at least 3 questions');

    // Continue Quiz = stay (encouragement preserved). t is mocked → raw key.
    alertButton('skipValidation.continueQuiz').onPress?.();
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByText('Q:What is 2+2?')).toBeTruthy();

    // Exit Quiz = leave WITHOUT completing.
    fireEvent.press(screen.getByText('Skip Quiz'));
    alertButton('Exit Quiz').onPress?.();
    expect(onClose).toHaveBeenCalledWith({ quizFailedToLoad: false, skipped: true });
    expect(onComplete).not.toHaveBeenCalled();
  });

  it('validated skip confirm submits partial results via onComplete (completion path preserved)', async () => {
    (quizApi.generateTopicQuiz as jest.Mock).mockResolvedValue(QUIZ);
    const onComplete = jest.fn();
    const onClose = jest.fn();
    const screen = render(
      <QuizModal visible quizConfig={CONFIG} onClose={onClose} onComplete={onComplete} canSkip />
    );
    await waitFor(() => expect(screen.getByText('Q:What is 2+2?')).toBeTruthy());

    fireEvent.press(screen.getByText('Skip Quiz'));
    // Default permissive validator → straight to the confirm dialog.
    fireEvent.press(screen.getByText('skipValidation.confirmSkipButton'));

    await waitFor(() => expect(onComplete).toHaveBeenCalled());
    const results = onComplete.mock.calls[0][0];
    expect(results.totalQuestions).toBe(1);
    expect(results.correctAnswers).toBe(0);
    // The completion flow owns the close — onClose is NOT the skip-confirm path.
    expect(onClose).not.toHaveBeenCalled();
  });

  it('skip exit then re-open regenerates the quiz fresh', async () => {
    (quizApi.generateTopicQuiz as jest.Mock).mockResolvedValue(QUIZ);
    (validateSkipPermission as jest.Mock).mockReturnValueOnce({
      canSkip: false,
      errors: ['You must answer at least 3 questions before skipping'],
      warnings: [],
    });
    const onClose = jest.fn();
    const screen = render(
      <QuizModal visible quizConfig={CONFIG} onClose={onClose} onComplete={jest.fn()} canSkip />
    );
    await waitFor(() => expect(screen.getByText('Q:What is 2+2?')).toBeTruthy());

    fireEvent.press(screen.getByText('Skip Quiz'));
    alertButton('Exit Quiz').onPress?.();
    expect(onClose).toHaveBeenCalledWith({ quizFailedToLoad: false, skipped: true });

    // Host closes → reopens the checkpoint: state reset + fresh generation.
    screen.rerender(
      <QuizModal visible={false} quizConfig={CONFIG} onClose={onClose} onComplete={jest.fn()} canSkip />
    );
    screen.rerender(
      <QuizModal visible quizConfig={CONFIG} onClose={onClose} onComplete={jest.fn()} canSkip />
    );
    await waitFor(() => expect(screen.getByText('Q:What is 2+2?')).toBeTruthy());
    expect(quizApi.generateTopicQuiz).toHaveBeenCalledTimes(2);
  });
});
