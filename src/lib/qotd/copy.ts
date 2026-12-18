import type { QotdAnswerResult } from './types';

export const LETTERS = ['A', 'B', 'C', 'D'] as const;

export function streakLine(days: number): string {
  return `Streak: ${days} ${days === 1 ? 'day' : 'days'}`;
}

function clip(text: string, max: number): string {
  const t = String(text ?? '').replace(/\s+/g, ' ').trim();
  return t.length <= max ? t : `${t.slice(0, max - 1).trimEnd()}…`;
}

/** One-line verdict used by the follow-up notification and the widgets. */
export function resultLine(result: QotdAnswerResult, options: string[]): string {
  if (result.correct) {
    return result.streakDays > 0 ? `Correct! ${streakLine(result.streakDays)}` : 'Correct!';
  }
  const letter = LETTERS[result.correctIndex] ?? '';
  const text = clip(options?.[result.correctIndex] ?? '', 80);
  return `Not quite — it was ${letter}${text ? `: ${text}` : ''}`;
}

export function resultNotificationCopy(
  result: QotdAnswerResult,
  options: string[]
): { title: string; body: string } {
  if (result.correct) {
    const xp = result.xpAwarded > 0 ? ` · +${result.xpAwarded} XP` : '';
    return {
      title: 'Correct!',
      body: `${result.streakDays > 0 ? streakLine(result.streakDays) : 'Nice work'}${xp}`,
    };
  }
  return { title: 'Not quite', body: `${resultLine(result, options).replace('Not quite — it', 'It')}. Tap to see why.` };
}

/**
 * Index for a typed answer (Android inline reply): "b", "B)", "2", or the
 * option text itself. -1 when it cannot be read.
 */
export function parseAnswerText(text: string | undefined | null, options: string[] = []): number {
  const raw = String(text ?? '').trim();
  if (!raw) return -1;
  const letter = raw.match(/^(?:option\s+)?([a-d])(?:[\s).:,]|$)/i);
  if (letter) return letter[1].toUpperCase().charCodeAt(0) - 65;
  if (/^[1-4]$/.test(raw)) return Number(raw) - 1;
  return options.findIndex((o) => String(o).trim().toLowerCase() === raw.toLowerCase());
}
