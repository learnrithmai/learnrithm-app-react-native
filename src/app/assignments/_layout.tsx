/**
 * Assignments Layout
 *
 * Provides navigation configuration for assignments section
 */

import { Stack } from 'expo-router';

export default function AssignmentsLayout() {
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
          title: 'Assignments',
        }}
      />
      <Stack.Screen
        name="[assignmentId]"
        options={{
          title: 'Assignment Details',
        }}
      />
    </Stack>
  );
}