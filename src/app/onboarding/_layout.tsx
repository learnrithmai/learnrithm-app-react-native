/**
 * Gamified Onboarding Layout
 *
 * Stack navigator for the gamified onboarding flow.
 * Wraps all onboarding screens with GamifiedOnboardingProvider.
 *
 * Two AdDocks (one Hola banner each) bracket the Stack on every step — one
 * above, one below — EXCEPT the paywall (Screen12): ads on a purchase screen
 * hurt conversion and can violate ad-network policy, so they're gated by
 * pathname. The top dock is the persistent slot (creative preloaded across
 * navigations, never reloads); the bottom dock re-auctions per screen.
 */

import { Stack, usePathname } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { Colors } from '@/styles/theme';
import { GamifiedOnboardingProvider } from '@/context/GamifiedOnboardingContext';
import AdDock from '@/components/AdDock';

export default function OnboardingLayout() {
  const pathname = usePathname();
  // No ad on the paywall step (purchase UI), and none on the Meet-Your-
  // Teacher step — Olivia's intro is the emotional hook of the flow and an
  // ad there undercuts it.
  const showAd = !pathname.includes('Paywall') && !pathname.includes('MeetYourTeacher');

  return (
    <GamifiedOnboardingProvider>
      <View style={styles.container}>
        {showAd && <AdDock position="top" />}
        <Stack
          screenOptions={{
            headerShown: false,
            presentation: 'card',
            animation: 'slide_from_right',
            contentStyle: { backgroundColor: Colors.background.primary },
          }}
          initialRouteName="Screen1_GradeCheck"
        >
          {/* Gamified Onboarding Screens */}
          <Stack.Screen
            name="Screen1_GradeCheck"
            options={{
              contentStyle: { backgroundColor: Colors.background.primary },
            }}
          />
          <Stack.Screen
            name="Screen2_StudyLevel"
            options={{
              contentStyle: { backgroundColor: Colors.background.primary },
            }}
          />
          <Stack.Screen
            name="Screen3_SubjectInput"
            options={{
              contentStyle: { backgroundColor: Colors.background.primary },
            }}
          />
          <Stack.Screen
            name="Screen4_PainPoints"
            options={{
              contentStyle: { backgroundColor: Colors.background.primary },
            }}
          />
          <Stack.Screen
            name="Screen5_ProductDemo"
            options={{
              contentStyle: { backgroundColor: Colors.background.primary },
            }}
          />
          <Stack.Screen
            name="Screen6_GoalSetting"
            options={{
              contentStyle: { backgroundColor: Colors.background.primary },
            }}
          />
          <Stack.Screen
            name="Screen7_SocialProof"
            options={{
              contentStyle: { backgroundColor: Colors.background.primary },
            }}
          />
          <Stack.Screen
            name="Screen8_NameInput"
            options={{
              contentStyle: { backgroundColor: Colors.background.primary },
            }}
          />
          <Stack.Screen
            name="Screen9_Signup"
            options={{
              contentStyle: { backgroundColor: Colors.background.primary },
            }}
          />
          <Stack.Screen
            name="Screen10_CourseReady"
            options={{
              contentStyle: { backgroundColor: Colors.background.primary },
            }}
          />
          <Stack.Screen
            name="Screen12_Paywall"
            options={{
              presentation: 'fullScreenModal',
            }}
          />
        </Stack>

        {/* Ad docks — one banner above, one below every onboarding step
            (non-intrusive: never over step content, hidden on the paywall). */}
        {showAd && <AdDock position="bottom" />}
      </View>
    </GamifiedOnboardingProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});
