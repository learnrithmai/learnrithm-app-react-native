import * as fs from 'fs';
import * as path from 'path';

const store: Record<string, string> = {};
jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(async (k: string) => store[k] ?? null),
    setItem: jest.fn(async (k: string, v: string) => { store[k] = v; }),
    removeItem: jest.fn(async (k: string) => { delete store[k]; }),
  },
}));

const alert = jest.fn();
jest.mock('react-native', () => ({ Alert: { alert: (...a: unknown[]) => alert(...a) }, Platform: { OS: 'ios' } }));

const group: Record<string, string> = {};
let bridge = true;
jest.mock('@/lib/widgets/native', () => ({
  getIosExtensionStorage: () =>
    bridge
      ? class {
          get(key: string) { return group[key] ?? null; }
          remove(key: string) { delete group[key]; }
          set() {}
        }
      : null,
}));

const post = jest.fn();
const saveResult = jest.fn();
jest.mock('@/lib/api/client', () => ({
  __esModule: true,
  default: { post: (...a: unknown[]) => post(...a) },
  quizApi: { saveResult: (...a: unknown[]) => saveResult(...a) },
}));

import {
  PENDING_REMATCH_KEY,
  offerPendingRematch,
  APP_CLIP_HANDOFF_KEY,
  HANDOFF_MAX_AGE_MS,
  PENDING_REDEEM_KEY,
  REDEEM_ENDPOINT,
  __resetAppClipHandoffForTests,
  claimPendingRedeemCode,
  cleanRedeemCode,
  consumeAppClipHandoff,
  parseAppClipHandoff,
  peekPendingRedeemCode,
  readAppClipHandoff,
  redeemCodeFromRoute,
  runAppClipHandoff,
  stashRedeemCode,
} from '../handoff';
import { ONBOARDING_QUIZ_KEY } from '@/services/onboardingQuizCarryOver';
import { APP_GROUP } from '@/lib/widgets/constants';

const now = Date.now();
const answers = [
  { id: 'q1', question: 'Q1?', options: ['a', 'b'], correctAnswer: 1, userAnswer: 1, explanation: 'because' },
  { id: 2, question: 'Q2?', options: ['c', 'd', 'e'], correctAnswer: 0, userAnswer: 2, explanation: '' },
];
const payload = (over: Record<string, unknown> = {}) =>
  JSON.stringify({ v: 1, ts: now, quiz: { subject: 'Biology', answers }, ...over });

beforeEach(() => {
  Object.keys(store).forEach((k) => delete store[k]);
  Object.keys(group).forEach((k) => delete group[k]);
  bridge = true;
  post.mockReset();
  saveResult.mockReset().mockResolvedValue({ success: true });
  alert.mockReset();
  __resetAppClipHandoffForTests();
});

describe('parseAppClipHandoff', () => {
  it('accepts the clip payload', () => {
    expect(parseAppClipHandoff(payload(), now)).toEqual({
      ts: now,
      quiz: { subject: 'Biology', answers },
    });
  });

  it('never takes a redeem code from the clip', () => {
    const out = parseAppClipHandoff(payload({ redeemCode: 'UNILAG-2026' }), now);
    expect(out).toEqual({ ts: now, quiz: { subject: 'Biology', answers } });
    expect(parseAppClipHandoff(JSON.stringify({ v: 1, ts: now, redeemCode: 'UNILAG-2026' }), now)).toBeNull();
  });

  it('rejects junk, non-objects and stale payloads', () => {
    expect(parseAppClipHandoff(null)).toBeNull();
    expect(parseAppClipHandoff('')).toBeNull();
    expect(parseAppClipHandoff('{nope')).toBeNull();
    expect(parseAppClipHandoff('[1]')).toBeNull();
    expect(parseAppClipHandoff(payload({ ts: undefined }), now)).toBeNull();
    expect(parseAppClipHandoff(payload({ ts: now - HANDOFF_MAX_AGE_MS - 1 }), now)).toBeNull();
  });

  it('drops malformed answers but keeps the rest', () => {
    const out = parseAppClipHandoff(
      payload({
        quiz: {
          subject: '  ',
          answers: [
            answers[0],
            { id: 'x', question: 'Q?', options: ['a', 'b'], correctAnswer: 5, userAnswer: 0 },
            { id: 'y', question: 'Q?', options: ['a', 7], correctAnswer: 0, userAnswer: 0 },
            { id: 'z', question: '', options: ['a', 'b'], correctAnswer: 0, userAnswer: 0 },
            'nope',
          ],
        },
      }),
      now
    );
    expect(out).toEqual({ ts: now, quiz: { subject: 'General knowledge', answers: [answers[0]] } });
  });

  it('is null when nothing usable is left', () => {
    expect(parseAppClipHandoff(JSON.stringify({ ts: now, quiz: { answers: [] } }), now)).toBeNull();
  });
});

describe('codes', () => {
  it('cleans and validates', () => {
    expect(cleanRedeemCode(' ABC_12-x ')).toBe('ABC_12-x');
    expect(cleanRedeemCode('AB%2DC')).toBe('AB-C');
    expect(cleanRedeemCode('a b')).toBeNull();
    expect(cleanRedeemCode('x'.repeat(65))).toBeNull();
    expect(cleanRedeemCode(42)).toBeNull();
  });

  it('reads the code out of a redeem route only', () => {
    expect(redeemCodeFromRoute('/redeem/CODE1')).toBe('CODE1');
    expect(redeemCodeFromRoute('redeem/CODE1?x=1')).toBe('CODE1');
    expect(redeemCodeFromRoute('/assignments/CODE1')).toBeNull();
    expect(redeemCodeFromRoute('/redeem/')).toBeNull();
    expect(redeemCodeFromRoute(null)).toBeNull();
  });

  it('expires a stale pending code', async () => {
    await stashRedeemCode('CODE1', 'link');
    expect(await peekPendingRedeemCode()).toBe('CODE1');
    expect(await peekPendingRedeemCode(Date.now() + HANDOFF_MAX_AGE_MS + 1000)).toBeNull();
    expect(store[PENDING_REDEEM_KEY]).toBeUndefined();
    expect(await stashRedeemCode('no good', 'link')).toBe(false);
  });
});

describe('reading the App Group', () => {
  it('reads once and removes the key', () => {
    group[APP_CLIP_HANDOFF_KEY] = payload();
    expect(readAppClipHandoff(now)?.quiz?.subject).toBe('Biology');
    expect(group[APP_CLIP_HANDOFF_KEY]).toBeUndefined();
    expect(readAppClipHandoff(now)).toBeNull();
  });

  it('finds nothing without the native bridge', () => {
    bridge = false;
    group[APP_CLIP_HANDOFF_KEY] = payload();
    expect(readAppClipHandoff(now)).toBeNull();
  });

  it('moves the quiz into app storage exactly once, and no redeem code', async () => {
    group[APP_CLIP_HANDOFF_KEY] = payload({ redeemCode: 'UNILAG-2026' });
    expect(await consumeAppClipHandoff()).toEqual({ quiz: true });
    expect(store[PENDING_REDEEM_KEY]).toBeUndefined();
    expect(JSON.parse(store[ONBOARDING_QUIZ_KEY])).toEqual({ subject: 'Biology', answers });
    delete store[ONBOARDING_QUIZ_KEY];
    group[APP_CLIP_HANDOFF_KEY] = payload();
    expect(await consumeAppClipHandoff()).toEqual({ quiz: false });
    expect(store[ONBOARDING_QUIZ_KEY]).toBeUndefined();
  });

  it('keeps a quiz already answered in the app', async () => {
    store[ONBOARDING_QUIZ_KEY] = '{"subject":"Maths","answers":[]}';
    group[APP_CLIP_HANDOFF_KEY] = payload();
    expect(await consumeAppClipHandoff()).toEqual({ quiz: false });
    expect(store[ONBOARDING_QUIZ_KEY]).toContain('Maths');
  });
});

describe('redeeming', () => {
  it('does nothing without a pending code', async () => {
    expect(await claimPendingRedeemCode()).toEqual({ status: 'none' });
    expect(post).not.toHaveBeenCalled();
  });

  it('posts once for concurrent callers and clears on success', async () => {
    await stashRedeemCode('CODE1', 'link');
    post.mockResolvedValue({ data: { success: true, community: { name: 'UNILAG' } } });
    const [a, b] = await Promise.all([claimPendingRedeemCode(), claimPendingRedeemCode()]);
    expect(a).toEqual({ status: 'success', communityName: 'UNILAG' });
    expect(b).toEqual(a);
    expect(post).toHaveBeenCalledTimes(1);
    expect(post).toHaveBeenCalledWith(REDEEM_ENDPOINT, { code: 'CODE1' });
    expect(store[PENDING_REDEEM_KEY]).toBeUndefined();
  });

  it('drops the code on a definite refusal', async () => {
    await stashRedeemCode('CODE1', 'link');
    post.mockRejectedValue({ response: { status: 409, data: { code: 'ALREADY_REDEEMED' } } });
    expect(await claimPendingRedeemCode()).toMatchObject({ status: 'rejected', code: 'ALREADY_REDEEMED', title: 'Already redeemed' });
    expect(store[PENDING_REDEEM_KEY]).toBeUndefined();
  });

  it.each([[undefined], [500], [401], [429]])('keeps the code when the failure may pass (status %s)', async (status) => {
    await stashRedeemCode('CODE1', 'link');
    post.mockRejectedValue(status ? { response: { status, data: {} } } : new Error('Network Error'));
    expect(await claimPendingRedeemCode()).toEqual({ status: 'retry' });
    expect(store[PENDING_REDEEM_KEY]).toBeDefined();
  });
});

describe('runAppClipHandoff', () => {
  it('signed out: keeps the clip quiz and calls nothing', async () => {
    group[APP_CLIP_HANDOFF_KEY] = payload();
    expect(await runAppClipHandoff(false)).toEqual({ status: 'none' });
    expect(post).not.toHaveBeenCalled();
    expect(saveResult).not.toHaveBeenCalled();
    expect(store[PENDING_REDEEM_KEY]).toBeUndefined();
    expect(store[ONBOARDING_QUIZ_KEY]).toBeDefined();
  });

  it('signed in: saves the clip quiz and redeems nothing on its own', async () => {
    group[APP_CLIP_HANDOFF_KEY] = payload();
    expect(await runAppClipHandoff(true)).toEqual({ status: 'none' });
    await new Promise((r) => setTimeout(r, 0));
    expect(saveResult).toHaveBeenCalledTimes(1);
    expect(post).not.toHaveBeenCalled();
    expect(alert).not.toHaveBeenCalled();
  });

  it('signed in with a code from a redeem link: saves the clip quiz, redeems and tells the learner', async () => {
    group[APP_CLIP_HANDOFF_KEY] = payload();
    await stashRedeemCode('UNILAG-2026', 'link');
    post.mockResolvedValue({ data: { success: true, community: { name: 'UNILAG' } } });
    expect(await runAppClipHandoff(true)).toEqual({ status: 'success', communityName: 'UNILAG' });
    await new Promise((r) => setTimeout(r, 0));
    expect(saveResult).toHaveBeenCalledTimes(1);
    expect(saveResult.mock.calls[0][0]).toMatchObject({ topic: 'Biology', score: 1, totalQuestions: 2 });
    expect(alert).toHaveBeenCalledWith("You're on Pro", expect.stringContaining('UNILAG'));
  });

  it('sign-in after a signed-out launch redeems the kept code', async () => {
    await stashRedeemCode('UNILAG-2026', 'deferred-link');
    await runAppClipHandoff(false);
    post.mockResolvedValue({ data: { success: true } });
    expect(await runAppClipHandoff(true)).toEqual({ status: 'success', communityName: 'your community' });
  });
});

describe('native sources agree with the reader', () => {
  const root = path.resolve(__dirname, '../../../..');
  const read = (p: string) => fs.readFileSync(path.join(root, p), 'utf8');

  it('uses the same App Group and key in Swift', () => {
    const swift = read('targets/clip/ClipModel.swift');
    expect(swift).toContain(`let clipAppGroup = "${APP_GROUP}"`);
    expect(swift).toContain(`let clipHandoffKey = "${APP_CLIP_HANDOFF_KEY}"`);
  });

  it('the clip has no redeem invocation', () => {
    expect(read('targets/clip/ClipModel.swift')).not.toMatch(/redeemCode|cleanCode/);
    expect(read('targets/clip/index.swift')).not.toMatch(/redeem|community code/i);
  });

  it('declares the App Clip associated domain on app and clip', () => {
    const app = JSON.parse(read('app.json'));
    expect(app.ios.associatedDomains).toContain('appclips:app.learnrithm.com');
    expect(read('targets/clip/expo-target.config.js')).toContain('appclips:app.learnrithm.com');
  });
});

describe('live quiz and challenge hand-off', () => {
  const challenge = { kind: 'challenge', id: 'abc12345', nickname: 'Bo', opponentName: 'Ada', opponentScore: 8, score: 7, total: 10 };

  it('keeps a well-formed source and drops anything else', () => {
    expect(parseAppClipHandoff(payload({ source: challenge }), now)?.source).toEqual(challenge);
    expect(parseAppClipHandoff(payload({ source: { kind: 'live', id: 'ABC234', nickname: 'Bo', score: 3, total: 5 } }), now)?.source).toEqual({
      kind: 'live', id: 'ABC234', nickname: 'Bo', score: 3, total: 5,
    });
    expect(parseAppClipHandoff(payload({ source: { kind: 'redeem', id: 'UNILAG' } }), now)?.source).toBeUndefined();
    expect(parseAppClipHandoff(payload({ source: { kind: 'challenge', id: '../etc' } }), now)?.source).toBeUndefined();
    expect(parseAppClipHandoff(payload({ source: { kind: 'challenge', id: 'abc12345', score: -1, opponentName: 7 } }), now)?.source).toEqual({
      kind: 'challenge', id: 'abc12345',
    });
  });

  it('saves the challenge quiz after sign-in and offers the rematch once', async () => {
    group[APP_CLIP_HANDOFF_KEY] = JSON.stringify({ v: 1, ts: Date.now(), quiz: { subject: 'Photosynthesis', answers }, source: challenge });
    await runAppClipHandoff(false);
    expect(alert).not.toHaveBeenCalled();
    expect(JSON.parse(store[PENDING_REMATCH_KEY])).toMatchObject({ kind: 'challenge', id: 'abc12345' });

    await runAppClipHandoff(true);
    await new Promise((r) => setTimeout(r, 0));
    const rematch = alert.mock.calls.find((c) => c[0] === 'Rematch with Ada?')!;
    expect(rematch[1]).toContain('You got 7/10 and Ada got 8/10.');
    expect(rematch[2].map((b: { text: string }) => b.text)).toEqual(['Not now', 'Rematch']);
    expect(store[PENDING_REMATCH_KEY]).toBeUndefined();
    alert.mockClear();
    expect(await offerPendingRematch()).toBe(false);
    expect(alert).not.toHaveBeenCalled();
  });

  it('a live quiz hand-off saves the quiz without a rematch prompt', async () => {
    group[APP_CLIP_HANDOFF_KEY] = JSON.stringify({ v: 1, ts: Date.now(), quiz: { subject: 'Cells', answers }, source: { kind: 'live', id: 'ABC234' } });
    await runAppClipHandoff(true);
    await new Promise((r) => setTimeout(r, 0));
    expect(saveResult).toHaveBeenCalledTimes(1);
    expect(saveResult.mock.calls[0][0]).toMatchObject({ topic: 'Cells' });
    expect(store[PENDING_REMATCH_KEY]).toBeUndefined();
    expect(alert.mock.calls.some((c) => String(c[0]).startsWith('Rematch'))).toBe(false);
  });

  it('ignores a stale rematch', async () => {
    store[PENDING_REMATCH_KEY] = JSON.stringify({ ...challenge, ts: Date.now() - HANDOFF_MAX_AGE_MS - 1 });
    expect(await offerPendingRematch()).toBe(false);
    expect(alert).not.toHaveBeenCalled();
  });
});
