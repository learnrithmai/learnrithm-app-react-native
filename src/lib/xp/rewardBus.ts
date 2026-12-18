/**
 * One place every XP award goes through. The API interceptor (awardEvents.ts)
 * publishes each award it sees; the RewardSheet host in the root layout shows
 * them one at a time. Screens can also publish directly.
 */
import type { XpAward } from './types';

export interface RewardEvent {
  id: number;
  award: XpAward;
  /** Short context line, e.g. "Quiz complete". */
  title: string;
}

type Listener = (e: RewardEvent) => void;
const listeners = new Set<Listener>();
let seq = 0;
let muted = 0;
/** Same award body seen twice (retry, two interceptors) shows once. */
const recent: string[] = [];

function fingerprint(a: XpAward): string {
  return [a.xp, a.coins, a.level.after, a.coinBalance, a.league?.rank ?? '', a.breakdown.total].join('|');
}

export function publishReward(award: XpAward, title = 'Nice work'): boolean {
  if (muted > 0) return false;
  const fp = fingerprint(award);
  if (recent.includes(fp)) return false;
  recent.push(fp);
  if (recent.length > 10) recent.shift();
  const e = { id: ++seq, award, title };
  listeners.forEach((l) => {
    try {
      l(e);
    } catch {
      /* a listener must never break an API call */
    }
  });
  return true;
}

export function subscribeRewards(l: Listener): () => void {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

/** Suppress the sheet while a screen shows its own (e.g. onboarding). */
export function muteRewards(): () => void {
  muted += 1;
  let done = false;
  return () => {
    if (!done) {
      done = true;
      muted = Math.max(0, muted - 1);
    }
  };
}

export function __resetRewardBusForTests(): void {
  listeners.clear();
  recent.length = 0;
  muted = 0;
}
