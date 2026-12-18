/**
 * Pure XP-economy helpers: normalise server payloads, pull an award out of any
 * response, turn it into the lines the reward sheet shows, and format the
 * countdowns. No React, no network — everything here is unit tested.
 */
import type {
  Economy,
  LeagueSummary,
  LeagueView,
  LevelUnlock,
  Shop,
  ShopItem,
  XpAward,
} from './types';

const num = (v: unknown, d = 0): number => {
  const n = typeof v === 'number' ? v : typeof v === 'string' ? Number(v) : NaN;
  return Number.isFinite(n) ? n : d;
};
const obj = (v: unknown): Record<string, any> | null =>
  v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, any>) : null;
const str = (v: unknown): string | null => (typeof v === 'string' && v ? v : null);

// ─── levels ─────────────────────────────────────────────────────────────────

export interface LevelProgressInput {
  currentXp: number;
  nextLevelThreshold: number;
  levelStartXp?: number;
  xpIntoLevel?: number;
  xpToNextLevel?: number;
}

/**
 * Where the user stands inside their level, from the server's numbers only.
 * An old server without levelStartXp: the bar fills against the threshold
 * (no invented per-level curve).
 */
export function levelProgress(p: LevelProgressInput): { xpToNextLevel: number; levelProgressPct: number } {
  const xp = Math.max(0, num(p.currentXp));
  const next = num(p.nextLevelThreshold);
  const xpToNextLevel = p.xpToNextLevel != null ? Math.max(0, num(p.xpToNextLevel)) : Math.max(0, next - xp);
  const start = p.levelStartXp != null ? num(p.levelStartXp) : 0;
  const span = next - start;
  if (!(span > 0)) return { xpToNextLevel, levelProgressPct: 0 };
  const into = p.xpIntoLevel != null ? num(p.xpIntoLevel) : xp - start;
  return { xpToNextLevel, levelProgressPct: Math.min(100, Math.max(0, (into / span) * 100)) };
}

// ─── economy (GET /user/progress → economy) ─────────────────────────────────

function normalizeUnlock(u: unknown): LevelUnlock | null {
  const o = obj(u);
  if (!o || !str(o.name)) return null;
  return { level: num(o.level), key: String(o.key ?? ''), name: String(o.name), kind: o.kind === 'feature' ? 'feature' : 'cosmetic' };
}

export function normalizeLeagueSummary(raw: unknown): LeagueSummary | null {
  const l = obj(raw);
  if (!l) return null;
  return {
    weekKey: String(l.weekKey ?? ''),
    joined: !!l.joined,
    tier: num(l.tier),
    tierName: str(l.tierName) ?? 'Bronze',
    rank: l.rank != null ? num(l.rank) : null,
    size: l.size != null ? num(l.size) : null,
    weekXp: num(l.weekXp),
    zone: l.zone === 'promotion' || l.zone === 'safe' || l.zone === 'relegation' ? l.zone : null,
    secondsLeft: num(l.secondsLeft),
  };
}

function countdown(raw: unknown): { endsAt: string; secondsLeft: number } | null {
  const o = obj(raw);
  if (!o || !str(o.endsAt)) return null;
  return { endsAt: String(o.endsAt), secondsLeft: num(o.secondsLeft) };
}

/** null when the server predates the economy (no `economy` object). */
export function normalizeEconomy(raw: unknown): Economy | null {
  const e = obj(raw);
  if (!e) return null;
  const unlocks = obj(e.unlocks) ?? {};
  const dx = obj(e.doubleXpToday) ?? {};
  const daily = obj(e.dailyXp) ?? {};
  return {
    level: num(e.level, 1),
    levelProgressPct: num(e.levelProgressPct),
    coins: num(e.coins),
    streakBonusPct: num(e.streakBonusPct),
    doubleXpToday: { available: !!dx.available, usedAt: str(dx.usedAt) },
    dailyXp: { earned: num(daily.earned), fullValueUntil: num(daily.fullValueUntil, 600), halfValueUntil: num(daily.halfValueUntil, 1200) },
    activePowerUps: (Array.isArray(e.activePowerUps) ? e.activePowerUps : [])
      .map((p: any) => ({ id: String(p?.id ?? ''), multiplier: num(p?.multiplier, 2), endsAt: String(p?.endsAt ?? ''), secondsLeft: num(p?.secondsLeft) }))
      .filter((p: { secondsLeft: number; endsAt: string }) => p.endsAt && p.secondsLeft > 0),
    proPass: countdown(e.proPass),
    weeklyXp: num(e.weeklyXp),
    league: normalizeLeagueSummary(e.league),
    unlocks: {
      unlocked: (Array.isArray(unlocks.unlocked) ? unlocks.unlocked : []).map(normalizeUnlock).filter(Boolean) as LevelUnlock[],
      next: normalizeUnlock(unlocks.next),
      all: (Array.isArray(unlocks.all) ? unlocks.all : []).map(normalizeUnlock).filter(Boolean) as LevelUnlock[],
    },
  };
}

// ─── awards ─────────────────────────────────────────────────────────────────

function normalizeAward(raw: unknown): XpAward | null {
  const a = obj(raw);
  if (!a) return null;
  if (a.awarded === false || a.skipped === true) return null;
  const xp = num(a.xp);
  const coins = num(a.coins);
  if (xp <= 0 && coins <= 0) return null;
  const b = obj(a.breakdown) ?? {};
  const lv = obj(a.level) ?? {};
  const lg = obj(a.league);
  return {
    xp,
    coins,
    breakdown: {
      base: num(b.base),
      streakBonusPct: num(b.streakBonusPct),
      firstSessionMultiplier: num(b.firstSessionMultiplier, 1),
      doubleXpMultiplier: num(b.doubleXpMultiplier, 1),
      comboBonus: num(b.comboBonus),
      softCapReduction: num(b.softCapReduction),
      lucky: num(b.lucky),
      total: num(b.total, xp),
    },
    coinsBreakdown: obj(a.coinsBreakdown) as XpAward['coinsBreakdown'],
    level: {
      before: num(lv.before, 1),
      after: num(lv.after, num(lv.before, 1)),
      leveledUp: !!lv.leveledUp,
      totalXp: lv.totalXp != null ? num(lv.totalXp) : undefined,
      levelStartXp: lv.levelStartXp != null ? num(lv.levelStartXp) : undefined,
      nextLevelThreshold: lv.nextLevelThreshold != null ? num(lv.nextLevelThreshold) : undefined,
    },
    unlocks: (Array.isArray(a.unlocks) ? a.unlocks : []).map(normalizeUnlock).filter(Boolean) as LevelUnlock[],
    coinBalance: a.coinBalance != null ? num(a.coinBalance) : null,
    league: lg && lg.rank != null ? { rank: num(lg.rank), rankBefore: lg.rankBefore != null ? num(lg.rankBefore) : null, size: lg.size != null ? num(lg.size) : undefined, weekXp: lg.weekXp != null ? num(lg.weekXp) : undefined } : null,
  };
}

/**
 * Finds the award in any award-bearing response: `award` (topic, course,
 * assignment, live quiz, certificate, daily task), `reward.award` (quiz
 * save-result), `summary.award` (study session), each possibly under `data`.
 */
export function extractAward(body: unknown): XpAward | null {
  const root = obj(body);
  if (!root) return null;
  const layers = [root, obj(root.data)].filter(Boolean) as Record<string, any>[];
  for (const l of layers) {
    const found =
      normalizeAward(l.award) ??
      normalizeAward(obj(l.reward)?.award) ??
      normalizeAward(obj(l.summary)?.award) ??
      normalizeAward(obj(l.result)?.award);
    if (found) return found;
  }
  return null;
}

export function ordinal(n: number): string {
  const v = Math.abs(Math.round(n));
  const t = v % 100;
  if (t >= 11 && t <= 13) return `${v}th`;
  return `${v}${['th', 'st', 'nd', 'rd'][v % 10] ?? 'th'}`;
}

const trimMult = (m: number) => `×${Number.isInteger(m) ? m : m.toFixed(1)}`;

export interface BreakdownLine {
  key: string;
  label: string;
  value: string;
}

/** Only the lines that actually changed this award, in the order they apply. */
export function breakdownLines(award: XpAward, streakDays?: number): BreakdownLine[] {
  const b = award.breakdown;
  const lines: BreakdownLine[] = [];
  if (b.base > 0) lines.push({ key: 'base', label: 'Earned', value: `${b.base} XP` });
  if (b.comboBonus > 0) lines.push({ key: 'combo', label: 'Combo', value: `+${b.comboBonus}` });
  if (b.firstSessionMultiplier > 1) lines.push({ key: 'first', label: 'First session today', value: trimMult(b.firstSessionMultiplier) });
  if (b.streakBonusPct > 0) {
    const label = streakDays && streakDays > 0 ? `${streakDays}-day streak` : 'Streak bonus';
    lines.push({ key: 'streak', label, value: `+${Math.round(b.streakBonusPct)}%` });
  }
  if (b.doubleXpMultiplier > 1) lines.push({ key: 'double', label: 'Double XP', value: trimMult(b.doubleXpMultiplier) });
  if (b.lucky > 0) lines.push({ key: 'lucky', label: 'Lucky bonus', value: `+${b.lucky}` });
  if (b.softCapReduction > 0) lines.push({ key: 'cap', label: 'Daily limit reached, later XP pays less', value: `−${b.softCapReduction}` });
  return lines;
}

/** "You moved up to 3rd" / "You're 1st in your league" / null when nothing to say. */
export function rankChangeText(league: XpAward['league']): string | null {
  if (!league || !(league.rank > 0)) return null;
  const { rank, rankBefore } = league;
  if (rankBefore == null) return `You joined this week's league in ${ordinal(rank)}`;
  if (rank < rankBefore) return `You moved up to ${ordinal(rank)}`;
  return null;
}

// ─── time ───────────────────────────────────────────────────────────────────

/** 2d 4h · 3h 12m · 14:05 · 0:42 */
export function formatCountdown(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}:${String(sec).padStart(2, '0')}`;
}

/** Seconds left until an ISO instant (never negative). */
export function secondsUntil(iso: string | null | undefined, now: number = Date.now()): number {
  const t = iso ? Date.parse(iso) : NaN;
  return Number.isFinite(t) ? Math.max(0, Math.floor((t - now) / 1000)) : 0;
}

/** The week's closing instant in the viewer's own clock, e.g. "Sun 7:00 PM". */
export function localEndLabel(iso: string | null | undefined): string {
  const t = iso ? new Date(iso) : null;
  if (!t || isNaN(t.getTime())) return '';
  const day = t.toLocaleDateString(undefined, { weekday: 'short' });
  const time = t.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  return `${day} ${time}`;
}

// ─── shop ───────────────────────────────────────────────────────────────────

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export function shopReasonText(item: Pick<ShopItem, 'unavailableReason' | 'coinsShort' | 'limit' | 'state'>): string | null {
  switch (item.unavailableReason) {
    case 'INSUFFICIENT_COINS':
      return `${plural(item.coinsShort, 'more coin')} needed`;
    case 'WEEKLY_LIMIT':
      return item.limit?.per === 'rolling_7_days' ? 'One pass every 7 days' : 'Weekly limit reached';
    case 'ALREADY_PRO':
      return 'You already have Pro';
    case 'PASS_ACTIVE':
      return 'Your Pro pass is running';
    case 'FREEZE_CAP':
      return `You hold the most freezes (${item.state?.cap ?? 2})`;
    case 'NOTHING_TO_RESTORE':
      return 'No broken streak to bring back';
    case 'PURCHASE_IN_PROGRESS':
      return 'Finishing your last purchase';
    default:
      return null;
  }
}

export function shopErrorText(code: string | undefined, fallback?: string): string {
  const t = shopReasonText({ unavailableReason: code as any, coinsShort: 0, limit: null, state: {} });
  if (code === 'INSUFFICIENT_COINS') return 'Not enough coins yet';
  return t ?? fallback ?? "Couldn't complete the purchase. Try again.";
}

export function limitText(limit: ShopItem['limit']): string | null {
  if (!limit) return null;
  if (limit.per === 'rolling_7_days') return limit.remaining > 0 ? '1 per week' : null;
  return `${limit.remaining} of ${limit.max} left this week`;
}

export function normalizeShop(raw: unknown): Shop {
  const root = obj(raw) ?? {};
  const d = obj(root.data) ?? root;
  return {
    coins: num(d.coins),
    isPro: !!d.isPro,
    proPass: countdown(d.proPass),
    doubleXp: countdown(d.doubleXp),
    items: (Array.isArray(d.items) ? d.items : []).map((i: any) => ({
      id: String(i?.id ?? ''),
      name: String(i?.name ?? ''),
      description: String(i?.description ?? ''),
      price: num(i?.price),
      canAfford: !!i?.canAfford,
      available: !!i?.available,
      unavailableReason: i?.unavailableReason ?? null,
      coinsShort: num(i?.coinsShort),
      limit: obj(i?.limit) as ShopItem['limit'],
      state: obj(i?.state) ?? {},
    })),
  };
}

/** Pro-pass row is shown only to users who are not Pro (or whose Pro is the pass itself). */
export function visibleShopItems(shop: Shop): ShopItem[] {
  return shop.items.filter((i) => !(i.id === 'pro_pass_24h' && shop.isPro && !shop.proPass));
}

/** A fresh key per tap; reuse it on retry. Matches the server's [A-Za-z0-9_.:-]{8,128}. */
export function newIdempotencyKey(itemId: string, rand: () => number = Math.random, now: number = Date.now()): string {
  const r = Array.from({ length: 4 }, () => Math.floor(rand() * 0x10000).toString(16).padStart(4, '0')).join('');
  return `${itemId}.${now.toString(36)}.${r}`.slice(0, 128);
}

// ─── league ─────────────────────────────────────────────────────────────────

export function normalizeLeague(raw: unknown): LeagueView {
  const root = obj(raw) ?? {};
  const d = obj(root.data) ?? root;
  const week = obj(d.week) ?? {};
  const tier = obj(d.tier) ?? {};
  const cohort = obj(d.cohort);
  const me = obj(d.me);
  const last = obj(d.lastWeek);
  const la = obj(d.liveActivity);
  return {
    week: { endsAt: String(week.endsAt ?? ''), secondsLeft: num(week.secondsLeft) },
    joined: !!d.joined && !!cohort,
    tier: { index: num(tier.index), name: str(tier.name) ?? 'Bronze', next: str(tier.next), previous: str(tier.previous) },
    cohort: cohort
      ? {
          size: num(cohort.size),
          promoteCount: num(cohort.promoteCount),
          relegateCount: num(cohort.relegateCount),
          standings: (Array.isArray(cohort.standings) ? cohort.standings : []).map((s: any) => ({
            rank: num(s?.rank),
            firstName: String(s?.firstName ?? 'Learner'),
            weekXp: num(s?.weekXp),
            isMe: !!s?.isMe,
            zone: s?.zone === 'promotion' || s?.zone === 'relegation' ? s.zone : 'safe',
          })),
        }
      : null,
    me: me
      ? {
          rank: num(me.rank),
          size: num(me.size),
          weekXp: num(me.weekXp),
          zone: me.zone === 'promotion' || me.zone === 'relegation' ? me.zone : 'safe',
          gapToNext: num(me.gapToNext),
          nextName: str(me.nextName),
          gapToPromotion: me.gapToPromotion != null ? num(me.gapToPromotion) : null,
          gapToSafety: num(me.gapToSafety),
          leaderName: String(me.leaderName ?? ''),
          leaderXp: num(me.leaderXp),
        }
      : null,
    lastWeek: last && (last.outcome === 'promoted' || last.outcome === 'relegated' || last.outcome === 'stayed')
      ? {
          outcome: last.outcome,
          rank: num(last.rank),
          tierName: String(last.tierName ?? ''),
          newTierName: String(last.newTierName ?? ''),
          winnerName: String(last.winnerName ?? ''),
          winnerXp: num(last.winnerXp),
        }
      : null,
    liveActivity: { eligible: !!la?.eligible, startsAt: str(la?.startsAt), contentState: obj(la?.contentState) },
  };
}

/** One line under the user's rank: what to chase next. */
export function leagueGapText(me: LeagueView['me'], tierNext: string | null): string | null {
  if (!me) return null;
  if (me.zone === 'relegation' && me.gapToSafety > 0) return `${me.gapToSafety} XP to get out of the drop zone`;
  if (me.gapToPromotion != null && me.gapToPromotion > 0 && tierNext) return `${me.gapToPromotion} XP to reach ${tierNext}`;
  if (me.rank > 1 && me.gapToNext > 0) return `${me.gapToNext} XP to pass ${me.nextName ?? 'the next place'}`;
  if (me.rank === 1) return 'You lead your league';
  return null;
}

export function lastWeekText(last: LeagueView['lastWeek']): { title: string; body: string } | null {
  if (!last) return null;
  if (last.outcome === 'promoted') return { title: `Promoted to ${last.newTierName}`, body: `You finished ${ordinal(last.rank)} in ${last.tierName} last week.` };
  if (last.outcome === 'relegated') return { title: `Moved down to ${last.newTierName}`, body: `You finished ${ordinal(last.rank)} last week. A good week takes you back up.` };
  return { title: `You stayed in ${last.tierName}`, body: `You finished ${ordinal(last.rank)} last week. ${last.winnerName} won with ${last.winnerXp} XP.` };
}

/**
 * Is Pro granted by a server-side pass right now? /user/me reports
 * subscriptionPlan "xp_pass_24h" with an expiry while a pass runs.
 */
export function hasActiveServerPass(user: unknown, now: number = Date.now()): boolean {
  const u = obj(user);
  if (!u) return false;
  const plan = String(u.subscriptionPlan ?? u.plan ?? '');
  if (plan !== 'xp_pass_24h') return false;
  const endRaw = u.subscriptionEndDate ?? u.subscriptionExpiresAt ?? u.planExpiresAt ?? u.expiresAt ?? u.subscriptionEnd;
  const end = endRaw ? Date.parse(String(endRaw)) : NaN;
  if (Number.isFinite(end)) return end > now;
  return u.isPro === true;
}
