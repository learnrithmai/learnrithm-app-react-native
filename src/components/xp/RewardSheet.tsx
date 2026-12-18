/**
 * The reward moment. Every XP award the server pays (quiz, lesson, study
 * session, course, assignment, live quiz, certificate, daily task) lands here
 * through the reward bus: XP counts up, then the lines that changed it, the
 * coins, a level-up and its unlock, and any league move.
 *
 * RewardSheetHost is mounted once in the root layout and shows awards one at
 * a time.
 */
import React, { useEffect, useRef, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Mascot from '@/components/mascot/Mascot';
import AppButton from '@/components/AppButton';
import { haptic } from '@/lib/haptics';
import { Colors, Spacing } from '@/styles/theme';
import { breakdownLines, rankChangeText } from '@/lib/xp/normalize';
import { subscribeRewards, type RewardEvent } from '@/lib/xp/rewardBus';
import type { XpAward } from '@/lib/xp/types';
import { useUserProgress } from '@/hooks/useUserProgress';

const COUNT_MS = 900;

function useCountUp(target: number, run: boolean): number {
  const [value, setValue] = useState(run ? 0 : target);
  useEffect(() => {
    if (!run) {
      setValue(target);
      return;
    }
    let raf: ReturnType<typeof requestAnimationFrame> | null = null;
    const start = Date.now();
    const step = () => {
      const t = Math.min(1, (Date.now() - start) / COUNT_MS);
      const eased = 1 - Math.pow(1 - t, 3);
      setValue(Math.round(target * eased));
      if (t < 1) raf = requestAnimationFrame(step);
    };
    setValue(0);
    raf = requestAnimationFrame(step);
    return () => {
      if (raf != null) cancelAnimationFrame(raf);
    };
  }, [target, run]);
  return value;
}

export function RewardSheetContent({
  award,
  title,
  streakDays,
  onClose,
  animate = true,
}: {
  award: XpAward;
  title: string;
  streakDays?: number;
  onClose: () => void;
  animate?: boolean;
}) {
  const xp = useCountUp(award.xp, animate);
  const lines = breakdownLines(award, streakDays);
  const rank = rankChangeText(award.league);
  const levelUp = award.level.leveledUp;
  const unlock = award.unlocks[0] ?? null;

  return (
    <View testID="reward-sheet">
      <View style={styles.top}>
        <Mascot mood={levelUp ? 'dance' : 'cheer'} size={104} />
        <View style={styles.topText}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.xp} accessibilityLabel={`${award.xp} XP earned`}>
            +{xp} <Text style={styles.xpUnit}>XP</Text>
          </Text>
        </View>
      </View>

      {lines.length > 1 || (lines.length === 1 && lines[0].key !== 'base') ? (
        <View style={styles.card}>
          {lines.map((l, i) => (
            <View key={l.key} style={[styles.line, i > 0 && styles.lineDivider]}>
              <Text style={[styles.lineLabel, l.key === 'cap' && styles.muted]}>{l.label}</Text>
              <Text style={[styles.lineValue, l.key === 'cap' && styles.muted]}>{l.value}</Text>
            </View>
          ))}
        </View>
      ) : null}

      <View style={styles.chips}>
        {award.coins > 0 && (
          <View style={styles.chip}>
            <Ionicons name="ellipse" size={14} color={Colors.warning} />
            <Text style={styles.chipText}>+{award.coins} coins</Text>
          </View>
        )}
        {rank && (
          <View style={styles.chip}>
            <Ionicons name="trending-up" size={16} color={Colors.secondary} />
            <Text style={styles.chipText}>{rank}</Text>
          </View>
        )}
      </View>

      {levelUp && (
        <View style={[styles.card, styles.levelCard]} testID="reward-level-up">
          <View style={styles.levelBadge}>
            <Text style={styles.levelBadgeText}>{award.level.after}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.levelTitle}>Level {award.level.after}</Text>
            <Text style={styles.levelBody}>
              {unlock ? `You unlocked ${unlock.name}.` : 'Keep going, the next level is closer than it looks.'}
            </Text>
          </View>
        </View>
      )}

      <AppButton title="Continue" onPress={onClose} style={{ marginTop: Spacing.md }} testID="reward-continue" />
    </View>
  );
}

export default function RewardSheetHost() {
  const insets = useSafeAreaInsets();
  const [queue, setQueue] = useState<RewardEvent[]>([]);
  const { currentStreak } = useUserProgress({ fetchOnMount: false });
  const current = queue[0] ?? null;
  const shownId = useRef<number | null>(null);

  useEffect(() => subscribeRewards((e) => setQueue((q) => (q.length > 4 ? q : [...q, e]))), []);

  useEffect(() => {
    if (!current || shownId.current === current.id) return;
    shownId.current = current.id;
    haptic.countUp(COUNT_MS);
    if (current.award.level.leveledUp || current.award.unlocks.length > 0) {
      const t = setTimeout(() => haptic.celebrate(), COUNT_MS);
      return () => clearTimeout(t);
    }
  }, [current]);

  const close = () => setQueue((q) => q.slice(1));

  return (
    <Modal visible={!!current} transparent animationType="slide" onRequestClose={close} statusBarTranslucent>
      <Pressable style={styles.backdrop} onPress={close} accessibilityLabel="Close" />
      {current && (
        <View style={[styles.sheet, { paddingBottom: insets.bottom + Spacing.md }]}>
          <View style={styles.grabber} />
          <RewardSheetContent award={current.award} title={current.title} streakDays={currentStreak} onClose={close} />
        </View>
      )}
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(10, 9, 16, 0.45)' },
  sheet: {
    backgroundColor: Colors.background.primary,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.sm,
  },
  grabber: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: Colors.ui.border, marginBottom: Spacing.sm },
  top: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  topText: { flex: 1 },
  title: { fontFamily: 'Urbanist_600SemiBold', fontSize: 18, color: Colors.text.secondary },
  xp: { fontFamily: 'Urbanist_700Bold', fontSize: 48, color: Colors.text.primary },
  xpUnit: { fontSize: 24, color: Colors.primary },
  card: {
    backgroundColor: Colors.background.secondary,
    borderRadius: 12,
    borderWidth: 2,
    borderBottomWidth: 5,
    borderColor: Colors.ui.border,
    paddingHorizontal: Spacing.md,
    marginTop: Spacing.md,
  },
  line: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 10, gap: Spacing.sm },
  lineDivider: { borderTopWidth: 1, borderTopColor: Colors.ui.divider },
  lineLabel: { flex: 1, fontFamily: 'Syne_500Medium', fontSize: 14, color: Colors.text.primary },
  lineValue: { fontFamily: 'Urbanist_700Bold', fontSize: 16, color: Colors.primary },
  muted: { color: Colors.text.tertiary },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm, marginTop: Spacing.md },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 1000,
    borderWidth: 2,
    borderColor: Colors.ui.border,
    backgroundColor: Colors.background.secondary,
  },
  chipText: { fontFamily: 'Urbanist_600SemiBold', fontSize: 14, color: Colors.text.primary },
  levelCard: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, paddingVertical: Spacing.md, borderColor: Colors.warning },
  levelBadge: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: Colors.warning,
    borderBottomWidth: 4,
    borderBottomColor: Colors.warningDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  levelBadgeText: { fontFamily: 'Urbanist_700Bold', fontSize: 20, color: Colors.text.primary },
  levelTitle: { fontFamily: 'Urbanist_700Bold', fontSize: 18, color: Colors.text.primary },
  levelBody: { fontFamily: 'Syne_400Regular', fontSize: 13, color: Colors.text.secondary, marginTop: 2 },
});
