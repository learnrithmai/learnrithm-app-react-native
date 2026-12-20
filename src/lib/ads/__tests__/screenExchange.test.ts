import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  cleanScreenData,
  dayKey,
  exchangeAdMessages,
  exchangeKey,
  loadTodayExchange,
  saveExchange,
  type ScreenExchange,
} from '@/lib/ads/screenExchange';

const store: Record<string, string> = {};
beforeEach(() => {
  for (const k of Object.keys(store)) delete store[k];
  (AsyncStorage.getItem as jest.Mock).mockImplementation(async (k: string) => store[k] ?? null);
  (AsyncStorage.setItem as jest.Mock).mockImplementation(async (k: string, v: string) => {
    store[k] = v;
  });
});

const ex = (over: Partial<ScreenExchange> = {}): ScreenExchange => ({
  question: 'You are 42 XP from Platinum. Want a quick way there?',
  answer: 'Yes, how do I climb?',
  reply: 'A 10-minute quiz today earns about that much XP.',
  ai: true,
  day: dayKey(),
  ...over,
});

describe('screen exchange', () => {
  it('passes [student turn, Kito reply] only after a real AI reply', () => {
    expect(exchangeAdMessages(ex())).toEqual([
      { role: 'user', content: 'Yes, how do I climb?' },
      { role: 'assistant', content: 'A 10-minute quiz today earns about that much XP.' },
    ]);
    expect(exchangeAdMessages(ex({ ai: false }))).toEqual([]);
    expect(exchangeAdMessages(ex({ reply: '' }))).toEqual([]);
    expect(exchangeAdMessages(null)).toEqual([]);
  });

  it('remembers the exchange per screen per day', async () => {
    const now = new Date(2026, 11, 20, 10).getTime();
    await saveExchange('league', ex({ day: dayKey(now) }));
    expect(await loadTodayExchange('league', now)).toMatchObject({ answer: 'Yes, how do I climb?' });
    expect(await loadTodayExchange('streak', now)).toBeNull();
    const tomorrow = new Date(2026, 11, 21, 9).getTime();
    expect(await loadTodayExchange('league', tomorrow)).toBeNull();
  });

  it('keeps separate memory per item when scoped', async () => {
    await saveExchange('assignment_result', ex(), 'a1');
    expect(await loadTodayExchange('assignment_result', Date.now(), 'a1')).not.toBeNull();
    expect(await loadTodayExchange('assignment_result', Date.now(), 'a2')).toBeNull();
    expect(exchangeKey('assignment_result', 'a1')).not.toBe(exchangeKey('assignment_result'));
  });

  it('survives unreadable storage', async () => {
    store[exchangeKey('exam')] = '{not json';
    expect(await loadTodayExchange('exam')).toBeNull();
  });

  it('drops empty values and caps the payload', () => {
    const big: Record<string, number> = {};
    for (let i = 0; i < 20; i++) big[`k${i}`] = i;
    expect(Object.keys(cleanScreenData(big))).toHaveLength(12);
    expect(cleanScreenData({ a: null, b: undefined, c: '', d: NaN, e: 0, f: false })).toEqual({ e: 0, f: false });
  });
});
