/**
 * AdDock — double Hola banner for full-screen flows (onboarding, signup,
 * course creation).
 *
 * Two placements stacked BELOW the Stack, so they can never cover screen
 * content or a CTA — the flow screens simply lay out above the dock.
 *
 *  - Slot A (top) remounts per screen — keyed by pathname — and sends a
 *    screen-specific context to /ads/intent, so every step fires a fresh
 *    auction with a fresh AI-phrased message (Hola never sees one static
 *    string repeated down the funnel).
 *  - Slot B (bottom) mounts once per flow. Its creative stays rendered across
 *    navigations — that IS the preload: an ad is already on screen the moment
 *    the user lands on the next step — and the SDK's own refresh
 *    (adDisplaySeconds × adMaxRefresh) rotates it in place.
 *
 * Renders nothing when the Remote Config switches are off (`feature_ads`
 * master, `feature_ads_android` on Android — ChatAdBanner returns null per
 * banner). Callers gate visibility by conditionally rendering the dock (e.g.
 * hidden on the paywall and sign-in screens).
 */
import React from 'react';
import { usePathname } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import ChatAdBanner, { type TpcMessage } from '@/components/ChatAdBanner';
import { Spacing } from '@/styles/theme';

const AD_MESSAGES: TpcMessage[] = [{ role: 'user', content: 'Learnrithm study app' }];

/** Path fragment → screen hint fed to /ads/intent (drives per-screen relevance). */
const SCREEN_CONTEXTS: [RegExp, string][] = [
  // Onboarding
  [/Screen1_GradeCheck/, 'user is picking their grade level during onboarding'],
  [/Screen2_StudyLevel/, 'user is picking their study level during onboarding'],
  [/Screen3_SubjectInput/, 'user is entering the subjects they want to learn'],
  [/Screen4_PainPoints/, 'user is describing their study struggles'],
  [/Screen5_ProductDemo/, 'user is watching the app demo during onboarding'],
  [/Screen6_GoalSetting/, 'user is setting their learning goals'],
  [/Screen7_SocialProof/, 'user is reading reviews during onboarding'],
  [/Screen8_NameInput/, 'user is entering their name during onboarding'],
  [/Screen9_Signup/, 'user is finishing onboarding signup'],
  [/Screen10_CourseReady/, 'user just got their personalized course ready'],
  [/Screen11_MeetYourTeacher/, 'user is meeting their AI tutor'],
  // Auth / signup
  [/signup\//, 'user is creating their account'],
  [/AuthChoiceScreen|WelcomeScreen/, 'user just opened the app for the first time'],
  // Course creation wizard
  [/Step1CourseSubject/, 'user is choosing a course subject'],
  [/Step2FocusAreas/, 'user is picking course focus areas'],
  [/Step3EducationLevel/, 'user is picking their education level'],
  [/Step4DifficultyLevel/, 'user is picking course difficulty'],
  [/Step5Country/, 'user is picking their country for the course'],
  [/Step6SchoolName/, 'user is entering their school name'],
  [/Step7Curriculum/, 'user is picking a curriculum type'],
  [/Step8LearningMaterials/, 'user is uploading learning materials'],
  [/TopicsSelection/, 'user is picking course topics'],
  [/CourseCreatedSuccess/, 'user just created their course'],
  [/course\/create/, 'user is setting up a new course'],
];

function contextForPath(pathname: string): string | undefined {
  return SCREEN_CONTEXTS.find(([re]) => re.test(pathname))?.[1];
}

export default function AdDock() {
  const pathname = usePathname();
  return (
    <View style={styles.dock}>
      <ChatAdBanner
        key={pathname}
        messages={AD_MESSAGES}
        context={contextForPath(pathname)}
      />
      {/* Persistent slot — creative preloaded across screen changes. */}
      <ChatAdBanner messages={AD_MESSAGES} />
    </View>
  );
}

const styles = StyleSheet.create({
  dock: {
    paddingHorizontal: Spacing.lg,
    marginTop: Spacing.sm,
    marginBottom: Spacing.xs,
    gap: Spacing.xs,
  },
});
