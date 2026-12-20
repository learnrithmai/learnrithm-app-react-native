/**
 * Weekly league (/league, and /leaderboard opens it too).
 *
 * Backend: GET /league. The week closes Monday 00:00 UTC for everyone; the
 * countdown and the closing time are shown in the viewer's own clock.
 * Before the first XP of the week the user is not in a cohort yet
 * (joined:false, cohort:null) and sees how to join.
 * The "All time" tab keeps the old total-XP leaderboard.
 */
import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Mascot from '@/components/mascot/Mascot';
import AppButton from '@/components/AppButton';
import AllTimeLeaderboard from '@/components/xp/AllTimeLeaderboard';
import { TierBadge } from '@/components/xp/TierBadge';
import { useNow } from '@/components/xp/useNow';
import { haptic } from '@/lib/haptics';
import HolaAdSlot from '@/components/HolaAdSlot';
import KitoScreenChat from '@/components/mascot/KitoScreenChat';
import type { TpcMessage } from '@/components/chatAdHtml';
import type { ScreenData } from '@/lib/ads/screenExchange';
import { Colors, Spacing } from '@/styles/theme';
import { getLeague } from '@/lib/xp/api';
import { formatCountdown, lastWeekText, leagueGapText, localEndLabel, ordinal, secondsUntil } from '@/lib/xp/normalize';
import type { LeagueStanding, LeagueView } from '@/lib/xp/types';

type Tab = 'week' | 'all';

const ZONE_COLOR = { promotion: Colors.secondary, relegation: Colors.error, safe: Colors.ui.border } as const;

function StandingRow({ s, last }: { s: LeagueStanding; last: boolean }) {
  return (
    <View style={[styles.row, s.isMe && styles.rowMe, !last && styles.rowDivider]} testID={s.isMe ? 'league-me' : undefined}>
      <View style={[styles.zoneBar, { backgroundColor: s.zone === 'safe' ? 'transparent' : ZONE_COLOR[s.zone] }]} />
      <Text style={[styles.rank, s.zone === 'promotion' && { color: Colors.secondary }, s.zone === 'relegation' && { color: Colors.error }]}>{s.rank}</Text>
      <View style={[styles.avatar, s.isMe && styles.avatarMe]}>
        <Text style={[styles.avatarText, s.isMe && { color: Colors.white }]}>{(s.firstName || '?').charAt(0).toUpperCase()}</Text>
      </View>
      <Text style={styles.name} numberOfLines={1}>
        {s.firstName}
        {s.isMe ? ' (you)' : ''}
      </Text>
      <Text style={[styles.xp, s.isMe && { color: Colors.primary }]}>{s.weekXp.toLocaleString()} XP</Text>
    </View>
  );
}

function ZoneLabel({ text, color }: { text: string; color: string }) {
  return (
    <View style={styles.zoneLabel}>
      <View style={[styles.zoneLine, { backgroundColor: color }]} />
      <Text style={[styles.zoneText, { color }]}>{text}</Text>
      <View style={[styles.zoneLine, { backgroundColor: color }]} />
    </View>
  );
}

export function LeagueWeek({ view, now }: { view: LeagueView; now: number }) {
  const router = useRouter();
  const left = secondsUntil(view.week.endsAt, now) || view.week.secondsLeft;
  const last = lastWeekText(view.lastWeek);
  const gap = leagueGapText(view.me, view.tier.next);
  const standings = view.cohort?.standings ?? [];
  const promote = view.cohort?.promoteCount ?? 0;
  const relegate = view.cohort?.relegateCount ?? 0;
  const firstDrop = standings.length - relegate;

  return (
    <>
      {last && (
        <View
          style={[styles.banner, view.lastWeek?.outcome === 'promoted' && styles.bannerUp, view.lastWeek?.outcome === 'relegated' && styles.bannerDown]}
          testID="league-last-week"
        >
          <Ionicons
            name={view.lastWeek?.outcome === 'promoted' ? 'arrow-up-circle' : view.lastWeek?.outcome === 'relegated' ? 'arrow-down-circle' : 'remove-circle'}
            size={26}
            color={view.lastWeek?.outcome === 'promoted' ? Colors.secondary : view.lastWeek?.outcome === 'relegated' ? Colors.error : Colors.text.secondary}
          />
          <View style={{ flex: 1 }}>
            <Text style={styles.bannerTitle}>{last.title}</Text>
            <Text style={styles.bannerBody}>{last.body}</Text>
          </View>
        </View>
      )}

      <View style={styles.hero}>
        <TierBadge tier={view.tier.index} size={72} />
        <View style={{ flex: 1 }}>
          <Text style={styles.tierName}>{view.tier.name} league</Text>
          <Text style={styles.timeLeft} testID="league-time-left">
            {formatCountdown(left)} left · ends {localEndLabel(view.week.endsAt)}
          </Text>
          {view.tier.next && <Text style={styles.tierHint}>Top {promote || 3} move up to {view.tier.next}</Text>}
        </View>
      </View>

      {!view.joined || !view.cohort ? (
        <View style={[styles.card, styles.joinCard]} testID="league-not-joined">
          <Mascot mood="wave" size={110} />
          <Text style={styles.joinTitle}>Earn XP this week to join a league</Text>
          <Text style={styles.joinBody}>Finish a quiz, a lesson or a study session and you&apos;ll be placed with up to 19 learners at your level.</Text>
          <AppButton title="Start learning" onPress={() => router.push('/dashboard' as any)} style={{ alignSelf: 'stretch', marginTop: Spacing.md }} />
        </View>
      ) : (
        <>
          {view.me && (
            <View style={[styles.card, styles.meCard]} testID="league-me-card">
              <Text style={styles.meRank}>{ordinal(view.me.rank)}</Text>
              <View style={{ flex: 1 }}>
                <Text style={styles.meTitle}>
                  {view.me.weekXp.toLocaleString()} XP this week
                </Text>
                {gap && <Text style={styles.meGap}>{gap}</Text>}
              </View>
            </View>
          )}
          <View style={[styles.card, { paddingHorizontal: 0, paddingVertical: Spacing.xs }]}>
            {standings.map((s, i) => (
              <React.Fragment key={`${s.rank}-${s.firstName}`}>
                {promote > 0 && i === 0 && <ZoneLabel text="Promotion zone" color={Colors.secondary} />}
                {promote > 0 && i === promote && i < firstDrop && <ZoneLabel text="Safe" color={Colors.text.tertiary} />}
                {relegate > 0 && i === firstDrop && i > 0 && <ZoneLabel text="Drop zone" color={Colors.error} />}
                <StandingRow s={s} last={i === standings.length - 1} />
              </React.Fragment>
            ))}
          </View>
        </>
      )}
    </>
  );
}

function weekAdContext(view: LeagueView): string {
  if (!view.joined || !view.cohort || !view.me) {
    return `student viewing the ${view.tier.name} weekly league, not joined yet this week, needs to earn XP from a quiz or lesson to join`;
  }
  const gap = leagueGapText(view.me, view.tier.next);
  return `student checking their ${view.tier.name} league standings, ${ordinal(view.me.rank)} of ${view.cohort.standings.length}, ${view.me.weekXp} XP this week${gap ? `, ${gap}` : ''}`;
}

/** The week's real numbers for Kito's question and reply. */
function weekKitoData(view: LeagueView): ScreenData {
  if (!view.joined || !view.cohort || !view.me) return { league: view.tier.name, joined_this_week: false };
  return {
    league: view.tier.name,
    rank: view.me.rank,
    players: view.cohort.standings.length,
    xp_this_week: view.me.weekXp,
    next_league: view.tier.next ?? null,
    gap: leagueGapText(view.me, view.tier.next) ?? null,
  };
}

function weekKitoQuestion(view: LeagueView): string {
  if (!view.joined || !view.me) return `Want to join the ${view.tier.name} league this week?`;
  const gap = leagueGapText(view.me, view.tier.next);
  return gap ? `You're ${ordinal(view.me.rank)} right now, ${gap}. Want a quick way to climb?` : `You're ${ordinal(view.me.rank)} this week. Want to climb higher?`;
}

function allTimeAdContext(entries: { rank: number; xp: number; isMe: boolean }[]): string {
  const me = entries.find((e) => e.isMe);
  return me
    ? `student checking the all-time XP leaderboard, ranked ${ordinal(me.rank)} with ${me.xp} XP`
    : `student browsing the all-time XP leaderboard of the top ${entries.length} learners`;
}

export default function LeagueScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ tab?: string }>();
  const [tab, setTab] = useState<Tab>(params.tab === 'all' ? 'all' : 'week');
  const [view, setView] = useState<LeagueView | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(false);
  const now = useNow(1000);
  // Kito's exchange on this screen, for the ad (empty until Kito really replied).
  const [kitoMessages, setKitoMessages] = useState<TpcMessage[]>([]);

  const load = useCallback(async () => {
    try {
      setError(false);
      const v = await getLeague();
      setView(v);
    } catch (e) {
      console.warn('[League] load failed:', e);
      setError(true);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.headerButton} onPress={() => router.back()} accessibilityLabel="Go back" accessibilityRole="button">
          <Ionicons name="chevron-back" size={24} color={Colors.text.primary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Leagues</Text>
        <View style={styles.headerButton} />
      </View>

      <View style={styles.tabs}>
        {(['week', 'all'] as Tab[]).map((t) => (
          <TouchableOpacity
            key={t}
            style={[styles.tab, tab === t && styles.tabOn]}
            onPress={() => {
              haptic.select();
              setTab(t);
            }}
            accessibilityRole="tab"
            accessibilityState={{ selected: tab === t }}
            testID={`league-tab-${t}`}
          >
            <Text style={[styles.tabText, tab === t && styles.tabTextOn]}>{t === 'week' ? 'This week' : 'All time'}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {tab === 'all' ? (
        <AllTimeLeaderboard footer={(entries) => <HolaAdSlot context={allTimeAdContext(entries)} />} />
      ) : loading ? (
        <ActivityIndicator color={Colors.primary} style={{ flex: 1 }} />
      ) : error || !view ? (
        <View style={styles.empty}>
          <Mascot mood="sad" size={120} />
          <Text style={styles.joinTitle}>Your league didn&apos;t load</Text>
          <AppButton title="Try again" onPress={() => { setLoading(true); load(); }} style={{ alignSelf: 'stretch', marginTop: Spacing.md }} />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + Spacing.xl }]}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} colors={[Colors.primary]} />}
        >
          <KitoScreenChat
            kind="league"
            data={weekKitoData(view)}
            fallbackQuestion={weekKitoQuestion(view)}
            chips={view.joined ? ['Yes, how do I climb?', 'Quiz me now', 'Just checking'] : ['How do I join?', 'Quiz me now', 'Maybe later']}
            action={{ label: 'Start a 10-min session', onPress: () => router.push('/study-lock' as any) }}
            onMessages={setKitoMessages}
          />
          <LeagueWeek view={view} now={now} />
          <HolaAdSlot messages={kitoMessages} context={weekAdContext(view)} />
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.background.primary },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm },
  headerButton: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontFamily: 'Urbanist_600SemiBold', fontSize: 20, color: Colors.text.primary },
  content: { paddingHorizontal: Spacing.md },

  tabs: {
    flexDirection: 'row',
    marginHorizontal: Spacing.md,
    marginBottom: Spacing.sm,
    padding: 4,
    borderRadius: 1000,
    borderWidth: 2,
    borderColor: Colors.ui.border,
    backgroundColor: Colors.background.secondary,
  },
  tab: { flex: 1, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  tabOn: { backgroundColor: Colors.primary },
  tabText: { fontFamily: 'Urbanist_600SemiBold', fontSize: 14, color: Colors.text.secondary },
  tabTextOn: { color: Colors.white },

  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    padding: Spacing.md,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: Colors.ui.border,
    backgroundColor: Colors.background.secondary,
    marginTop: Spacing.sm,
  },
  bannerUp: { borderColor: Colors.secondary, backgroundColor: '#E7F5EC' },
  bannerDown: { borderColor: '#F5C2C7', backgroundColor: '#FDECEE' },
  bannerTitle: { fontFamily: 'Urbanist_700Bold', fontSize: 16, color: Colors.text.primary },
  bannerBody: { fontFamily: 'Syne_400Regular', fontSize: 13, color: Colors.text.secondary, marginTop: 2 },

  hero: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, paddingVertical: Spacing.md },
  tierName: { fontFamily: 'Urbanist_700Bold', fontSize: 26, color: Colors.text.primary },
  timeLeft: { fontFamily: 'Syne_500Medium', fontSize: 13, color: Colors.primary, marginTop: 2 },
  tierHint: { fontFamily: 'Syne_400Regular', fontSize: 12, color: Colors.text.secondary, marginTop: 2 },

  card: {
    backgroundColor: Colors.background.secondary,
    borderRadius: 12,
    borderWidth: 2,
    borderBottomWidth: 5,
    borderColor: Colors.ui.border,
    padding: Spacing.md,
    marginBottom: Spacing.sm,
  },
  meCard: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, borderColor: Colors.primary },
  meRank: { fontFamily: 'Urbanist_700Bold', fontSize: 30, color: Colors.primary, minWidth: 56 },
  meTitle: { fontFamily: 'Urbanist_700Bold', fontSize: 16, color: Colors.text.primary },
  meGap: { fontFamily: 'Syne_400Regular', fontSize: 13, color: Colors.text.secondary, marginTop: 2 },

  joinCard: { alignItems: 'center', paddingVertical: Spacing.lg },
  joinTitle: { fontFamily: 'Urbanist_700Bold', fontSize: 18, color: Colors.text.primary, textAlign: 'center', marginTop: Spacing.sm },
  joinBody: { fontFamily: 'Syne_400Regular', fontSize: 13, color: Colors.text.secondary, textAlign: 'center', marginTop: 4 },

  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, paddingRight: Spacing.md },
  rowDivider: { borderBottomWidth: 1, borderBottomColor: Colors.ui.divider },
  rowMe: { backgroundColor: Colors.primaryLight },
  zoneBar: { width: 4, alignSelf: 'stretch', borderRadius: 2, marginRight: Spacing.sm },
  rank: { width: 28, fontFamily: 'Urbanist_700Bold', fontSize: 15, color: Colors.text.secondary, textAlign: 'center' },
  avatar: { width: 34, height: 34, borderRadius: 17, backgroundColor: Colors.ui.divider, alignItems: 'center', justifyContent: 'center', marginHorizontal: Spacing.sm },
  avatarMe: { backgroundColor: Colors.primary },
  avatarText: { fontFamily: 'Urbanist_700Bold', fontSize: 14, color: Colors.text.primary },
  name: { flex: 1, fontFamily: 'Urbanist_600SemiBold', fontSize: 15, color: Colors.text.primary },
  xp: { fontFamily: 'Urbanist_700Bold', fontSize: 14, color: Colors.text.primary },

  zoneLabel: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, paddingHorizontal: Spacing.md, paddingVertical: 6 },
  zoneLine: { flex: 1, height: 1 },
  zoneText: { fontFamily: 'Syne_500Medium', fontSize: 11, letterSpacing: 0.5, textTransform: 'uppercase' },

  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: Spacing.xl },
});
