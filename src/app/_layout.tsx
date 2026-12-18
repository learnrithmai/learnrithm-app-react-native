import { Stack, SplashScreen } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { useShortcuts } from '@/lib/shortcuts/useShortcuts';
import { View } from 'react-native';
import { ObserveRoot, Observe, useObserve } from 'expo-observe';
import {
  useFonts,
  Syne_400Regular,
  Syne_500Medium,
} from '@expo-google-fonts/syne';
import {
  Urbanist_600SemiBold,
  Urbanist_700Bold,
} from '@expo-google-fonts/urbanist';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { KoahRoot } from '@/lib/ads/koah';
import Constants from 'expo-constants';
import { runAppClipHandoff } from '@/lib/appClip/handoff';
import { OnboardingProvider } from '@/context/OnboardingContext';
import { GamifiedOnboardingProvider } from '@/context/GamifiedOnboardingContext';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { ConversationProvider } from '@/context/ConversationContext';
import { CourseCreationProvider } from '@/context/CourseCreationContext';
import { GamificationProvider } from '@/context/GamificationContext';
import RewardSheetHost from '@/components/xp/RewardSheet';
import { BadgeProvider } from '@/context/BadgeContext';
import AchievementUnlockHost from '@/components/AchievementUnlockHost';
import { QuizFlowProvider } from '@/context/QuizFlowContext';
import { QuizNavigationProvider } from '@/contexts/QuizNavigationContext';
import { QuizProgressProvider } from '@/context/QuizProgressContext';
import { LanguageProvider } from '@/context/LanguageContext';
import { QuizThemeProvider } from '@/contexts/QuizThemeContext';
import { NetworkProvider } from '@/context/NetworkContext';
import { KeyboardNavigationProvider } from '@/context/KeyboardNavigationContext';
import ConversationsInitializer from '@/components/ConversationsInitializer';
import AppBackground from '@/components/AppBackground';
import ForceUpdateGate, { useForceUpdateRequired } from '@/components/ForceUpdateGate';
import { initializeRevenueCat } from '@/services/revenuecat';
import { remoteConfig } from '@/services/remoteConfig';
import { Colors } from '@/styles/theme';
import { useExpoNotifications, useColdStartNotification } from '@/hooks/useExpoNotifications';
import { registerExpoToken } from '@/services/notificationService';
import { rememberRegisteredToken, startPushTokenSync } from '@/services/pushTokenSync';
import { cancelLegacyLocalNotifications } from '@/services/legacyLocalNotificationCleanup';
import InAppNoticeHost from '@/components/InAppNoticeHost';
import { useAnalyticsTracking } from '@/hooks/useAnalyticsTracking';
import { NotificationPermissionWrapper } from '@/components/NotificationPermissionWrapper';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { initializeQuizNotificationManager } from '@/services/quizNotificationManager';
import { initializeAppsFlyer } from '@/services/appsflyer';
import { attachAppsFlyerDeepLinkRouting } from '@/services/deepLinkRouter';
import { initializeFacebook } from '@/services/facebook';
import { initZohoSalesIQ, setZohoSalesIQVisitor } from '@/services/zohoSalesIQ';
import { useZohoScreenTracking } from '@/hooks/useZohoScreenTracking';

// ADD SENTRY IMPORT
import { initializeSentry } from '../lib/sentry';
import SentryErrorBoundary from '../components/SentryErrorBoundary';
import { useSentryNavigationTracking } from '../hooks/useSentryNavigationTracking';
import { installGlobalErrorHandlers } from '../lib/errorHandling/globalHandlers';
import { OtaUpdateGate } from '../components/updates/useOtaUpdate';

// EAS Observe — per-route startup + interactive metrics (expo-router
// integration gives cold/warm render + TTI per screen, feeding the EAS
// dashboard's Observe tab). Must run BEFORE any screen mounts.
Observe.configure({
  integrations: { 'expo-router': true },
});

// Prevent the splash screen from auto-hiding before asset loading is complete
SplashScreen.preventAutoHideAsync();

// Expo Notifications initialization wrapper
function ExpoNotificationsInitializer() {
  const { user, isAuthenticated } = useAuth();
  const { initialize, requestPermissions, deregisterToken } = useExpoNotifications();

  // Consume the launch notification response exactly once so a tap on a push
  // that cold-starts the app routes to the deep destination instead of /dashboard.
  useColdStartNotification();

  useEffect(() => {
    if (Constants.appOwnership !== 'expo') {
      const setupNotifications = async () => {
        const cleanup = await initialize();

        // Initialize AppsFlyer attribution SDK (fire-and-forget, non-blocking).
        // Without this every appsFlyerService event silently no-ops — the SDK
        // guards all logging behind isInitialized, which is never set otherwise.
        initializeAppsFlyer().catch((error) => {
          console.warn('[AppLayout] AppsFlyer initialization failed:', error);
        });

        // Route OneLink payloads (Jerry assignment emails: deep_link_value=
        // learnrithm://assignments/<id>) to their in-app screens. Without this
        // the attribution payload arrived and nothing navigated — tapping the
        // email link after installing just opened the app at home.
        attachAppsFlyerDeepLinkRouting();

        // Initialize Facebook SDK for App Events (auto install/launch/session)
        // + ad attribution. Native auto-init already ran; this completes the
        // JS-side init and syncs ATE from ATT. Purchases stay backend-CAPI-only.
        initializeFacebook().catch((error) => {
          console.warn('[AppLayout] Facebook initialization failed:', error);
        });

        // Initialize quiz notification manager
        try {
          await initializeQuizNotificationManager();
          console.log('[AppLayout] Quiz notification manager initialized');
        } catch (error) {
          console.error('[AppLayout] Failed to initialize quiz notification manager:', error);
        }

        // Request permissions if user is authenticated
        if (isAuthenticated && user?.id) {
          const result = await requestPermissions();
          if (result.granted && result.token) {
            const reg = await registerExpoToken(result.token, user.id);
            if (reg?.success) await rememberRegisteredToken(result.token);
          }
        } else if (!isAuthenticated) {
          // Handle logout — deregister this device's push token server-side so the
          // previous user no longer receives pushes here, then clear local storage.
          await deregisterToken().catch((e: unknown) =>
            console.warn('[AppLayout] token deregister failed:', e)
          );
          await AsyncStorage.removeItem('expo_token');
          await AsyncStorage.removeItem('pending_token_upload');
          await AsyncStorage.removeItem('expo_token_timezone');
        }

        return cleanup;
      };

      setupNotifications();
    }
  }, [isAuthenticated, user?.id]);

  // Re-register the push token when APNs/FCM rotate it or when it (or the
  // device timezone) changed while the app was in the background. Stopped on
  // logout / user switch / unmount.
  useEffect(() => {
    if (Constants.appOwnership === 'expo' || !isAuthenticated || !user?.id) return;
    return startPushTokenSync(user.id);
  }, [isAuthenticated, user?.id]);

  // "Try without installing": pick up the quiz answered in the iOS App Clip.
  // Separately, once signed in, redeem a community code kept from the app's
  // own /redeem link or a deferred deep link (the clip never carries one).
  useEffect(() => {
    void runAppClipHandoff(Boolean(isAuthenticated && user?.id));
  }, [isAuthenticated, user?.id]);

  return null;
}

function RootLayoutNav({
  fontsLoaded,
  fontError,
}: {
  fontsLoaded: boolean;
  fontError: Error | null;
}) {
  const { isInitialLoading, isAuthenticated } = useAuth();
  const { markInteractive } = useObserve();

  // Hide the splash screen once fonts are loaded AND the initial auth check is
  // done. NOTE: gate on isInitialLoading (NOT isLoading) — login/register/oauth
  // reuse isLoading, and gating on it unmounts the app (white screen) mid-login.
  // fontError also passes the gate: a failed font load falls back to system
  // fonts rather than hanging on the splash forever.
  const fontsReady = fontsLoaded || !!fontError;

  useEffect(() => {
    if (fontsReady && !isInitialLoading) {
      SplashScreen.hideAsync().catch((err) => {
        console.warn('[AppLayout] Failed to hide splash screen:', err);
      });
      // EAS Observe: app is interactive when fonts + auth are resolved and
      // the splash is hidden. Safe to call more than once (first call wins).
      markInteractive();
    }
  }, [fontsReady, isInitialLoading]);

  // Home-screen quick actions + Siri shortcuts → expo-router.
  useShortcuts({ ready: (fontsLoaded || !!fontError) && !isInitialLoading, signedIn: !!isAuthenticated });

  // ADD NAVIGATION TRACKING
  useSentryNavigationTracking();

  // Enable automatic screen tracking
  useAnalyticsTracking();

  // Report each screen to Zoho SalesIQ as the visitor's current "page"
  // (mobile footprints — agents see the trail in the SalesIQ console)
  useZohoScreenTracking();

  // Forced update (Remote Config min_version_*): when the installed binary is
  // older than the configured minimum, render ONLY the gate — nothing below
  // mounts, so there is no screen to navigate to and no way around it.
  const forceUpdateRequired = useForceUpdateRequired();
  if (forceUpdateRequired) {
    return <ForceUpdateGate />;
  }

  // If fonts or the initial auth check are not ready, keep the splash visible.
  if (!fontsReady || isInitialLoading) {
    return null;
  }

  return (
    <NotificationPermissionWrapper>
      <View style={{ flex: 1, backgroundColor: '#FAF9F6' }}>
        <AppBackground />
        <Stack
          screenOptions={{
            headerShown: false,
            // Keep screen containers transparent so the shared AppBackground
            // (site-style grid + top glow) shows through.
            contentStyle: { backgroundColor: 'transparent' },
          }}
        >
          <Stack.Screen
            name="index"
            options={{ headerShown: false }}
          />
          <Stack.Screen
            name="dashboard"
            options={{ headerShown: false }}
          />
          <Stack.Screen
            name="courses"
            options={{ headerShown: false }}
          />
          <Stack.Screen
            name="profile"
            options={{ headerShown: false }}
          />
          <Stack.Screen
            name="settings"
            options={{ headerShown: false }}
          />
          <Stack.Screen
            name="pricing"
            options={{
              title: 'Pricing',
              presentation: 'modal',
            }}
          />
        </Stack>
        {/* XP reward moment for every server award (see src/lib/xp/rewardBus). */}
        <RewardSheetHost />
      </View>
    </NotificationPermissionWrapper>
  );
}

/**
 * ZohoVisitorSync — attaches the signed-in learner to the SalesIQ chat
 * visitor so name/email surface in the console inbox. Renders nothing;
 * best-effort + idempotent (see zohoSalesIQ service).
 */
function ZohoVisitorSync() {
  const { user } = useAuth();

  useEffect(() => {
    if (!user?.id) return;
    setZohoSalesIQVisitor({ id: user.id, name: user.name, email: user.email });
  }, [user?.id, user?.name, user?.email]);

  return null;
}

function RootLayout() {
  // Global JS error handlers (uncaught exceptions + unhandled rejections) must
  // be installed BEFORE any provider mounts so early-lifecycle crashes are
  // captured. Idempotent — safe on every re-render of the root layout.
  installGlobalErrorHandlers();

  const [fontsLoaded, fontError] = useFonts({
    Syne_400Regular,
    Syne_500Medium,
    Urbanist_600SemiBold,
    Urbanist_700Bold,
  });

  // ADD SENTRY INITIALIZATION - MUST BE FIRST
  useEffect(() => {
    // Initialize Sentry before anything else
    if (Constants.appOwnership !== 'expo') {
      initializeSentry();
    }
  }, []);

  // The server owns streak + daily reminders. Cancel the device-side copies that
  // older app versions scheduled (streak expiry warnings, the 9 AM daily-tasks
  // repeat, 1-second fake pushes) so existing installs stop getting duplicates.
  useEffect(() => {
    if (Constants.appOwnership === 'expo') return;
    cancelLegacyLocalNotifications().catch((e) =>
      console.warn('[Layout] legacy notification cleanup failed:', e)
    );
  }, []);

  // Configure Google Sign-In at app startup (only in development builds)
  useEffect(() => {
    if (Constants.appOwnership !== 'expo') {
      // Dynamic import to avoid errors in Expo Go
      import('@react-native-google-signin/google-signin').then(({ GoogleSignin }) => {
        const googleWebClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID || '290479659526-rf98v7p2fj24bglvso6br340gbvi7her.apps.googleusercontent.com';
        const googleIOSClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID || googleWebClientId;

        GoogleSignin.configure({
          webClientId: googleWebClientId,
          iosClientId: googleIOSClientId,
          offlineAccess: true,
          // Keep serverAuthCode flowing after the first consent (see
          // SignInScreen for the full note).
          forceCodeForRefreshToken: true,
        });
      }).catch(err => {
        console.error('Failed to configure Google Sign-In:', err);
      });

      // Configure Apple Sign-In
      import('expo-apple-authentication').then(async (AppleAuthentication) => {
        const isAvailable = await AppleAuthentication.isAvailableAsync();
        if (isAvailable) {
          // Apple Sign-In is supported on this device
        } else {
          // Apple Sign-In is not available on this device
        }
      }).catch(err => {
        console.error('Failed to check Apple Sign-In support:', err);
      });

      // Initialize RevenueCat for subscription management
      initializeRevenueCat();

      // Initialize Firebase Remote Config
      remoteConfig.initialize().catch((err) => {
        console.error('Failed to initialize Remote Config:', err);
      });

      // Initialize Zoho SalesIQ live chat (floating launcher). Self-guards
      // on web/Expo Go; needs a dev-client build with the native SDK.
      initZohoSalesIQ();
    }
  }, []);

  return (
    <SafeAreaProvider>
      <KoahRoot>
      <OtaUpdateGate>
      <SentryErrorBoundary>
        <NetworkProvider enableOfflineMode={true} updateInterval={5000}>
          <LanguageProvider>
            <KeyboardNavigationProvider enabled={true}>
              <AuthProvider>
                <ConversationProvider>
                  <ExpoNotificationsInitializer />
                  <ConversationsInitializer />
                  <ZohoVisitorSync />
                  <OnboardingProvider>
                    <GamifiedOnboardingProvider>
                      <CourseCreationProvider>
                        <GamificationProvider>
                          <BadgeProvider>
                            <QuizFlowProvider>
                              <QuizNavigationProvider>
                                <QuizProgressProvider>
                                  <QuizThemeProvider>
                                    <RootLayoutNav
                                      fontsLoaded={fontsLoaded}
                                      fontError={fontError ?? null}
                                    />
                                    {/* After the navigator so the banner draws above screens. */}
                                    <InAppNoticeHost />
                                    <AchievementUnlockHost />
                                  </QuizThemeProvider>
                                </QuizProgressProvider>
                              </QuizNavigationProvider>
                            </QuizFlowProvider>
                          </BadgeProvider>
                        </GamificationProvider>
                      </CourseCreationProvider>
                    </GamifiedOnboardingProvider>
                  </OnboardingProvider>
                </ConversationProvider>
              </AuthProvider>
            </KeyboardNavigationProvider>
          </LanguageProvider>
        </NetworkProvider>
      </SentryErrorBoundary>
      {/* Light-only app: always dark status-bar icons. "auto" turned them white
          on a phone in dark mode, where they vanished against the light UI. */}
      <StatusBar style="dark" />
      {/* Zoho floating launcher REMOVED (BUG-001/009): the chat lives in
          Settings → "Chat with Customer Support" instead of floating over
          every screen and being mistaken for an AI assistant. */}
      </OtaUpdateGate>
      </KoahRoot>
    </SafeAreaProvider>
  );
}

// EAS Observe wraps the ROOT component — measures Time to First Render
// automatically. Must be the default export.
export default ObserveRoot.wrap(RootLayout);