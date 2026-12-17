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
import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { KoahAdContext, KoahAxisSize, KoahTextAdComponent } from 'koah-react-native';
import type { TpcMessage } from '@/components/ChatAdBanner';
import { koahClient } from '@/lib/ads/koah';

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
}: {
  messages: TpcMessage[];
  screen?: string;
  cacheKey: string;
}) {
  const adContext = useMemo(() => koahContextFor(messages, screen), [messages, screen]);
  if (!koahClient || !adContext) return null;
  return (
    <View style={styles.slot} testID="koah-fallback-slot">
      <KoahTextAdComponent
        adContext={adContext}
        cacheKey={cacheKey}
        height={KoahAxisSize.range({ max: KOAH_MAX_HEIGHT })}
        chrome="bare"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  slot: { width: '100%' },
});
