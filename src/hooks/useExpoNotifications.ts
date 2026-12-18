import { AppState } from 'react-native';
import { useState, useEffect, useCallback, useRef } from 'react';
import Constants from 'expo-constants';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import {
  deregisterExpoToken as deregisterExpoTokenService,
  reportNotificationOpen,
  registerExpoToken as registerExpoTokenService,
} from '@/services/notificationService';
import { isBackgroundAction } from '@/lib/qotd/notificationActions';

// Dynamic imports to handle Expo Go / web / stripped builds gracefully. Any of
// these native modules may be absent (no native entitlement, Expo Go, jest); we
// short-circuit the related code paths when they are.
let Notifications: any = null;
let Device: any = null;
// analytics is optional — if firebase/appsflyer isn't wired (e.g. in tests),
// we simply skip the analytics fire on tap.
let logAnalyticsEvent:
  | ((name: string, params?: Record<string, string | number | boolean>) => void)
  | null = null;

try {
  Notifications = require('expo-notifications');
} catch {
  console.log('[Expo] expo-notifications not available (running in Expo Go or web)');
}

try {
  Device = require('expo-device');
} catch {
  console.log('[Expo] expo-device not available (running in Expo Go or web)');
}

try {
  // Relative require so this resolves identically under Metro and jest without
  // relying on the `@/` alias being configured for raw requires.
  const analytics = require('../services/analytics');
  if (analytics && typeof analytics.logEvent === 'function') {
    // Wrap so the analytics call itself can never throw into the tap handler.
    logAnalyticsEvent = (name, params) => {
      try {
        Promise.resolve(analytics.logEvent(name, params)).catch(() => {});
      } catch {
        /* ignore */
      }
    };
  }
} catch {
  logAnalyticsEvent = null;
}

/**
 * BUG-011 (Firebase `notification_opened` runaway — 7.7k events / 8 users):
 * a single tap can reach the JS layer MORE THAN ONCE. Two concrete
 * double-delivery paths exist in expo-notifications:
 *
 *   1. Cold start from a tap — `useColdStartNotification` consumes the launch
 *      response via getLastNotificationResponseAsync(), while on Android the
 *      native emitter (NotificationsEmitter.kt →
 *      onNotificationResponseIntentReceived) sends the SAME response through
 *      `onDidReceiveNotificationResponse` once the JS listener is attached.
 *      Both deliveries then call `handleNotificationResponse`.
 *   2. Listener stacking — every hook instance that runs `initialize()`
 *      registers its own response listener. Today only ExpoNotificationsInitializer
 *      calls initialize(), but the race between the two `initialize()` runs at
 *      login can leave two listeners alive; any future extra mount point would
 *      multiply taps again.
 *
 * Both deliveries of one tap carry IDENTICAL notification identity, so instead
 * of trying to make registration perfect everywhere we dedupe inside the ONE
 * chokepoint every path funnels through (`handleNotificationResponse`), keyed
 * on that identity, within a short window. Legitimate counting is preserved:
 * a different notification — or a re-tap of the same notification after the
 * window — is counted again.
 */
const TAP_DEDUPE_WINDOW_MS = 3_000;

let lastTapKey: string | null = null;
let lastTapAt = 0;

/**
 * Stable identity for one notification tap. Prefers the native notification
 * identity (`request.identifier` + `notification.date` — both present on the
 * live-listener path AND the Android cold-start intent path), falls back to
 * the payload `notificationId`, and returns null when the tap has no usable
 * identity (then no dedupe is applied — we count rather than drop).
 * Pure — unit-testable in isolation.
 */
export function buildNotificationTapKey(response: unknown): string | null {
  try {
    const resp = response as any;
    const request = resp?.notification?.request;
    const identifier = request?.identifier;
    const date = resp?.notification?.date;
    if (
      typeof identifier === 'string' &&
      identifier !== '' &&
      typeof date === 'number' &&
      date > 0
    ) {
      return `${identifier}|${date}`;
    }
    const dataNotificationId = request?.content?.data?.notificationId;
    if (dataNotificationId != null && dataNotificationId !== '') {
      return `id:${String(dataNotificationId)}`;
    }
  } catch {
    /* identity extraction is best-effort */
  }
  return null;
}

/** Test hook: clear the module-level tap-dedupe state between tests. */
export function resetNotificationTapDedupe(): void {
  lastTapKey = null;
  lastTapAt = 0;
}

// TypeScript Interfaces
interface NotificationPermissions {
  granted: boolean;
  canAskAgain?: boolean;
  status?: string;
}

interface PermissionResult {
  granted: boolean;
  token?: string;
  reason?: 'simulator_not_supported' | 'user_denied' | 'token_generation_failed' | 'system_error';
  error?: string;
  canShowAgain?: boolean;
}

interface RegisterResult {
  success: boolean;
  error?: string;
  hasPendingUpload?: boolean;
}

interface UseExpoNotificationsReturn {
  isInitialized: boolean;
  token: string | null;
  error: string | null;
  initialize: () => Promise<void>;
  requestPermissions: () => Promise<PermissionResult>;
  getExpoToken: () => Promise<string | null>;
  /** Store + register the token with the backend. Records it for deregistration. */
  registerExpoToken: (token: string, userId: string) => Promise<RegisterResult>;
  /** Best-effort deregistration of the last known token (logout). Never throws. */
  deregisterToken: () => Promise<void>;
}

/**
 * Notification payload carried in `content.data`. The backend deep-link contract
 * is `{ type, reason, notificationId, destination, courseId?, topicId?, quizId?,
 * resultId?, streak?, milestone? }`.
 */
export type NotificationData = Record<string, unknown>;

/**
 * Resolve a router path from a notification payload. PURE — no router / side
 * effects — so it is unit-testable in isolation.
 *
 * Routing priority:
 *   1. Explicit `data.destination` — already a full router path (e.g.
 *      `/course/<id>`). Returned as-is; we prepend nothing.
 *   2. `data.type` → path switch using the id fields. Matches the deep-link
 *      contract: assignment(s) / daily_tasks_reminder / course / lesson /
 *      quiz / quiz_result / streak_* / welcome_pro|dashboard / limit_*.
 *   3. Anything unresolved (unknown type, missing id fields, null data) falls
 *      back to `/dashboard` so a tap never dead-ends.
 */
/** Route for an XP-economy push, or null when the payload isn't one. */
export function xpEconomyRoute(route: unknown, type: string): string | null {
  const r = typeof route === 'string' ? route.trim().replace(/^\//, '') : '';
  if (!r || !['league', 'shop', 'xp', 'streak'].includes(type)) return null;
  switch (r) {
    case 'league':
      return '/league';
    case 'shop':
      return '/shop';
    case 'streak':
      return '/streak';
    case 'progress':
      // Level, coins, power-ups and the next unlock all live on the dashboard.
      return '/dashboard';
    default:
      return null;
  }
}

export function resolveDestination(data: NotificationData | null | undefined): string {
  if (!data || typeof data !== 'object') return '/dashboard';

  // 1. Explicit destination override wins.
  const dest =
    typeof data.destination === 'string' ? (data.destination as string).trim() : '';
  if (dest) return dest;

  const type = typeof data.type === 'string' ? (data.type as string) : '';
  const courseId = data.courseId == null ? '' : String(data.courseId);
  const topicId = data.topicId == null ? '' : String(data.topicId);
  const quizId = data.quizId == null ? '' : String(data.quizId);
  const resultId = data.resultId == null ? '' : String(data.resultId);
  const assignmentId = data.assignmentId == null ? '' : String(data.assignmentId);

  // XP economy pushes: { type: league|shop|xp|streak, route: league|shop|progress|streak }.
  const xpRoute = xpEconomyRoute(data.route, type);
  if (xpRoute) return xpRoute;

  // 2. type → path fallback.

  // BUG-024: the local "Daily tasks — today's task list is ready" reminder
  // (dailyTasksNotificationService) carries only `type`, no destination. It
  // used to fall through to the /dashboard fallback — the tap opened the
  // dashboard and the student saw no task. The task list IS the assignments
  // screen, so land there.
  if (type === 'daily_tasks_reminder') {
    return '/assignments';
  }

  // Assignment notifications (Professor Jerry reminders / new-assignment
  // pushes). The backend senders attach `destination: assignments/<id>` — the
  // explicit-destination branch above already routes those — but a payload
  // that lost its destination must still land on the assignment, not the
  // dashboard fallback. entityId is the engine's generic id for an assignment
  // candidate.
  if (type === 'assignment' || type === 'assignment_due' || type === 'new_assignment') {
    const id = assignmentId || (data.entityId == null ? '' : String(data.entityId));
    if (!id) return '/assignments';
    // "Your grade is in" pushes carry view: 'results' — the assignment screen
    // shows the grade + Professor Jerry's feedback once graded; the param lets
    // it know the student came for the results.
    return data.view === 'results'
      ? `/assignments/${id}?view=results`
      : `/assignments/${id}`;
  }

  // "Review what you missed" — open that quiz result filtered to the questions
  // the student got wrong. There is no endpoint that builds a quiz from only the
  // wrong questions, so the review lands on the result's incorrect-only view.
  if (type === 'review') {
    const id =
      (data.quizResultId == null ? '' : String(data.quizResultId)) || resultId;
    return id ? `/quiz-result/${id}?filter=incorrect` : '/dashboard';
  }

  if (type === 'course') {
    return courseId ? `/course/${courseId}` : '/dashboard';
  }

  // "Kito replied" — the reply finished after the student left the chat.
  if (type === 'chat') {
    const conversationId = data.conversationId == null ? '' : String(data.conversationId);
    return conversationId ? `/ai-helper/${conversationId}` : '/ai-helper';
  }

  if (type === 'lesson') {
    if (courseId && topicId) return `/course/${courseId}/lesson/${topicId}`;
    if (courseId) return `/course/${courseId}`;
    return '/dashboard';
  }

  // Backend OneSignal pushes carry type='quiz'; locally scheduled "new quiz"
  // notifications carry 'quiz_available'. Both land on the quiz screen.
  if (type === 'quiz' || type === 'quiz_available') {
    return quizId ? `/quiz/${quizId}` : '/dashboard';
  }

  // Quiz-completion / results. The local scheduler only knows quizId; prefer
  // resultId when present and fall back to quizId. The /quiz-result screen
  // reconciles a non-matching id by landing on the most recent result.
  if (type === 'quiz_result' || type === 'quiz_completion') {
    const resultTarget = resultId || quizId;
    return resultTarget ? `/quiz-result/${resultTarget}` : '/dashboard';
  }

  // Question of the day (the push itself, or the "tap to see why" follow-up):
  // the dashboard card shows the question / the explanation.
  if (type === 'qotd' || type === 'qotd_result') {
    return '/dashboard';
  }

  // Exam countdown push / the "tonight at 7" reminder from onboarding: open the
  // guided study session (today's exam session when the push names the exam).
  if (type === 'study_session') {
    const examId = data.examId == null ? '' : String(data.examId);
    return examId ? `/study-lock?goal=exam&examId=${encodeURIComponent(examId)}` : '/study-lock';
  }

  if (type.startsWith('streak')) {
    return '/streak';
  }

  if (type === 'welcome_pro' || type === 'dashboard') {
    return '/dashboard';
  }

  if (type.startsWith('limit_')) {
    return '/pricing';
  }

  // 3. Unknown / missing type.
  return '/dashboard';
}

/**
 * Real expo-router subpaths under /course/ (the course detail screen lives at
 * /course/detail/[id], NOT /course/[id]). The backend deep-link contract emits
 * the canonical `/course/<courseId>`; this set lets us tell a bare course id
 * apart from a named route segment so we only rewrite the former.
 */
const COURSE_NAMED_SUBPATHS = new Set([
  'detail',
  'create',
  'quiz',
  'quiz-results',
  'certificate',
  'download',
  'comprehensive-quiz',
  'lesson',
]);

/**
 * Map a canonical deep-link path (what the backend emits + what
 * `resolveDestination` returns) onto the ACTUAL expo-router route in this app.
 *
 * Kept separate from `resolveDestination` so the contract stays canonical and a
 * route rename is a one-place fix here, not a backend change.
 *
 *  - `/course/<id>`  → `/course/detail/<id>`  (detail screen is /course/detail/[id])
 *  - named subpaths (`/course/create`, `/course/quiz`, …) pass through untouched
 *  - everything else passes through with a guaranteed leading '/'
 */
/** A push sent when a background generation job finished (see lib/api/backgroundJobs). */
export function isBackgroundJobPush(data: NotificationData | null | undefined): boolean {
  if (!data || typeof data !== 'object') return false;
  const type = typeof data.type === 'string' ? data.type : '';
  return (
    typeof data.jobId === 'string' &&
    (type === 'topics' || type === 'quiz' || type === 'lesson') &&
    data.quizId == null &&
    data.courseId == null &&
    !data.destination
  );
}

export function normalizeAppRoute(path: string): string {
  let p = (path ?? '').trim();
  if (!p) return '/dashboard';
  if (!p.startsWith('/')) p = '/' + p;

  const courseMatch = p.match(/^\/course\/([^/]+)(?:\/.*)?$/);
  if (courseMatch) {
    const firstSeg = courseMatch[1];
    if (!COURSE_NAMED_SUBPATHS.has(firstSeg)) {
      // Bare course id → the detail screen. Drop any trailing /lesson/.. since
      // the lesson route isn't a clean file path in this app.
      return `/course/detail/${firstSeg}`;
    }
  }
  return p;
}

export interface HandleResponseOptions {
  /** Use router.replace instead of router.push (cold-start launch). */
  replace?: boolean;
  /**
   * Override the tap-dedupe window (ms). Defaults to TAP_DEDUPE_WINDOW_MS.
   * Exposed so tests can shrink it instead of waiting on fake timers.
   */
  dedupeWindowMs?: number;
}

/**
 * Centralized notification-response router. Consumed by both the live
 * foreground/warm-tap listener (inside the hook) and the cold-start launch
 * response (useColdStartNotification) so there is exactly ONE place that maps a
 * notification payload to a destination.
 *
 * Side effects:
 *   - navigates via expo-router (push by default; replace for cold-start)
 *   - fires best-effort POST /notifications/open for analytics attribution
 *   - emits a best-effort analytics event when the analytics util is present
 *
 * TAP DEDUPE (BUG-011): when the same tap is delivered twice within
 * TAP_DEDUPE_WINDOW_MS (Android cold-start replay, stacked listeners), only
 * the FIRST delivery navigates and counts; duplicates return false and are
 * fully skipped (no navigation, no open attribution, no analytics event).
 *
 * Never throws — all side effects are wrapped.
 *
 * @returns true if this delivery was handled (counted), false if it was a
 *   deduplicated duplicate of a just-handled tap.
 */
export function handleNotificationResponse(
  response: unknown,
  options?: HandleResponseOptions
): boolean {
  if (!response) return false;
  try {
    const resp = response as any;
    // Answer / reply buttons are completed in the background by
    // lib/qotd/notificationActions — they must not navigate or count as opens.
    if (isBackgroundAction(resp?.actionIdentifier)) return false;
    const data: NotificationData | undefined =
      resp?.notification?.request?.content?.data;

    // Collapse duplicate deliveries of the SAME tap (see TAP_DEDUPE_WINDOW_MS).
    const tapKey = buildNotificationTapKey(response);
    if (tapKey) {
      const now = Date.now();
      const windowMs = options?.dedupeWindowMs ?? TAP_DEDUPE_WINDOW_MS;
      if (tapKey === lastTapKey && now - lastTapAt < windowMs) {
        return false;
      }
      lastTapKey = tapKey;
      lastTapAt = now;
    }

    // Background generation pushes (topics/quiz/lesson ready, `jobId` and no
    // entity id): on a warm tap the screen that started the job is still
    // there and picks up the result itself — don't navigate away from it.
    const stayPut = !options?.replace && isBackgroundJobPush(data);
    const path = stayPut ? '' : normalizeAppRoute(resolveDestination(data));

    if (path) {
      try {
        if (options?.replace) router.replace(path);
        else router.push(path);
      } catch (navError) {
        console.error('[Expo] Notification navigation error:', navError);
      }
    }

    // Best-effort open attribution + analytics. Never blocks navigation.
    const rawId = data?.notificationId;
    if (rawId != null && rawId !== '') {
      Promise.resolve(reportNotificationOpen(String(rawId))).catch(() => {});
    }
    if (logAnalyticsEvent) {
      logAnalyticsEvent('notification_opened', {
        type: typeof data?.type === 'string' ? (data.type as string) : '',
        destination: path,
      });
    }
    return true;
  } catch (error) {
    console.error('[Expo] Notification response handling error:', error);
    return false;
  }
}

/**
 * Push capability is stripped from the native build when the app is built
 * without the aps-environment entitlement (e.g. free Apple Developer account).
 * In that mode any native push call throws, so every entry point short-circuits.
 * Computed once at module load — stable across hook instances.
 */
const pushEnabled = Constants.expoConfig?.extra?.pushNotificationsEnabled !== false;

export function useExpoNotifications(): UseExpoNotificationsReturn {
  const [isInitialized, setIsInitialized] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Store cleanup function for event listeners.
  const cleanupRef = useRef<(() => void) | null>(null);
  // Last token we registered (or null). Used for best-effort deregistration.
  const registeredTokenRef = useRef<string | null>(null);

  /**
   * Set up Android notification channels
   */
  const setupAndroidChannel = useCallback(async () => {
    if (!Notifications) return; // Skip if expo-notifications not available

    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', {
        name: 'default',
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#FF231F7C',
      });
    }
  }, []);

  /**
   * Set up foreground handler + response (tap) listener. Tap routing is
   * delegated to the centralized `handleNotificationResponse`.
   */
  const setupEventListeners = useCallback(() => {
    if (!Notifications) return () => {
      /* no-op cleanup when expo-notifications unavailable */
    };

    // Foreground handler — show the notification; do NOT auto-navigate.
    Notifications.setNotificationHandler({
      handleNotification: async (notification: any) => {
        // "Kito replied" is sent for every app chat (iOS keeps a backgrounded
        // app's connection open, so the server can't tell you left). While
        // the app is open you're already looking at the reply: don't show it.
        const type = notification?.request?.content?.data?.type;
        const quiet = type === 'chat' && AppState.currentState === 'active';
        return {
          shouldShowAlert: !quiet,
          shouldShowBanner: !quiet,
          shouldShowList: !quiet,
          shouldPlaySound: !quiet,
          shouldSetBadge: !quiet,
        };
      },
    });

    // Foreground receipt: no navigation. Cheap best-effort badge sync if the
    // payload carries an explicit badge count.
    const notificationListener = Notifications.addNotificationReceivedListener(
      (notification: any) => {
        try {
          const data = notification?.request?.content?.data;
          const badge = data?.badge;
          if (
            typeof badge === 'number' &&
            typeof Notifications.setBadgeCountAsync === 'function'
          ) {
            Promise.resolve(Notifications.setBadgeCountAsync(badge)).catch(() => {});
          }
        } catch {
          /* ignore */
        }
      }
    );

    // Warm-tap response (app was foregrounded/backgrounded, not cold-started).
    // ALL routing goes through the centralized handler: it resolves the same
    // data.destination this listener used to push raw — double-navigating on
    // every destination tap (two pushes onto the stack) and skipping
    // course-route normalization — and it fires open attribution + analytics.
    const responseListener = Notifications.addNotificationResponseReceivedListener(
      (response: any) => {
        handleNotificationResponse(response, { replace: false });
      }
    );

    return () => {
      notificationListener.remove();
      responseListener.remove();
    };
  }, []);

  /**
   * Get current Expo token
   */
  const getExpoToken = useCallback(async (): Promise<string | null> => {
    if (!Notifications || !pushEnabled) {
      console.log('[Expo] expo-notifications not available');
      return null;
    }

    try {
      const projectId = Constants.expoConfig?.extra?.eas?.projectId;

      if (!projectId) {
        console.error('[Expo] Missing EAS project ID in app.config.js');
        return null;
      }

      const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
      return token || null;
    } catch (err) {
      console.error('[Expo] Failed to get token:', err);
      return null;
    }
  }, []);

  /**
   * Request notification permissions
   */
  const requestPermissions = useCallback(async (): Promise<PermissionResult> => {
    if (!Notifications || !pushEnabled) {
      console.log('[Expo] expo-notifications not available');
      return {
        granted: false,
        reason: 'system_error',
        error: 'expo-notifications not available in this environment',
      };
    }

    try {
      if (!Device || !Device.isDevice) {
        console.warn('[Expo] Push notifications only work on physical devices');
        return {
          granted: false,
          reason: 'simulator_not_supported',
          error: 'Push notifications only work on physical devices',
        };
      }

      // Check current status
      const existingStatus = await Notifications.getPermissionsAsync();
      let finalStatus = existingStatus;

      // Request if not already granted
      if (!(existingStatus as NotificationPermissions).granted) {
        finalStatus = await Notifications.requestPermissionsAsync();
      }

      if (!(finalStatus as NotificationPermissions).granted) {
        setError('Notification permission denied');
        return {
          granted: false,
          reason: 'user_denied',
          canShowAgain: true,
        };
      }

      // Get Expo token
      const projectId = Constants.expoConfig?.extra?.eas?.projectId;

      if (!projectId) {
        setError('Missing EAS project ID');
        return {
          granted: false,
          reason: 'token_generation_failed',
          error: 'Missing EAS project ID in app.config.js',
        };
      }

      const { data: expoToken } = await Notifications.getExpoPushTokenAsync({
        projectId,
      });

      if (!expoToken) {
        setError('Failed to get Expo token');
        return {
          granted: false,
          reason: 'token_generation_failed',
          error: 'Failed to get Expo token',
        };
      }

      setToken(expoToken);
      // Persist so the logout path can deregister the right token even if the
      // hook never saw a registerExpoToken() call (e.g. _layout registered via
      // the service directly).
      try {
        await AsyncStorage.setItem('expo_token', expoToken);
      } catch {
        /* ignore */
      }

      return { granted: true, token: expoToken };
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : 'Unknown error';
      setError(errorMessage);
      return {
        granted: false,
        reason: 'system_error',
        error: errorMessage,
      };
    }
  }, []);

  /**
   * Initialize Expo Notifications
   */
  const initialize = useCallback(async (): Promise<void> => {
    // No-op when push capability is stripped from the native build.
    if (!pushEnabled) {
      console.log('[Expo] Push notifications disabled in build config; skipping init');
      setIsInitialized(true);
      return;
    }

    try {
      await setupAndroidChannel();

      // Clean up previous listeners if any.
      if (cleanupRef.current) {
        cleanupRef.current();
      }

      // Store cleanup function for later use.
      cleanupRef.current = setupEventListeners();
      setIsInitialized(true);
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : 'Unknown error';
      setError(errorMessage);
    }
  }, [setupAndroidChannel, setupEventListeners]);

  /**
   * Register the token with the backend (POST /notifications/expo-token).
   * Records the token so deregisterToken() can remove it on logout. Delegates
   * the network call to the notification service (which uses the shared axios
   * client). _layout may also call the service directly — we persist expo_token
   * in requestPermissions() so deregistration works either way.
   */
  const registerExpoToken = useCallback(
    async (tok: string, userId: string): Promise<RegisterResult> => {
      registeredTokenRef.current = tok;
      try {
        await AsyncStorage.setItem('expo_token', tok);
      } catch {
        /* ignore */
      }
      return registerExpoTokenService(tok, userId);
    },
    []
  );

  /**
   * Best-effort deregistration of the last known token (DELETE
   * /notifications/expo-token). Called on logout. Resolves the token from the
   * ref or AsyncStorage, fires the deregister call, then clears local storage.
   * Never throws.
   */
  const deregisterToken = useCallback(async (): Promise<void> => {
    let tok = registeredTokenRef.current;
    if (!tok) {
      try {
        tok = await AsyncStorage.getItem('expo_token');
      } catch {
        tok = null;
      }
    }
    registeredTokenRef.current = null;

    if (tok) {
      try {
        await deregisterExpoTokenService(tok);
      } catch {
        /* ignore — best-effort */
      }
    }

    try {
      await AsyncStorage.multiRemove(['expo_token', 'pending_token_upload']);
    } catch {
      /* ignore */
    }
  }, []);

  // Clean up event listeners when component unmounts.
  useEffect(() => {
    return () => {
      if (cleanupRef.current) {
        cleanupRef.current();
        cleanupRef.current = null;
      }
    };
  }, []);

  return {
    isInitialized,
    token,
    error,
    initialize,
    requestPermissions,
    getExpoToken,
    registerExpoToken,
    deregisterToken,
  } as UseExpoNotificationsReturn;
}

/**
 * Consume the launch notification response (the tap that cold-started the app
 * from a killed state). Without this, a killed-app tap drops on /dashboard
 * because the response listener registered in initialize() runs only AFTER the
 * launch response has already fired.
 *
 * Uses getLastNotificationResponseAsync() on mount with a ref guard so the
 * launch response is consumed EXACTLY once, then routes via the centralized
 * handler with router.replace (cold-start should replace the initial route, not
 * push onto it).
 *
 * STALE-RESPONSE GUARD: on several platforms getLastNotificationResponseAsync()
 * returns the LAST response even when the app was opened manually from the
 * launcher — which used to fire a phantom notification_opened (and a navigate)
 * on every cold start. We therefore only treat the response as a real
 * notification-open when the notification arrived within the last 60 seconds.
 *
 * COORDINATOR: mount this once at the root (e.g. inside ExpoNotificationsInitializer
 * in _layout.tsx). It is a no-op when expo-notifications is unavailable or push
 * is disabled in the build config.
 */
export function useColdStartNotification(): void {
  const consumedRef = useRef(false);

  useEffect(() => {
    if (!Notifications || !pushEnabled) return;
    if (consumedRef.current) return;

    let cancelled = false;

    (async () => {
      try {
        const lastResponse =
          typeof Notifications.getLastNotificationResponseAsync === 'function'
            ? await Notifications.getLastNotificationResponseAsync()
            : null;

        if (cancelled || consumedRef.current) return;
        if (!lastResponse) return;

        // Stale-response guard: expo-notifications returns the LAST response
        // even on manual app opens (launcher icon). Only treat it as a real
        // notification-open if the notification arrived within the last 60
        // seconds; otherwise this was a manual launch, not a notification tap.
        const notificationDate: number = lastResponse.notification?.date ?? 0;
        if (notificationDate && Date.now() - notificationDate > 60_000) {
          console.log(
            '[Notifications] Ignoring stale cold-start response (notification from',
            new Date(notificationDate).toISOString(),
            ')'
          );
          return;
        }

        consumedRef.current = true;
        handleNotificationResponse(lastResponse, { replace: true });

        // Clear the stored launch response so nothing can replay this tap
        // later (belt-and-braces on top of the handleNotificationResponse
        // dedupe window). Best-effort — older expo-notifications may not
        // expose it.
        try {
          if (typeof Notifications.clearLastNotificationResponse === 'function') {
            Notifications.clearLastNotificationResponse();
          }
        } catch {
          /* ignore */
        }
      } catch (error) {
        console.warn('[Expo] Cold-start notification consume failed:', error);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);
}
