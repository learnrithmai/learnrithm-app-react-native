/**
 * Gamified Onboarding Layout
 *
 * Stack navigator for the 10-screen gamified onboarding flow.
 * Wraps all onboarding screens with GamifiedOnboardingProvider.
 *
 * A HolaAdSlot sits below the Stack on every step — EXCEPT the paywall
 * (Screen12): ads on a purchase screen hurt conversion and can violate
 * ad-network policy, so it's gated by pathname.
 */

import { Stack, usePathname } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StyleSheet, View } from 'react-native';
import { Colors } from '@/styles/theme';
import { GamifiedOnboardingProvider } from '@/context/GamifiedOnboardingContext';
import HolaAdSlot from '@/components/HolaAdSlot';

export default function OnboardingLayout() {
  const pathname = usePathname();
  // No ad on the paywall step (purchase UI).
  const showAd = !pathname.includes('Paywall');

  return (
    <GamifiedOnboardingProvider>
      <View style={styles.container}>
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

        {/* Ad slot — thin banner under every onboarding step (non-intrusive:
            below the step content + CTA, hidden on the paywall). */}
        {showAd && <HolaAdSlot />}
      </View>
    </GamifiedOnboardingProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});
