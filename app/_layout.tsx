import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import * as SplashScreen from 'expo-splash-screen';
import {
  useFonts,
  DMSans_400Regular,
} from '@expo-google-fonts/dm-sans';
import {
  PlayfairDisplay_700Bold,
} from '@expo-google-fonts/playfair-display';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { OnboardingProvider } from '@/context/OnboardingContext';
import { AuthProvider } from '@/context/AuthContext';
import { CourseCreationProvider } from '@/context/CourseCreationContext';
import { GamificationProvider } from '@/context/GamificationContext';

// Prevent the splash screen from auto-hiding before asset loading is complete
SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    DMSans_400Regular,
    PlayfairDisplay_700Bold,
  });

  const [isReady, setIsReady] = useState(false);

  // Hide the splash screen once fonts are loaded
  useEffect(() => {
    if (fontsLoaded) {
      SplashScreen.hideAsync();
      setIsReady(true);
    }
  }, [fontsLoaded]);

  if (!isReady) {
    return null;
  }

  return (
    <SafeAreaProvider>
      <AuthProvider>
        <OnboardingProvider>
          <CourseCreationProvider>
            <GamificationProvider>
              <Stack
                screenOptions={{
                  headerShown: false,
                  presentation: 'card',
                  animation: 'slide_from_right',
                  contentStyle: { backgroundColor: '#FFFFFF' },
                }}
              >
                {/* All routes have access to AuthContext, OnboardingContext, CourseCreationContext, and GamificationContext */}
                <Stack.Screen
                  name="pricing"
                  options={{
                    title: 'Pricing',
                  }}
                />
              </Stack>
            </GamificationProvider>
          </CourseCreationProvider>
        </OnboardingProvider>
      </AuthProvider>
      <StatusBar style="auto" />
    </SafeAreaProvider>
  );
}
