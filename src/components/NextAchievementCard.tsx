/**
 * Dashboard teaser: the achievement closest to unlocking, with its progress
 * bar. Tapping opens the full Achievements screen.
 */
import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useAchievements } from '@/hooks/useAchievements';
import { Colors, Spacing } from '@/styles/theme';

export default function NextAchievementCard() {
  const router = useRouter();
  const { next, unlockedCount, all } = useAchievements(1);
  const target = next[0];
  if (!target) return null;

  const remaining = target.target - target.current;

  return (
    <TouchableOpacity
      style={styles.card}
      activeOpacity={0.85}
      onPress={() => router.push('/achievements' as any)}
      accessibilityRole="button"
      accessibilityLabel={`Next achievement: ${target.title}. ${target.current} of ${target.target}. Open achievements.`}
      testID="dashboard-next-achievement"
    >
      <View style={styles.icon}>
        <Ionicons name={target.icon as any} size={22} color={Colors.primary} />
      </View>
      <View style={styles.body}>
        <View style={styles.titleRow}>
          <Text style={styles.title} numberOfLines={1}>
            Next up: {target.title}
          </Text>
          <Text style={styles.count}>
            {unlockedCount}/{all.length}
          </Text>
        </View>
        <Text style={styles.subtitle} numberOfLines={1}>
          {remaining === 1 ? 'One more to go' : `${remaining} to go`} · {target.description}
        </Text>
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${Math.max(4, Math.round(target.fraction * 100))}%` }]} />
        </View>
      </View>
      <Ionicons name="chevron-forward" size={18} color={Colors.text.secondary} />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.background.secondary,
    borderRadius: 12,
    padding: Spacing.md,
    marginBottom: Spacing.lg,
    borderWidth: 2,
    borderBottomWidth: 5,
    borderColor: Colors.ui.border,
    gap: Spacing.md,
  },
  icon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { flex: 1 },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.sm },
  title: { flex: 1, fontFamily: 'Urbanist_600SemiBold', fontSize: 16, color: Colors.text.primary },
  count: { fontFamily: 'Syne_500Medium', fontSize: 12, color: Colors.text.secondary },
  subtitle: { fontFamily: 'Syne_400Regular', fontSize: 13, color: Colors.text.secondary, marginTop: 2 },
  track: {
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.ui.divider,
    marginTop: Spacing.sm,
    overflow: 'hidden',
  },
  fill: { height: 8, borderRadius: 4, backgroundColor: Colors.primary },
});
