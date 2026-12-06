/**
 * XpLevelHeader
 *
 * The dashboard's hero: the mascot greets the learner and tells them how far
 * the next level is, above a thick level bar. Reads live data from the server
 * via `useUserProgress()` (GET /user/progress).
 */
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useUserProgress } from '@/hooks/useUserProgress';
import { Colors, Spacing } from '@/styles/theme';
import MascotSays from '@/components/mascot/MascotSays';

const GOLD = '#FFC107';
const GOLD_EDGE = '#E0A800';

export default function XpLevelHeader({ name, compact }: { name?: string; compact?: boolean }) {
  const { currentLevel, currentXp, xpToNextLevel, levelProgressPct } = useUserProgress();
  const level = currentLevel || 1;
  const pct = Math.min(100, Math.max(0, Math.round(levelProgressPct || 0)));
  const toNext = Number(xpToNextLevel || 0);
  // Close to the next level reads as a cheer, otherwise a friendly wave.
  const nearlyThere = pct >= 80;

  return (
    <View style={styles.wrap}>
      {!compact && <MascotSays
        text={name ? `Good to see you, ${name}!` : 'Good to see you!'}
        detail={
          toNext > 0
            ? `${toNext.toLocaleString()} XP to Level ${level + 1}. ${nearlyThere ? 'So close!' : "Let's go."}`
            : 'Ready for today?'
        }
        mood={nearlyThere ? 'cheer' : 'wave'}
        style={styles.says}
      />}

      <View style={styles.levelRow}>
        <View style={styles.levelBadge}>
          <Text style={styles.levelNum}>{level}</Text>
        </View>
        <View style={styles.barColumn}>
          <View style={styles.barLabels}>
            <Text style={styles.levelLabel}>Level {level}</Text>
            <Text style={styles.xpText}>{Number(currentXp || 0).toLocaleString()} XP</Text>
          </View>
          <View
            style={styles.barBg}
            accessibilityRole="progressbar"
            accessibilityValue={{ min: 0, max: 100, now: pct }}
          >
            <View style={[styles.barFill, { width: `${Math.max(pct, 6)}%` }]}>
              <View style={styles.barShine} />
            </View>
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    marginTop: Spacing.sm,
    marginBottom: Spacing.md,
  },
  says: {
    marginBottom: Spacing.md,
  },
  levelRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  levelBadge: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: GOLD,
    borderWidth: 2,
    borderBottomWidth: 5,
    borderColor: GOLD_EDGE,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.sm + 2,
  },
  levelNum: {
    fontFamily: 'Urbanist_700Bold',
    fontSize: 18,
    color: Colors.text.primary,
  },
  barColumn: {
    flex: 1,
  },
  barLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginBottom: 6,
  },
  levelLabel: {
    fontFamily: 'Urbanist_700Bold',
    fontSize: 15,
    color: Colors.text.primary,
  },
  xpText: {
    fontFamily: 'Urbanist_600SemiBold',
    fontSize: 13,
    color: Colors.text.secondary,
  },
  barBg: {
    height: 18,
    borderRadius: 9,
    backgroundColor: Colors.ui.border,
    overflow: 'hidden',
  },
  barFill: {
    height: 18,
    borderRadius: 9,
    backgroundColor: GOLD,
  },
  // The lighter strip along the top of the fill.
  barShine: {
    height: 5,
    borderRadius: 3,
    marginTop: 4,
    marginHorizontal: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.45)',
  },
});
