import React from 'react';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import KitoScreenChat from '@/components/mascot/KitoScreenChat';
import { dayKey, exchangeKey } from '@/lib/ads/screenExchange';

const post = jest.fn();
jest.mock('@/lib/api/client', () => ({ __esModule: true, default: { post: (...a: any[]) => post(...a) } }));
jest.mock('@/lib/haptics', () => ({ haptic: { select: jest.fn(), tap: jest.fn() } }));
jest.mock('@/components/mascot/MascotSays', () => {
  const { Text } = require('react-native');
  return ({ text }: { text: string }) => <Text testID="kito-question">{text}</Text>;
});

const store: Record<string, string> = {};
beforeEach(() => {
  post.mockReset();
  for (const k of Object.keys(store)) delete store[k];
  (AsyncStorage.getItem as jest.Mock).mockImplementation(async (k: string) => store[k] ?? null);
  (AsyncStorage.setItem as jest.Mock).mockImplementation(async (k: string, v: string) => {
    store[k] = v;
  });
});

const setup = (onMessages = jest.fn()) =>
  render(
    <KitoScreenChat
      kind="league"
      data={{ league: 'Gold', rank: 4, gap: '42 XP from Platinum' }}
      fallbackQuestion="Want to climb?"
      chips={['Yes, how do I climb?', 'Just checking']}
      onMessages={onMessages}
    />,
  );

describe('KitoScreenChat', () => {
  it('asks the AI question, then passes the pair to the ad only after the AI reply', async () => {
    let resolveReply: (v: any) => void = () => {};
    post.mockImplementation((path: string, body: any) => {
      if (path === '/onboarding-chat/opener') {
        expect(body).toEqual({ kind: 'league', data: { league: 'Gold', rank: 4, gap: '42 XP from Platinum' } });
        return Promise.resolve({ data: { question: "You're 42 XP from Platinum. Want a quick way there?" } });
      }
      return new Promise((r) => (resolveReply = r));
    });
    const onMessages = jest.fn();
    const ui = setup(onMessages);
    expect(await ui.findByText("You're 42 XP from Platinum. Want a quick way there?")).toBeTruthy();
    expect(onMessages).not.toHaveBeenCalled(); // nothing sent on the student's behalf

    fireEvent.press(ui.getAllByTestId('kito-screen-chip')[0]);
    expect(onMessages).not.toHaveBeenCalled(); // reply not there yet
    const replyCall = post.mock.calls.find((c) => c[0] === '/onboarding-chat/reply');
    expect(replyCall[1]).toMatchObject({ kind: 'league', turns: [{ answer: 'Yes, how do I climb?' }] });

    await act(async () => resolveReply({ data: { reply: 'One 10-minute quiz today closes most of that gap.' } }));
    expect(onMessages).toHaveBeenCalledWith([
      { role: 'user', content: 'Yes, how do I climb?' },
      { role: 'assistant', content: 'One 10-minute quiz today closes most of that gap.' },
    ]);
    expect(JSON.parse(store[exchangeKey('league')])).toMatchObject({ day: dayKey(), ai: true });
  });

  it('sends nothing to the ad when the AI reply fails', async () => {
    post.mockImplementation((path: string) =>
      path === '/onboarding-chat/opener' ? Promise.reject(new Error('x')) : Promise.resolve({ data: { reply: null } }),
    );
    const onMessages = jest.fn();
    const ui = setup(onMessages);
    expect(await ui.findByText('Want to climb?')).toBeTruthy(); // fixed question fallback
    fireEvent.changeText(ui.getByTestId('kito-screen-input'), 'help me climb');
    await act(async () => fireEvent.press(ui.getByTestId('kito-screen-send')));
    await waitFor(() => expect(ui.queryByText('•••')).toBeNull());
    expect(onMessages).not.toHaveBeenCalled();
    expect(store[exchangeKey('league')]).toBeUndefined();
  });

  it("shows today's answered exchange again and passes it to the ad without asking anew", async () => {
    store[exchangeKey('league')] = JSON.stringify({
      question: 'Q?',
      answer: 'Quiz me now',
      reply: 'Here is a quick plan.',
      ai: true,
      day: dayKey(),
    });
    const onMessages = jest.fn();
    const ui = setup(onMessages);
    expect(await ui.findByText('Here is a quick plan.')).toBeTruthy();
    expect(onMessages).toHaveBeenCalledWith([
      { role: 'user', content: 'Quiz me now' },
      { role: 'assistant', content: 'Here is a quick plan.' },
    ]);
    expect(post).not.toHaveBeenCalled();
  });
});
