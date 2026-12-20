/**
 * HolaAdSlot — shared, non-intrusive ad slot (Hola/TPC banner via ChatAdBanner).
 *
 * Callers pass the screen's REAL conversation (Kito's question, the student's
 * answer, Kito's reply) — never a fixed placeholder line, which Hola's own
 * DSP reads as weak, identical-for-everyone context. Before anything has
 * happened on screen, pass [] with a `context` hint: no message is sent and
 * Koah gets the screen as an article. Keep the array identity stable.
 *
 * Renders nothing when the Remote Config switches are off (`feature_ads`
 * master, `feature_ads_android` on Android — ChatAdBanner returns null), so
 * callers never need to gate it themselves.
 * Place at the BOTTOM of a screen / scroll content, never mid-content.
 */
import React from 'react';
import { View, StyleSheet } from 'react-native';
import ChatAdBanner, { type TpcMessage } from '@/components/ChatAdBanner';
import { Spacing } from '@/styles/theme';

const NO_MESSAGES: TpcMessage[] = [];

export default function HolaAdSlot({
  messages = NO_MESSAGES,
  context,
}: {
  messages?: TpcMessage[];
  /** What is on screen, used while there are no messages yet. */
  context?: string;
}) {
  return (
    <View style={styles.slot}>
      <ChatAdBanner messages={messages} context={context} omitEmptyMessages />
    </View>
  );
}

const styles = StyleSheet.create({
  slot: {
    paddingHorizontal: Spacing.lg,
    marginTop: Spacing.md,
    marginBottom: Spacing.sm,
  },
});
