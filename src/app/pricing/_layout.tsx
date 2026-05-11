/**
 * Pricing Page Layout
 *
 * Provides navigation configuration for pricing section
 */

import { Stack } from 'expo-router';

export default function PricingLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false, // No header - RevenueCat paywall is full screen
        presentation: 'fullScreenModal', // Full screen presentation
        animation: 'slide_from_bottom', // Slide up animation for paywall
        contentStyle: { backgroundColor: '#FFFFFF' },
      }}
    >
      <Stack.Screen
        name="index"
        options={{
          title: 'Pricing',
          headerShown: false, // Ensure no header
        }}
      />
    </Stack>
  );
}