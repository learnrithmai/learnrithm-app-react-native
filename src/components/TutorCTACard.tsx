import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Typography, Spacing, BorderRadius } from '@/styles/theme';

/** "Learn with a live teacher" card shown after the lesson's Key Takeaways. */
export default function TutorCTACard({ onPress }: { onPress: () => void }) {
  return (
    <TouchableOpacity style={styles.card} onPress={onPress} activeOpacity={0.85}>
      <View style={styles.iconWrap}>
        <Ionicons name="headset-outline" size={22} color="#0B1210" />
      </View>
      <View style={styles.textWrap}>
        <Text style={styles.title}>Learn this with a live teacher</Text>
        <Text style={styles.subtitle}>Talk 1-on-1 with your AI teacher about this lesson — she already knows what you're learning. Uses tutor credits.</Text>
      </View>
      <Ionicons name="chevron-forward" size={20} color="rgba(255,255,255,0.6)" />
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
    marginTop: Spacing.xl,
  },
  iconWrap: {
    width: 44,
    height: 44,
    borderRadius: BorderRadius.pill,
    backgroundColor: '#4ADE80',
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
    color: 'rgba(255,255,255,0.65)',
    fontSize: Typography.fontSize.sm,
    lineHeight: 18,
  },
});
