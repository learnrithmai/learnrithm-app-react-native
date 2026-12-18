/**
 * Recover Kito's reply after the request was cut off.
 *
 * iOS drops a backgrounded app's open request ("Network Error") while the
 * backend keeps generating and SAVES the reply (and sends "Kito replied").
 * So instead of showing an error, fetch the saved conversation once the app
 * is open again, checking every few seconds until the reply is there.
 */
import { AppState } from 'react-native';
import { chatService } from '@/lib/api/chatService';

export type RecoveredMessage = { id: string; sender: 'user' | 'ai'; content: string; timestamp: string };

const POLL_MS = 3000;
const MAX_WAIT_MS = 90000;

/** True for a dropped connection / timeout rather than a real refusal. */
export function isDroppedConnection(error: unknown): boolean {
  const s = String((error as any)?.message ?? error ?? '');
  return /network|timeout|aborted|connection|socket|fetch/i.test(s);
}

function waitUntilActive(): Promise<void> {
  if (AppState.currentState === 'active') return Promise.resolve();
  return new Promise((resolve) => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') {
        sub.remove();
        resolve();
      }
    });
  });
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Resolves with the conversation's messages once the last one is Kito's reply
 * to `sentText`, or null if it doesn't show up in time. `conversationId` may
 * be empty for a brand-new chat: the most recently updated conversation is used.
 */
export async function recoverReply(
  conversationId: string | null | undefined,
  sentText: string,
  deps: { service?: typeof chatService; pollMs?: number; maxWaitMs?: number } = {},
): Promise<{ conversationId: string; messages: RecoveredMessage[] } | null> {
  const service = deps.service ?? chatService;
  const pollMs = deps.pollMs ?? POLL_MS;
  const started = Date.now();
  await waitUntilActive();
  let id = conversationId || '';
  while (Date.now() - started < (deps.maxWaitMs ?? MAX_WAIT_MS)) {
    try {
      if (!id) {
        const list = await service.getConversations();
        const newest = [...(list || [])].sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))[0];
        if (newest && Date.now() - Date.parse(newest.updatedAt) < 10 * 60 * 1000) id = newest.id;
      }
      if (id) {
        const conv = await service.getConversation(id);
        const msgs: RecoveredMessage[] = (conv?.messages || []).map((m: any) => ({
          id: String(m.id),
          sender: m.role === 'user' ? 'user' : 'ai',
          content: String(m.content ?? ''),
          timestamp: m.timestamp,
        }));
        const last = msgs[msgs.length - 1];
        const prevUser = [...msgs].reverse().find((m) => m.sender === 'user');
        if (last?.sender === 'ai' && last.content.trim() && prevUser && prevUser.content.trim() === sentText.trim()) {
          return { conversationId: id, messages: msgs };
        }
      }
    } catch {
      /* still offline / not saved yet: try again */
    }
    await sleep(pollMs);
  }
  return null;
}
