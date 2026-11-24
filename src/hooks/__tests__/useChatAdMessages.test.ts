/**
 * Which turns the AI-helper screens hand to the ad bar.
 */
import { AD_TURNS, selectAdTurns, type ChatTurn } from '../useChatAdMessages';

const user = (content: string): ChatTurn => ({ sender: 'user', content });
const ai = (content: string): ChatTurn => ({ sender: 'ai', content });

describe('selectAdTurns', () => {
  it('is empty until the learner has said something', () => {
    expect(selectAdTurns([])).toEqual([]);
    expect(selectAdTurns([ai('Hi! What are we studying today?')])).toEqual([]);
    expect(selectAdTurns([user('   ')])).toEqual([]);
  });

  it('maps real turns and leaves out the reply still streaming after the last question', () => {
    expect(
      selectAdTurns([
        user('what is mitosis'),
        ai('Mitosis is how a cell divides.'),
        user('and meiosis?'),
        ai('Meiosis is'), // streaming
      ]),
    ).toEqual([
      { role: 'user', content: 'what is mitosis' },
      { role: 'assistant', content: 'Mitosis is how a cell divides.' },
      { role: 'user', content: 'and meiosis?' },
    ]);
  });

  it('keeps only the most recent turns and skips empty ones', () => {
    const many: ChatTurn[] = [];
    for (let i = 0; i < 10; i++) many.push(user(`q${i}`), ai(i === 3 ? '' : `a${i}`));
    const turns = selectAdTurns(many);
    expect(turns).toHaveLength(AD_TURNS);
    expect(turns[turns.length - 1]).toEqual({ role: 'user', content: 'q9' });
    expect(turns.every((t) => t.content !== '')).toBe(true);
  });
});
