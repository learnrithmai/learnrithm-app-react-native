/**
 * "Answer without opening the app" — notification actions.
 *
 *  - category "qotd": the daily question push. iOS shows four buttons A–D
 *    (labels are fixed per category, so the lettered options are in the push
 *    body). Android shows at most three action buttons on a notification, so
 *    there it is one inline-reply action: type A, B, C or D.
 *  - category "chat_reply": "Kito replied" → inline "Reply to Kito" + "Open".
 *
 * None of the answer/reply actions bring the app to the foreground. iOS wakes
 * the app in the background and delivers the response to the listener set up
 * here (index.js, before the router); Android runs the expo-task-manager task.
 * Both end in handleInteractiveResponse, which is idempotent per response.
 *
 * Works with the expo-notifications already in the store builds; only the
 * Android background task needs expo-task-manager (new build) — without it
 * Android handles the action the next time the app process is alive.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { authedRequest, QotdApiError } from './api';
import { parseAnswerText, resultNotificationCopy } from './copy';
import { submitQotdAnswer } from './store';

export const QOTD_CATEGORY = 'qotd';
export const CHAT_REPLY_CATEGORY = 'chat_reply';
export const QOTD_ANSWER_PREFIX = 'qotd_answer_';
export const QOTD_TYPE_ANSWER_ACTION = 'qotd_answer_text';
export const CHAT_REPLY_ACTION = 'chat_reply_send';
export const CHAT_OPEN_ACTION = 'chat_open';
export const BACKGROUND_TASK = 'learnrithm-notification-actions';

const HANDLED_KEY = 'notification_actions_handled_v1';
const HANDLED_MAX = 30;
/** iOS gives a background-woken app ~30s; stay inside it. */
const CHAT_TIMEOUT_MS = 25_000;

function getNotifications(): any | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('expo-notifications');
  } catch {
    return null;
  }
}

/** Actions this module completes itself — the tap router must not navigate for them. */
export function isBackgroundAction(actionIdentifier: unknown): boolean {
  return (
    typeof actionIdentifier === 'string' &&
    (actionIdentifier.startsWith(QOTD_ANSWER_PREFIX) || actionIdentifier === CHAT_REPLY_ACTION)
  );
}

const background = { opensAppToForeground: false, isDestructive: false, isAuthenticationRequired: false };

export function qotdCategoryActions(os: string = Platform.OS) {
  if (os === 'android') {
    return [
      {
        identifier: QOTD_TYPE_ANSWER_ACTION,
        buttonTitle: 'Answer',
        textInput: { submitButtonTitle: 'Send', placeholder: 'Type A, B, C or D' },
        options: background,
      },
    ];
  }
  return ['A', 'B', 'C', 'D'].map((letter, i) => ({
    identifier: `${QOTD_ANSWER_PREFIX}${i}`,
    buttonTitle: letter,
    options: background,
  }));
}

export function chatCategoryActions() {
  return [
    {
      identifier: CHAT_REPLY_ACTION,
      buttonTitle: 'Reply to Kito',
      textInput: { submitButtonTitle: 'Send', placeholder: 'Message Kito…' },
      options: background,
    },
    {
      identifier: CHAT_OPEN_ACTION,
      buttonTitle: 'Open',
      options: { ...background, opensAppToForeground: true },
    },
  ];
}

export async function registerNotificationCategories(): Promise<boolean> {
  const Notifications = getNotifications();
  if (!Notifications || typeof Notifications.setNotificationCategoryAsync !== 'function') return false;
  try {
    await Notifications.setNotificationCategoryAsync(QOTD_CATEGORY, qotdCategoryActions());
    await Notifications.setNotificationCategoryAsync(CHAT_REPLY_CATEGORY, chatCategoryActions());
    return true;
  } catch (error) {
    console.warn('[notifications] category registration failed:', error);
    return false;
  }
}

// ─── response handling ───────────────────────────────────────────────────────

const inFlight = new Set<string>();

function responseKey(response: any): string | null {
  const id = response?.notification?.request?.identifier;
  const action = response?.actionIdentifier;
  if (typeof id !== 'string' || !id || typeof action !== 'string') return null;
  return `${id}|${action}|${response?.userText ?? ''}`;
}

/** True the first time a response is seen (survives the process being relaunched). */
async function claim(key: string): Promise<boolean> {
  if (inFlight.has(key)) return false;
  inFlight.add(key);
  try {
    const raw = await AsyncStorage.getItem(HANDLED_KEY);
    const handled: string[] = raw ? JSON.parse(raw) : [];
    if (handled.includes(key)) return false;
    await AsyncStorage.setItem(HANDLED_KEY, JSON.stringify([...handled, key].slice(-HANDLED_MAX)));
  } catch {
    /* storage hiccup: the in-memory set still guards this process */
  }
  return true;
}

async function notify(content: { title: string; body: string; data: Record<string, unknown>; categoryIdentifier?: string }) {
  const Notifications = getNotifications();
  if (!Notifications) return;
  try {
    await Notifications.scheduleNotificationAsync({ content: { sound: false, ...content }, trigger: null });
  } catch (error) {
    console.warn('[notifications] follow-up failed:', error);
  }
}

async function dismiss(response: any) {
  const Notifications = getNotifications();
  const id = response?.notification?.request?.identifier;
  if (!Notifications || !id) return;
  try {
    // Android keeps an inline-reply notification spinning until it is replaced.
    await Notifications.dismissNotificationAsync(id);
  } catch {
    /* already gone */
  }
}

function payload(response: any): Record<string, any> {
  const data = response?.notification?.request?.content?.data;
  return data && typeof data === 'object' ? data : {};
}

function optionsOf(data: Record<string, any>): string[] {
  const raw = typeof data.options === 'string' ? safeParse(data.options) : data.options;
  return Array.isArray(raw) ? raw.map(String) : [];
}

function safeParse(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

async function handleQotdAnswer(response: any): Promise<void> {
  const data = payload(response);
  const id = typeof data.id === 'string' ? data.id : '';
  const options = optionsOf(data);
  const action = String(response.actionIdentifier);
  const index =
    action === QOTD_TYPE_ANSWER_ACTION
      ? parseAnswerText(response.userText, options)
      : Number(action.slice(QOTD_ANSWER_PREFIX.length));

  if (!id) return;
  if (!Number.isInteger(index) || index < 0 || index > 3) {
    // Unreadable typed answer: ask again, keeping the answer action.
    const content = response?.notification?.request?.content ?? {};
    await dismiss(response);
    await notify({
      title: 'Answer with A, B, C or D',
      body: String(content.body ?? ''),
      data: { ...data },
      categoryIdentifier: QOTD_CATEGORY,
    });
    return;
  }

  try {
    const question = String(response?.notification?.request?.content?.body ?? '').split('\n')[0];
    const { result } = await submitQotdAnswer(id, index, { options, question, topic: '' });
    await dismiss(response);
    await notify({ ...resultNotificationCopy(result, options), data: { type: 'qotd_result', id } });
  } catch (error) {
    await dismiss(response);
    const auth = error instanceof QotdApiError && error.kind === 'auth';
    await notify({
      title: auth ? 'Sign in to answer' : "Couldn't send your answer",
      body: auth ? 'Open Learnrithm to answer today\'s question.' : 'Tap to answer in the app.',
      data: { type: 'qotd', id },
    });
  }
}

async function handleChatReply(response: any): Promise<void> {
  const data = payload(response);
  const conversationId = data.conversationId == null ? '' : String(data.conversationId);
  const text = String(response?.userText ?? '').trim();
  if (!text) return;
  await dismiss(response);
  try {
    // The server saves the exchange and pushes "Kito replied" itself (with the
    // reply action again), so success needs no local notification — posting
    // one would show the reply twice.
    await authedRequest('/chat/completion', {
      method: 'POST',
      body: {
        messages: [{ role: 'user', content: text }],
        mode: 'study',
        ...(conversationId ? { conversationId } : {}),
      },
      timeoutMs: CHAT_TIMEOUT_MS,
    });
  } catch (error) {
    // A timeout means Kito is still writing; the server push will follow.
    if (error instanceof QotdApiError && error.kind === 'timeout') return;
    await notify({
      title: "Couldn't send your reply",
      body: `"${text.length > 80 ? `${text.slice(0, 79)}…` : text}" — tap to open the chat.`,
      data: { type: 'chat', ...(conversationId ? { conversationId } : {}) },
    });
  }
}

/**
 * Complete an answer / reply action. Returns true when the response was one of
 * ours (handled now or already handled), false for anything else.
 */
export async function handleInteractiveResponse(response: any): Promise<boolean> {
  const action = response?.actionIdentifier;
  if (!isBackgroundAction(action)) return false;
  const key = responseKey(response);
  if (key && !(await claim(key))) return true;
  try {
    if (action === CHAT_REPLY_ACTION) await handleChatReply(response);
    else await handleQotdAnswer(response);
  } catch (error) {
    console.warn('[notifications] action failed:', error);
  }
  return true;
}

let installed = false;

/**
 * Call once from index.js before the router boots: registers the categories,
 * the response listener (iOS background wake / app alive) and, on Android,
 * the background task that runs with the app closed.
 */
export function setupInteractiveNotifications(): boolean {
  if (installed) return true;
  if (Platform.OS !== 'ios' && Platform.OS !== 'android') return false;
  const Notifications = getNotifications();
  if (!Notifications) return false;
  installed = true;

  registerNotificationCategories().catch(() => {});

  try {
    Notifications.addNotificationResponseReceivedListener?.((response: any) => {
      handleInteractiveResponse(response).catch(() => {});
    });
    // iOS launched the app for the action before any listener existed.
    Promise.resolve(Notifications.getLastNotificationResponseAsync?.())
      .then((last: any) => (last ? handleInteractiveResponse(last) : false))
      .catch(() => {});
  } catch (error) {
    console.warn('[notifications] response listener failed:', error);
  }

  if (Platform.OS === 'android') {
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const TaskManager = require('expo-task-manager');
      if (!TaskManager.isTaskDefined?.(BACKGROUND_TASK)) {
        TaskManager.defineTask(BACKGROUND_TASK, async ({ data }: { data: any }) => {
          if (data && 'actionIdentifier' in data) await handleInteractiveResponse(data);
        });
      }
      Promise.resolve(Notifications.registerTaskAsync?.(BACKGROUND_TASK)).catch(() => {});
    } catch {
      // expo-task-manager is not in this binary (current store build).
    }
  }
  return true;
}

/** Test-only. */
export function __resetInteractiveNotificationsForTests() {
  installed = false;
  inFlight.clear();
}
