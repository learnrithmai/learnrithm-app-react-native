const share = jest.fn();
jest.mock('react-native', () => ({
  Share: { share: (...a: unknown[]) => share(...a), dismissedAction: 'dismissedAction', sharedAction: 'sharedAction' },
}));
const post = jest.fn();
const get = jest.fn();
jest.mock('@/lib/api/client', () => ({
  __esModule: true,
  default: { post: (...a: unknown[]) => post(...a), get: (...a: unknown[]) => get(...a) },
}));

import {
  challengeApi,
  challengeResultPayload,
  challengeShareMessage,
  cleanChallengeId,
  cleanLiveCode,
  liveJoinUrl,
  liveShareMessage,
  liveShareMessageFor,
  nicknameFor,
  setLiveGuestsAllowed,
  shareChallenge,
  shareLiveQuiz,
} from '../playLinks';

beforeEach(() => {
  share.mockReset().mockResolvedValue({ action: 'sharedAction' });
  post.mockReset();
  get.mockReset();
});

describe('links', () => {
  it('builds the plain shareable live link', () => {
    expect(liveJoinUrl('abc234')).toBe('https://app.learnrithm.com/live/ABC234');
    expect(liveShareMessage('abc234')).toContain('https://app.learnrithm.com/live/ABC234');
    expect(liveShareMessage('abc234')).toContain('Code: ABC234');
    expect(liveShareMessageFor('abc234', true)).toBe(liveShareMessage('abc234'));
    const accountsOnly = liveShareMessageFor('abc234', false);
    expect(accountsOnly).toContain('Sign in');
    expect(accountsOnly).toContain('https://app.learnrithm.com/live/ABC234');
    expect(accountsOnly).not.toContain('no app needed');
  });

  it('accepts only well-formed codes and ids from a link', () => {
    expect(cleanLiveCode(' abc234 ')).toBe('ABC234');
    expect(cleanLiveCode(['abc234'])).toBe('ABC234');
    expect(cleanLiveCode('../x')).toBeNull();
    expect(cleanLiveCode(undefined)).toBeNull();
    expect(cleanChallengeId('Ab_c-1234')).toBe('Ab_c-1234');
    expect(cleanChallengeId('a b')).toBeNull();
    expect(cleanChallengeId('x')).toBeNull();
  });

  it('words the challenge message with the real score', () => {
    expect(challengeShareMessage({ topic: 'Photosynthesis', score: 8, total: 10, url: 'https://app.learnrithm.com/challenge/abc12345' })).toBe(
      'I got 8/10 on my Photosynthesis quiz. Can you beat me? Same questions, no app needed:\nhttps://app.learnrithm.com/challenge/abc12345',
    );
    expect(challengeShareMessage({ topic: ' ', score: 1, total: 2, url: 'u' })).toContain('on my quiz.');
  });

  it('uses a first name as the nickname', () => {
    expect(nicknameFor({ name: 'Ada Lovelace' })).toBe('Ada');
    expect(nicknameFor({ name: '  ' })).toBe('A friend');
    expect(nicknameFor(null)).toBe('A friend');
  });
});

describe('shareChallenge', () => {
  const input = { quizResultId: 'r1', topic: 'Photosynthesis', score: 8, total: 10 };

  it('creates the challenge, then opens the share sheet with the link', async () => {
    post.mockResolvedValue({ data: { challengeId: 'abc12345', url: 'https://app.learnrithm.com/challenge/abc12345' } });
    expect(await shareChallenge(input)).toBe('shared');
    expect(post).toHaveBeenCalledWith('/quiz/challenges', { quizResultId: 'r1' });
    expect(share.mock.calls[0][0].message).toContain('https://app.learnrithm.com/challenge/abc12345');
    expect(share.mock.calls[0][0].message).toContain('I got 8/10');
  });

  it('falls back to the standard link when the backend sends only an id', async () => {
    post.mockResolvedValue({ data: { challengeId: 'abc12345' } });
    await shareChallenge(input);
    expect(share.mock.calls[0][0].message).toContain('https://app.learnrithm.com/challenge/abc12345');
  });

  it('reports a dismissed sheet and a failed request without throwing', async () => {
    post.mockResolvedValue({ data: { challengeId: 'abc12345' } });
    share.mockResolvedValue({ action: 'dismissedAction' });
    expect(await shareChallenge(input)).toBe('dismissed');
    post.mockRejectedValue(new Error('offline'));
    share.mockClear();
    expect(await shareChallenge(input)).toBe('failed');
    expect(share).not.toHaveBeenCalled();
  });

  it('shares the live quiz link', async () => {
    expect(await shareLiveQuiz('abc234')).toBe('shared');
    expect(share.mock.calls[0][0].message).toContain('/live/ABC234');
  });
});

describe('host guest setting', () => {
  it('posts the choice for that session and returns what was stored', async () => {
    post.mockResolvedValue({ data: { success: true, code: 'ABC234', allowGuests: false } });
    expect(await setLiveGuestsAllowed('abc234', false)).toBe(false);
    expect(post).toHaveBeenCalledWith('/quiz/session/ABC234/guests', { allowGuests: false });
    post.mockRejectedValue(new Error('offline'));
    await expect(setLiveGuestsAllowed('abc234', true)).rejects.toThrow('offline');
  });
});

describe('challenge play', () => {
  const info = {
    id: 'abc12345',
    title: 'Photosynthesis challenge',
    topic: 'Photosynthesis',
    challengerFirstName: 'Ada',
    challengerScore: 2,
    total: 2,
    questions: [
      { index: 0, question: 'Q1?', options: ['a', 'b'] },
      { index: 1, question: 'Q2?', options: ['c', 'd'] },
    ],
  };
  const attempt = {
    score: 1,
    total: 2,
    challengerScore: 2,
    challengerFirstName: 'Ada',
    rank: 2,
    players: 2,
    perQuestion: [
      { correct: true, correctIndex: 1, explanation: 'E1' },
      { correct: false, correctIndex: 0, explanation: 'E2' },
    ],
  };

  it('calls the public endpoints', async () => {
    get.mockResolvedValue({ data: info });
    post.mockResolvedValue({ data: attempt });
    expect(await challengeApi.get('abc12345')).toBe(info);
    expect(get).toHaveBeenCalledWith('/quiz/challenges/abc12345');
    expect(await challengeApi.attempt('abc12345', 'Bo', [1, 1])).toBe(attempt);
    expect(post).toHaveBeenCalledWith('/quiz/challenges/abc12345/attempt', { nickname: 'Bo', answers: [1, 1] });
  });

  it('builds the save-result rows with answers as text', () => {
    const payload = challengeResultPayload(info, [1, 1], attempt);
    expect(payload).toMatchObject({ topic: 'Photosynthesis', score: 1, totalQuestions: 2 });
    expect(payload.questions[0]).toMatchObject({ correctAnswer: 'b', userAnswer: 'b', isCorrect: true, explanation: 'E1' });
    expect(payload.questions[1]).toMatchObject({ correctAnswer: 'c', userAnswer: 'd', isCorrect: false });
  });
});
