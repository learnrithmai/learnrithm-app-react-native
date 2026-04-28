/**
 * AI Helper Layout
 *
 * Provides navigation configuration for AI helper section
 */

import { Stack } from 'expo-router';

export default function AIHelperLayout() {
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
          title: 'AI Helper',
        }}
      />
      <Stack.Screen
        name="[chatId]"
        options={{
          title: 'Chat Session',
        }}
      />
    </Stack>
  );
}