/**
 * The coin-shop Pro pass is granted on the server (isPro + subscriptionPlan
 * "xp_pass_24h" with an expiry). RevenueCat knows nothing about it, so while
 * a pass runs its "not entitled" must not switch Pro off. AuthContext asks
 * isServerPassActive() before it settles on a non-Pro answer.
 */
import { hasActiveServerPass } from './normalize';

let passUntil = 0;

export function noteServerProPass(endsAt: string | number | null | undefined): void {
  const t = typeof endsAt === 'number' ? endsAt : endsAt ? Date.parse(endsAt) : NaN;
  passUntil = Number.isFinite(t) ? t : 0;
}

/** Reads a /user/me (or stored user) payload: notes a running pass, clears a lapsed one. */
export function notePassFromUser(user: unknown): void {
  const u: any = user && typeof user === 'object' ? user : null;
  const inner = u?.data && typeof u.data === 'object' ? u.data : u?.user && typeof u.user === 'object' ? u.user : u;
  if (!inner) return;
  if (hasActiveServerPass(inner)) {
    const end = Date.parse(String(inner.subscriptionExpiresAt ?? inner.subscriptionEndDate ?? ''));
    passUntil = Number.isFinite(end) ? end : Date.now() + 60 * 60 * 1000;
  } else if (String(inner.subscriptionPlan ?? inner.plan ?? '') !== 'xp_pass_24h') {
    passUntil = 0;
  }
}

export function isServerPassActive(now: number = Date.now()): boolean {
  return passUntil > now;
}

/** Pro if any source says so, or a server pass is still running. */
export function resolvePro(candidate: boolean, now: number = Date.now()): boolean {
  return candidate || isServerPassActive(now);
}
