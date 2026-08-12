/**
 * XpLevelHeader
 *
 * Prominent XP/Level banner for the dashboard: level badge, total XP, a progress
 * bar to the next level, and a "X XP to level N+1" near-miss nudge (goal-gradient).
 * Reads live data from the server via `useUserProgress()` (GET /user/progress).
 */
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useUserProgress } from '@/hooks/useUserProgress';
import { Colors } from '@/styles/theme';

const ACCENT = '#7C5CFC'; // XP/level accent (purple)
const GOLD = '#F5A623';   // streak/near-miss accent

export default function XpLevelHeader() {
  const { currentLevel, currentXp, xpToNextLevel, levelProgressPct } = useUserProgress();
  const pct = Math.min(100, Math.max(0, Math.round(levelProgressPct || 0)));

  return (
    <View style={styles.card}>
      <View style={styles.row}>
        <View style={styles.levelBadge}>
          <Text style={styles.levelStar}>★</Text>
          <Text style={styles.levelNum}>{currentLevel || 1}</Text>
        </View>

        <View style={styles.info}>
          <Text style={styles.levelLabel}>Level {currentLevel || 1}</Text>
          <Text style={styles.xpText}>{Number(currentXp || 0).toLocaleString()} XP</Text>
        </View>

        <View style={styles.toNext}>
          <Ionicons name="flame" size={13} color={GOLD} />
          <Text style={styles.toNextText}>
            {Number(xpToNextLevel || 0).toLocaleString()} to L{(currentLevel || 1) + 1}
          </Text>
        </View>
      </View>

      <View style={styles.barBg}>
        <View style={[styles.barFill, { width: `${pct}%` }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginHorizontal: 16,
    marginTop: 12,
    padding: 12,
    borderRadius: 14,
    backgroundColor: '#161228',
    borderWidth: 1,
    borderColor: 'rgba(124, 92, 252, 0.45)',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  levelBadge: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: ACCENT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  levelStar: {
    position: 'absolute',
    top: 4,
    color: GOLD,
    fontSize: 9,
  },
  levelNum: {
    color: '#fff',
    fontWeight: '800',
    fontSize: 16,
    marginTop: 3,
  },
  info: {
    marginLeft: 10,
    flex: 1,
  },
  levelLabel: {
    color: Colors.text?.primary || '#fff',
    fontWeight: '700',
    fontSize: 14,
  },
  xpText: {
    color: Colors.text?.secondary || '#B0B0C0',
    fontSize: 12,
    marginTop: 1,
  },
  toNext: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  toNextText: {
    color: GOLD,
    fontSize: 11,
    marginLeft: 3,
    fontWeight: '600',
  },
  barBg: {
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(255,255,255,0.12)',
    marginTop: 10,
    overflow: 'hidden',
  },
  barFill: {
    height: 6,
    borderRadius: 3,
    backgroundColor: ACCENT,
  },
});
