/**
 * Onboarding sample quiz carry-over. Screen 5's quiz is answered before the
 * learner has an account; the answers are kept here and saved through the
 * normal POST /quiz/save-result once they are signed in (Screen 10, which
 * every signup path — email, Google, Apple — lands on), so the quiz shows up in
 * their quiz history. Saved at most once, then cleared.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { quizApi } from '@/lib/api/client';

export const ONBOARDING_QUIZ_KEY = 'lr_onboarding_quiz';

export interface OnboardingQuizAnswer {
  id: string | number;
  question: string;
  options: string[];
  correctAnswer: number;
  userAnswer: number;
  explanation?: string;
}

export interface OnboardingQuizRecord {
  subject: string;
  answers: OnboardingQuizAnswer[];
}

export async function storeOnboardingQuiz(record: OnboardingQuizRecord): Promise<void> {
  if (!record.answers.length) return;
  try {
    await AsyncStorage.setItem(ONBOARDING_QUIZ_KEY, JSON.stringify(record));
  } catch (e) {
    console.warn('[onboardingQuiz] store failed:', e);
  }
}

let inFlight = false;

/** Fire-and-forget from the caller's perspective; never throws. */
export async function flushOnboardingQuiz(): Promise<void> {
  if (inFlight) return;
  inFlight = true;
  try {
    const raw = await AsyncStorage.getItem(ONBOARDING_QUIZ_KEY);
    if (!raw) return;
    await AsyncStorage.removeItem(ONBOARDING_QUIZ_KEY);
    const record = JSON.parse(raw) as OnboardingQuizRecord;
    const answers = Array.isArray(record?.answers) ? record.answers : [];
    if (!answers.length) return;
    const questions = answers.map((a) => ({
      id: a.id,
      question: a.question,
      options: a.options,
      // The backend stores answers as TEXT (String? columns); sending the
      // option index made every save fail with a 500.
      correctAnswer: a.options[a.correctAnswer] ?? '',
      explanation: a.explanation ?? '',
      topic: record.subject,
      userAnswer: a.options[a.userAnswer] ?? '',
      selectedAnswer: a.options[a.userAnswer],
      isCorrect: a.userAnswer === a.correctAnswer,
    }));
    await quizApi.saveResult({
      topic: record.subject || 'General knowledge',
      score: questions.filter((q) => q.isCorrect).length,
      totalQuestions: questions.length,
      timeSpent: 0,
      questions,
    });
  } catch (e) {
    console.warn('[onboardingQuiz] save failed:', e);
  } finally {
    inFlight = false;
  }
}
