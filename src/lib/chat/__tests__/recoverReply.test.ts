jest.mock('@/lib/api/chatService', () => ({ chatService: {} }));
import { isDroppedConnection, recoverReply } from '@/lib/chat/recoverReply';

describe('recoverReply', () => {
  it('treats network errors as a dropped connection', () => {
    expect(isDroppedConnection('Network Error')).toBe(true);
    expect(isDroppedConnection(new Error('timeout of 90000ms exceeded'))).toBe(true);
    expect(isDroppedConnection('Daily limit reached')).toBe(false);
  });
  it("returns the saved conversation once Kito's reply to our message is there", async () => {
    let calls = 0;
    const service: any = {
      getConversation: jest.fn(async () => {
        calls++;
        const msgs = [{ id: '1', role: 'user', content: 'Hello', timestamp: 't' }];
        if (calls >= 2) msgs.push({ id: '2', role: 'assistant', content: 'Hi! How can I help?', timestamp: 't' });
        return { messages: msgs };
      }),
    };
    const r = await recoverReply('c1', 'Hello', { service, pollMs: 1 });
    expect(r?.messages[1].content).toBe('Hi! How can I help?');
    expect(calls).toBe(2);
  });
  it('finds a brand-new chat via the newest conversation', async () => {
    const service: any = {
      getConversations: jest.fn(async () => [{ id: 'new', updatedAt: new Date().toISOString() }]),
      getConversation: jest.fn(async () => ({ messages: [{ id: '1', role: 'user', content: 'Hey' }, { id: '2', role: 'assistant', content: 'Hello!' }] })),
    };
    const r = await recoverReply('', 'Hey', { service, pollMs: 1 });
    expect(r?.conversationId).toBe('new');
  });
  it('gives up (null) if the reply never appears', async () => {
    const service: any = { getConversation: jest.fn(async () => ({ messages: [{ id: '1', role: 'user', content: 'x' }] })) };
    expect(await recoverReply('c1', 'x', { service, pollMs: 1, maxWaitMs: 20 })).toBeNull();
  });
});
