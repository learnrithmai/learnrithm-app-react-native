/**
 * Achievements screen (/achievements).
 *
 * Top: "Next up" - the three locked achievements closest to unlocking, each
 * with a progress bar. Below: the whole catalogue as a grid, locked and
 * unlocked. On builds that include Game Center, a row opens the system
 * achievements and leaderboards (signing in only when the student asks).
 */
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAchievements } from '@/hooks/useAchievements';
import { useUserProgress } from '@/hooks/useUserProgress';
import { connectPlatformGames } from '@/lib/achievements/store';
import { platformGames, type DashboardMode } from '@/lib/achievements/platform';
import { achievementShareMessage, shareText, summaryShareMessage } from '@/lib/achievements/share';
import type { AchievementProgressView, AchievementRarity } from '@/lib/achievements/types';
import { Colors, Spacing } from '@/styles/theme';
import HolaAdSlot from '@/components/HolaAdSlot';
import KitoScreenChat from '@/components/mascot/KitoScreenChat';
import type { TpcMessage } from '@/components/chatAdHtml';

const RARITY_COLOR: Record<AchievementRarity, string> = {
  common: Colors.primary,
  rare: Colors.secondary,
  epic: '#7C3AED',
  legendary: Colors.warningDark,
};

function ProgressBar({ fraction, color }: { fraction: number; color: string }) {
  return (
    <View style={styles.track}>
      <View style={[styles.fill, { width: `${Math.round(Math.min(1, fraction) * 100)}%`, backgroundColor: color }]} />
    </View>
  );
}

function NextUpRow({ item }: { item: AchievementProgressView }) {
  const remaining = item.target - item.current;
  return (
    <View style={styles.nextRow} testID={`next-up-${item.id}`}>
      <View style={[styles.nextIcon, { backgroundColor: Colors.primaryLight }]}>
        <Ionicons name={item.icon as any} size={22} color={Colors.primary} />
      </View>
      <View style={styles.nextBody}>
        <View style={styles.nextTitleRow}>
          <Text style={styles.nextTitle} numberOfLines={1}>{item.title}</Text>
          <Text style={styles.nextCount}>{item.current}/{item.target}</Text>
        </View>
        <Text style={styles.nextDescription} numberOfLines={2}>
          {item.description} · {remaining === 1 ? 'one more to go' : `${remaining} to go`}
        </Text>
        <ProgressBar fraction={Math.max(item.fraction, 0.04)} color={Colors.primary} />
      </View>
    </View>
  );
}

function Tile({ item, onPress }: { item: AchievementProgressView; onPress: () => void }) {
  const color = RARITY_COLOR[item.rarity];
  return (
    <TouchableOpacity
      style={[styles.tile, item.unlocked && { borderColor: color }]}
      activeOpacity={0.85}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${item.title}. ${item.description}. ${item.unlocked ? 'Unlocked' : `${item.current} of ${item.target}`}`}
      testID={`achievement-${item.id}`}
    >
      <View style={[styles.tileIcon, { backgroundColor: item.unlocked ? color : Colors.ui.divider }]}>
        <Ionicons
          name={(item.unlocked ? item.icon : 'lock-closed') as any}
          size={24}
          color={item.unlocked ? '#FFFFFF' : Colors.text.secondary}
        />
      </View>
      <Text style={[styles.tileTitle, !item.unlocked && styles.lockedText]} numberOfLines={1}>{item.title}</Text>
      <Text style={styles.tileDescription} numberOfLines={2}>{item.description}</Text>
      {item.unlocked ? (
        <View style={styles.unlockedRow}>
          <Ionicons name="checkmark-circle" size={14} color={color} />
          <Text style={[styles.unlockedText, { color }]}>Unlocked</Text>
        </View>
      ) : (
        <View style={styles.tileProgress}>
          <ProgressBar fraction={item.fraction} color={color} />
          <Text style={styles.tileCount}>{item.current}/{item.target}</Text>
        </View>
      )}
    </TouchableOpacity>
  );
}

export default function AchievementsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { all, next, unlockedCount, state, loading } = useAchievements(3);
  const { refresh } = useUserProgress();
  const [connecting, setConnecting] = useState(false);
  const gamesService = platformGames.serviceName();
  const [kitoMessages, setKitoMessages] = useState<TpcMessage[]>([]);

  // Pull the latest streak so streak tiles are current when the screen opens.
  useEffect(() => {
    refresh().catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const sorted = useMemo(
    () => [...all].sort((a, b) => Number(b.unlocked) - Number(a.unlocked) || b.fraction - a.fraction),
    [all]
  );

  const adContext = useMemo(() => {
    const parts = [`student checking their achievements, ${unlockedCount} of ${all.length} unlocked`];
    if (next[0]) parts.push(`next up: ${next[0].title} (${next[0].current}/${next[0].target})`);
    if (state?.stats.bestStreak) parts.push(`best streak ${state.stats.bestStreak} days`);
    return parts.join(', ');
  }, [unlockedCount, all.length, next, state?.stats.bestStreak]);

  const openPlatform = useCallback(
    async (mode: DashboardMode) => {
      if (connecting) return;
      setConnecting(true);
      try {
        const connected = await connectPlatformGames();
        if (!connected) {
          Alert.alert(
            'Game Center',
            'Sign in to Game Center in the Settings app to see your achievements and leaderboards there.'
          );
          return;
        }
        await platformGames.showDashboard(mode);
      } finally {
        setConnecting(false);
      }
    },
    [connecting]
  );

  const handleTilePress = useCallback((item: AchievementProgressView) => {
    if (item.unlocked) {
      Alert.alert(`${item.emoji} ${item.title}`, item.description, [
        { text: 'Close', style: 'cancel' },
        { text: 'Share', onPress: () => shareText(achievementShareMessage(item)) },
      ]);
    } else {
      Alert.alert(item.title, `${item.description}\n\nProgress: ${item.current}/${item.target}`);
    }
  }, []);

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.headerButton}
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/dashboard' as any))}
          accessibilityLabel="Go back"
          accessibilityRole="button"
        >
          <Ionicons name="chevron-back" size={24} color={Colors.text.primary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Achievements</Text>
        <TouchableOpacity
          style={styles.headerButton}
          onPress={() => shareText(summaryShareMessage(unlockedCount, all.length, state?.stats.bestStreak ?? 0))}
          accessibilityLabel="Share your achievements"
          accessibilityRole="button"
          testID="achievements-share"
        >
          <Ionicons name="share-social-outline" size={22} color={Colors.primary} />
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + Spacing.xl }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.summary}>
          <Text style={styles.summaryNumber}>
            {unlockedCount}
            <Text style={styles.summaryTotal}>/{all.length}</Text>
          </Text>
          <Text style={styles.summaryLabel}>unlocked</Text>
          <ProgressBar fraction={all.length ? unlockedCount / all.length : 0} color={Colors.secondary} />
        </View>

        <KitoScreenChat
          kind="achievements"
          data={
            loading
              ? null
              : {
                  unlocked: unlockedCount,
                  total: all.length,
                  next_badge: next[0]?.title ?? null,
                  next_progress: next[0] ? `${next[0].current}/${next[0].target}` : null,
                  best_streak_days: state?.stats.bestStreak ?? null,
                }
          }
          fallbackQuestion={
            next[0]
              ? `You're ${next[0].current}/${next[0].target} on ${next[0].title}. Want to go for it today?`
              : `You've unlocked ${unlockedCount} of ${all.length}. Which badge do you want next?`
          }
          chips={['Yes, help me get it', 'Which is easiest?', 'Just looking']}
          action={{ label: 'Start a 10-min session', onPress: () => router.push('/study-lock' as any) }}
          onMessages={setKitoMessages}
        />

        {next.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Next up</Text>
            <View style={styles.card}>
              {next.map((item, index) => (
                <View key={item.id} style={index > 0 && styles.nextDivider}>
                  <NextUpRow item={item} />
                </View>
              ))}
            </View>
          </View>
        )}

        {gamesService && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{gamesService}</Text>
            <View style={styles.platformRow}>
              <TouchableOpacity
                style={styles.platformButton}
                onPress={() => openPlatform('leaderboards')}
                disabled={connecting}
                testID="open-leaderboards"
              >
                <Ionicons name="podium-outline" size={20} color={Colors.primary} />
                <Text style={styles.platformText}>Leaderboards</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.platformButton}
                onPress={() => openPlatform('achievements')}
                disabled={connecting}
                testID="open-platform-achievements"
              >
                <Ionicons name="trophy-outline" size={20} color={Colors.primary} />
                <Text style={styles.platformText}>Achievements</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>All achievements</Text>
          {!loading && (
            <View style={styles.grid}>
              {sorted.map((item) => (
                <Tile key={item.id} item={item} onPress={() => handleTilePress(item)} />
              ))}
            </View>
          )}
        </View>

        {!loading && <HolaAdSlot messages={kitoMessages} context={adContext} />}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.background.primary },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  headerButton: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontFamily: 'Urbanist_600SemiBold', fontSize: 20, color: Colors.text.primary },
  content: { paddingHorizontal: Spacing.md },

  summary: { alignItems: 'center', paddingVertical: Spacing.md },
  summaryNumber: { fontFamily: 'Urbanist_700Bold', fontSize: 44, color: Colors.text.primary },
  summaryTotal: { fontSize: 24, color: Colors.text.secondary },
  summaryLabel: { fontFamily: 'Syne_400Regular', fontSize: 14, color: Colors.text.secondary, marginBottom: Spacing.sm },

  section: { marginTop: Spacing.lg },
  sectionTitle: {
    fontFamily: 'Urbanist_600SemiBold',
    fontSize: 18,
    color: Colors.text.primary,
    marginBottom: Spacing.sm,
  },
  card: {
    backgroundColor: Colors.background.secondary,
    borderRadius: 12,
    borderWidth: 2,
    borderBottomWidth: 5,
    borderColor: Colors.ui.border,
    paddingHorizontal: Spacing.md,
  },

  nextRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: Spacing.md, gap: Spacing.md },
  nextDivider: { borderTopWidth: 1, borderTopColor: Colors.ui.divider },
  nextIcon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  nextBody: { flex: 1 },
  nextTitleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: Spacing.sm },
  nextTitle: { flex: 1, fontFamily: 'Urbanist_600SemiBold', fontSize: 16, color: Colors.text.primary },
  nextCount: { fontFamily: 'Syne_500Medium', fontSize: 13, color: Colors.primary },
  nextDescription: {
    fontFamily: 'Syne_400Regular',
    fontSize: 13,
    color: Colors.text.secondary,
    marginTop: 2,
    marginBottom: Spacing.sm,
  },

  track: { height: 8, borderRadius: 4, backgroundColor: Colors.ui.divider, overflow: 'hidden', alignSelf: 'stretch' },
  fill: { height: 8, borderRadius: 4 },

  platformRow: { flexDirection: 'row', gap: Spacing.sm },
  platformButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.background.secondary,
    borderRadius: 12,
    borderWidth: 2,
    borderBottomWidth: 5,
    borderColor: Colors.ui.border,
    paddingVertical: Spacing.md,
  },
  platformText: { fontFamily: 'Syne_500Medium', fontSize: 14, color: Colors.text.primary },

  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  tile: {
    width: '48.5%',
    backgroundColor: Colors.background.secondary,
    borderRadius: 12,
    borderWidth: 2,
    borderBottomWidth: 5,
    borderColor: Colors.ui.border,
    padding: Spacing.md,
    marginBottom: Spacing.sm,
    alignItems: 'center',
  },
  tileIcon: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.sm,
  },
  tileTitle: { fontFamily: 'Urbanist_600SemiBold', fontSize: 15, color: Colors.text.primary, textAlign: 'center' },
  lockedText: { color: Colors.text.secondary },
  tileDescription: {
    fontFamily: 'Syne_400Regular',
    fontSize: 12,
    color: Colors.text.secondary,
    textAlign: 'center',
    marginTop: 2,
    minHeight: 32,
  },
  tileProgress: { alignSelf: 'stretch', marginTop: Spacing.sm, alignItems: 'center', gap: 4 },
  tileCount: { fontFamily: 'Syne_500Medium', fontSize: 12, color: Colors.text.secondary },
  unlockedRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: Spacing.sm },
  unlockedText: { fontFamily: 'Syne_500Medium', fontSize: 12 },
});
