/**
 * KoahFallbackSlot — Koah's turn in a slot after Hola came back empty
 * (mediation: Hola first, Koah second).
 *
 * Context, always from what is really on screen:
 *  - a real chat turn → Koah "conversation" (the student's question + the
 *    AI's answer)
 *  - any other screen → Koah "article" describing the screen and what this
 *    student actually chose/read (from `screen`)
 *
 * Takes no space until Koah serves an ad (its slot height is content-driven)
 * and is capped to a slim banner. No ad → nothing rendered.
 */
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { KoahAdContext, KoahAxisSize, KoahTextAdComponent, type KoahEvent } from 'koah-react-native';
import type { TpcMessage } from '@/components/ChatAdBanner';
import { koahClient } from '@/lib/ads/koah';
import { logAdOutcome } from '@/lib/ads/adAnalytics';

/** Max height (dp) of a Koah card here: slim, like the compact Hola banner. */
export const KOAH_MAX_HEIGHT = 120;

/** Generic placeholder turns ChatAdBanner uses when a screen has no chat. */
const GENERIC = /^(Learnrithm study app|I'm studying math and science)$/i;

type KoahContext = ReturnType<typeof KoahAdContext.conversation> | ReturnType<typeof KoahAdContext.article>;

export function koahContextFor(messages: TpcMessage[], screen?: string): KoahContext | null {
  const real = messages.filter((m) => m.content?.trim() && !GENERIC.test(m.content.trim()));
  const lastUser = [...real].reverse().find((m) => m.role === 'user');
  if (lastUser) {
    const after = real.slice(real.lastIndexOf(lastUser) + 1).find((m) => m.role === 'assistant');
    return KoahAdContext.conversation({
      question: lastUser.content.trim().slice(0, 1000),
      ...(after ? { answer: after.content.trim().slice(0, 1000) } : {}),
    });
  }
  const text = (screen || '').trim();
  if (!text) return null;
  return KoahAdContext.article({ title: 'Learnrithm AI study app', content: text.slice(0, 1000), about: text.slice(0, 200) });
}

export default function KoahFallbackSlot({
  messages,
  screen,
  cacheKey,
  onFill,
  onNoFill,
}: {
  messages: TpcMessage[];
  screen?: string;
  cacheKey: string;
  /** Koah served an ad. */
  onFill?: () => void;
  /** Koah had no ad, or it could not fit the slot (nothing is shown). */
  onNoFill?: () => void;
}) {
  const adContext = useMemo(() => koahContextFor(messages, screen), [messages, screen]);
  const [empty, setEmpty] = useState(false);
  const noContext = !koahClient || !adContext;
  useEffect(() => {
    if (noContext) onNoFill?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [noContext]);
  const handleEvent = useCallback(
    (event: KoahEvent) => {
      logAdOutcome('koah', event.kind);
      if (event.kind === 'adServed') onFill?.();
      else if (event.kind === 'noAdFill' || event.kind === 'slotTooSmall') {
        setEmpty(true);
        onNoFill?.();
      }
    },
    [onFill, onNoFill],
  );
  if (noContext || empty) return null;
  return (
    <View style={styles.slot} testID="koah-fallback-slot">
      <KoahTextAdComponent
        adContext={adContext}
        cacheKey={cacheKey}
        height={KoahAxisSize.range({ max: KOAH_MAX_HEIGHT })}
        chrome="bare"
        onEvent={handleEvent}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  slot: { width: '100%' },
});
