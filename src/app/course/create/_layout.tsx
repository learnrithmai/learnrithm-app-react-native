/**
 * Course Creation Layout
 *
 * Stack for the 8-step course creation wizard + entry/selection/success
 * screens. Wraps them so an AdDock (two Hola banners) sits below the Stack on
 * every step — same pattern as onboarding/auth: the dock mounts once for the
 * flow (persistent slot preloaded across steps), sits below all content so it
 * can never cover a CTA, and re-auctions the fresh slot per screen.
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

      {/* Ad dock — two banners below every wizard step. */}
      <AdDock />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});
