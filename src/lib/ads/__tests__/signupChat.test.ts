/**
 * Signup chat with Kito + the "complete pairs only" ad messages, and a guard
 * that no ad spot sends a generic placeholder line any more.
 */
const mockPost = jest.fn();
jest.mock('@/lib/api/client', () => ({ __esModule: true, default: { post: (...a: unknown[]) => mockPost(...a) } }));

import * as fs from 'fs';
import * as path from 'path';
import {
  KITO_FALLBACK_REPLY,
  PAIR_WAIT_MS,
  ageBand,
  getOnboardingTurns,
  onboardingAdMessages,
  pairedAdMessages,
  recordOnboardingAnswer,
  resetOnboardingChat,
  type KitoTurn,
} from '@/lib/ads/onboardingChat';

const flush = () => new Promise((r) => setTimeout(r, 0));

beforeEach(() => {
  resetOnboardingChat('signup');
  resetOnboardingChat('onboarding');
  mockPost.mockReset();
});

describe('signup chat', () => {
  it('records signup answers in their own flow, with Kito replies', async () => {
    mockPost.mockResolvedValue({ data: { reply: 'Great, we have lots for students.' } });
    recordOnboardingAnswer('Tell us who you are.', 'Student', { flow: 'signup' });
    await flush();
    expect(getOnboardingTurns('signup')).toHaveLength(1);
    expect(getOnboardingTurns('onboarding')).toHaveLength(0);
    expect(onboardingAdMessages(getOnboardingTurns('signup'))).toEqual([
      { role: 'assistant', content: 'Tell us who you are.' },
      { role: 'user', content: 'Student' },
      { role: 'assistant', content: 'Great, we have lots for students.' },
    ]);
  });

  it('never puts private fields (name, email, school) in ad messages or the backend', async () => {
    mockPost.mockResolvedValue({ data: { reply: 'ok' } });
    recordOnboardingAnswer("What's your name?", 'Ada Lovelace', { flow: 'signup', private: true });
    recordOnboardingAnswer('Your email?', 'ada@example.com', { flow: 'signup', private: true });
    recordOnboardingAnswer('Where are you based?', 'Kenya', { flow: 'signup' });
    await flush();
    const json = JSON.stringify(onboardingAdMessages(getOnboardingTurns('signup')));
    expect(json).not.toMatch(/Ada|example\.com/);
    expect(JSON.stringify(mockPost.mock.calls)).not.toMatch(/Ada|example\.com/);
    expect(json).toContain('Kenya');
  });

  it('turns an exact age into a band', () => {
    expect(ageBand('17')).toBe('16–18');
    expect(ageBand(10)).toBe('Under 13');
    expect(ageBand(40)).toBe('35–49');
    expect(ageBand('abc')).toBeNull();
  });
});

describe('pairedAdMessages (bid only with a complete pair)', () => {
  const t0 = 1_000_000;
  const turn = (over: Partial<KitoTurn> = {}): KitoTurn => ({ question: 'Which subject?', answer: 'Biology', at: t0, ...over });

  it('holds back an answer while Kito\'s reply is pending (< 3s)', () => {
    const sent = new Set<string>();
    const r = pairedAdMessages([turn()], t0 + 1000, sent);
    expect(r.messages).toEqual([]);
    expect(r.retryAt).toBe(t0 + PAIR_WAIT_MS);
  });

  it('a reply within 3s → one request with the full pair, never an answer-only one', () => {
    const sent = new Set<string>();
    const before = pairedAdMessages([turn()], t0 + 500, sent).messages;
    const after = pairedAdMessages([turn({ reply: 'Cells are fun.' })], t0 + 1500, sent).messages;
    expect(before).toEqual([]);
    expect(after).toEqual([
      { role: 'assistant', content: 'Which subject?' },
      { role: 'user', content: 'Biology' },
      { role: 'assistant', content: 'Cells are fun.' },
    ]);
  });

  it('no reply after 3s → question + answer; a late reply does not change the messages', () => {
    const sent = new Set<string>();
    const timedOut = pairedAdMessages([turn()], t0 + PAIR_WAIT_MS, sent).messages;
    expect(timedOut).toEqual([
      { role: 'assistant', content: 'Which subject?' },
      { role: 'user', content: 'Biology' },
    ]);
    const late = pairedAdMessages([turn({ reply: 'Late reply.' })], t0 + 9000, sent).messages;
    expect(late).toEqual(timedOut); // same content → no second request for this answer
    const next = pairedAdMessages([turn({ reply: 'Late reply.' }), turn({ question: 'Goal?', answer: 'Pass exams', at: t0 + 9000, reply: 'You got this.' })], t0 + 9500, sent).messages;
    expect(JSON.stringify(next)).not.toContain('Late reply.');
    expect(next[next.length - 1]).toEqual({ role: 'assistant', content: 'You got this.' });
  });

  it('an AI failure (fallback line) is a complete pair: question + answer', () => {
    const r = pairedAdMessages([turn({ reply: KITO_FALLBACK_REPLY })], t0 + 100, new Set());
    expect(r.messages).toHaveLength(2);
  });
});

describe('no generic placeholder message in any ad spot', () => {
  const root = path.resolve(__dirname, '../../../..');
  it.each(['src/components/AdDock.tsx', 'src/components/HolaAdSlot.tsx'])('%s', (file) => {
    const src = fs.readFileSync(path.join(root, file), 'utf8');
    expect(src).not.toMatch(/Learnrithm study app/);
    expect(src).not.toMatch(/AD_MESSAGES/);
  });
});
