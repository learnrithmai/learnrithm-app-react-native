/**
 * "Join our WhatsApp community" card.
 *
 * WhatsApp is THE dominant platform across Learnrithm's markets (Nigeria,
 * Kenya, Zimbabwe, Malawi — all WhatsApp-first countries), so a channel
 * invite belongs in the app itself. The channel URL is a WhatsApp universal
 * link: tapping it opens WhatsApp natively with the channel loaded and the
 * Join button one tap away.
 *
 * Placed on the dashboard (bottom of scroll) and in Settings → About.
 */
import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Linking } from 'react-native';
import { Typography, Spacing, BorderRadius } from '@/styles/theme';
import { logEngagementEvent } from '@/services/analytics';

// Learnrithm AI (SC X26) WhatsApp channel
const WHATSAPP_CHANNEL_URL = 'https://whatsapp.com/channel/0029Var9cUOBvvsnbSVAY141';

/** WhatsApp brand green — instantly recognizable to every African user. */
const WHATSAPP_GREEN = '#25D366';
const WHATSAPP_DARK = '#075E54';

export default function WhatsAppJoinCard({ compact = false }: { compact?: boolean }) {
  const handleJoin = () => {
    logEngagementEvent('WHATSAPP_CHANNEL_OPENED', { source: compact ? 'settings' : 'dashboard' })
      .catch(() => {});
    Linking.openURL(WHATSAPP_CHANNEL_URL).catch((err) => {
      console.warn('[WhatsAppJoinCard] Could not open WhatsApp:', err);
    });
  };

  if (compact) {
    // Settings row variant — icon + text + chevron
    return (
      <TouchableOpacity style={styles.compactRow} onPress={handleJoin} activeOpacity={0.7}>
        <View style={styles.compactIcon}>
          <Ionicons name="logo-whatsapp" size={22} color={WHATSAPP_GREEN} />
        </View>
        <View style={styles.compactText}>
          <Text style={styles.compactTitle}>Join our WhatsApp community</Text>
          <Text style={styles.compactSubtitle}>Study tips, updates & support</Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color="rgba(255,255,255,0.4)" />
      </TouchableOpacity>
    );
  }

  // Dashboard card variant — full-width, branded
  return (
    <TouchableOpacity style={styles.card} onPress={handleJoin} activeOpacity={0.85}>
      <View style={styles.iconWrap}>
        <Ionicons name="logo-whatsapp" size={26} color="#fff" />
      </View>
      <View style={styles.textWrap}>
        <Text style={styles.title}>Join our WhatsApp community</Text>
        <Text style={styles.subtitle}>
          Get daily study tips, exam prep advice, and be the first to know about new features.
        </Text>
      </View>
      <View style={styles.joinPill}>
        <Text style={styles.joinText}>Join</Text>
      </View>
    </TouchableOpacity>
  );
}

// Ionicons import separated to avoid circular dependency issues
import { Ionicons } from '@expo/vector-icons';

const styles = StyleSheet.create({
  // Dashboard variant
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    backgroundColor: '#0E2019',
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: 'rgba(37, 211, 102, 0.25)',
    marginHorizontal: Spacing.lg,
    marginTop: Spacing.xl,
    marginBottom: Spacing.lg,
  },
  iconWrap: {
    width: 48,
    height: 48,
    borderRadius: BorderRadius.pill,
    backgroundColor: WHATSAPP_GREEN,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textWrap: {
    flex: 1,
    gap: 2,
  },
  title: {
    color: '#fff',
    fontSize: Typography.fontSize.md,
    fontWeight: '700',
  },
  subtitle: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: Typography.fontSize.sm,
    lineHeight: 18,
  },
  joinPill: {
    backgroundColor: 'rgba(37, 211, 102, 0.2)',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs + 2,
    borderRadius: BorderRadius.pill,
  },
  joinText: {
    color: WHATSAPP_GREEN,
    fontSize: Typography.fontSize.sm,
    fontWeight: '700',
  },

  // Settings compact variant
  // Compact variant (Settings) — renders on the app's LIGHT background
  // (#FAF9F6). Dark text + its own white card surface so it reads cleanly.
  compactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.lg,
    backgroundColor: '#FFFFFF',
    borderRadius: BorderRadius.lg,
    marginTop: Spacing.sm,
  },
  compactIcon: {
    width: 40,
    height: 40,
    borderRadius: BorderRadius.pill,
    backgroundColor: 'rgba(37, 211, 102, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  compactText: {
    flex: 1,
    gap: 2,
  },
  compactTitle: {
    color: '#0A0910',
    fontSize: Typography.fontSize.md,
    fontWeight: '600',
  },
  compactSubtitle: {
    color: 'rgba(10, 9, 16, 0.55)',
    fontSize: Typography.fontSize.sm,
  },
});
