/**
 * Auth Layout
 *
 * Wraps all authentication screens with the OnboardingProvider.
 * This ensures form state persists across all auth and onboarding screens.
 *
 * An AdDock (two Hola banners) sits below the Stack on the first-run/signup
 * path (Welcome, AuthChoice, the signup wizard steps). It is hidden on
 * sign-in and password reset — utility screens for returning users, where
 * friction costs DAU. Like onboarding, the dock mounts once for the flow, so
 * its persistent slot has a creative preloaded on every wizard step.
 */

import { Stack, usePathname } from 'expo-router';
import { OnboardingProvider } from '@/context/OnboardingContext';
import { StyleSheet, View } from 'react-native';
import { Colors } from '@/styles/theme';
import AdDock from '@/components/AdDock';

export default function AuthLayout() {
  const pathname = usePathname();
  const showAd =
    !pathname.includes('SignInScreen') && !pathname.includes('ForgotPassword');

  return (
    <OnboardingProvider>
      <View style={styles.container}>
        {/* maxBannerHeight 150: the wizard screens are fixed-height columns
            (two steps still have no ScrollView) and an uncapped 200-400px
            creative squeezed the Continue button off-screen on small Android
            phones. 150 + the upgrade strip keeps ≤~200dp per dock. */}
        {showAd && <AdDock position="top" maxBannerHeight={150} />}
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
        </Stack>

        {/* Ad docks — one above, one below the wizard (hidden on sign-in/reset). */}
        {showAd && <AdDock position="bottom" maxBannerHeight={150} />}
      </View>
    </OnboardingProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});
