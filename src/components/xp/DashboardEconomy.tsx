/**
 * Dashboard pieces of the XP economy, all from the server's /user/progress
 * `economy` (and GET /league for the gap line):
 *  - EconomyStatus: running power-up / Pro pass countdown chips and the
 *    "first session today pays 2×" nudge.
 *  - LeagueCard: tier, rank, gap and time left; opens /league.
 *  - NextUnlockRow: what the next level unlocks.
 * Each renders nothing on an older server without `economy`.
 */
import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useUserProgress } from '@/hooks/useUserProgress';
import { haptic } from '@/lib/haptics';
import { Colors, Spacing } from '@/styles/theme';
import { getLeague } from '@/lib/xp/api';
import { formatCountdown, leagueGapText, ordinal, secondsUntil } from '@/lib/xp/normalize';
import type { LeagueView } from '@/lib/xp/types';
import { TierBadge } from './TierBadge';
import { useNow } from './useNow';

export function EconomyStatus() {
  const { economy } = useUserProgress();
  const router = useRouter();
  const now = useNow(1000);
  if (!economy) return null;
  const double = economy.activePowerUps.find((p) => secondsUntil(p.endsAt, now) > 0);
  const passLeft = economy.proPass ? secondsUntil(economy.proPass.endsAt, now) : 0;
  const showNudge = economy.doubleXpToday.available;
  if (!double && passLeft <= 0 && !showNudge) return null;

  return (
    <View style={{ marginBottom: Spacing.md }}>
      {(double || passLeft > 0) && (
        <View style={styles.chips}>
          {double && (
            <TouchableOpacity style={styles.chip} onPress={() => router.push('/shop' as any)} testID="dashboard-double-chip" accessibilityRole="button">
              <Ionicons name="flash" size={16} color="#B77900" />
              <Text style={styles.chipText}>Double XP · {formatCountdown(secondsUntil(double.endsAt, now))}</Text>
            </TouchableOpacity>
          )}
          {passLeft > 0 && (
            <TouchableOpacity style={styles.chip} onPress={() => router.push('/shop' as any)} testID="dashboard-pass-chip" accessibilityRole="button">
              <Ionicons name="diamond" size={14} color={Colors.primary} />
              <Text style={styles.chipText}>Pro pass · {formatCountdown(passLeft)}</Text>
            </TouchableOpacity>
          )}
        </View>
      )}
      {showNudge && (
        <View style={styles.nudge} testID="dashboard-double-nudge">
          <View style={[styles.icon, { backgroundColor: '#FFF4D1' }]}>
            <Ionicons name="flash" size={22} color="#B77900" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>First session today pays 2×</Text>
            <Text style={styles.sub}>Your first quiz, lesson or study session today earns double XP.</Text>
          </View>
        </View>
      )}
    </View>
  );
}

export function LeagueCard() {
  const { economy } = useUserProgress();
  const router = useRouter();
  const now = useNow(30_000);
  const [view, setView] = useState<LeagueView | null>(null);
  const joined = !!economy?.league?.joined;
  const rank = economy?.league?.rank ?? null;

  useEffect(() => {
    if (!joined) return;
    let alive = true;
    getLeague()
      .then((v) => alive && setView(v))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [joined, rank]);

  const league = economy?.league;
  const open = () => {
    haptic.tap();
    router.push('/league' as any);
  };

  // Older server: keep the plain leaderboard entry point.
  if (!league) {
    return (
      <TouchableOpacity style={styles.card} onPress={open} activeOpacity={0.85} accessibilityRole="button" accessibilityLabel="Open the leaderboard">
        <View style={[styles.icon, { backgroundColor: '#FFF4D1' }]}>
          <Ionicons name="trophy" size={22} color="#B77900" />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>Leaderboard</Text>
          <Text style={styles.sub}>See who you can overtake this week</Text>
        </View>
        <Ionicons name="chevron-forward" size={20} color={Colors.text.tertiary} />
      </TouchableOpacity>
    );
  }

  const endsAt = view?.week.endsAt;
  const left = endsAt ? secondsUntil(endsAt, now) : Math.max(0, league.secondsLeft);
  const gap = view ? leagueGapText(view.me, view.tier.next) : null;

  return (
    <TouchableOpacity style={styles.card} onPress={open} activeOpacity={0.85} accessibilityRole="button" accessibilityLabel={`${league.tierName} league. Open your league.`} testID="dashboard-league-card">
      <TierBadge tier={league.tier} size={48} />
      <View style={{ flex: 1, marginLeft: Spacing.sm + 2 }}>
        <Text style={styles.title}>
          {league.tierName} league{league.joined && league.rank ? ` · ${ordinal(league.rank)} of ${league.size ?? '?'}` : ''}
        </Text>
        <Text style={styles.sub} numberOfLines={2}>
          {league.joined ? gap ?? `${league.weekXp.toLocaleString()} XP this week` : 'Earn XP this week to join a league'}
        </Text>
        <Text style={styles.time}>{formatCountdown(left)} left</Text>
      </View>
      <Ionicons name="chevron-forward" size={20} color={Colors.text.tertiary} />
    </TouchableOpacity>
  );
}

export function NextUnlockRow() {
  const { economy, currentLevel, levelProgressPct } = useUserProgress();
  const next = economy?.unlocks.next;
  if (!next) return null;
  const levelsAway = Math.max(1, next.level - currentLevel);
  return (
    <View style={styles.card} testID="dashboard-next-unlock">
      <View style={[styles.icon, { backgroundColor: Colors.primaryLight }]}>
        <Ionicons name={next.kind === 'feature' ? 'key' : 'gift'} size={20} color={Colors.primary} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.title}>Level {next.level} unlocks {next.name}</Text>
        <Text style={styles.sub}>
          {levelsAway === 1 ? `${Math.round(100 - levelProgressPct)}% of a level to go` : `${levelsAway} levels to go`}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm, marginBottom: Spacing.sm },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    height: 34,
    borderRadius: 17,
    borderWidth: 2,
    borderBottomWidth: 4,
    borderColor: Colors.ui.border,
    backgroundColor: Colors.background.secondary,
  },
  chipText: { fontFamily: 'Urbanist_700Bold', fontSize: 13, color: Colors.text.primary },
  nudge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm + 2,
    backgroundColor: Colors.background.secondary,
    borderRadius: 16,
    borderWidth: 2,
    borderBottomWidth: 5,
    borderColor: Colors.warningLight,
    padding: Spacing.md,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginBottom: Spacing.lg,
    backgroundColor: Colors.background.secondary,
    borderRadius: 16,
    borderWidth: 2,
    borderBottomWidth: 5,
    borderColor: Colors.ui.border,
    padding: Spacing.md,
  },
  icon: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: 'Urbanist_700Bold', fontSize: 16, color: Colors.text.primary },
  sub: { fontFamily: 'Syne_400Regular', fontSize: 13, color: Colors.text.secondary, marginTop: 2 },
  time: { fontFamily: 'Syne_500Medium', fontSize: 12, color: Colors.primary, marginTop: 4 },
});
