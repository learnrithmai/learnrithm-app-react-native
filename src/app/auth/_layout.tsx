/**
 * Auth Layout
 *
 * Wraps all authentication screens with the OnboardingProvider.
 * This ensures form state persists across all auth and onboarding screens.
 */

import { Stack } from 'expo-router';
import { OnboardingProvider } from '@/context/OnboardingContext';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StyleSheet } from 'react-native';
import { Colors } from '@/styles/theme';

export default function AuthLayout() {
  return (
    <OnboardingProvider>
      <Stack
        screenOptions={{
          headerShown: false,
          presentation: 'card',
          animation: 'slide_from_right',
          contentStyle: { backgroundColor: Colors.background.primary },
        }}
        initialRouteName="WelcomeScreen"
      >
        <Stack.Screen
          name="WelcomeScreen"
          options={{
            contentStyle: { backgroundColor: Colors.background.primary },
          }}
        />
        <Stack.Screen
          name="AuthChoiceScreen"
          options={{
            contentStyle: { backgroundColor: Colors.background.primary },
          }}
        />
        <Stack.Screen
          name="SignInScreen"
          options={{
            contentStyle: { backgroundColor: Colors.background.primary },
          }}
        />
        <Stack.Screen
          name="signup/SignupStepNameEmail"
          options={{
            contentStyle: { backgroundColor: Colors.background.primary },
          }}
        />
        <Stack.Screen
          name="signup/SignupStepPassword"
          options={{
            contentStyle: { backgroundColor: Colors.background.primary },
          }}
        />
        <Stack.Screen
          name="signup/SignupStepAge"
          options={{
            contentStyle: { backgroundColor: Colors.background.primary },
          }}
        />
        <Stack.Screen
          name="signup/SignupStepCountry"
          options={{
            contentStyle: { backgroundColor: Colors.background.primary },
          }}
        />
        <Stack.Screen
          name="signup/SignupStepWhoAreYou"
          options={{
            contentStyle: { backgroundColor: Colors.background.primary },
          }}
        />
        <Stack.Screen
          name="signup/SignupStepInstitution"
          options={{
            contentStyle: { backgroundColor: Colors.background.primary },
          }}
        />
        <Stack.Screen
          name="signup/SignupStepDiscoveryReferral"
          options={{
            contentStyle: { backgroundColor: Colors.background.primary },
          }}
        />
        <Stack.Screen
          name="OnboardingSuccessScreen"
          options={{
            contentStyle: { backgroundColor: Colors.background.primary },
          }}
        />
      </Stack>
    </OnboardingProvider>
  );
}
