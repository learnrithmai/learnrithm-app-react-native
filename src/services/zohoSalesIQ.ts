/**
 * zohoSalesIQ — Zoho SalesIQ Mobilisten (live chat) integration.
 *
 * Mirrors the web app's Zoho widget: gives learners an in-app support chat
 * via the floating launcher bubble. Keys were generated per platform in the
 * SalesIQ console (brand "learnrithmai") against the exact bundle IDs in
 * app.json:
 *   - Android: com.learnrithmai.learnrithmaiteacher
 *   - iOS:     com.learnrithm.learnrithmai
 * The app key is shared across platforms; access keys are per-platform.
 *
 * Env override (optional — the pasted defaults below are client-embedded
 * keys, same visibility class as the web widget key, so CI needs no new
 * secrets): EXPO_PUBLIC_ZOHO_SALESIQ_APP_KEY / _ACCESS_KEY.
 *
 * Native dependency: @react-native-zohosalesiq/mobilisten-core + mobilisten
 * (autolinked in dev/EAS builds). A NEW DEV CLIENT BUILD is required for the
 * SDK binaries — a Metro reload will not surface it.
 */
import { Platform } from 'react-native';

type ZohoModule = typeof import('@react-native-zohosalesiq/mobilisten');

// SalesIQ console keys (Sep 2026). URL-encoded values are used verbatim —
// that is the format the console emits and the SDK expects.
const ANDROID_APP_KEY =
  process.env.EXPO_PUBLIC_ZOHO_SALESIQ_APP_KEY ||
  '0eXCOs%2BtJi4fdP8MkEP%2B%2FHb8tqFTGrtKxN6qSSKAajr7kRTjmMQblmVc2FxQrA4OE8IA0L0udBo%3D';
const ANDROID_ACCESS_KEY =
  process.env.EXPO_PUBLIC_ZOHO_SALESIQ_ANDROID_ACCESS_KEY ||
  'LaW9PVw3fhjngYVgyyg8g6MCuLcezpMQF6%2BGebvs1nYadBJFjYkEKE0fGzotqQ6ZZJSgTSr1OqCXjxbawWQl32EOtU4qSSHv35znvJr8GRZmL%2FV%2BxGp0K6JwFVsSNloQF%2Bjxh0vzQKETwgDQvS50Gg%3D%3D';
const IOS_APP_KEY = ANDROID_APP_KEY;
const IOS_ACCESS_KEY =
  process.env.EXPO_PUBLIC_ZOHO_SALESIQ_IOS_ACCESS_KEY ||
  'LaW9PVw3fhi06gonL7kp%2BVCyCF%2Bc8ZS6wg23mPfrUcVSvsBzCEOu%2FNidx9aYEcVz6ACR%2BYMVvU6GnuvTU6ps%2BrHkzB4bOiiO6hIgV3xFUfn1o9hiEc5pkRveoVBo4trw';

/** Brand blue — applied to the iOS SDK UI so the chat screens match the app. */
const BRAND_HEX = '#0269E0';

/**
 * Support-widget policy (BUG-001 + BUG-009 quick wins) — single source of
 * truth for how the support entry point is labeled, sized and dismissed.
 *
 * - chatWindowTitle / conversationListTitle are pushed into the SDK's own UI
 *   at init via ZohoSalesIQ.setChatTitle() / setConversationListTitle(), so
 *   the OPENED chat window is explicitly titled "Customer Support". SalesIQ
 *   transcripts showed visitors believed they were talking to the in-app AI
 *   assistant; the toolbar title is the moment-of-truth fix.
 * - launcher* strings feed our custom launcher pill (components/
 *   ZohoChatBubble.tsx). The native launcher has NO text/label API (only
 *   visibility via Launcher.show(mode) and position/icon via
 *   setLauncherPropertiesForAndroid), so "Support" labeling can only live on
 *   our own pill — which is why the SDK launcher stays hidden.
 * - The pill is small (34pt disc) and fully dismissible for the session: ✕
 *   removes it until the next app session (in-memory, intentionally not
 *   persisted). Support stays reachable via settings + openZohoSalesIQChat().
 */
export const SUPPORT_WIDGET = {
  chatWindowTitle: 'Customer Support',
  conversationListTitle: 'Customer Support',
  launcherLabel: 'Support',
  launcherA11yLabel: 'Customer support',
  launcherA11yHint: 'Opens live chat with the Learnrithm support team. Drag to move.',
  dismissA11yLabel: 'Hide customer support chat button',
  dismissA11yHint: 'Removes the button until the app restarts.',
} as const;

let zoho: ZohoModule | null = null;

/**
 * Init-once promise. Idempotent: concurrent/repeated callers await the same
 * attempt. Resolves to null when the SDK is unavailable (web, Expo Go, or an
 * old dev-client build predating the native dependency) — callers treat null
 * as "chat not available", never an error.
 */
let initPromise: Promise<ZohoModule | null> | null = null;

export function initZohoSalesIQ(): Promise<ZohoModule | null> {
  if (initPromise) return initPromise;

  initPromise = (async () => {
    if (Platform.OS === 'web') return null;
    try {
      // Runtime require (guarded) so the web bundle never touches the native
      // module's import side effects.
      const mod = require('@react-native-zohosalesiq/mobilisten') as ZohoModule;
      const { ZohoSalesIQ } = mod;

      const appKey = Platform.OS === 'ios' ? IOS_APP_KEY : ANDROID_APP_KEY;
      const accessKey = Platform.OS === 'ios' ? IOS_ACCESS_KEY : ANDROID_ACCESS_KEY;

      await ZohoSalesIQ.initialize({ appKey, accessKey });

      // Hide the SDK's own floating launcher (it's fixed to the bottom-right
      // and was blocking UI). Our <ZohoChatBubble /> — draggable, labeled
      // "Support", session-dismissible — is the launcher instead. NEVER =
      // never render the built-in bubble; the chat window itself still opens
      // via openChat(). (The SDK also offers
      // Launcher.setVisibilityModeToCustomLauncher(), which drives our custom
      // launcher via the EVENT_HANDLE_CUSTOM_LAUNCHER_VISIBILITY event — not
      // needed: we manage the pill's visibility entirely in RN state.)
      ZohoSalesIQ.Launcher.show(ZohoSalesIQ.Launcher.VisibilityMode.NEVER);

      // BUG-009: title the SDK chat UI "Customer Support" so the window
      // visitors land in says support — not a brand/bot name that reads as
      // the AI assistant. Both methods bridge to native on both platforms
      // (mobilisten lib/components/index.js:69,135 → RNZohoSalesIQMobilisten.mm
      // :68,70 and RNZohoSalesIQ.kt:672,835).
      ZohoSalesIQ.setChatTitle(SUPPORT_WIDGET.chatWindowTitle);
      ZohoSalesIQ.setConversationListTitle(SUPPORT_WIDGET.conversationListTitle);

      // iOS-only theming (Android is themed via the console/manifest).
      if (Platform.OS === 'ios') {
        ZohoSalesIQ.setThemeColorforiOS(BRAND_HEX);
      }

      zoho = mod;
      return mod;
    } catch (err) {
      console.warn('[ZohoSalesIQ] init skipped/failed:', err);
      return null;
    }
  })();

  return initPromise;
}

/**
 * Attach the signed-in learner to the chat visitor (name/email surface in the
 * SalesIQ console inbox). Best-effort and idempotent-safe — safe to call on
 * every auth change.
 */
export async function setZohoSalesIQVisitor(info: {
  id: string;
  name?: string | null;
  email?: string | null;
}): Promise<void> {
  const mod = zoho ?? (await initZohoSalesIQ());
  if (!mod) return;
  try {
    mod.ZohoSalesIQ.registerVisitor(info.id, {
      name: info.name ?? undefined,
      email: info.email ?? undefined,
    });
  } catch (err) {
    console.warn('[ZohoSalesIQ] registerVisitor failed:', err);
  }
}

/**
 * Programmatically open the chat window (e.g. a "Contact support" row).
 * No-op when the SDK is unavailable.
 */
export async function openZohoSalesIQChat(): Promise<void> {
  const mod = zoho ?? (await initZohoSalesIQ());
  if (!mod) return;
  try {
    mod.ZohoSalesIQ.openChat();
  } catch (err) {
    console.warn('[ZohoSalesIQ] openChat failed:', err);
  }
}

/**
 * Report the visitor's current screen to SalesIQ — mobile "footprints". The
 * agent console shows the trail of titles + the current one for app visitors,
 * exactly like web-widget page tracking (see hooks/useZohoScreenTracking.ts).
 *
 * Backed by the SDK's setPageTitle bridge (compiled in since Mobilisten
 * v12.0.0; we're on 12.2.8). The wrapper library ships that method commented
 * out of its convenience layer, so we call the lib's resolved native module
 * directly (turbo-module aware via its commons/utils export).
 *
 * Awaits SDK init so a title set during cold start (before init resolves) is
 * still recorded; silently drops on web/Expo Go/unlinked builds.
 */
export async function setZohoPageTitle(title: string): Promise<void> {
  if (!title) return;
  const mod = zoho ?? (await initZohoSalesIQ());
  if (!mod) return;
  try {
    const RNZohoSalesIQ = require('@react-native-zohosalesiq/mobilisten/lib/commons/utils')
      .default as { setPageTitle(t: string): void };
    RNZohoSalesIQ.setPageTitle(title);
  } catch (err) {
    console.warn('[ZohoSalesIQ] setPageTitle failed:', err);
  }
}
