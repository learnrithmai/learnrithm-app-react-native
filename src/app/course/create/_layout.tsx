/**
 * Course Creation Layout
 *
 * Stack for the 8-step course creation wizard + entry/selection/success
 * screens. Two AdDocks (one banner each) bracket the Stack — one above, one
 * below — same pattern as onboarding/auth: the top dock is the persistent
 * slot (creative preloaded across steps, never reloads), the bottom dock
 * re-auctions the fresh slot per screen, and neither can cover a CTA.
 *
 * Route paths are unchanged (expo-router nests transparently); screenOptions
 * mirror the root Stack (transparent content) so the shared AppBackground
 * still shows through.
 */

import { Stack } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import AdDock from '@/components/AdDock';

export default function CourseCreateLayout() {
  return (
    <View style={styles.container}>
      <AdDock position="top" />
      <Stack
        screenOptions={{
          headerShown: false,
          // Transparent so the shared AppBackground shows through (root parity).
          contentStyle: { backgroundColor: 'transparent' },
        }}
      >
        <Stack.Screen name="index" />
        <Stack.Screen name="Step1CourseSubject" />
        <Stack.Screen name="Step2FocusAreas" />
        <Stack.Screen name="Step3EducationLevel" />
        <Stack.Screen name="Step4DifficultyLevel" />
        <Stack.Screen name="Step5Country" />
        <Stack.Screen name="Step6SchoolName" />
        <Stack.Screen name="Step7Curriculum" />
        <Stack.Screen name="Step8LearningMaterials" />
        <Stack.Screen name="TopicsSelection" />
        <Stack.Screen name="CourseCreatedSuccess" />
      </Stack>

      {/* Ad docks — one above, one below every wizard step. */}
      <AdDock position="bottom" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});
