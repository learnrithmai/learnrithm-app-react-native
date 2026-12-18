/**
 * Growth links: the live quiz join link (QR on the host screen) and
 * "challenge a friend" links from a finished quiz.
 *
 * Both open https://app.learnrithm.com/... — the iOS App Clip for someone
 * without the app (targets/clip), the web page on Android/desktop, and this
 * app's own /live/[code] and /challenge/[id] screens for someone who has it
 * (universal links on the associated domain, or learnrithm:// links).
 */
import { Share } from 'react-native';
import apiClient from '@/lib/api/client';

export const PLAY_LINK_BASE = 'https://app.learnrithm.com';
export const CHALLENGE_REMATCH_KEY = 'lr_challenge_rematch';

const CODE_PATTERN = /^[A-Za-z0-9]{4,12}$/;
const CHALLENGE_ID_PATTERN = /^[A-Za-z0-9_-]{6,32}$/;

export function cleanLiveCode(raw: unknown): string | null {
  const value = (Array.isArray(raw) ? raw[0] : raw);
  if (typeof value !== 'string') return null;
  const code = value.trim().toUpperCase();
  return CODE_PATTERN.test(code) ? code : null;
}

export function cleanChallengeId(raw: unknown): string | null {
  const value = (Array.isArray(raw) ? raw[0] : raw);
  if (typeof value !== 'string') return null;
  const id = value.trim();
  return CHALLENGE_ID_PATTERN.test(id) ? id : null;
}

export const liveJoinUrl = (code: string): string => `${PLAY_LINK_BASE}/live/${code.trim().toUpperCase()}`;
export const challengeUrl = (id: string): string => `${PLAY_LINK_BASE}/challenge/${id}`;

export function liveShareMessage(code: string): string {
  return `Join my live quiz on Learnrithm, no app needed. Code: ${code.toUpperCase()}\n${liveJoinUrl(code)}`;
}

export function challengeShareMessage(v: { topic?: string | null; score: number; total: number; url: string }): string {
  const topic = (v.topic ?? '').trim();
  const about = topic ? ` on my ${topic} quiz` : ' on my quiz';
  return `I got ${v.score}/${v.total}${about}. Can you beat me? Same questions, no app needed:\n${v.url}`;
}

export interface ChallengeQuestion {
  index: number;
  question: string;
  options: string[];
}
export interface ChallengeInfo {
  id: string;
  title: string;
  topic: string;
  challengerFirstName: string;
  challengerScore: number;
  total: number;
  questions: ChallengeQuestion[];
}
export interface ChallengeVerdict {
  correct: boolean;
  correctIndex: number;
  explanation: string;
}
export interface ChallengeAttempt {
  score: number;
  total: number;
  challengerScore: number;
  challengerFirstName: string;
  perQuestion: ChallengeVerdict[];
  rank: number;
  players: number;
}

export const challengeApi = {
  create: async (quizResultId: string): Promise<{ challengeId: string; url: string }> => {
    const { data } = await apiClient.post('/quiz/challenges', { quizResultId });
    return { challengeId: String(data.challengeId), url: String(data.url || challengeUrl(String(data.challengeId))) };
  },
  get: async (id: string): Promise<ChallengeInfo> => (await apiClient.get(`/quiz/challenges/${encodeURIComponent(id)}`)).data,
  attempt: async (id: string, nickname: string, answers: number[]): Promise<ChallengeAttempt> =>
    (await apiClient.post(`/quiz/challenges/${encodeURIComponent(id)}/attempt`, { nickname, answers })).data,
};

/**
 * Host setting for one live session: "Allow guests" (default; anyone with the
 * link plays with a nickname) or "Accounts only". Returns the stored value.
 */
export async function setLiveGuestsAllowed(code: string, allowGuests: boolean): Promise<boolean> {
  const { data } = await apiClient.post(`/quiz/session/${encodeURIComponent(code.toUpperCase())}/guests`, { allowGuests });
  return data?.allowGuests !== false;
}

export function liveShareMessageFor(code: string, allowGuests: boolean): string {
  return allowGuests
    ? liveShareMessage(code)
    : `Join my live quiz on Learnrithm. Sign in to the app, then use code ${code.toUpperCase()}\n${liveJoinUrl(code)}`;
}

export type ShareOutcome = 'shared' | 'dismissed' | 'failed';

/** Create (or reuse) the challenge for a saved quiz result and open the share sheet. Never throws. */
export async function shareChallenge(v: {
  quizResultId: string;
  topic?: string | null;
  score: number;
  total: number;
}): Promise<ShareOutcome> {
  try {
    const { url } = await challengeApi.create(v.quizResultId);
    const result = await Share.share({ message: challengeShareMessage({ ...v, url }) });
    return result.action === Share.dismissedAction ? 'dismissed' : 'shared';
  } catch (e) {
    console.warn('[challenge] share failed:', e);
    return 'failed';
  }
}

export async function shareLiveQuiz(code: string): Promise<ShareOutcome> {
  try {
    const result = await Share.share({ message: liveShareMessage(code) });
    return result.action === Share.dismissedAction ? 'dismissed' : 'shared';
  } catch (e) {
    console.warn('[live] share failed:', e);
    return 'failed';
  }
}

/** First name for the scoreboard / the challenger's push. */
export function nicknameFor(user: { name?: string | null } | null | undefined): string {
  const first = String(user?.name ?? '').trim().split(/\s+/)[0] ?? '';
  const cleaned = first.replace(/[^\p{L}\p{N}._'-]/gu, '').slice(0, 20);
  return cleaned || 'A friend';
}

/**
 * The rows POST /quiz/save-result expects, from answers given as option
 * indexes plus the verdicts the server returned for a challenge attempt.
 */
export function challengeResultPayload(info: ChallengeInfo, answers: number[], attempt: ChallengeAttempt) {
  const questions = info.questions.map((q, i) => {
    const verdict = attempt.perQuestion[i];
    const picked = answers[i];
    return {
      id: `challenge-${info.id}-${i}`,
      question: q.question,
      options: q.options,
      // The backend stores answers as text.
      correctAnswer: q.options[verdict?.correctIndex ?? -1] ?? '',
      explanation: verdict?.explanation ?? '',
      topic: info.topic,
      userAnswer: q.options[picked] ?? '',
      selectedAnswer: q.options[picked],
      isCorrect: verdict?.correct === true,
    };
  });
  return {
    topic: info.topic || 'Quiz challenge',
    score: attempt.score,
    totalQuestions: questions.length,
    timeSpent: 0,
    questions,
  };
}
