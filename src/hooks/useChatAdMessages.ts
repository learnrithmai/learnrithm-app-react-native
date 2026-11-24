/**
 * The conversation turns the AI-helper screens hand to the Hola ad bar.
 *
 * The bar used to get a fixed placeholder ("user is chatting with the AI
 * helper"), so the ad never reflected what the learner was actually asking.
 * It now gets the real last few turns.
 *
 * The returned array keeps the SAME identity until it is deliberately
 * advanced, because ChatAdBanner rebuilds its ad page from it:
 *  - it advances only when the learner sends a new message (not on every
 *    streamed chunk of the AI's reply), and
 *  - at most once per MIN_REFRESH_MS, so a fast back-and-forth does not
 *    reload the ad and fire a new auction on every message.
 */
import { useEffect, useRef, useState } from 'react';
import type { TpcMessage } from '@/components/chatAdHtml';

/** Turns handed to the ad bar (the intent service sends at most 6). */
export const AD_TURNS = 6;
/** Minimum time between two ad-context refreshes on one chat screen. */
export const MIN_REFRESH_MS = 30000;

export interface ChatTurn {
  sender: 'user' | 'ai';
  content: string;
}

/**
 * Real turns for the ad bar: the last AD_TURNS non-empty turns up to and
 * including the learner's latest message. An AI reply that is still
 * streaming after it is left out. Empty until the learner has said
 * something.
 */
export function selectAdTurns(messages: ChatTurn[]): TpcMessage[] {
  let lastUser = -1;
  for (let i = messages.length - 1; i >= 0; i--) {
    if (messages[i].sender === 'user' && messages[i].content.trim()) {
      lastUser = i;
      break;
    }
  }
  if (lastUser === -1) return [];
  return messages
    .slice(0, lastUser + 1)
    .filter((m) => typeof m.content === 'string' && m.content.trim() !== '')
    .slice(-AD_TURNS)
    .map((m) => ({
      role: m.sender === 'user' ? ('user' as const) : ('assistant' as const),
      content: m.content.trim(),
    }));
}

function countUserTurns(messages: ChatTurn[]): number {
  let count = 0;
  for (const m of messages) if (m.sender === 'user' && m.content.trim()) count++;
  return count;
}

/**
 * `placeholder` is what the bar shows context for before the learner has
 * sent anything (a stable module-level constant on the caller's side).
 */
export function useChatAdMessages(messages: ChatTurn[], placeholder: TpcMessage[]): TpcMessage[] {
  const [adMessages, setAdMessages] = useState<TpcMessage[]>(placeholder);
  const lastRefreshAt = useRef(0);
  const latest = useRef(messages);
  useEffect(() => {
    latest.current = messages;
  });
  // Advances only when the learner sends a message; streamed AI chunks and
  // re-renders leave it unchanged.
  const userTurns = countUserTurns(messages);

  useEffect(() => {
    if (userTurns === 0) {
      // New / cleared conversation: the next first message applies at once.
      lastRefreshAt.current = 0;
      return;
    }
    const wait = Math.max(0, lastRefreshAt.current + MIN_REFRESH_MS - Date.now());
    const timer = setTimeout(() => {
      const turns = selectAdTurns(latest.current);
      if (turns.length === 0) return;
      lastRefreshAt.current = Date.now();
      setAdMessages(turns);
    }, wait);
    return () => clearTimeout(timer);
  }, [userTurns]);

  // Nothing said yet (or the conversation was cleared): the placeholder,
  // never the turns of a previous conversation.
  return userTurns === 0 ? placeholder : adMessages;
}
