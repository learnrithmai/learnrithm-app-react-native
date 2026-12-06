import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Spacing, BorderRadius } from '@/styles/theme';

/** "Talk to your teacher" card, placed at the top of the lesson content
 *  (directly under the title) so every student sees it before reading. */
export default function TutorCTACard({ onPress }: { onPress: () => void }) {
  return (
    <Pressable
      style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel="Talk to your teacher. Olivia can teach you this lesson one on one."
    >
      <View style={styles.iconWrap}>
        <Ionicons name="videocam" size={22} color="#FFFFFF" />
      </View>
      <View style={styles.textWrap}>
        <Text style={styles.title}>Talk to your teacher</Text>
        <Text style={styles.subtitle}>Olivia can teach you this lesson 1-on-1.</Text>
      </View>
      <Ionicons name="chevron-forward" size={22} color={Colors.primary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.lg,
    borderWidth: 2,
    borderBottomWidth: 5,
    borderColor: Colors.ui.border,
    padding: Spacing.md,
    marginTop: Spacing.md,
    marginBottom: Spacing.lg,
  },
  cardPressed: {
    borderBottomWidth: 2,
    marginTop: Spacing.md + 3,
  },
  iconWrap: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textWrap: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontFamily: 'Urbanist_700Bold',
    fontSize: 16,
    color: Colors.text.primary,
  },
  subtitle: {
    fontFamily: 'Urbanist_600SemiBold',
    fontSize: 13,
    lineHeight: 18,
    color: Colors.text.secondary,
  },
});
