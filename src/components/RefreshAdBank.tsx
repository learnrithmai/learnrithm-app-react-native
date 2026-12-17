/**
 * RefreshAdBank — always-on ad slots (dashboard, lesson, quiz, course dwell,
 * AI chat).
 *
 * Renders `slots` Hola banners that mount once and stay put for the life of
 * the screen. Creative rotation happens entirely INSIDE the WebView page —
 * Hola's script refreshes the creative in place on its own schedule (no
 * settings or timers on our side). This component deliberately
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
import { koahClient } from '@/lib/ads/koah';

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
  /** Hola zone name (see AD_ZONES in chatAdHtml.ts). */
  zone: string;
  /** No real messages yet → send Hola none rather than a placeholder. */
  omitEmptyMessages?: boolean;
}

export default function RefreshAdBank({
  messages,
  context,
  slots = 2,
  zone,
  omitEmptyMessages,
}: RefreshAdBankProps) {
  const { height: windowHeight } = useWindowDimensions();

  // Two filled banners ≈ 30% of a modern phone's height, ~40% on SE-class
  // devices — there the requested slot count drops to 1 so the bank never
  // crowds the screen it sits under.
  const requested = windowHeight < SMALL_SCREEN_MAX_HEIGHT ? 1 : slots;
  // With Koah, one ChatAdBanner is already two ads (Hola + Koah), so two
  // requested slots become one pair; a single slot stays a single banner.
  const usePair = !!koahClient && requested > 1;
  const slotCount = usePair ? 1 : requested;

  return (
    <View style={styles.bank}>
      {Array.from({ length: slotCount }, (_, i) => (
        <View key={i}>
          {/* compact: the slot takes no space (and draws no divider) until a
              creative actually renders, then stays capped to a thin banner.
              Without it the chat screen held an empty 120pt bezel for up to
              18s while waiting for a fill. */}
          <ChatAdBanner messages={messages} context={context} placementId={zone} compact pair={usePair} omitEmptyMessages={omitEmptyMessages} />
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
