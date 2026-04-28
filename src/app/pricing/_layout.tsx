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
        headerShown: false,
        presentation: 'card',
        animation: 'slide_from_right',
        contentStyle: { backgroundColor: '#FFFFFF' },
      }}
    >
      <Stack.Screen
        name="index"
        options={{
          title: 'Pricing',
        }}
      />
    </Stack>
  );
}