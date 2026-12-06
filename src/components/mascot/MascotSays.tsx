/**
 * MascotSays — the fox with a speech bubble.
 *
 * Onboarding steps use this instead of a bare headline: the mascot asks the
 * question, the options sit underneath, and the mascot reacts to the answer
 * (pass a different `mood`). One component so every step lines up the same.
 */
import React from 'react';
import { StyleSheet, Text, View, useWindowDimensions, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { BorderRadius, Colors, Spacing } from '@/styles/theme';
import Mascot, { type MascotMood } from '@/components/mascot/Mascot';

export default function MascotSays({
  text,
  detail,
  mood = 'talk',
  style,
}: {
  /** What the mascot says — the step's question or headline. */
  text: string;
  /** Optional second, quieter line. */
  detail?: string;
  mood?: MascotMood;
  style?: StyleProp<ViewStyle>;
}) {
  const { height } = useWindowDimensions();
  // Short phones: a smaller fox so the answers stay on screen.
  const compact = height < 720;
  const size = compact ? 84 : 108;
  return (
    <View style={[styles.row, style]}>
      <Mascot mood={mood} size={size} />
      <Animated.View
        entering={FadeInDown.duration(260).delay(120)}
        style={styles.bubbleWrap}
        accessibilityRole="header"
      >
        <View style={styles.tail} />
        <View style={styles.bubble}>
          <Text style={[styles.text, compact && styles.textCompact]}>{text}</Text>
          {!!detail && <Text style={styles.detail}>{detail}</Text>}
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.lg,
  },
  bubbleWrap: {
    flex: 1,
    marginLeft: Spacing.sm,
  },
  // A small rotated square tucked behind the bubble's left edge.
  tail: {
    position: 'absolute',
    left: -6,
    top: '50%',
    marginTop: -7,
    width: 14,
    height: 14,
    backgroundColor: Colors.background.secondary,
    borderLeftWidth: 2,
    borderBottomWidth: 2,
    borderColor: Colors.ui.border,
    transform: [{ rotate: '45deg' }],
  },
  bubble: {
    backgroundColor: Colors.background.secondary,
    borderWidth: 2,
    borderColor: Colors.ui.border,
    borderRadius: BorderRadius.lg,
    paddingVertical: Spacing.sm + 2,
    paddingHorizontal: Spacing.md,
  },
  text: {
    fontFamily: 'Urbanist_600SemiBold',
    fontSize: 20,
    lineHeight: 26,
    color: Colors.text.primary,
  },
  textCompact: {
    fontSize: 17,
    lineHeight: 22,
  },
  detail: {
    fontFamily: 'Syne_400Regular',
    fontSize: 14,
    lineHeight: 19,
    color: Colors.text.secondary,
    marginTop: 4,
  },
});
