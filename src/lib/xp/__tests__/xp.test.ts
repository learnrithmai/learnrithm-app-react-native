import {
  breakdownLines,
  extractAward,
  formatCountdown,
  hasActiveServerPass,
  lastWeekText,
  leagueGapText,
  levelProgress,
  newIdempotencyKey,
  normalizeEconomy,
  normalizeLeague,
  normalizeShop,
  ordinal,
  rankChangeText,
  shopReasonText,
  visibleShopItems,
} from '../normalize';
import { __resetRewardBusForTests, muteRewards, publishReward, subscribeRewards } from '../rewardBus';
import { handleAwardResponse, rewardTitleFor } from '../awardEvents';
import { purchaseItem } from '../api';
import { isServerPassActive, noteServerProPass, notePassFromUser, resolvePro } from '../proPassState';

const award = (over: Record<string, any> = {}) => ({
  awarded: true,
  xp: 84,
  coins: 8,
  breakdown: {
    base: 30,
    streakBonusPct: 35,
    firstSessionMultiplier: 2,
    doubleXpMultiplier: 1,
    comboBonus: 12,
    softCapReduction: 0,
    lucky: 0,
    total: 84,
  },
  level: { before: 4, after: 5, leveledUp: true },
  unlocks: [{ level: 5, key: 'profile_frame_bronze', name: 'a bronze profile frame', kind: 'cosmetic' }],
  coinBalance: 220,
  league: { rank: 3, rankBefore: 5, size: 20 },
  ...over,
});

describe('levelProgress', () => {
  it('uses the server level start and threshold', () => {
    expect(levelProgress({ currentXp: 1300, levelStartXp: 1000, nextLevelThreshold: 1600 })).toEqual({
      xpToNextLevel: 300,
      levelProgressPct: 50,
    });
  });
  it('prefers xpIntoLevel / xpToNextLevel when sent', () => {
    expect(levelProgress({ currentXp: 0, levelStartXp: 0, nextLevelThreshold: 100, xpIntoLevel: 25, xpToNextLevel: 75 })).toEqual({
      xpToNextLevel: 75,
      levelProgressPct: 25,
    });
  });
  it('old server without levelStartXp: fills against the threshold, no 500-per-level guess', () => {
    const r = levelProgress({ currentXp: 1200, nextLevelThreshold: 1600 });
    expect(r.levelProgressPct).toBe(75);
    expect(r.xpToNextLevel).toBe(400);
  });
  it('no threshold at all → empty bar, never NaN', () => {
    expect(levelProgress({ currentXp: 50, nextLevelThreshold: 0 })).toEqual({ xpToNextLevel: 0, levelProgressPct: 0 });
  });
});

describe('extractAward', () => {
  it('finds the award in every response shape', () => {
    expect(extractAward({ award: award() })?.xp).toBe(84);
    expect(extractAward({ reward: { award: award() } })?.xp).toBe(84);
    expect(extractAward({ summary: { award: award() } })?.xp).toBe(84);
    expect(extractAward({ success: true, data: { reward: { award: award() } } })?.xp).toBe(84);
  });
  it('ignores null, skipped and empty awards', () => {
    expect(extractAward({ award: null })).toBeNull();
    expect(extractAward({ award: award({ awarded: false }) })).toBeNull();
    expect(extractAward({ award: award({ xp: 0, coins: 0 }) })).toBeNull();
    expect(extractAward('nope')).toBeNull();
  });
});

describe('breakdownLines', () => {
  it('lists only what applied', () => {
    const a = extractAward({ award: award() })!;
    expect(breakdownLines(a, 7).map((l) => `${l.label} ${l.value}`)).toEqual([
      'Earned 30 XP',
      'Combo +12',
      'First session today ×2',
      '7-day streak +35%',
    ]);
  });
  it('adds double XP, lucky and the soft-cap note', () => {
    const a = extractAward({
      award: award({ breakdown: { base: 10, streakBonusPct: 0, firstSessionMultiplier: 1, doubleXpMultiplier: 2, comboBonus: 0, softCapReduction: 9, lucky: 30, total: 41 } }),
    })!;
    expect(breakdownLines(a).map((l) => l.key)).toEqual(['base', 'double', 'lucky', 'cap']);
  });
});

describe('league text', () => {
  it('ordinals', () => {
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 103].map(ordinal)).toEqual(['1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st', '22nd', '103rd']);
  });
  it('rank change', () => {
    expect(rankChangeText({ rank: 3, rankBefore: 5 })).toBe('You moved up to 3rd');
    expect(rankChangeText({ rank: 5, rankBefore: 5 })).toBeNull();
    expect(rankChangeText({ rank: 9, rankBefore: null })).toBe("You joined this week's league in 9th");
    expect(rankChangeText(null)).toBeNull();
  });
  it('gap line picks the most useful target', () => {
    const me = { rank: 6, size: 20, weekXp: 300, zone: 'safe' as const, gapToNext: 12, nextName: 'Ada', gapToPromotion: 80, gapToSafety: 0, leaderName: 'Bo', leaderXp: 900 };
    expect(leagueGapText(me, 'Gold')).toBe('80 XP to reach Gold');
    expect(leagueGapText({ ...me, gapToPromotion: null }, null)).toBe('12 XP to pass Ada');
    expect(leagueGapText({ ...me, zone: 'relegation', gapToSafety: 25 }, 'Gold')).toBe('25 XP to get out of the drop zone');
    expect(leagueGapText({ ...me, rank: 1, gapToPromotion: 0, gapToNext: 0 }, 'Gold')).toBe('You lead your league');
  });
  it('last week banner', () => {
    expect(lastWeekText({ outcome: 'promoted', rank: 2, tierName: 'Silver', newTierName: 'Gold', winnerName: 'A', winnerXp: 1 })?.title).toBe('Promoted to Gold');
    expect(lastWeekText({ outcome: 'relegated', rank: 19, tierName: 'Gold', newTierName: 'Silver', winnerName: 'A', winnerXp: 1 })?.title).toBe('Moved down to Silver');
    expect(lastWeekText({ outcome: 'stayed', rank: 8, tierName: 'Gold', newTierName: 'Gold', winnerName: 'Mia', winnerXp: 940 })?.body).toContain('Mia won with 940 XP');
  });
  it('normalizes a not-joined league (cohort null)', () => {
    const v = normalizeLeague({ success: true, data: { week: { endsAt: '2026-12-21T00:00:00.000Z', secondsLeft: 100 }, joined: false, tier: { index: 1, name: 'Silver', next: 'Gold', previous: 'Bronze' }, cohort: null, me: null, lastWeek: null } });
    expect(v.joined).toBe(false);
    expect(v.cohort).toBeNull();
    expect(v.tier.name).toBe('Silver');
    expect(v.liveActivity.eligible).toBe(false);
  });
});

describe('countdown', () => {
  it('formats', () => {
    expect(formatCountdown(2 * 86400 + 4 * 3600 + 5)).toBe('2d 4h');
    expect(formatCountdown(3 * 3600 + 12 * 60)).toBe('3h 12m');
    expect(formatCountdown(14 * 60 + 5)).toBe('14:05');
    expect(formatCountdown(-3)).toBe('0:00');
  });
});

describe('economy', () => {
  it('returns null on an old server', () => {
    expect(normalizeEconomy(undefined)).toBeNull();
  });
  it('drops expired power-ups and keeps the league', () => {
    const e = normalizeEconomy({
      level: 5,
      coins: 210,
      doubleXpToday: { available: true, usedAt: null },
      activePowerUps: [{ id: 'double_xp_30', multiplier: 2, endsAt: '2030-01-01T00:00:00Z', secondsLeft: 0 }],
      proPass: { endsAt: '2030-01-01T00:00:00Z', secondsLeft: 3600 },
      league: { weekKey: '2026-12-14', joined: true, tier: 2, tierName: 'Gold', rank: 3, size: 20, weekXp: 410, zone: 'promotion', secondsLeft: 1000 },
      unlocks: { unlocked: [], next: { level: 8, key: 'streak_flame_blue', name: 'the blue streak flame', kind: 'cosmetic' }, all: [] },
    })!;
    expect(e.activePowerUps).toHaveLength(0);
    expect(e.proPass?.secondsLeft).toBe(3600);
    expect(e.league?.tierName).toBe('Gold');
    expect(e.unlocks.next?.level).toBe(8);
    expect(e.doubleXpToday.available).toBe(true);
  });
});

describe('shop', () => {
  const raw = {
    success: true,
    data: {
      coins: 120,
      isPro: false,
      proPass: null,
      doubleXp: null,
      items: [
        { id: 'streak_freeze', name: 'Streak freeze', price: 100, canAfford: true, available: false, unavailableReason: 'FREEZE_CAP', coinsShort: 0, limit: { per: 'week', max: 2, used: 0, remaining: 2, resetsAt: null }, state: { owned: 2, cap: 2 } },
        { id: 'pro_pass_24h', name: 'Pro pass', price: 1000, canAfford: false, available: false, unavailableReason: 'INSUFFICIENT_COINS', coinsShort: 880, limit: null, state: {} },
      ],
    },
  };
  it('explains why an item is unavailable', () => {
    const s = normalizeShop(raw);
    expect(shopReasonText(s.items[0])).toBe('You hold the most freezes (2)');
    expect(shopReasonText(s.items[1])).toBe('880 more coins needed');
    expect(shopReasonText({ ...s.items[1], unavailableReason: 'WEEKLY_LIMIT', limit: { per: 'rolling_7_days', max: 1, used: 1, remaining: 0, resetsAt: null } })).toBe('One pass every 7 days');
  });
  it('hides the Pro pass from subscribers but not from a running pass', () => {
    const s = normalizeShop(raw);
    expect(visibleShopItems({ ...s, isPro: true }).map((i) => i.id)).toEqual(['streak_freeze']);
    expect(visibleShopItems({ ...s, isPro: true, proPass: { endsAt: 'x', secondsLeft: 1 } })).toHaveLength(2);
  });
  it('idempotency keys are unique and match the server pattern', () => {
    const a = newIdempotencyKey('double_xp_30');
    const b = newIdempotencyKey('double_xp_30');
    expect(a).not.toEqual(b);
    expect(a).toMatch(/^[A-Za-z0-9_.:-]{8,128}$/);
  });
});

describe('purchaseItem', () => {
  it('retries a network failure with the SAME key and returns the replay', async () => {
    const bodies: any[] = [];
    const post = jest
      .fn()
      .mockImplementationOnce(async (_u: string, b: any) => {
        bodies.push(b);
        throw new Error('Network Error');
      })
      .mockImplementationOnce(async (_u: string, b: any) => {
        bodies.push(b);
        return { data: { success: true, data: { purchaseId: 'p1', itemId: 'double_xp_30', price: 150, coins: 50, replayed: true, effect: {} } } };
      });
    const r = await purchaseItem('double_xp_30', 'double_xp_30.key.1234', { post, backoffMs: 0 });
    expect(r.replayed).toBe(true);
    expect(r.coins).toBe(50);
    expect(bodies[0].idempotencyKey).toBe('double_xp_30.key.1234');
    expect(bodies[1].idempotencyKey).toBe('double_xp_30.key.1234');
  });
  it('a coded 4xx is final (no retry)', async () => {
    const post = jest.fn().mockRejectedValue({ response: { status: 400, data: { success: false, code: 'INSUFFICIENT_COINS', message: 'no' } } });
    await expect(purchaseItem('streak_freeze', 'k.12345678', { post, backoffMs: 0 })).rejects.toMatchObject({ code: 'INSUFFICIENT_COINS', retryable: false });
    expect(post).toHaveBeenCalledTimes(1);
  });
  it('PURCHASE_IN_PROGRESS is retried', async () => {
    const post = jest
      .fn()
      .mockRejectedValueOnce({ response: { status: 409, data: { code: 'PURCHASE_IN_PROGRESS' } } })
      .mockResolvedValueOnce({ data: { success: true, data: { itemId: 'x', coins: 1, effect: {} } } });
    await expect(purchaseItem('x', 'k.12345678', { post, backoffMs: 0 })).resolves.toMatchObject({ coins: 1 });
  });
});

describe('reward bus + interceptor', () => {
  beforeEach(() => __resetRewardBusForTests());
  it('publishes an award from a response once, with a title from the path', () => {
    const seen: string[] = [];
    subscribeRewards((e) => seen.push(`${e.title}:${e.award.xp}`));
    const onAward = jest.fn();
    expect(handleAwardResponse('/topic/t1/complete', { award: award() }, onAward)).toBe(true);
    expect(handleAwardResponse('/topic/t1/complete', { award: award() }, onAward)).toBe(false); // duplicate
    expect(seen).toEqual(['Lesson complete:84']);
    expect(onAward).toHaveBeenCalledTimes(2);
  });
  it('titles', () => {
    expect(rewardTitleFor('/quiz/save-result')).toBe('Quiz complete');
    expect(rewardTitleFor('/study/sessions/abc/complete')).toBe('Session complete');
    expect(rewardTitleFor('/assignments/9/submit')).toBe('Assignment handed in');
    expect(rewardTitleFor('/quiz/session/ABC/submit')).toBe('Live quiz done');
  });
  it('mute suppresses', () => {
    const l = jest.fn();
    subscribeRewards(l);
    const unmute = muteRewards();
    expect(publishReward(extractAward({ award: award() })!)).toBe(false);
    unmute();
    expect(publishReward(extractAward({ award: award() })!)).toBe(true);
    expect(l).toHaveBeenCalledTimes(1);
  });
});

describe('Pro pass keeps Pro on', () => {
  beforeEach(() => noteServerProPass(null));
  it('a running pass overrides "not entitled"', () => {
    // Relative to the real clock: the pass check compares the expiry with Date.now().
    const now = Date.now();
    const ends = now + 24 * 60 * 60 * 1000;
    notePassFromUser({ data: { isPro: true, subscriptionPlan: 'xp_pass_24h', subscriptionExpiresAt: new Date(ends).toISOString() } });
    expect(isServerPassActive(now)).toBe(true);
    expect(resolvePro(false, now)).toBe(true);
    expect(resolvePro(false, ends + 1000)).toBe(false);
  });
  it('a lapsed pass or another plan does not', () => {
    expect(hasActiveServerPass({ subscriptionPlan: 'xp_pass_24h', subscriptionExpiresAt: '2020-01-01T00:00:00Z', isPro: true })).toBe(false);
    notePassFromUser({ subscriptionPlan: 'free', isPro: false });
    expect(resolvePro(false)).toBe(false);
    expect(resolvePro(true)).toBe(true);
  });
});
