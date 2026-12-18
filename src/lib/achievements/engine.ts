/**
 * Pure achievement rules: no storage, no native, no React. Everything here
 * is deterministic given (state, event, now) so it is cheap to unit test.
 */
import { ACHIEVEMENTS, COMEBACK_GAP_DAYS } from './catalogue';
import type {
  AchievementDefinition,
  AchievementEvent,
  AchievementProgressView,
  AchievementStats,
  AchievementsState,
} from './types';

export const EMPTY_STATS: AchievementStats = {
  quizzesCreated: 0,
  quizzesCompleted: 0,
  perfectScores: 0,
  coursesCreated: 0,
  coursesCompleted: 0,
  currentStreak: 0,
  bestStreak: 0,
  examPrepStreak: 0,
  bestExamPrepStreak: 0,
  qotdStreak: 0,
  bestQotdStreak: 0,
  onTimeAssignments: 0,
  studyLockSessions: 0,
  comebacks: 0,
};

export function createInitialState(): AchievementsState {
  return {
    version: 1,
    stats: { ...EMPTY_STATS },
    unlocked: {},
    seeded: false,
    completedCourseIds: [],
    weeklyXp: 0,
    platformOptIn: false,
  };
}

/** Local calendar day, YYYY-MM-DD. */
export function dayKey(date: Date): string {
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${m}-${d}`;
}

/** Whole days from day key a to day key b (b - a). */
export function daysBetween(a: string, b: string): number {
  const parse = (k: string) => {
    const [y, m, d] = k.split('-').map(Number);
    return Date.UTC(y, m - 1, d);
  };
  return Math.round((parse(b) - parse(a)) / 86_400_000);
}

/** Monday-based week key (the Monday's day key), local time. */
export function weekKey(date: Date): string {
  const monday = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const offset = (monday.getDay() + 6) % 7;
  monday.setDate(monday.getDate() - offset);
  return dayKey(monday);
}

function bumpDailyRun(
  lastDay: string | undefined,
  run: number,
  today: string
): number {
  if (!lastDay) return 1;
  const gap = daysBetween(lastDay, today);
  if (gap <= 0) return Math.max(run, 1); // same day: counts once
  if (gap === 1) return run + 1;
  return 1;
}

/** A study action (as opposed to a passive sync) happened today. */
function touchActivity(state: AchievementsState, today: string): void {
  if (state.lastActiveDay && daysBetween(state.lastActiveDay, today) >= COMEBACK_GAP_DAYS) {
    state.stats.comebacks += 1;
  }
  state.lastActiveDay = today;
}

function touchExamPrep(state: AchievementsState, today: string): void {
  const s = state.stats;
  s.examPrepStreak = bumpDailyRun(state.lastExamPrepDay, s.examPrepStreak, today);
  s.bestExamPrepStreak = Math.max(s.bestExamPrepStreak, s.examPrepStreak);
  state.lastExamPrepDay = today;
}

/** Returns a new state with the event applied. Does not evaluate unlocks. */
export function applyEvent(
  prev: AchievementsState,
  event: AchievementEvent,
  now: Date = new Date()
): AchievementsState {
  const state: AchievementsState = {
    ...prev,
    stats: { ...prev.stats },
    unlocked: { ...prev.unlocked },
    completedCourseIds: [...prev.completedCourseIds],
  };
  const s = state.stats;
  const today = dayKey(now);

  switch (event.type) {
    case 'quiz_created':
      s.quizzesCreated += 1;
      touchActivity(state, today);
      break;
    case 'quiz_completed':
      s.quizzesCompleted += 1;
      if (event.total > 0 && event.score >= event.total) s.perfectScores += 1;
      if (event.examPrep) touchExamPrep(state, today);
      touchActivity(state, today);
      break;
    case 'course_created':
      s.coursesCreated += 1;
      touchActivity(state, today);
      break;
    case 'course_completed':
      if (event.courseId) {
        if (state.completedCourseIds.includes(event.courseId)) break;
        state.completedCourseIds.push(event.courseId);
      }
      s.coursesCompleted += 1;
      touchActivity(state, today);
      break;
    case 'assignment_submitted':
      if (event.onTime) s.onTimeAssignments += 1;
      touchActivity(state, today);
      break;
    case 'qotd_answered': {
      const sameDay = state.lastQotdDay === today;
      s.qotdStreak = bumpDailyRun(state.lastQotdDay, s.qotdStreak, today);
      s.bestQotdStreak = Math.max(s.bestQotdStreak, s.qotdStreak);
      state.lastQotdDay = today;
      if (!sameDay) touchActivity(state, today);
      break;
    }
    case 'study_lock_session_completed':
      s.studyLockSessions += 1;
      touchActivity(state, today);
      break;
    case 'progress_synced': {
      const current = Math.max(0, Math.floor(event.currentStreak || 0));
      s.currentStreak = current;
      s.bestStreak = Math.max(s.bestStreak, current, Math.floor(event.bestStreak || 0));
      if (typeof event.totalQuizzesCompleted === 'number') {
        s.quizzesCompleted = Math.max(s.quizzesCompleted, event.totalQuizzesCompleted);
      }
      if (typeof event.totalXp === 'number') {
        const wk = weekKey(now);
        if (state.weekKey !== wk || typeof state.weekStartXp !== 'number') {
          // First sync ever starts the week at zero; a new week starts from
          // wherever the previous sync left the total.
          state.weekKey = wk;
          state.weekStartXp = event.totalXp;
        }
        // XP can go down server-side (corrections); never report negative.
        if (event.totalXp < state.weekStartXp) state.weekStartXp = event.totalXp;
        state.weeklyXp = event.totalXp - state.weekStartXp;
      }
      break;
    }
  }
  return state;
}

export function progressFor(
  def: AchievementDefinition,
  state: AchievementsState
): AchievementProgressView {
  const unlockedAt = state.unlocked[def.id];
  const raw = Math.max(0, state.stats[def.stat] || 0);
  const current = unlockedAt ? def.target : Math.min(raw, def.target);
  return {
    ...def,
    current,
    fraction: def.target > 0 ? current / def.target : 0,
    unlocked: Boolean(unlockedAt),
    unlockedAt,
  };
}

/** Definitions that meet their rule but are not yet marked unlocked. */
export function findNewUnlocks(state: AchievementsState): AchievementDefinition[] {
  return ACHIEVEMENTS.filter(
    (def) => !state.unlocked[def.id] && (state.stats[def.stat] || 0) >= def.target
  );
}

export function listProgress(state: AchievementsState): AchievementProgressView[] {
  return ACHIEVEMENTS.map((def) => progressFor(def, state));
}

/**
 * The locked achievements closest to unlocking. Ties go to the smaller
 * remaining count, then catalogue order, so a brand-new student sees the
 * one-step achievements first.
 */
export function nextUp(state: AchievementsState, count = 3): AchievementProgressView[] {
  return listProgress(state)
    .map((view, index) => ({ view, index }))
    .filter(({ view }) => !view.unlocked)
    .sort(
      (a, b) =>
        b.view.fraction - a.view.fraction ||
        (a.view.target - a.view.current) - (b.view.target - b.view.current) ||
        a.index - b.index
    )
    .slice(0, count)
    .map(({ view }) => view);
}
