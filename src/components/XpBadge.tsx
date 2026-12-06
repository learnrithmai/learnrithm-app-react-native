/**
 * XpBadge — compact tappable XP pill for the dashboard header (next to StreakBadge).
 *
 * Same size/shape as the StreakBadge pill so the header reads as a matched pair:
 *   [👤]  [🔥 366]  [★ 1,922]  [💎 Go Pro]  [⚙️]
 *
 * Tap navigates to /leaderboard (full XP leaderboard page).
 * Shows the user's total XP as a gold star and number on a light pill.
 */
import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { useRouter } from 'expo-router';
import { useUserProgress } from '@/hooks/useUserProgress';

const GOLD = '#E39B00';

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
    height: 32,
    borderRadius: 16,
    paddingHorizontal: 10,
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderBottomWidth: 4,
    borderColor: '#E1E1E2',
  },
  star: {
    color: GOLD,
    fontSize: 14,
    marginRight: 4,
    fontWeight: '700',
  },
  number: {
    color: GOLD,
    fontWeight: '800',
    fontSize: 13,
    letterSpacing: 0.2,
  },
});
