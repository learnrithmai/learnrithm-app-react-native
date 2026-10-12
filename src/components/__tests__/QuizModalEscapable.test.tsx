/**
 * BUG-006 — QuizModal escape contract.
 *
 * The checkpoint quiz mounts as a FULL-SCREEN RN Modal over the lesson
 * screen. When generation fails, that modal used to be inescapable:
 *  - Close was refused by the host when the checkpoint was "required"
 *    (nothing to complete + no way out = frozen screen);
 *  - skipping crashed on `state.quiz.questions` (unhandled rejection) and
 *    left the modal open;
 *  - Android hardware back did nothing (no onRequestClose).
 *
 * Contract under test: onClose always receives
 * `{ quizFailedToLoad: boolean }` so the host screen can decide — block the
 * close for a LOADED required quiz, allow it when nothing loaded.
 */

import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import { Alert } from 'react-native';
import { QuizModal } from '../QuizModal';
import { quizApi } from '@/lib/api/client';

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
