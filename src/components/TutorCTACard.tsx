import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Typography, Spacing, BorderRadius } from '@/styles/theme';

/** "Talk to your teacher" CTA card — placed at the TOP of the lesson content
 *  (directly under the title) so every student sees it before reading. */
export default function TutorCTACard({ onPress }: { onPress: () => void }) {
  return (
    <TouchableOpacity style={styles.card} onPress={onPress} activeOpacity={0.85}>
      {/* Green accent bar — draws the eye immediately */}
      <View style={styles.accentBar} />
      <View style={styles.iconWrap}>
        <Ionicons name="videocam" size={24} color="#0B1210" />
      </View>
      <View style={styles.textWrap}>
        <Text style={styles.title}>Talk to your teacher</Text>
        <Text style={styles.subtitle}>
          Olivia is ready to teach you this lesson 1-on-1 — just talk to her.
        </Text>
      </View>
      <View style={styles.ctaArrow}>
        <Text style={styles.ctaText}>Start</Text>
        <Ionicons name="arrow-forward" size={16} color="#4ADE80" />
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    backgroundColor: '#12211C',
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    marginTop: Spacing.md,
    marginBottom: Spacing.lg,
    // Subtle green border makes it pop against the lesson content
    borderWidth: 1,
    borderColor: 'rgba(74, 222, 128, 0.3)',
    overflow: 'hidden',
  },
  accentBar: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 4,
    backgroundColor: '#4ADE80',
  },
  iconWrap: {
    width: 48,
    height: 48,
    borderRadius: BorderRadius.pill,
    backgroundColor: '#4ADE80',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: Spacing.xs,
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
    color: 'rgba(255,255,255,0.65)',
    fontSize: Typography.fontSize.sm,
    lineHeight: 18,
  },
  ctaArrow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(74, 222, 128, 0.15)',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs + 2,
    borderRadius: BorderRadius.pill,
  },
  ctaText: {
    color: '#4ADE80',
    fontSize: Typography.fontSize.sm,
    fontWeight: '700',
  },
});
