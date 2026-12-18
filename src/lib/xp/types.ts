/**
 * XP economy shapes, as the backend sends them (backend branch xp-economy:
 * src/config/xpEconomy.ts, src/services/xp/*). Every field is optional on the
 * way in; normalize.ts turns a partial or old-server payload into these.
 */

export type LeagueZone = 'promotion' | 'safe' | 'relegation';

export interface LevelUnlock {
  level: number;
  key: string;
  name: string;
  kind: 'feature' | 'cosmetic';
}

export interface LeagueSummary {
  weekKey: string;
  joined: boolean;
  tier: number;
  tierName: string;
  rank: number | null;
  size: number | null;
  weekXp: number;
  zone: LeagueZone | null;
  secondsLeft: number;
}

export interface Countdown {
  endsAt: string;
  secondsLeft: number;
}

export interface Economy {
  level: number;
  levelProgressPct: number;
  coins: number;
  streakBonusPct: number;
  doubleXpToday: { available: boolean; usedAt: string | null };
  dailyXp: { earned: number; fullValueUntil: number; halfValueUntil: number };
  activePowerUps: Array<{ id: string; multiplier: number; endsAt: string; secondsLeft: number }>;
  proPass: Countdown | null;
  weeklyXp: number;
  league: LeagueSummary | null;
  unlocks: { unlocked: LevelUnlock[]; next: LevelUnlock | null; all: LevelUnlock[] };
}

export interface XpBreakdown {
  base: number;
  streakBonusPct: number;
  firstSessionMultiplier: number;
  doubleXpMultiplier: number;
  comboBonus: number;
  softCapReduction: number;
  lucky: number;
  total: number;
}

export interface XpAward {
  xp: number;
  coins: number;
  breakdown: XpBreakdown;
  coinsBreakdown?: { fromXp: number; fromLevelUp: number; bonus: number; total: number };
  level: {
    before: number;
    after: number;
    leveledUp: boolean;
    totalXp?: number;
    levelStartXp?: number;
    nextLevelThreshold?: number;
  };
  unlocks: LevelUnlock[];
  coinBalance: number | null;
  league: null | { rank: number; rankBefore: number | null; size?: number; weekXp?: number };
}

export type ShopItemId =
  | 'streak_freeze'
  | 'streak_restore'
  | 'double_xp_30'
  | 'extra_course'
  | 'extra_quiz_questions'
  | 'pro_pass_24h';

export type ShopErrorCode =
  | 'INSUFFICIENT_COINS'
  | 'WEEKLY_LIMIT'
  | 'ALREADY_PRO'
  | 'PASS_ACTIVE'
  | 'FREEZE_CAP'
  | 'NOTHING_TO_RESTORE'
  | 'PURCHASE_IN_PROGRESS';

export interface ShopItem {
  id: ShopItemId | string;
  name: string;
  description: string;
  price: number;
  canAfford: boolean;
  available: boolean;
  unavailableReason: ShopErrorCode | null;
  coinsShort: number;
  limit: null | { per: 'week' | 'rolling_7_days'; max: number; used: number; remaining: number; resetsAt: string | null };
  state: Record<string, any>;
}

export interface Shop {
  coins: number;
  isPro: boolean;
  proPass: Countdown | null;
  doubleXp: Countdown | null;
  items: ShopItem[];
}

export interface PurchaseResult {
  purchaseId: string;
  itemId: string;
  price: number;
  coins: number;
  replayed: boolean;
  effect: Record<string, any>;
}

export interface LeagueStanding {
  rank: number;
  firstName: string;
  weekXp: number;
  isMe: boolean;
  zone: LeagueZone;
}

export interface LeagueView {
  week: Countdown;
  joined: boolean;
  tier: { index: number; name: string; next: string | null; previous: string | null };
  cohort: null | { size: number; promoteCount: number; relegateCount: number; standings: LeagueStanding[] };
  me: null | {
    rank: number;
    size: number;
    weekXp: number;
    zone: LeagueZone;
    gapToNext: number;
    nextName: string | null;
    gapToPromotion: number | null;
    gapToSafety: number;
    leaderName: string;
    leaderXp: number;
  };
  lastWeek: null | {
    outcome: 'promoted' | 'relegated' | 'stayed';
    rank: number;
    tierName: string;
    newTierName: string;
    winnerName: string;
    winnerXp: number;
  };
  liveActivity: { eligible: boolean; startsAt: string | null; contentState: Record<string, any> | null };
}
