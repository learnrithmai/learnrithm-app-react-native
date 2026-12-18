import AsyncStorage from '@react-native-async-storage/async-storage';
import { parseAnswerText, resultLine, resultNotificationCopy } from '../copy';
import { QotdApiError, getQuestionOfTheDay } from '../api';
import { reportProgress } from '@/lib/achievements/store';
import { QOTD_STORAGE_KEY, clearQotdState, fetchQotd, localDayKey, onQotdChange, submitQotdAnswer } from '../store';

jest.mock('@/lib/achievements/store', () => ({ reportProgress: jest.fn(async () => []) }));

const QUESTION = { id: '2026-12-18', question: 'Q?', options: ['a', 'b', 'c', 'd'], topic: 'Bio', answered: false };
const json = (status: number, body: unknown) => ({ status, ok: status >= 200 && status < 300, json: async () => body });
let store: Record<string, string>;
let fetchMock: jest.Mock;

beforeEach(() => {
  jest.clearAllMocks();
  store = { auth_access_token: 'tok' };
  (AsyncStorage.getItem as jest.Mock).mockImplementation(async (k: string) => store[k] ?? null);
  (AsyncStorage.setItem as jest.Mock).mockImplementation(async (k: string, v: string) => {
    store[k] = v;
  });
  (AsyncStorage.removeItem as jest.Mock).mockImplementation(async (k: string) => {
    delete store[k];
  });
  fetchMock = jest.fn();
  (globalThis as any).fetch = fetchMock;
});

describe('question of the day store', () => {
  it('fetches once per local day, then serves the stored copy unless forced', async () => {
    fetchMock.mockResolvedValue(json(200, QUESTION));
    const first = await fetchQotd();
    expect(first).toMatchObject({ dayKey: localDayKey(), question: { id: '2026-12-18' } });
    await fetchQotd();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await fetchQotd({ force: true });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('a stored question from another day is refetched', async () => {
    store[QOTD_STORAGE_KEY] = JSON.stringify({ dayKey: '2000-01-01', question: { ...QUESTION, id: '2000-01-01' } });
    fetchMock.mockResolvedValue(json(200, QUESTION));
    expect((await fetchQotd())!.question.id).toBe('2026-12-18');
  });

  it('404 (nothing to ask yet) is null, not an error; malformed questions are ignored', async () => {
    fetchMock.mockResolvedValue(json(404, { code: 'NO_QUESTION' }));
    expect(await fetchQotd()).toBeNull();
    fetchMock.mockResolvedValue(json(200, { id: 'x', question: 'Q', options: ['a'] }));
    expect(await getQuestionOfTheDay()).toBeNull();
  });

  it('answering stores the verdict, notifies listeners, and keeps an answer given elsewhere', async () => {
    fetchMock.mockResolvedValueOnce(json(200, QUESTION));
    await fetchQotd();
    const seen: unknown[] = [];
    const off = onQotdChange((s) => seen.push(s?.result?.answerIndex));
    fetchMock.mockResolvedValueOnce(json(200, { correct: false, correctIndex: 2, explanation: 'why', streakDays: 5, xpAwarded: 5 }));
    const { state } = await submitQotdAnswer('2026-12-18', 0);
    expect(state.result).toEqual({ correct: false, correctIndex: 2, explanation: 'why', streakDays: 5, xpAwarded: 5, alreadyAnswered: false, answerIndex: 0 });
    expect(seen).toEqual([0]);

    // Server says it was already answered (widget got there first): keep the first pick.
    fetchMock.mockResolvedValueOnce(json(200, { correct: false, correctIndex: 2, explanation: 'why', streakDays: 5, xpAwarded: 0, alreadyAnswered: true }));
    const again = await submitQotdAnswer('2026-12-18', 3);
    expect(again.state.result!.answerIndex).toBe(0);
    off();
  });

  it('tells achievements about an answer, from any answer path', async () => {
    fetchMock.mockResolvedValueOnce(json(200, QUESTION));
    await fetchQotd();
    expect(reportProgress).not.toHaveBeenCalled();
    fetchMock.mockResolvedValueOnce(json(200, { correct: true, correctIndex: 0, explanation: '', streakDays: 1, xpAwarded: 5 }));
    await submitQotdAnswer('2026-12-18', 0);
    expect(reportProgress).toHaveBeenCalledWith({ type: 'qotd_answered' });

    // Already known as answered: a forced refetch does not report again.
    (reportProgress as jest.Mock).mockClear();
    fetchMock.mockResolvedValueOnce(json(200, { ...QUESTION, answered: true, answerIndex: 0, correct: true, correctIndex: 0 }));
    await fetchQotd({ force: true });
    expect(reportProgress).not.toHaveBeenCalled();
  });

  it('an answer given outside the JS (iOS widget) counts once it is seen', async () => {
    fetchMock.mockResolvedValueOnce(json(200, QUESTION));
    await fetchQotd();
    fetchMock.mockResolvedValueOnce(json(200, { ...QUESTION, answered: true, answerIndex: 1, correct: true, correctIndex: 1 }));
    await fetchQotd({ force: true });
    expect(reportProgress).toHaveBeenCalledTimes(1);
    expect(reportProgress).toHaveBeenCalledWith({ type: 'qotd_answered' });
  });

  it('an answered question from the server restores the verdict (answered on another device)', async () => {
    fetchMock.mockResolvedValue(json(200, { ...QUESTION, answered: true, answerIndex: 1, correct: true, correctIndex: 1, explanation: 'e' }));
    const state = await fetchQotd({ force: true });
    expect(state!.result).toMatchObject({ correct: true, correctIndex: 1, answerIndex: 1, explanation: 'e' });
  });

  it('surfaces auth and network failures by kind, and clears on sign-out', async () => {
    delete store.auth_access_token;
    await expect(submitQotdAnswer('2026-12-18', 0)).rejects.toMatchObject({ kind: 'auth' });
    store.auth_access_token = 'tok';
    fetchMock.mockRejectedValue(Object.assign(new Error('aborted'), { name: 'AbortError' }));
    await expect(submitQotdAnswer('2026-12-18', 0)).rejects.toBeInstanceOf(QotdApiError);
    store[QOTD_STORAGE_KEY] = '{}';
    await clearQotdState();
    expect(store[QOTD_STORAGE_KEY]).toBeUndefined();
  });
});

describe('copy', () => {
  const base = { explanation: '', xpAwarded: 0 };
  it('builds the result lines', () => {
    expect(resultLine({ ...base, correct: true, correctIndex: 0, streakDays: 13 }, [])).toBe('Correct! Streak: 13 days');
    expect(resultLine({ ...base, correct: true, correctIndex: 0, streakDays: 1 }, [])).toBe('Correct! Streak: 1 day');
    expect(resultLine({ ...base, correct: false, correctIndex: 1, streakDays: 3 }, ['w', 'x', 'y', 'z'])).toBe('Not quite — it was B: x');
    expect(resultNotificationCopy({ ...base, correct: false, correctIndex: 3, streakDays: 3 }, ['w', 'x', 'y', 'z']).body).toBe(
      'It was D: z. Tap to see why.'
    );
  });
  it('parses typed answers', () => {
    expect(parseAnswerText('A')).toBe(0);
    expect(parseAnswerText('option c')).toBe(2);
    expect(parseAnswerText('4')).toBe(3);
    expect(parseAnswerText('Carbon', ['Oxygen', 'carbon', 'x', 'y'])).toBe(1);
    expect(parseAnswerText('banana', ['a', 'b', 'c', 'd'])).toBe(-1);
    expect(parseAnswerText('5')).toBe(-1);
    expect(parseAnswerText('')).toBe(-1);
  });
});
