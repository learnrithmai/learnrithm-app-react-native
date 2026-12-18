import {
  distractionsReply,
  earlyUnlockLine,
  enforcementOf,
  failLockNote,
  focusedLine,
  focusedMinutesOf,
  lessonLabel,
  neededToPass,
  nextIsRepeat,
  passMarkLine,
  passPercent,
  passUnlockLine,
  plural,
  predictEnforcement,
  proveIntro,
  readinessLabel,
  readinessValue,
  sameGoal,
  setupIntro,
  timeUpNote,
} from '../copy';
import { monthGrid } from '../examMath';
import { shareMessage } from '../flow';

describe('study session copy', () => {
  it('pluralises counts', () => {
    expect(plural(1, 'minute')).toBe('1 minute');
    expect(plural(2, 'minute')).toBe('2 minutes');
    expect(plural(0, 'question')).toBe('0 questions');
    expect(focusedLine(1)).toBe('1 focused minute');
    expect(focusedLine(12)).toBe('12 focused minutes');
    expect(focusedLine(0)).toBe('Under a minute of focus');
    expect(lessonLabel(3, 'Osmosis')).toBe('Lesson 3: Osmosis');
    expect(lessonLabel(undefined, 'Osmosis')).toBe('Osmosis');
  });

  it('writes one minute in the share line', () => {
    const base: any = { title: 'Osmosis', proveTotal: 0, proveCorrect: 0, streakDays: 0 };
    expect(shareMessage({ ...base, minutesFocused: 1 })).toContain('for 1 minute on Learnrithm');
    expect(shareMessage({ ...base, minutesFocused: 0 })).toContain('for 1 minute on Learnrithm');
    expect(shareMessage({ ...base, minutesFocused: 5 })).toContain('for 5 minutes on Learnrithm');
  });

  it('knows what the lock really enforces', () => {
    expect(enforcementOf({ shielding: true, dnd: false })).toBe('apps');
    expect(enforcementOf({ shielding: false, dnd: true })).toBe('dnd');
    expect(enforcementOf({ shielding: false, dnd: false })).toBe('none');
    expect(enforcementOf(null)).toBe('none');
    expect(predictEnforcement({ appBlocking: true, hasSelection: true, androidFocus: false, useDnd: false })).toBe('apps');
    // iOS with no apps chosen (or no Screen Time permission): nothing is blocked.
    expect(predictEnforcement({ appBlocking: true, hasSelection: false, androidFocus: false, useDnd: false })).toBe('none');
    expect(predictEnforcement({ appBlocking: false, hasSelection: false, androidFocus: true, useDnd: true })).toBe('dnd');
    expect(predictEnforcement({ appBlocking: false, hasSelection: false, androidFocus: true, useDnd: false })).toBe('none');
    // Web: no module at all.
    expect(predictEnforcement({ appBlocking: false, hasSelection: false, androidFocus: false, useDnd: false })).toBe('none');
  });

  it('only says "apps unlock" when apps are blocked', () => {
    const lines = (kind: 'apps' | 'dnd' | 'none') => [
      earlyUnlockLine(kind, 0.6),
      proveIntro(kind, 0.6),
      setupIntro(kind),
      timeUpNote(kind),
      passUnlockLine(kind),
      failLockNote(kind, '4:12'),
    ];
    for (const line of lines('apps')) expect(line).toMatch(/apps/);
    for (const kind of ['dnd', 'none'] as const) for (const line of lines(kind)) expect(line).not.toMatch(/apps|unlock/i);
    expect(earlyUnlockLine('dnd', 0.6)).toBe('Score 60% or more and Do Not Disturb switches off early.');
    expect(earlyUnlockLine('none', 0.6)).toBe('Score 60% or more and your session finishes early.');
    expect(failLockNote('none', '4:12')).toBe('4:12 left on your timer. Pass the quiz to finish now.');
    expect(distractionsReply(true)).toMatch(/out of the way/);
    expect(distractionsReply(false)).not.toMatch(/out of the way/);
  });

  it('states the pass mark', () => {
    expect(passPercent(0.6)).toBe(60);
    expect(passPercent(60)).toBe(60);
    expect(passPercent(undefined)).toBe(60);
    expect(neededToPass(3, 0.6)).toBe(2);
    expect(neededToPass(5, 0.6)).toBe(3);
    expect(neededToPass(10, 0.6)).toBe(6);
    expect(neededToPass(1, 0.6)).toBe(1);
    expect(neededToPass(0, 0.6)).toBe(0);
    expect(passMarkLine(3, 0.6)).toBe('You need 2 of 3 (60%) to pass.');
  });

  it('prefers a server-measured focus time and never goes negative', () => {
    expect(focusedMinutesOf({ minutesFocused: 9 })).toBe(9);
    expect(focusedMinutesOf({ minutesFocused: 9, focusedMinutes: 4 } as any)).toBe(4);
    expect(focusedMinutesOf({ minutesFocused: 9, focusedMinutes: null } as any)).toBe(9);
    expect(focusedMinutesOf({ minutesFocused: -3 })).toBe(0);
    expect(focusedMinutesOf({} as any)).toBe(0);
  });

  it('treats a missing or zero readiness as not scored', () => {
    expect(readinessValue(null)).toBeNull();
    expect(readinessValue(undefined)).toBeNull();
    expect(readinessValue('x')).toBeNull();
    expect(readinessValue(52.4)).toBe(52);
    expect(readinessValue(140)).toBe(100);
    expect(readinessLabel(null)).toBe('Not scored yet');
    expect(readinessLabel(0)).toBe('Not scored yet');
    expect(readinessLabel(52)).toBe('52%');
  });

  it('compares goals, including a typed topic', () => {
    expect(sameGoal({ type: 'topic' }, { type: 'topic' })).toBe(true);
    expect(sameGoal({ type: 'topic' }, { type: 'topic', topic: 'Osmosis' })).toBe(false);
    expect(sameGoal({ type: 'topic', topic: ' osmosis ' }, { type: 'topic', topic: 'Osmosis' })).toBe(true);
    expect(sameGoal({ type: 'exam', examId: 'e1' }, { type: 'exam', examId: 'e2' })).toBe(false);
    expect(sameGoal(null, { type: 'topic' })).toBe(false);
  });

  it('does not offer the failed lesson as "the next one"', () => {
    const next = { title: 'Osmosis', minutes: 10, when: 'next' as const, goal: { type: 'course' as const, courseId: 'c1' } };
    expect(nextIsRepeat({ passed: false, title: 'Osmosis', nextSession: next })).toBe(true);
    expect(nextIsRepeat({ passed: false, title: ' osmosis', nextSession: next })).toBe(true);
    expect(nextIsRepeat({ passed: true, title: 'Osmosis', nextSession: next })).toBe(false);
    expect(nextIsRepeat({ passed: false, title: 'Diffusion', nextSession: next })).toBe(false);
    expect(nextIsRepeat({ passed: false, title: 'Osmosis', nextSession: null })).toBe(false);
  });
});

describe('exam calendar', () => {
  it('lays a month out in Monday-first weeks', () => {
    // January 2027 starts on a Friday.
    const jan = monthGrid(2027, 0);
    expect(jan[0]).toEqual([null, null, null, null, 1, 2, 3]);
    expect(jan.flat().filter((d) => d != null)).toHaveLength(31);
    expect(jan.every((w) => w.length === 7)).toBe(true);
    // February 2027 starts on a Monday and has 28 days: exactly four weeks.
    expect(monthGrid(2027, 1)).toHaveLength(4);
    expect(monthGrid(2028, 1).flat().filter((d) => d != null)).toHaveLength(29);
  });
});
