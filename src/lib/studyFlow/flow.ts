/**
 * Guided study session state machine: Goal → Learn → Practise → Prove → Next.
 *
 *   goal → planning → preview → learn → practise → prove → submitting → summary
 *
 * Pure (no React, storage or network) so the rules are testable:
 *  - the phases only move forward, and empty phases are skipped;
 *  - apps unlock at time-up OR as soon as the exit quiz is passed;
 *  - giving up ends the session with no XP.
 * The screen (src/app/study-lock.tsx) owns the side effects.
 */
import type { StudyGoal, StudyPlan, StudySummary, CompleteSessionBody } from './types';

export type FlowPhase = 'goal' | 'planning' | 'preview' | 'learn' | 'practise' | 'prove' | 'submitting' | 'summary';

export const RUNNING_PHASES: readonly FlowPhase[] = ['learn', 'practise', 'prove', 'submitting'];

export interface FlowState {
  phase: FlowPhase;
  minutes: number;
  goal: StudyGoal | null;
  plan: StudyPlan | null;
  /** Epoch ms the lock started. */
  startedAt: number | null;
  /** Epoch ms the timer ends. */
  endsAt: number | null;
  learnDone: boolean;
  /** Chosen option per practice question (null = not answered yet). */
  practiseAnswers: (number | null)[];
  practiseIndex: number;
  proveAnswers: (number | null)[];
  proveIndex: number;
  timeUp: boolean;
  gaveUp: boolean;
  summary: StudySummary | null;
  error: string | null;
}

export const initialFlowState: FlowState = {
  phase: 'goal',
  minutes: 25,
  goal: null,
  plan: null,
  startedAt: null,
  endsAt: null,
  learnDone: false,
  practiseAnswers: [],
  practiseIndex: 0,
  proveAnswers: [],
  proveIndex: 0,
  timeUp: false,
  gaveUp: false,
  summary: null,
  error: null,
};

export type FlowAction =
  | { type: 'SET_MINUTES'; minutes: number }
  | { type: 'SET_GOAL'; goal: StudyGoal }
  | { type: 'PLAN_REQUEST' }
  | { type: 'PLAN_READY'; plan: StudyPlan }
  | { type: 'PLAN_FAILED'; error: string }
  | { type: 'START'; startedAt: number; endsAt: number }
  | { type: 'LEARN_DONE' }
  | { type: 'PRACTISE_ANSWER'; index: number }
  | { type: 'PRACTISE_NEXT' }
  | { type: 'PROVE_ANSWER'; index: number }
  | { type: 'PROVE_NEXT' }
  | { type: 'TIME_UP' }
  | { type: 'GIVE_UP' }
  | { type: 'SUBMIT_FAILED'; error: string }
  | { type: 'SUMMARY_READY'; summary: StudySummary }
  | { type: 'RESTORE'; state: FlowState }
  | { type: 'RESET'; minutes?: number };

const isRunning = (phase: FlowPhase) => RUNNING_PHASES.includes(phase);

/** The phase after Learn / Practise, skipping one with no questions. */
function afterLearn(plan: StudyPlan): FlowPhase {
  if (plan.practise.questions.length > 0) return 'practise';
  return plan.prove.questions.length > 0 ? 'prove' : 'submitting';
}

function afterPractise(plan: StudyPlan): FlowPhase {
  return plan.prove.questions.length > 0 ? 'prove' : 'submitting';
}

export function flowReducer(state: FlowState, action: FlowAction): FlowState {
  switch (action.type) {
    case 'SET_MINUTES':
      return state.phase === 'goal' ? { ...state, minutes: action.minutes } : state;
    case 'SET_GOAL':
      return state.phase === 'goal' ? { ...state, goal: action.goal, error: null } : state;
    case 'PLAN_REQUEST':
      return state.phase === 'goal' && state.goal ? { ...state, phase: 'planning', error: null } : state;
    case 'PLAN_READY':
      if (state.phase !== 'planning') return state;
      return {
        ...state,
        phase: 'preview',
        plan: action.plan,
        practiseAnswers: action.plan.practise.questions.map(() => null),
        proveAnswers: action.plan.prove.questions.map(() => null),
        practiseIndex: 0,
        proveIndex: 0,
      };
    case 'PLAN_FAILED':
      return state.phase === 'planning' ? { ...state, phase: 'goal', error: action.error } : state;
    case 'START':
      if (state.phase !== 'preview' || !state.plan) return state;
      return { ...state, phase: 'learn', startedAt: action.startedAt, endsAt: action.endsAt, timeUp: false };
    case 'LEARN_DONE':
      if (state.phase !== 'learn' || !state.plan) return state;
      return { ...state, learnDone: true, phase: afterLearn(state.plan) };
    case 'PRACTISE_ANSWER': {
      if (state.phase !== 'practise' || state.practiseAnswers[state.practiseIndex] != null) return state;
      const practiseAnswers = [...state.practiseAnswers];
      practiseAnswers[state.practiseIndex] = action.index;
      return { ...state, practiseAnswers };
    }
    case 'PRACTISE_NEXT': {
      if (state.phase !== 'practise' || !state.plan) return state;
      if (state.practiseAnswers[state.practiseIndex] == null) return state;
      const last = state.practiseIndex >= state.plan.practise.questions.length - 1;
      return last ? { ...state, phase: afterPractise(state.plan) } : { ...state, practiseIndex: state.practiseIndex + 1 };
    }
    case 'PROVE_ANSWER': {
      if (state.phase !== 'prove') return state;
      const proveAnswers = [...state.proveAnswers];
      proveAnswers[state.proveIndex] = action.index;
      return { ...state, proveAnswers };
    }
    case 'PROVE_NEXT': {
      if (state.phase !== 'prove' || !state.plan) return state;
      if (state.proveAnswers[state.proveIndex] == null) return state;
      const last = state.proveIndex >= state.plan.prove.questions.length - 1;
      return last ? { ...state, phase: 'submitting', error: null } : { ...state, proveIndex: state.proveIndex + 1 };
    }
    case 'TIME_UP':
      return isRunning(state.phase) || state.phase === 'summary' ? { ...state, timeUp: true } : state;
    case 'GIVE_UP':
      return isRunning(state.phase) ? { ...state, gaveUp: true, phase: 'submitting', error: null } : state;
    case 'SUBMIT_FAILED':
      return state.phase === 'submitting' ? { ...state, error: action.error } : state;
    case 'SUMMARY_READY':
      return state.phase === 'submitting' ? { ...state, phase: 'summary', summary: action.summary, error: null } : state;
    case 'RESTORE':
      return action.state;
    case 'RESET':
      return { ...initialFlowState, minutes: action.minutes ?? state.minutes };
    default:
      return state;
  }
}

// ─── rules ───────────────────────────────────────────────────────────────────

/** Share of practice questions answered correctly (0-1); null when there were none. */
export function practiseScore(state: Pick<FlowState, 'plan' | 'practiseAnswers'>): number | null {
  const questions = state.plan?.practise.questions ?? [];
  if (questions.length === 0) return null;
  const right = questions.filter((q, i) => state.practiseAnswers[i] != null && state.practiseAnswers[i] === q.correctIndex).length;
  return right / questions.length;
}

/** Whole minutes spent in the session, never more than it was planned for. */
export function minutesFocused(state: Pick<FlowState, 'startedAt' | 'minutes'>, now: number = Date.now()): number {
  if (!state.startedAt) return 0;
  const spent = Math.floor(Math.max(0, now - state.startedAt) / 60_000);
  return Math.min(state.minutes, spent);
}

/**
 * The unlock rule: the blocked apps open again when the timer runs out, or as
 * soon as the exit quiz has been passed (the server grades it, so "passed"
 * comes from the summary). Giving up also lifts the lock.
 */
export function shouldUnlock(state: Pick<FlowState, 'timeUp' | 'gaveUp' | 'summary'>): boolean {
  return state.timeUp || state.gaveUp || Boolean(state.summary?.passed);
}

/** Has the exit quiz reached the pass mark? (client-side mirror of the server rule) */
export function isPass(correct: number, total: number, passMark = 0.6): boolean {
  return total > 0 && correct / total >= passMark;
}

/**
 * Minutes between now and finishing: what is left of the planned phases
 * (unanswered questions at about a minute each, plus the reading if it is not
 * done), never more than what is left on the clock and never less than 1.
 */
export function minutesToFinish(state: FlowState, now: number = Date.now()): number {
  const plan = state.plan;
  const onClock = state.endsAt ? Math.max(0, Math.ceil((state.endsAt - now) / 60_000)) : state.minutes;
  if (!plan) return Math.max(1, onClock);
  const practiseLeft = state.practiseAnswers.filter((a) => a == null).length;
  const proveLeft = state.proveAnswers.filter((a) => a == null).length;
  const work = (state.learnDone ? 0 : plan.learn.estimatedMinutes) + practiseLeft + proveLeft;
  const left = state.timeUp || onClock === 0 ? work : Math.min(work, onClock);
  return Math.max(1, left);
}

export function giveUpMessage(state: FlowState, now: number = Date.now()): string {
  const n = minutesToFinish(state, now);
  return `You're ${n} minute${n === 1 ? '' : 's'} from finishing. Giving up now ends the session and you lose its XP.`;
}

export function buildCompleteBody(state: FlowState, now: number = Date.now()): CompleteSessionBody {
  return {
    learnDone: state.learnDone,
    practiseScore: practiseScore(state),
    proveAnswers: state.proveAnswers,
    minutesFocused: minutesFocused(state, now),
    gaveUp: state.gaveUp,
  };
}

/** 0-based step for the Learn · Practise · Prove progress dots. */
export function stepIndex(phase: FlowPhase): number {
  if (phase === 'learn') return 0;
  if (phase === 'practise') return 1;
  return phase === 'prove' || phase === 'submitting' || phase === 'summary' ? 2 : -1;
}

/** A saved flow can be resumed only while its session is still in progress. */
export function isResumable(saved: unknown): saved is FlowState {
  const s = saved as FlowState | null;
  return Boolean(
    s &&
      typeof s === 'object' &&
      s.plan &&
      typeof s.plan.sessionId === 'string' &&
      RUNNING_PHASES.includes(s.phase) &&
      Array.isArray(s.practiseAnswers) &&
      Array.isArray(s.proveAnswers)
  );
}

export function shareMessage(summary: StudySummary): string {
  const score = summary.proveTotal > 0 ? ` and scored ${summary.proveCorrect}/${summary.proveTotal} on the exit quiz` : '';
  const streak = summary.streakDays > 1 ? ` ${summary.streakDays}-day streak.` : '';
  return `I just studied ${summary.title} for ${Math.max(1, summary.minutesFocused)} minute${Math.max(1, summary.minutesFocused) === 1 ? '' : 's'} on Learnrithm${score}.${streak} Study with me: https://app.learnrithm.com`;
}
