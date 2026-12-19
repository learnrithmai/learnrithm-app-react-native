/**
 * Words for the guided study session that depend on what is really happening:
 * what the lock enforces on this device (blocked apps, Do Not Disturb, or just
 * a timer), whether the exit quiz was passed, and counts that need a plural.
 * Pure, so every sentence is testable and no screen claims "apps unlock" where
 * nothing was blocked.
 */
import type { StudyGoal, StudySummary } from './types';

/** "1 minute", "2 minutes". */
export function plural(n: number, word: string, many: string = `${word}s`): string {
  return `${n} ${n === 1 ? word : many}`;
}

/** What the lock actually does on this device for this session. */
export type Enforcement = 'apps' | 'dnd' | 'none';

export function enforcementOf(session: { shielding?: boolean; dnd?: boolean } | null | undefined): Enforcement {
  if (session?.shielding) return 'apps';
  if (session?.dnd) return 'dnd';
  return 'none';
}

/** Before the lock starts: what it will enforce, from what is set up. */
export function predictEnforcement(input: { appBlocking: boolean; hasSelection: boolean; androidFocus: boolean; useDnd: boolean }): Enforcement {
  if (input.appBlocking && input.hasSelection) return 'apps';
  if (input.androidFocus && input.useDnd) return 'dnd';
  return 'none';
}

export function passPercent(passMark: number | null | undefined): number {
  const mark = Number(passMark);
  if (!Number.isFinite(mark) || mark <= 0) return 60;
  return Math.round((mark > 1 ? mark / 100 : mark) * 100);
}

/** Right answers needed to pass a quiz of `total` questions. */
export function neededToPass(total: number, passMark: number | null | undefined): number {
  if (!(total > 0)) return 0;
  return Math.min(total, Math.max(1, Math.ceil((passPercent(passMark) / 100) * total - 1e-9)));
}

/** "You need 2 of 3 (60%) to pass." */
export function passMarkLine(total: number, passMark: number | null | undefined): string {
  return `You need ${neededToPass(total, passMark)} of ${total} (${passPercent(passMark)}%) to pass.`;
}

/** What passing early gets you. */
function earlyReward(kind: Enforcement): string {
  if (kind === 'apps') return 'your apps unlock early';
  if (kind === 'dnd') return 'Do Not Disturb switches off early';
  return 'your session finishes early';
}

/** Preview row under "Prove it". */
export function earlyUnlockLine(kind: Enforcement, passMark: number | null | undefined): string {
  return `Score ${passPercent(passMark)}% or more and ${earlyReward(kind)}.`;
}

/** First line of the exit quiz. */
export function proveIntro(kind: Enforcement, passMark: number | null | undefined): string {
  return `No hints here. Get ${passPercent(passMark)}% or more and ${earlyReward(kind)}.`;
}

export function setupIntro(kind: Enforcement): string {
  if (kind === 'apps') return 'Pick a goal. You will learn it, practise it and prove it before your apps unlock.';
  return 'Pick a goal. You will learn it, practise it and prove it before the timer ends.';
}

/** The timer ran out while the session is still open. */
export function timeUpNote(kind: Enforcement): string {
  const first = kind === 'apps' ? 'Your apps are unlocked.' : kind === 'dnd' ? 'Do Not Disturb is off again.' : 'The timer has ended.';
  return `${first} Finish the exit quiz to bank your XP.`;
}

/** Shown on the summary once the exit quiz is passed. */
export function passUnlockLine(kind: Enforcement): string {
  if (kind === 'apps') return 'Your apps are unlocked. You are free to go.';
  if (kind === 'dnd') return 'Do Not Disturb is off again. Session finished.';
  return 'Session finished. You are free to go.';
}

/** A failed exit quiz keeps the lock on until the timer ends. */
export function failLockNote(kind: Enforcement, countdown: string): string {
  if (kind === 'apps') return `Your apps stay blocked for ${countdown}. Pass the quiz to unlock them now.`;
  if (kind === 'dnd') return `Do Not Disturb stays on for ${countdown}. Pass the quiz to end it now.`;
  return `${countdown} left on your timer. Pass the quiz to finish now.`;
}

/** Give-up confirmation for a plain timer. */
export function giveUpPlainLine(kind: Enforcement): string {
  return kind === 'apps' ? 'Your apps unlock now and this session earns no XP.' : 'This session ends now and earns no XP.';
}

/** Onboarding: Kito's reply to "which apps distract you". */
export function distractionsReply(willBlock: boolean): string {
  return willBlock
    ? "Good to know. I'll keep those out of the way while you study."
    : "Good to know. I'll help you stay off those while you study.";
}

/**
 * Minutes of focus to show. The server may send its own measured value
 * (`focusedMinutes`); otherwise the client-reported one. Never negative.
 */
export function focusedMinutesOf(summary: Partial<StudySummary> & { focusedMinutes?: unknown }): number {
  const server = Number(summary.focusedMinutes);
  const client = Number(summary.minutesFocused);
  const n = Number.isFinite(server) && summary.focusedMinutes != null ? server : Number.isFinite(client) ? client : 0;
  return Math.max(0, Math.round(n));
}

/** "12 focused minutes", "1 focused minute", "Under a minute of focus". */
export function focusedLine(minutes: number): string {
  return minutes >= 1 ? `${minutes} focused ${minutes === 1 ? 'minute' : 'minutes'}` : 'Under a minute of focus';
}

/** A readiness score to show, or null when there is no data behind it yet. */
export function readinessValue(value: unknown): number | null {
  if (value == null || value === '') return null;
  const n = Number(value);
  if (!Number.isFinite(n)) return null;
  return Math.max(0, Math.min(100, Math.round(n)));
}

/** "52%" or "Not scored yet". */
export function readinessLabel(value: unknown): string {
  const n = readinessValue(value);
  return n == null || n === 0 ? 'Not scored yet' : `${n}%`;
}

const norm = (s: string | null | undefined) => (s ?? '').trim().toLowerCase();

export function sameGoal(a: StudyGoal | null | undefined, b: StudyGoal | null | undefined): boolean {
  if (!a || !b) return false;
  return a.type === b.type && (a.examId ?? '') === (b.examId ?? '') && (a.courseId ?? '') === (b.courseId ?? '') && norm(a.topic) === norm(b.topic);
}

/**
 * After a failed exit quiz the server's "next session" is usually the same
 * lesson again. That is a retry, not something new, so it must not be offered
 * as "Start the next one".
 */
export function nextIsRepeat(summary: Pick<StudySummary, 'passed' | 'title' | 'nextSession'>): boolean {
  const next = summary.nextSession;
  if (!next || summary.passed) return false;
  return norm(next.title) === norm(summary.title);
}

/** "Lesson 3: Osmosis" without a dangling number. */
export function lessonLabel(number: number | null | undefined, title: string): string {
  return number ? `Lesson ${number}: ${title}` : title;
}
