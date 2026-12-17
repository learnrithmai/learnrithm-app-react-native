import { questionAdMessages } from '@/lib/ads/screenConversations';

describe('questionAdMessages', () => {
  it('turns answered questions into real assistant/user/assistant turns', () => {
    const msgs = questionAdMessages([
      { question: 'What is an isotope?', options: ['Same Z, different A', 'An ion'], chosen: 'An ion', correct: false, feedback: 'The answer is Same Z, different A.' },
    ]);
    expect(msgs).toEqual([
      { role: 'assistant', content: 'What is an isotope?\nA. Same Z, different A\nB. An ion' },
      { role: 'user', content: 'An ion' },
      { role: 'assistant', content: 'Not quite. The answer is Same Z, different A.' },
    ]);
  });
  it('is empty before any answer and keeps only the last two', () => {
    expect(questionAdMessages([])).toEqual([]);
    const q = (n: number) => ({ question: `Q${n}`, chosen: `A${n}`, correct: true });
    const msgs = questionAdMessages([q(1), q(2), q(3)]);
    expect(msgs).toHaveLength(6);
    expect(msgs[0].content).toBe('Q2');
  });
});
