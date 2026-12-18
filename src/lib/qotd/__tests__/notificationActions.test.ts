import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

const mockDefineTask = jest.fn();
jest.mock(
  'expo-task-manager',
  () => ({ defineTask: (...a: unknown[]) => mockDefineTask(...a), isTaskDefined: jest.fn(() => false) }),
  { virtual: true }
);
const mockRefresh = jest.fn();
jest.mock('../../api/authService', () => ({ authService: { refreshTokensDetailed: () => mockRefresh() } }));

import {
  BACKGROUND_TASK,
  CHAT_OPEN_ACTION,
  CHAT_REPLY_ACTION,
  CHAT_REPLY_CATEGORY,
  QOTD_CATEGORY,
  QOTD_TYPE_ANSWER_ACTION,
  __resetInteractiveNotificationsForTests,
  handleInteractiveResponse,
  isBackgroundAction,
  registerNotificationCategories,
  setupInteractiveNotifications,
} from '../notificationActions';
import { QOTD_STORAGE_KEY } from '../store';

const Notifications = jest.requireMock('expo-notifications');
const setOS = (os: string) => Object.defineProperty(Platform, 'OS', { value: os, configurable: true });

const OPTIONS = ['Nucleus', 'Mitochondria', 'Ribosome', 'Golgi body'];
let store: Record<string, string>;
let fetchMock: jest.Mock;
let seq = 0;

const json = (status: number, body: unknown) => ({ status, ok: status >= 200 && status < 300, json: async () => body });

function qotdResponse(actionIdentifier: string, extra: Record<string, unknown> = {}) {
  seq += 1;
  return {
    actionIdentifier,
    notification: {
      date: 1_800_000_000 + seq,
      request: {
        identifier: `push-${seq}`,
        content: {
          title: 'Biology: question of the day',
          body: 'What is the powerhouse of the cell?\nA. Nucleus\nB. Mitochondria\nC. Ribosome\nD. Golgi body',
          data: { type: 'qotd', id: '2026-12-18', options: OPTIONS },
        },
      },
    },
    ...extra,
  };
}

const lastFollowUp = () => Notifications.scheduleNotificationAsync.mock.calls.at(-1)?.[0];

beforeEach(() => {
  jest.clearAllMocks();
  __resetInteractiveNotificationsForTests();
  setOS('ios');
  store = { auth_access_token: 'session-token' };
  (AsyncStorage.getItem as jest.Mock).mockImplementation(async (k: string) => store[k] ?? null);
  (AsyncStorage.setItem as jest.Mock).mockImplementation(async (k: string, v: string) => {
    store[k] = v;
  });
  (AsyncStorage.removeItem as jest.Mock).mockImplementation(async (k: string) => {
    delete store[k];
  });
  Notifications.setNotificationCategoryAsync = jest.fn(async () => ({}));
  Notifications.scheduleNotificationAsync = jest.fn(async () => 'local-1');
  Notifications.dismissNotificationAsync = jest.fn(async () => undefined);
  Notifications.registerTaskAsync = jest.fn(async () => null);
  Notifications.addNotificationResponseReceivedListener = jest.fn(() => ({ remove: jest.fn() }));
  Notifications.getLastNotificationResponseAsync = jest.fn(async () => null);
  fetchMock = jest.fn();
  (globalThis as any).fetch = fetchMock;
  mockRefresh.mockResolvedValue({ outcome: 'invalid', tokens: null });
});

describe('notification categories', () => {
  it('iOS: qotd has four answer buttons A–D that do not open the app', async () => {
    expect(await registerNotificationCategories()).toBe(true);
    const [id, actions] = Notifications.setNotificationCategoryAsync.mock.calls[0];
    expect(id).toBe(QOTD_CATEGORY);
    expect(actions.map((a: any) => a.buttonTitle)).toEqual(['A', 'B', 'C', 'D']);
    expect(actions.map((a: any) => a.identifier)).toEqual(['qotd_answer_0', 'qotd_answer_1', 'qotd_answer_2', 'qotd_answer_3']);
    expect(actions.every((a: any) => a.options.opensAppToForeground === false)).toBe(true);
  });

  it('Android: qotd is one inline-reply action (a notification shows at most three buttons)', async () => {
    setOS('android');
    await registerNotificationCategories();
    const [, actions] = Notifications.setNotificationCategoryAsync.mock.calls[0];
    expect(actions).toHaveLength(1);
    expect(actions[0]).toMatchObject({
      identifier: QOTD_TYPE_ANSWER_ACTION,
      textInput: { placeholder: 'Type A, B, C or D' },
      options: { opensAppToForeground: false },
    });
  });

  it('chat_reply has a text-input "Reply to Kito" in the background and an "Open" that foregrounds', async () => {
    await registerNotificationCategories();
    const [id, actions] = Notifications.setNotificationCategoryAsync.mock.calls[1];
    expect(id).toBe(CHAT_REPLY_CATEGORY);
    expect(actions[0]).toMatchObject({
      identifier: CHAT_REPLY_ACTION,
      buttonTitle: 'Reply to Kito',
      textInput: expect.objectContaining({ submitButtonTitle: 'Send' }),
      options: { opensAppToForeground: false },
    });
    expect(actions[1]).toMatchObject({ identifier: CHAT_OPEN_ACTION, buttonTitle: 'Open', options: { opensAppToForeground: true } });
    // Category ids must not contain ':' or '-' (expo-notifications).
    expect(`${QOTD_CATEGORY}${CHAT_REPLY_CATEGORY}`).not.toMatch(/[:-]/);
  });

  it('only answer / reply actions are background actions', () => {
    expect(isBackgroundAction('qotd_answer_2')).toBe(true);
    expect(isBackgroundAction(QOTD_TYPE_ANSWER_ACTION)).toBe(true);
    expect(isBackgroundAction(CHAT_REPLY_ACTION)).toBe(true);
    expect(isBackgroundAction(CHAT_OPEN_ACTION)).toBe(false);
    expect(isBackgroundAction('expo.modules.notifications.actions.DEFAULT')).toBe(false);
  });

  it('setup registers categories, the response listener and (Android) the background task — once', () => {
    setOS('android');
    expect(setupInteractiveNotifications()).toBe(true);
    setupInteractiveNotifications();
    expect(Notifications.addNotificationResponseReceivedListener).toHaveBeenCalledTimes(1);
    expect(mockDefineTask).toHaveBeenCalledWith(BACKGROUND_TASK, expect.any(Function));
    expect(Notifications.registerTaskAsync).toHaveBeenCalledWith(BACKGROUND_TASK);
  });

  it('Android task runs the handler for action payloads only', async () => {
    setOS('android');
    setupInteractiveNotifications();
    const task = mockDefineTask.mock.calls[0][1];
    await task({ data: { notification: {} } }); // a received push, not a response
    expect(fetchMock).not.toHaveBeenCalled();
    fetchMock.mockResolvedValue(json(200, { correct: true, correctIndex: 1, explanation: '', streakDays: 2, xpAwarded: 10 }));
    await task({ data: qotdResponse(QOTD_TYPE_ANSWER_ACTION, { userText: 'b' }) });
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ id: '2026-12-18', answerIndex: 1 });
  });
});

describe('answering from the notification (app not opened)', () => {
  it('posts the answer with the stored session token and shows "Correct! Streak: 13 days"', async () => {
    fetchMock.mockResolvedValue(json(200, { correct: true, correctIndex: 1, explanation: 'ATP.', streakDays: 13, xpAwarded: 10 }));
    const response = qotdResponse('qotd_answer_1');
    expect(await handleInteractiveResponse(response)).toBe(true);

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toMatch(/\/quiz\/question-of-the-day\/answer$/);
    expect(init.method).toBe('POST');
    expect(init.headers.Authorization).toBe('Bearer session-token');
    expect(JSON.parse(init.body)).toEqual({ id: '2026-12-18', answerIndex: 1 });

    expect(Notifications.dismissNotificationAsync).toHaveBeenCalledWith(response.notification.request.identifier);
    const followUp = lastFollowUp();
    expect(followUp.trigger).toBeNull();
    expect(`${followUp.content.title} ${followUp.content.body}`).toBe('Correct! Streak: 13 days · +10 XP');
    expect(followUp.content.data).toEqual({ type: 'qotd_result', id: '2026-12-18' });

    // The in-app card and the widgets read the same stored verdict.
    expect(JSON.parse(store[QOTD_STORAGE_KEY]).result).toMatchObject({ correct: true, answerIndex: 1, streakDays: 13 });
  });

  it('a wrong answer says which option it was and invites a tap', async () => {
    fetchMock.mockResolvedValue(json(200, { correct: false, correctIndex: 1, explanation: 'ATP.', streakDays: 13, xpAwarded: 5 }));
    await handleInteractiveResponse(qotdResponse('qotd_answer_0'));
    const { title, body } = lastFollowUp().content;
    expect(title).toBe('Not quite');
    expect(body).toBe('It was B: Mitochondria. Tap to see why.');
  });

  it('handles each response once, even if it is delivered again after a relaunch', async () => {
    fetchMock.mockResolvedValue(json(200, { correct: true, correctIndex: 1, explanation: '', streakDays: 1, xpAwarded: 10 }));
    const response = qotdResponse('qotd_answer_1');
    await Promise.all([handleInteractiveResponse(response), handleInteractiveResponse(response)]);
    __resetInteractiveNotificationsForTests(); // new process, same storage
    expect(await handleInteractiveResponse(response)).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(Notifications.scheduleNotificationAsync).toHaveBeenCalledTimes(1);
  });

  it('refreshes an expired session once and retries', async () => {
    fetchMock
      .mockResolvedValueOnce(json(401, { error: 'Session expired' }))
      .mockResolvedValueOnce(json(200, { correct: true, correctIndex: 2, explanation: '', streakDays: 4, xpAwarded: 0 }));
    mockRefresh.mockImplementation(async () => {
      store.auth_access_token = 'fresh-token';
      return { outcome: 'refreshed', tokens: {} };
    });
    await handleInteractiveResponse(qotdResponse('qotd_answer_2'));
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[1][1].headers.Authorization).toBe('Bearer fresh-token');
    expect(lastFollowUp().content.title).toBe('Correct!');
  });

  it('signed out / offline: tells the student instead of failing silently', async () => {
    delete store.auth_access_token;
    await handleInteractiveResponse(qotdResponse('qotd_answer_0'));
    expect(fetchMock).not.toHaveBeenCalled();
    expect(lastFollowUp().content).toMatchObject({ title: 'Sign in to answer', data: { type: 'qotd', id: '2026-12-18' } });

    store.auth_access_token = 't';
    fetchMock.mockRejectedValue(new TypeError('Network request failed'));
    await handleInteractiveResponse(qotdResponse('qotd_answer_0'));
    expect(lastFollowUp().content.title).toBe("Couldn't send your answer");
  });

  it('Android typed answers: letter, number or option text; nonsense asks again with the action kept', async () => {
    fetchMock.mockResolvedValue(json(200, { correct: true, correctIndex: 3, explanation: '', streakDays: 1, xpAwarded: 0 }));
    for (const [text, index] of [['d', 3], [' C) ', 2], ['2', 1], ['golgi body', 3]] as const) {
      fetchMock.mockClear();
      await handleInteractiveResponse(qotdResponse(QOTD_TYPE_ANSWER_ACTION, { userText: text }));
      expect(JSON.parse(fetchMock.mock.calls[0][1].body).answerIndex).toBe(index);
    }
    fetchMock.mockClear();
    await handleInteractiveResponse(qotdResponse(QOTD_TYPE_ANSWER_ACTION, { userText: 'dunno' }));
    expect(fetchMock).not.toHaveBeenCalled();
    expect(lastFollowUp().content).toMatchObject({ title: 'Answer with A, B, C or D', categoryIdentifier: QOTD_CATEGORY });
  });

  it('ignores ordinary taps', async () => {
    expect(await handleInteractiveResponse(qotdResponse('expo.modules.notifications.actions.DEFAULT'))).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('reply to Kito from the notification', () => {
  const chatResponse = (userText: string) => {
    seq += 1;
    return {
      actionIdentifier: CHAT_REPLY_ACTION,
      userText,
      notification: {
        date: seq,
        request: { identifier: `chat-${seq}`, content: { title: 'Kito replied', body: '…', data: { type: 'chat', conversationId: 'c1' } } },
      },
    };
  };

  it('sends the message to the same conversation; the server pushes Kito\'s reply, so no local notification', async () => {
    fetchMock.mockResolvedValue(json(200, { success: true, content: 'Sure!', conversationId: 'c1' }));
    await handleInteractiveResponse(chatResponse('  why is that?  '));
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toMatch(/\/chat\/completion$/);
    expect(JSON.parse(init.body)).toEqual({
      messages: [{ role: 'user', content: 'why is that?' }],
      mode: 'study',
      conversationId: 'c1',
    });
    expect(init.headers.Authorization).toBe('Bearer session-token');
    expect(Notifications.scheduleNotificationAsync).not.toHaveBeenCalled();
  });

  it('a failed send says so and links back to the chat; an empty reply does nothing', async () => {
    fetchMock.mockResolvedValue(json(500, {}));
    await handleInteractiveResponse(chatResponse('hello'));
    expect(lastFollowUp().content).toMatchObject({
      title: "Couldn't send your reply",
      data: { type: 'chat', conversationId: 'c1' },
    });
    fetchMock.mockClear();
    await handleInteractiveResponse(chatResponse('   '));
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
