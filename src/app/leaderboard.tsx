/**
 * XP Leaderboard Screen (/leaderboard)
 *
 * Tap the ★ XP badge in the dashboard header to get here.
 * Shows ranked users by total XP, highlights the current user's row,
 * and scrolls them into view.
 *
 * Light mode, Duolingo-inspired design:
 *  - Blue accent (#0269E0) for the current user's row
 *  - Gold (#FFC800) for top 3 crowns
 *  - Clean white cards with #E5E5E5 hairline borders
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  FlatList,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
} from 'react-native-reanimated';
import { quizApi } from '@/lib/api/client';
import { haptic } from '@/lib/haptics';
import { playRankMoment } from '@/lib/haptics/moments';

const ACCENT = '#0269E0';
const GOLD = '#FFC800';
const SILVER = '#C0C0C0';
const BRONZE = '#CD7F32';

interface LeaderboardEntry {
  rank: number;
  userId: string;
  name: string | null;
  image: string | null;
  level: number;
  xp: number;
  isMe: boolean;
}

const PRESS_SPRING = { damping: 18, stiffness: 350, mass: 0.7 };

export default function LeaderboardScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(false);
  const listRef = useRef<FlatList>(null);

  const load = useCallback(async () => {
    try {
      setError(false);
      const res = await quizApi.getGlobalLeaderboard();
      // getGlobalLeaderboard returns { success, leaderboard: [...] } — read the
      // leaderboard array directly (the backend shape is normalized in the client).
      const list: LeaderboardEntry[] = (res?.leaderboard ?? []).map((e: any, i: number) => ({
        rank: e.rank ?? i + 1,
        userId: e.userId ?? '',
        name: e.name ?? 'Unknown',
        image: e.image ?? null,
        level: Number(e.currentLevel ?? e.level ?? 1),
        xp: Number(e.xp ?? e.currentXp ?? 0),
        isMe: !!e.isMe,
      }));
      setEntries(list);

      // Scroll to the current user's position
      const myIndex = list.findIndex((e) => e.isMe);
      // Climbed since the last visit → celebrate (once per improvement).
      if (myIndex >= 0) void playRankMoment(list[myIndex].rank);
      if (myIndex > 5 && listRef.current) {
        setTimeout(() => {
          listRef.current?.scrollToIndex({
            index: myIndex,
            animated: false,
            viewPosition: 0.4,
          });
        }, 300);
      }
    } catch (e) {
      console.error('[Leaderboard] load failed:', e);
      setError(true);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const onRefresh = useCallback(() => {
    haptic.tap();
    setRefreshing(true);
    load();
  }, [load]);

  const renderRow = ({ item, index }: { item: LeaderboardEntry; index: number }) => {
    const isTop3 = item.rank <= 3;
    const crownColor = item.rank === 1 ? GOLD : item.rank === 2 ? SILVER : BRONZE;

    return (
      <View
        style={[
          styles.row,
          item.isMe && styles.rowMe,
          index === entries.length - 1 && styles.rowLast,
        ]}
      >
        {/* Rank */}
        <View style={styles.rankCol}>
          {isTop3 ? (
            <Ionicons name="trophy" size={20} color={crownColor} />
          ) : (
            <Text style={styles.rankNum}>{item.rank}</Text>
          )}
        </View>

        {/* Avatar */}
        <View style={[styles.avatar, item.isMe && styles.avatarMe]}>
          <Text style={styles.avatarText}>
            {(item.name || '?').charAt(0).toUpperCase()}
          </Text>
        </View>

        {/* Name + Level */}
        <View style={styles.nameCol}>
          <Text style={styles.nameText} numberOfLines={1}>
            {item.name || 'Unknown'}
            {item.isMe ? ' (You)' : ''}
          </Text>
          <Text style={styles.levelText}>Level {item.level}</Text>
        </View>

        {/* XP */}
        <Text style={[styles.xpText, item.isMe && styles.xpTextMe]}>
          {item.xp.toLocaleString()} XP
        </Text>
      </View>
    );
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <Pressable
          onPress={() => {
            haptic.tap();
            router.back();
          }}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <Ionicons name="chevron-back" size={28} color="#4B4B4B" />
        </Pressable>
        <Text style={styles.title}>XP Leaderboard</Text>
        <View style={{ width: 28 }} />
      </View>

      {/* Top 3 podium (decorative) */}
      {entries.length >= 3 && !loading && (
        <View style={styles.podiumRow}>
          {[1, 0, 2].map((podiumIdx) => {
            const e = entries[podiumIdx];
            if (!e) return <View key={podiumIdx} style={{ flex: 1 }} />;
            const isFirst = podiumIdx === 0;
            const medal = isFirst ? '🥇' : podiumIdx === 1 ? '🥈' : '🥉';
            return (
              <View
                key={podiumIdx}
                style={[
                  styles.podiumCol,
                  isFirst && styles.podiumFirst,
                ]}
              >
                <Text style={styles.podiumMedal}>{medal}</Text>
                <View style={[styles.podiumAvatar, isFirst && styles.podiumAvatarFirst]}>
                  <Text style={styles.podiumAvatarText}>
                    {(e.name || '?').charAt(0).toUpperCase()}
                  </Text>
                </View>
                <Text style={styles.podiumName} numberOfLines={1}>{e.name || 'Unknown'}</Text>
                <Text style={styles.podiumXp}>{e.xp.toLocaleString()} XP</Text>
              </View>
            );
          })}
        </View>
      )}

      {/* List */}
      {loading ? (
        <ActivityIndicator color={ACCENT} style={{ flex: 1 }} />
      ) : error ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>Couldn't load leaderboard.</Text>
          <Text style={styles.errorSub}>Check your connection and pull down to refresh.</Text>
        </View>
      ) : (
        <FlatList
          ref={listRef}
          data={entries}
          keyExtractor={(item) => item.userId || String(item.rank)}
          renderItem={renderRow}
          onScrollToIndexFailed={() => {}}
          contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[ACCENT]} />
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F7F7F7' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E5E5',
  },
  title: { fontSize: 18, fontWeight: '700', color: '#4B4B4B' },

  // --- Podium ---
  podiumRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'center',
    paddingVertical: 20,
    paddingHorizontal: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E5E5',
    gap: 8,
  },
  podiumCol: { flex: 1, alignItems: 'center', paddingBottom: 12 },
  podiumFirst: { paddingBottom: 20 },
  podiumMedal: { fontSize: 28, marginBottom: 6 },
  podiumAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#E5E5E5',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  podiumAvatarFirst: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: GOLD,
  },
  podiumAvatarText: { fontSize: 20, fontWeight: '800', color: '#4B4B4B' },
  podiumName: { fontSize: 13, fontWeight: '700', color: '#4B4B4B', textAlign: 'center' },
  podiumXp: { fontSize: 11, color: '#777777', marginTop: 2 },

  // --- List rows ---
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 16,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F0',
  },
  rowMe: {
    backgroundColor: 'rgba(2, 105, 224, 0.06)',
    borderLeftWidth: 3,
    borderLeftColor: ACCENT,
  },
  rowLast: { borderBottomWidth: 0 },
  rankCol: { width: 36, alignItems: 'center' },
  rankNum: { fontSize: 16, fontWeight: '700', color: '#777777' },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#E5E5E5',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  avatarMe: { backgroundColor: ACCENT },
  avatarText: { fontSize: 15, fontWeight: '800', color: '#4B4B4B' },
  nameCol: { flex: 1 },
  nameText: { fontSize: 15, fontWeight: '600', color: '#4B4B4B' },
  levelText: { fontSize: 11, color: '#777777', marginTop: 1 },
  xpText: { fontSize: 14, fontWeight: '700', color: '#4B4B4B' },
  xpTextMe: { color: ACCENT },

  // --- Error ---
  errorBox: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32 },
  errorText: { fontSize: 16, fontWeight: '600', color: '#4B4B4B' },
  errorSub: { fontSize: 13, color: '#777777', marginTop: 4, textAlign: 'center' },
});
