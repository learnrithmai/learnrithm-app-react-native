/**
 * XpBadge — compact tappable XP pill for the dashboard header (next to StreakBadge).
 *
 * Same size/shape as the StreakBadge pill so the header reads as a matched pair:
 *   [👤]  [🔥 366]  [★ 1,922]  [💎 Go Pro]  [⚙️]
 *
 * Tap navigates to /leaderboard (full XP leaderboard page).
 * Shows the user's total XP number in the Duolingo purple (#7C5CFC).
 */
import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { useRouter } from 'expo-router';
import { useUserProgress } from '@/hooks/useUserProgress';

const ACCENT = '#7C5CFC';

export default function XpBadge() {
  const { currentXp } = useUserProgress();
  const router = useRouter();
  const xp = Math.max(0, Math.floor(currentXp || 0));

  return (
    <Pressable
      style={styles.pill}
      onPress={() => router.push('/leaderboard')}
      activeOpacity={0.8}
      accessibilityLabel={`${xp.toLocaleString()} XP. Tap to view leaderboard.`}
      accessibilityRole="button"
      hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
    >
      <Text style={styles.star}>★</Text>
      <Text style={styles.number} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
        {xp.toLocaleString()}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 30,
    borderRadius: 15,
    paddingHorizontal: 10,
    backgroundColor: ACCENT,
    shadowColor: ACCENT,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 3,
  },
  star: {
    color: '#FFD700',
    fontSize: 13,
    marginRight: 4,
    fontWeight: '700',
  },
  number: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 13,
    letterSpacing: 0.2,
  },
});
