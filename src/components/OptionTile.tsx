/**
 * OptionTile — the tappable answer tile used on choice steps.
 *
 * A solid bottom edge makes the tile read as a physical key: pressing it
 * sinks the face onto that edge, and a chosen tile keeps the brand colour.
 * Icons are drawn glyphs in a tinted badge (no emoji), so every tile shares
 * one visual language. Use `layout="grid"` for two-column pickers and
 * `layout="row"` for full-width lists.
 */
import React from 'react';
import { Pressable, StyleSheet, Text, View, type AccessibilityRole } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { BorderRadius, Colors, Spacing } from '@/styles/theme';

export type OptionIcon = { name: keyof typeof Ionicons.glyphMap; tint: string };

const EDGE = 4;

export default function OptionTile({
  label,
  sublabel,
  icon,
  selected = false,
  disabled = false,
  layout = 'grid',
  badge,
  onPress,
  accessibilityRole = 'button',
}: {
  label: string;
  sublabel?: string;
  icon: OptionIcon;
  selected?: boolean;
  disabled?: boolean;
  layout?: 'grid' | 'row';
  /** Small label on the right of a row tile, e.g. "RECOMMENDED". */
  badge?: string;
  onPress: () => void;
  accessibilityRole?: AccessibilityRole;
}) {
  const row = layout === 'row';
  return (
    <Pressable
      onPress={() => {
        Haptics.selectionAsync().catch(() => {});
        onPress();
      }}
      disabled={disabled}
      accessibilityRole={accessibilityRole}
      accessibilityLabel={sublabel ? `${label}, ${sublabel}` : label}
      accessibilityState={{ selected, disabled }}
      style={({ pressed }) => [
        styles.tile,
        row ? styles.tileRow : styles.tileGrid,
        selected && styles.tileSelected,
        // Pressed: the face drops onto its edge.
        pressed && styles.tilePressed,
      ]}
    >
      <View style={[styles.iconBadge, { backgroundColor: `${icon.tint}1F` }, row && styles.iconBadgeRow]}>
        <Ionicons name={icon.name} size={row ? 20 : 24} color={icon.tint} />
      </View>
      <View style={row ? styles.textRow : styles.textGrid}>
        <Text style={[styles.label, !row && styles.center, selected && styles.labelSelected]}>{label}</Text>
        {!!sublabel && <Text style={[styles.sublabel, !row && styles.center]}>{sublabel}</Text>}
      </View>
      {row && !!badge && !selected && (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{badge}</Text>
        </View>
      )}
      {selected && (
        <View style={[styles.check, !row && styles.checkGrid]}>
          <Ionicons name="checkmark" size={14} color="#fff" />
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tile: {
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.lg,
    borderWidth: 2,
    borderBottomWidth: 2 + EDGE,
    borderColor: Colors.ui.border,
  },
  tileGrid: {
    alignItems: 'center',
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.sm,
    minHeight: 124,
    justifyContent: 'center',
  },
  tileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.sm + 4,
    paddingHorizontal: Spacing.md,
  },
  tileSelected: {
    borderColor: Colors.primary,
    backgroundColor: Colors.primaryLight,
  },
  tilePressed: {
    borderBottomWidth: 2,
    marginTop: EDGE,
  },
  iconBadge: {
    width: 48,
    height: 48,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.sm,
  },
  iconBadgeRow: {
    width: 40,
    height: 40,
    borderRadius: 13,
    marginBottom: 0,
    marginRight: Spacing.md,
  },
  textGrid: {
    alignItems: 'center',
  },
  textRow: {
    flex: 1,
  },
  center: {
    textAlign: 'center',
  },
  label: {
    fontFamily: 'Urbanist_600SemiBold',
    fontSize: 16,
    lineHeight: 21,
    color: Colors.text.primary,
  },
  labelSelected: {
    color: Colors.primaryDark,
  },
  sublabel: {
    fontFamily: 'Syne_400Regular',
    fontSize: 12.5,
    lineHeight: 17,
    color: Colors.text.secondary,
    marginTop: 2,
  },
  badge: {
    backgroundColor: `${Colors.secondary}1F`,
    borderRadius: BorderRadius.sm,
    paddingHorizontal: 8,
    paddingVertical: 3,
    marginLeft: Spacing.sm,
  },
  badgeText: {
    fontFamily: 'Urbanist_600SemiBold',
    fontSize: 10.5,
    letterSpacing: 0.6,
    color: Colors.secondary,
  },
  check: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: Spacing.sm,
  },
  checkGrid: {
    position: 'absolute',
    top: 8,
    right: 8,
    marginLeft: 0,
  },
});
