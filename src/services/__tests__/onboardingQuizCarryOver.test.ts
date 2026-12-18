const store: Record<string, string> = {};
jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(async (k: string) => store[k] ?? null),
    setItem: jest.fn(async (k: string, v: string) => { store[k] = v; }),
    removeItem: jest.fn(async (k: string) => { delete store[k]; }),
  },
}));
const saveResult = jest.fn();
jest.mock('@/lib/api/client', () => ({ quizApi: { saveResult: (...a: unknown[]) => saveResult(...a) } }));

import {
  ONBOARDING_QUIZ_KEY,
  flushOnboardingQuiz,
  storeOnboardingQuiz,
} from '../onboardingQuizCarryOver';

const answers = [
  { id: 'q1', question: 'Q1?', options: ['a', 'b'], correctAnswer: 1, userAnswer: 1 },
  { id: 'q2', question: 'Q2?', options: ['c', 'd'], correctAnswer: 0, userAnswer: 1 },
];

describe('onboarding quiz carry-over', () => {
  beforeEach(() => {
    Object.keys(store).forEach((k) => delete store[k]);
    saveResult.mockReset().mockResolvedValue({ success: true });
  });

  it('saves the real answers once through save-result and clears storage', async () => {
    await storeOnboardingQuiz({ subject: 'Biology', answers });
    await Promise.all([flushOnboardingQuiz(), flushOnboardingQuiz()]);
    await flushOnboardingQuiz();
    expect(saveResult).toHaveBeenCalledTimes(1);
    const body = saveResult.mock.calls[0][0];
    expect(body).toMatchObject({ topic: 'Biology', score: 1, totalQuestions: 2 });
    expect(body.questions[1]).toMatchObject({ userAnswer: 'd', correctAnswer: 'c', isCorrect: false, selectedAnswer: 'd' });
    expect(store[ONBOARDING_QUIZ_KEY]).toBeUndefined();
  });

  it('never throws (does not block navigation) when the save fails', async () => {
    saveResult.mockRejectedValue(new Error('network'));
    await storeOnboardingQuiz({ subject: 'Biology', answers });
    await expect(flushOnboardingQuiz()).resolves.toBeUndefined();
    expect(store[ONBOARDING_QUIZ_KEY]).toBeUndefined();
  });

  it('skips when nothing was answered', async () => {
    await storeOnboardingQuiz({ subject: 'Biology', answers: [] });
    await flushOnboardingQuiz();
    expect(saveResult).not.toHaveBeenCalled();
  });
});
