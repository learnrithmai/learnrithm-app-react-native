/**
 * RefreshAdBank — always-on ad slots (dashboard, lesson, quiz, course dwell,
 * AI chat).
 *
 * Renders `slots` Hola banners that mount once and stay put for the life of
 * the screen. Creative rotation happens entirely INSIDE the WebView page —
 * Hola's SDK (`adDisplaySeconds: 30, adMaxRefresh: 3` in chatAdHtml.ts)
 * swaps the creative in place on its own timer. This component deliberately
 * does NOT remount banners on a timer (the old 30s rotation was removed
 * 2026-10-08): a remount tore down a live creative just to re-auction the
 * same inventory the SDK was already refreshing in place — double the
 * auction traffic for zero extra impressions, and the slot flashed blank
 * on every remount.
 */
import React from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import ChatAdBanner, { type TpcMessage } from '@/components/ChatAdBanner';
import { Spacing } from '@/styles/theme';

/**
 * Window heights below this (iPhone SE/8 = 667pt, small Androids ≈ 640pt) run
 * a single bank slot: two filled banners ≈ 260pt of fixed chrome would crowd
 * out the actual content on those devices. Modern phones (812pt+) keep both.
 */
export const SMALL_SCREEN_MAX_HEIGHT = 750;

interface RefreshAdBankProps {
  messages: TpcMessage[];
  /** Screen hint forwarded to /ads/intent (drives per-wait relevance). */
  context?: string;
  slots?: number;
}

export default function RefreshAdBank({
  messages,
  context,
  slots = 2,
}: RefreshAdBankProps) {
  const { height: windowHeight } = useWindowDimensions();

  // Two filled banners ≈ 30% of a modern phone's height, ~40% on SE-class
  // devices — there the requested slot count drops to 1 so the bank never
  // crowds the screen it sits under.
  const slotCount = windowHeight < SMALL_SCREEN_MAX_HEIGHT ? 1 : slots;

  return (
    <View style={styles.bank}>
      {Array.from({ length: slotCount }, (_, i) => (
        <View key={i}>
          <ChatAdBanner messages={messages} context={context} />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  bank: {
    paddingHorizontal: Spacing.lg,
    marginTop: Spacing.sm,
    marginBottom: Spacing.xs,
    gap: Spacing.xs,
  },
});
