/**
 * KitoChatRecap — the last onboarding exchange, at the top of the next step.
 *
 * Onboarding steps move on as soon as the student answers, so Kito's reply
 * would never be seen on the step that was answered. Instead the next step
 * opens with that exchange: the student's answer as their chat bubble, then
 * Kito's one-line reply (dots while it loads). Then Kito asks the new
 * question (MascotSays) as usual. Renders nothing before the first answer.
 */
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { BorderRadius, Colors, Spacing } from '@/styles/theme';
import { useOnboardingChat, type KitoFlow } from '@/lib/ads/onboardingChat';

export default function KitoChatRecap({ flow = 'onboarding' }: { flow?: KitoFlow }) {
  const turns = useOnboardingChat(flow);
  const last = turns[turns.length - 1];
  if (!last) return null;
  return (
    <View style={styles.wrap} testID="kito-chat-recap">
      <Animated.View entering={FadeInDown.duration(220)} style={styles.studentBubble}>
        <Text style={styles.studentText} numberOfLines={3}>{last.answer}</Text>
      </Animated.View>
      <View style={styles.kitoBubble}>
        {last.reply ? (
          <Animated.Text entering={FadeIn.duration(220)} style={styles.kitoText} numberOfLines={4}>
            {last.reply}
          </Animated.Text>
        ) : (
          <Text style={[styles.kitoText, styles.typing]} accessibilityLabel="Kito is typing">•••</Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    marginBottom: Spacing.md,
    gap: Spacing.xs,
  },
  studentBubble: {
    alignSelf: 'flex-end',
    maxWidth: '80%',
    backgroundColor: Colors.primary,
    borderRadius: BorderRadius.lg,
    borderBottomRightRadius: 4,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  studentText: {
    color: '#FFFFFF',
    fontSize: 15,
  },
  kitoBubble: {
    alignSelf: 'flex-start',
    maxWidth: '85%',
    backgroundColor: Colors.background.secondary,
    borderWidth: 1,
    borderColor: Colors.ui.border,
    borderRadius: BorderRadius.lg,
    borderBottomLeftRadius: 4,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  kitoText: {
    color: Colors.text.primary,
    fontSize: 15,
    lineHeight: 21,
  },
  typing: {
    color: Colors.text.tertiary,
    letterSpacing: 2,
  },
});
