/**
 * Coin balance pill for the dashboard header, matched to XpBadge. Opens the shop.
 */
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useUserProgress } from '@/hooks/useUserProgress';
import { haptic } from '@/lib/haptics';
import { Colors } from '@/styles/theme';

export function CoinGlyph({ size = 14 }: { size?: number }) {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: Colors.warning,
        borderWidth: Math.max(1.5, size / 8),
        borderColor: Colors.warningDark,
      }}
    />
  );
}

export default function CoinBadge() {
  const { coins, economy } = useUserProgress();
  const router = useRouter();
  const value = Math.max(0, Math.floor(economy?.coins ?? coins ?? 0));
  return (
    <Pressable
      style={styles.pill}
      onPress={() => {
        haptic.tap();
        router.push('/shop' as any);
      }}
      accessibilityRole="button"
      accessibilityLabel={`${value} coins. Open the shop.`}
      hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
      testID="dashboard-coin-badge"
    >
      <CoinGlyph />
      <Text style={styles.number} numberOfLines={1}>
        {value.toLocaleString()}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 32,
    borderRadius: 16,
    paddingHorizontal: 10,
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderBottomWidth: 4,
    borderColor: '#E1E1E2',
  },
  number: { color: Colors.warningDark, fontWeight: '800', fontSize: 13 },
});
