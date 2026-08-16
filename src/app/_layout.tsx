import { Stack, SplashScreen } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { View } from 'react-native';
import {
  useFonts,
  DMSans_400Regular,
} from '@expo-google-fonts/dm-sans';
import {
  PlayfairDisplay_700Bold,
} from '@expo-google-fonts/playfair-display';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import Constants from 'expo-constants';
import { OnboardingProvider } from '@/context/OnboardingContext';
import { GamifiedOnboardingProvider } from '@/context/GamifiedOnboardingContext';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { ConversationProvider } from '@/context/ConversationContext';
import { CourseCreationProvider } from '@/context/CourseCreationContext';
import { GamificationProvider } from '@/context/GamificationContext';
import { BadgeProvider } from '@/context/BadgeContext';
import { QuizFlowProvider } from '@/context/QuizFlowContext';
import { QuizNavigationProvider } from '@/contexts/QuizNavigationContext';
import { QuizProgressProvider } from '@/context/QuizProgressContext';
import { LanguageProvider } from '@/context/LanguageContext';
import { QuizThemeProvider } from '@/contexts/QuizThemeContext';
import { NetworkProvider } from '@/context/NetworkContext';
import { KeyboardNavigationProvider } from '@/context/KeyboardNavigationContext';
import ConversationsInitializer from '@/components/ConversationsInitializer';
import { initializeRevenueCat } from '@/services/revenuecat';
import { remoteConfig } from '@/services/remoteConfig';
import { Colors } from '@/styles/theme';
import { useExpoNotifications, useColdStartNotification } from '@/hooks/useExpoNotifications';
import { registerExpoToken } from '@/services/notificationService';
import { useAnalyticsTracking } from '@/hooks/useAnalyticsTracking';
import { NotificationPermissionWrapper } from '@/components/NotificationPermissionWrapper';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { initializeQuizNotificationManager } from '@/services/quizNotificationManager';

// ADD SENTRY IMPORT
import { initializeSentry } from '../lib/sentry';
import SentryErrorBoundary from '../components/SentryErrorBoundary';
import { useSentryNavigationTracking } from '../hooks/useSentryNavigationTracking';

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
            await registerExpoToken(result.token, user.id);
          }
        } else if (!isAuthenticated) {
          // Handle logout — deregister this device's push token server-side so the
          // previous user no longer receives pushes here, then clear local storage.
          await deregisterToken().catch((e: unknown) =>
            console.warn('[AppLayout] token deregister failed:', e)
          );
          await AsyncStorage.removeItem('expo_token');
          await AsyncStorage.removeItem('pending_token_upload');
        }

        return cleanup;
      };

      setupNotifications();
    }
  }, [isAuthenticated, user?.id]);

  return null;
}

function RootLayoutNav({ fontsLoaded }: { fontsLoaded: boolean }) {
  const { isInitialLoading } = useAuth();

  // Hide the splash screen once fonts are loaded AND the initial auth check is
  // done. NOTE: gate on isInitialLoading (NOT isLoading) — login/register/oauth
  // reuse isLoading, and gating on it unmounts the app (white screen) mid-login.
  useEffect(() => {
    if (fontsLoaded && !isInitialLoading) {
      SplashScreen.hideAsync().catch((err) => {
        console.warn('[AppLayout] Failed to hide splash screen:', err);
      });
    }
  }, [fontsLoaded, isInitialLoading]);

  // ADD NAVIGATION TRACKING
  useSentryNavigationTracking();

  // Enable automatic screen tracking
  useAnalyticsTracking();

  // If fonts or the initial auth check are not ready, keep the splash visible.
  if (!fontsLoaded || isInitialLoading) {
    return null;
  }

  return (
    <NotificationPermissionWrapper>
      <View style={{ flex: 1 }}>
        <Stack
          screenOptions={{
            headerShown: false,
            // Match the app background so screen transitions never flash white.
            contentStyle: { backgroundColor: Colors.background.primary },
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
      </View>
    </NotificationPermissionWrapper>
  );
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    DMSans_400Regular,
    PlayfairDisplay_700Bold,
  });

  // ADD SENTRY INITIALIZATION - MUST BE FIRST
  useEffect(() => {
    // Initialize Sentry before anything else
    if (Constants.appOwnership !== 'expo') {
      initializeSentry();
    }
  }, []);

  // Schedule the daily-tasks morning reminder ONCE on app start (not on every dashboard focus)
  useEffect(() => {
    import('@/services/dailyTasksNotificationService')
      .then(({ scheduleDailyTasksReminder }) => scheduleDailyTasksReminder())
      .catch((e) => console.error('[Layout] daily tasks reminder failed:', e));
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
    }
  }, []);

  return (
    <SafeAreaProvider>
      <SentryErrorBoundary>
        <NetworkProvider enableOfflineMode={true} updateInterval={5000}>
          <LanguageProvider>
            <KeyboardNavigationProvider enabled={true}>
              <AuthProvider>
                <ConversationProvider>
                  <ExpoNotificationsInitializer />
                  <ConversationsInitializer />
                  <OnboardingProvider>
                    <GamifiedOnboardingProvider>
                      <CourseCreationProvider>
                        <GamificationProvider>
                          <BadgeProvider>
                            <QuizFlowProvider>
                              <QuizNavigationProvider>
                                <QuizProgressProvider>
                                  <QuizThemeProvider>
                                    <RootLayoutNav fontsLoaded={fontsLoaded} />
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
      <StatusBar style="auto" />
    </SafeAreaProvider>
  );
}