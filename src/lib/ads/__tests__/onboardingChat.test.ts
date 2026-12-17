const mockPost = jest.fn();
jest.mock('@/lib/api/client', () => ({ __esModule: true, default: { post: (...a: unknown[]) => mockPost(...a) } }));

import {
  KITO_FALLBACK_REPLY,
  getOnboardingTurns,
  onboardingAdMessages,
  recordOnboardingAnswer,
  resetOnboardingChat,
} from '@/lib/ads/onboardingChat';

const flush = () => new Promise((r) => setTimeout(r, 0));

beforeEach(() => {
  resetOnboardingChat();
  mockPost.mockReset();
});

describe('onboarding chat with Kito', () => {
  it('records the answer and adds Kito\'s AI reply', async () => {
    mockPost.mockResolvedValue({ data: { reply: 'Biology is full of great stories.' } });
    recordOnboardingAnswer('Which subject?', 'Biology');
    expect(getOnboardingTurns()[0].reply).toBeUndefined();
    await flush();
    expect(getOnboardingTurns()[0].reply).toBe('Biology is full of great stories.');
    expect(mockPost).toHaveBeenCalledWith('/onboarding-chat/reply', { turns: [{ question: 'Which subject?', answer: 'Biology' }] }, expect.anything());
  });

  it('falls back to a fixed line when the backend fails', async () => {
    mockPost.mockRejectedValue(new Error('down'));
    recordOnboardingAnswer('Which subject?', 'Biology');
    await flush();
    expect(getOnboardingTurns()[0].reply).toBe(KITO_FALLBACK_REPLY);
  });

  it('never sends private answers to the backend or the ads', async () => {
    mockPost.mockResolvedValue({ data: { reply: 'ok' } });
    recordOnboardingAnswer('Your name?', 'Ada', { private: true, reply: 'Nice to meet you, Ada.' });
    await flush();
    expect(mockPost).not.toHaveBeenCalled();
    expect(onboardingAdMessages(getOnboardingTurns())).toEqual([]);
  });

  it('strips emails and phone numbers from answers', () => {
    mockPost.mockResolvedValue({ data: { reply: null } });
    recordOnboardingAnswer('Why?', 'pass my exam, call +234 803 555 1234 or a@b.com');
    expect(getOnboardingTurns()[0].answer).toBe('pass my exam, call or');
  });

  it('ad messages are only the real exchange, empty before any answer', async () => {
    expect(onboardingAdMessages(getOnboardingTurns())).toEqual([]);
    mockPost.mockResolvedValue({ data: { reply: 'Great pick.' } });
    recordOnboardingAnswer('Which subject?', 'Chemistry');
    await flush();
    expect(onboardingAdMessages(getOnboardingTurns())).toEqual([
      { role: 'assistant', content: 'Which subject?' },
      { role: 'user', content: 'Chemistry' },
      { role: 'assistant', content: 'Great pick.' },
    ]);
  });
});
