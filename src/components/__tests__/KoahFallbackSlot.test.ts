jest.mock('koah-react-native', () => ({
  KoahAdContext: {
    conversation: (p: object) => ({ kind: 'conversation', ...p }),
    article: (p: object) => ({ kind: 'article', ...p }),
  },
  KoahAxisSize: { range: (p: object) => ({ kind: 'range', ...p }) },
  KoahTextAdComponent: () => null,
  Koah: { init: () => ({}) },
  KoahProvider: ({ children }: { children: unknown }) => children,
  KoahBrowserModal: () => null,
}));
jest.mock('@/components/ChatAdBanner', () => ({}));

import { koahContextFor } from '../KoahFallbackSlot';
import { describeSetupChoices } from '@/lib/ads/setupContext';

describe('Koah fallback context', () => {
  it('uses the real chat turn as a conversation', () => {
    const ctx = koahContextFor([
      { role: 'user', content: 'How do I solve quadratic equations?' },
      { role: 'assistant', content: 'Use the quadratic formula.' },
    ]);
    expect(ctx).toEqual({ kind: 'conversation', question: 'How do I solve quadratic equations?', answer: 'Use the quadratic formula.' });
  });
  it('ignores generic placeholder turns and describes the screen as an article', () => {
    const ctx = koahContextFor([{ role: 'user', content: 'Learnrithm study app' }], 'user is picking course topics; subject: Biology');
    expect(ctx).toMatchObject({ kind: 'article', content: 'user is picking course topics; subject: Biology' });
  });
  it('returns nothing with no real context', () => {
    expect(koahContextFor([{ role: 'user', content: 'Learnrithm study app' }])).toBeNull();
  });
});

describe('setup screen description', () => {
  it('adds the student\'s real choices and never the school name', () => {
    const text = describeSetupChoices('user is setting up a new course', {
      courseSubject: 'Biology', focusAreas: ['Cells', 'Genetics'], educationLevel: 'High school',
      difficultyLevel: 'Easy', country: { name: 'Nigeria', code: 'NG', flag: '' }, curriculum: 'WAEC',
    });
    expect(text).toBe('user is setting up a new course; subject: Biology; focus: Cells, Genetics; level: High school; difficulty: Easy; country: Nigeria; curriculum: WAEC');
  });
  it('falls back to the plain hint when nothing is chosen yet', () => {
    expect(describeSetupChoices('user is signing in', { courseSubject: null, focusAreas: [], educationLevel: null, difficultyLevel: null, country: null, curriculum: null })).toBe('user is signing in');
  });
});
