import { ACHIEVEMENTS, ACHIEVEMENTS_BY_ID } from '../catalogue';
import { applyEvent, createInitialState, findNewUnlocks, nextUp, progressFor, weekKey } from '../engine';
import type { AchievementEvent, AchievementsState } from '../types';

const day = (d: number, h = 12) => new Date(2026, 0, d, h);

function run(events: [AchievementEvent, Date][], start = createInitialState()): AchievementsState {
  return events.reduce((s, [e, at]) => applyEvent(s, e, at), start);
}

describe('achievement catalogue', () => {
  it('has unique ids and valid rules', () => {
    const ids = ACHIEVEMENTS.map((a) => a.id);
    expect(new Set(ids).size).toBe(ids.length);
    const stats = createInitialState().stats;
    ACHIEVEMENTS.forEach((a) => {
      expect(a.id).toMatch(/^[a-z0-9_]+$/);
      expect(a.target).toBeGreaterThan(0);
      expect(a.stat in stats).toBe(true);
      expect(a.points).toBeGreaterThanOrEqual(1);
      expect(a.points).toBeLessThanOrEqual(100);
      expect(a.title.length).toBeGreaterThan(0);
      expect(a.icon.length).toBeGreaterThan(0);
    });
  });

  it('stays within Game Center limits (100 achievements, 1000 points)', () => {
    expect(ACHIEVEMENTS.length).toBeLessThanOrEqual(100);
    expect(ACHIEVEMENTS.reduce((sum, a) => sum + a.points, 0)).toBeLessThanOrEqual(1000);
  });

  it('covers every behaviour the product asked for', () => {
    [
      'quiz_first', 'quiz_5', 'quiz_25', 'quiz_100', 'course_first', 'course_completed',
      'exam_prep_streak_3', 'streak_3', 'streak_7', 'streak_14', 'streak_30', 'streak_50',
      'streak_100', 'streak_365', 'perfect_score', 'comeback', 'assignment_on_time',
      'qotd_streak_7', 'study_lock_first',
    ].forEach((id) => expect(ACHIEVEMENTS_BY_ID[id]).toBeDefined());
  });
});

describe('applyEvent', () => {
  it('counts quizzes created and reports progress toward the next tier', () => {
    const s = run([
      [{ type: 'quiz_created' }, day(1)],
      [{ type: 'quiz_created' }, day(1)],
      [{ type: 'quiz_created' }, day(2)],
    ]);
    expect(s.stats.quizzesCreated).toBe(3);
    expect(findNewUnlocks(s).map((a) => a.id)).toEqual(['quiz_first']);
    const five = progressFor(ACHIEVEMENTS_BY_ID.quiz_5, s);
    expect(five.current).toBe(3);
    expect(five.fraction).toBeCloseTo(0.6);
    expect(five.unlocked).toBe(false);
  });

  it('awards a perfect score only for a full mark on a real quiz', () => {
    expect(run([[{ type: 'quiz_completed', score: 9, total: 10 }, day(1)]]).stats.perfectScores).toBe(0);
    expect(run([[{ type: 'quiz_completed', score: 0, total: 0 }, day(1)]]).stats.perfectScores).toBe(0);
    expect(run([[{ type: 'quiz_completed', score: 10, total: 10 }, day(1)]]).stats.perfectScores).toBe(1);
  });

  it('builds an exam-prep streak across consecutive days, once per day, and resets on a gap', () => {
    const exam: AchievementEvent = { type: 'quiz_completed', score: 5, total: 10, examPrep: true };
    let s = run([[exam, day(1)], [exam, day(1, 18)], [exam, day(2)], [exam, day(3)]]);
    expect(s.stats.examPrepStreak).toBe(3);
    expect(findNewUnlocks(s).map((a) => a.id)).toContain('exam_prep_streak_3');
    s = applyEvent(s, exam, day(6));
    expect(s.stats.examPrepStreak).toBe(1);
    expect(s.stats.bestExamPrepStreak).toBe(3);
  });

  it('does not count ordinary quizzes toward the exam-prep streak', () => {
    const s = run([[{ type: 'quiz_completed', score: 5, total: 10 }, day(1)]]);
    expect(s.stats.examPrepStreak).toBe(0);
  });

  it('tracks the question-of-the-day streak', () => {
    const events: [AchievementEvent, Date][] = [];
    for (let d = 1; d <= 7; d++) events.push([{ type: 'qotd_answered' }, day(d)]);
    const s = run(events);
    expect(s.stats.bestQotdStreak).toBe(7);
    expect(findNewUnlocks(s).map((a) => a.id)).toContain('qotd_streak_7');
  });

  it('detects a comeback after three or more days away, not after one', () => {
    let s = run([[{ type: 'quiz_created' }, day(1)], [{ type: 'quiz_created' }, day(2)]]);
    expect(s.stats.comebacks).toBe(0);
    s = applyEvent(s, { type: 'quiz_completed', score: 1, total: 2 }, day(5));
    expect(s.stats.comebacks).toBe(1);
  });

  it('counts only on-time assignments', () => {
    const s = run([
      [{ type: 'assignment_submitted', onTime: false }, day(1)],
      [{ type: 'assignment_submitted', onTime: true }, day(1)],
    ]);
    expect(s.stats.onTimeAssignments).toBe(1);
  });

  it('counts a completed course once per course id', () => {
    const s = run([
      [{ type: 'course_completed', courseId: 'c1' }, day(1)],
      [{ type: 'course_completed', courseId: 'c1' }, day(2)],
      [{ type: 'course_completed', courseId: 'c2' }, day(2)],
    ]);
    expect(s.stats.coursesCompleted).toBe(2);
  });

  it('keeps the best streak when the current one drops', () => {
    let s = applyEvent(createInitialState(), { type: 'progress_synced', currentStreak: 14, bestStreak: 14 }, day(1));
    s = applyEvent(s, { type: 'progress_synced', currentStreak: 1, bestStreak: 0 }, day(5));
    expect(s.stats.currentStreak).toBe(1);
    expect(s.stats.bestStreak).toBe(14);
    expect(findNewUnlocks(s).map((a) => a.id)).toEqual(['streak_3', 'streak_7', 'streak_14']);
  });

  it('measures weekly XP from the first sync of each week', () => {
    const monday = new Date(2026, 0, 5, 9);
    expect(weekKey(monday)).toBe('2026-01-05');
    expect(weekKey(new Date(2026, 0, 11, 23))).toBe('2026-01-05');
    let s = applyEvent(createInitialState(), { type: 'progress_synced', currentStreak: 0, totalXp: 1000 }, monday);
    expect(s.weeklyXp).toBe(0);
    s = applyEvent(s, { type: 'progress_synced', currentStreak: 0, totalXp: 1250 }, new Date(2026, 0, 8));
    expect(s.weeklyXp).toBe(250);
    s = applyEvent(s, { type: 'progress_synced', currentStreak: 0, totalXp: 1300 }, new Date(2026, 0, 12));
    expect(s.weeklyXp).toBe(0);
    s = applyEvent(s, { type: 'progress_synced', currentStreak: 0, totalXp: 1340 }, new Date(2026, 0, 13));
    expect(s.weeklyXp).toBe(40);
  });

  it('does not mutate the previous state', () => {
    const before = createInitialState();
    applyEvent(before, { type: 'quiz_created' }, day(1));
    expect(before.stats.quizzesCreated).toBe(0);
  });
});

describe('nextUp', () => {
  it('returns the three locked achievements closest to unlocking', () => {
    let s = run([
      [{ type: 'quiz_created' }, day(1)],
      [{ type: 'quiz_created' }, day(1)],
      [{ type: 'quiz_created' }, day(1)],
      [{ type: 'quiz_created' }, day(1)],
      [{ type: 'progress_synced', currentStreak: 2 }, day(1)],
    ]);
    findNewUnlocks(s).forEach((a) => (s.unlocked[a.id] = 'now'));
    const next = nextUp(s, 3);
    expect(next).toHaveLength(3);
    expect(next[0].id).toBe('quiz_5'); // 4/5
    expect(next[1].id).toBe('streak_3'); // 2/3
    expect(next.every((n) => !n.unlocked)).toBe(true);
    expect(next.map((n) => n.id)).not.toContain('quiz_first');
  });

  it('shows one-step achievements first to a brand-new student', () => {
    const next = nextUp(createInitialState(), 3);
    expect(next.every((n) => n.target === 1)).toBe(true);
    expect(next[0].id).toBe('quiz_first');
  });
});
