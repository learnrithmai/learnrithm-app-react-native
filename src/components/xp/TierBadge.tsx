/** League tier badge: a coloured shield on a bordered disc, Bronze → Diamond. */
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/styles/theme';

export const TIER_COLORS = [
  { fill: '#CD7F32', edge: '#9C5F23', bg: '#F8EADB' }, // Bronze
  { fill: '#A8A9AD', edge: '#7D7E82', bg: '#F0F0F2' }, // Silver
  { fill: Colors.warning, edge: Colors.warningDark, bg: '#FFF4D1' }, // Gold
  { fill: '#3FB6B0', edge: '#2B8A85', bg: '#E2F5F4' }, // Platinum
  { fill: Colors.primary, edge: Colors.primaryDark, bg: Colors.primaryLight }, // Diamond
];

export function tierColor(tier: number) {
  return TIER_COLORS[Math.max(0, Math.min(TIER_COLORS.length - 1, Math.floor(tier || 0)))];
}

export function TierBadge({ tier, size = 56 }: { tier: number; size?: number }) {
  const c = tierColor(tier);
  return (
    <View
      style={[
        styles.disc,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: c.bg, borderColor: c.edge, borderBottomWidth: Math.max(3, size / 14) },
      ]}
      accessibilityElementsHidden
      importantForAccessibility="no"
    >
      <Ionicons name="shield" size={size * 0.58} color={c.fill} />
      <Text style={[styles.num, { fontSize: size * 0.2, top: size * 0.3 }]}>{Math.floor(tier || 0) + 1}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  disc: { borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  num: { position: 'absolute', fontFamily: 'Urbanist_700Bold', color: Colors.white },
});
