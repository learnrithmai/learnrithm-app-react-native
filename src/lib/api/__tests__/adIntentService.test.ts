/**
 * Ad-intent service: what it sends, how long it waits, and what it remembers.
 * A failed or empty answer must NOT be remembered — it used to be, so one
 * slow response left a screen without an AI message for the whole session.
 */
const mockPost = jest.fn();
jest.mock('../client', () => ({ __esModule: true, default: { post: (...args: unknown[]) => mockPost(...args) } }));

import { adMessagesFingerprint, fetchAdIntent } from '../adIntentService';
import type { TpcMessage } from '@/components/chatAdHtml';

const turn = (content: string, role: 'user' | 'assistant' = 'user'): TpcMessage => ({ role, content });

describe('fetchAdIntent', () => {
  beforeEach(() => mockPost.mockReset());

  it('sends the real turns and waits up to 10s', async () => {
    mockPost.mockResolvedValue({ data: { message: 'Can you explain mitosis?' } });
    const messages = [turn('what is mitosis'), turn('Mitosis is how a cell divides.', 'assistant')];
    const result = await fetchAdIntent(messages, 'chat-a', 'user is chatting with the AI helper');
    expect(result).toEqual({ role: 'user', content: 'Can you explain mitosis?' });
    const [url, body, options] = mockPost.mock.calls[0];
    expect(url).toBe('/ads/intent');
    expect(body.messages).toEqual([
      { role: 'user', content: 'what is mitosis' },
      { role: 'assistant', content: 'Mitosis is how a cell divides.' },
    ]);
    expect(options.timeout).toBe(10000);
  });

  it('remembers a real answer for the same conversation state', async () => {
    mockPost.mockResolvedValue({ data: { message: 'Help me with fractions' } });
    const messages = [turn('fractions please')];
    await fetchAdIntent(messages, 'chat-b');
    await fetchAdIntent(messages, 'chat-b');
    expect(mockPost).toHaveBeenCalledTimes(1);
  });

  it('does not remember a failure: the next call asks again', async () => {
    const messages = [turn('algebra help')];
    mockPost.mockRejectedValueOnce(new Error('timeout of 10000ms exceeded'));
    expect(await fetchAdIntent(messages, 'chat-c')).toBeNull();
    mockPost.mockResolvedValueOnce({ data: { message: 'I am revising algebra' } });
    expect(await fetchAdIntent(messages, 'chat-c')).toEqual({ role: 'user', content: 'I am revising algebra' });
    expect(mockPost).toHaveBeenCalledTimes(2);
  });

  it('does not remember an empty answer either', async () => {
    const messages = [turn('geometry help')];
    mockPost.mockResolvedValueOnce({ data: { message: null } });
    expect(await fetchAdIntent(messages, 'chat-d')).toBeNull();
    mockPost.mockResolvedValueOnce({ data: { message: 'Show me how angles work' } });
    expect(await fetchAdIntent(messages, 'chat-d')).not.toBeNull();
  });

  it('keeps two conversations of the same length apart', async () => {
    mockPost
      .mockResolvedValueOnce({ data: { message: 'About photosynthesis' } })
      .mockResolvedValueOnce({ data: { message: 'About the French Revolution' } });
    const a = await fetchAdIntent([turn('explain photosynthesis')]);
    const b = await fetchAdIntent([turn('explain the French Revolution')]);
    expect(a?.content).toBe('About photosynthesis');
    expect(b?.content).toBe('About the French Revolution');
    expect(mockPost).toHaveBeenCalledTimes(2);
  });
});

describe('adMessagesFingerprint', () => {
  it('changes with content, not only with length', () => {
    const one = adMessagesFingerprint([turn('a'), turn('b', 'assistant')]);
    const two = adMessagesFingerprint([turn('a'), turn('c', 'assistant')]);
    expect(one).not.toBe(two);
    expect(adMessagesFingerprint([turn('a'), turn('b', 'assistant')])).toBe(one);
  });
});
