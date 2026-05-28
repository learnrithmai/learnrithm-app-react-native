/**
 * Gamified Onboarding Layout
 *
 * Stack navigator for the 10-screen gamified onboarding flow.
 * Wraps all onboarding screens with GamifiedOnboardingProvider.
 */

import { Stack } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StyleSheet } from 'react-native';
import { Colors } from '@/styles/theme';
import { GamifiedOnboardingProvider } from '@/context/GamifiedOnboardingContext';

export default function OnboardingLayout() {
  return (
    <GamifiedOnboardingProvider>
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
          name="Screen11_Reviews"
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
    </GamifiedOnboardingProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});