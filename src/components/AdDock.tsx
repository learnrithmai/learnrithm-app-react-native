/**
 * AdDock — Hola banner dock for full-screen flows (onboarding, signup,
 * course creation). Rendered TWICE per flow to bracket the screen content:
 * one dock ABOVE the Stack, one BELOW it (one up, one down) instead of two
 * banners stacked at the bottom, which crowded the CTA area and read as an
 * ad wall.
 *
 *  - position="top": the PERSISTENT slot. It mounts once per flow and its
 *    creative stays rendered across navigations (that IS the preload), so the
 *    top of the screen never flashes or reloads mid-flow — a reloading banner
 *    at the top reads as broken UI.
 *  - position="bottom" (default): the CONTEXTUAL slot — keyed by pathname so
 *    it remounts per screen and sends a screen-specific context to
 *    /ads/intent (fresh auction + fresh AI-phrased message every step).
 *    Per-step rotation at the bottom reads as normal footer-ad behavior.
 *
 * Each dock renders one banner only. Callers render the top dock above the
 * Stack and the bottom dock below it. Renders nothing visible when the
 * Remote Config switches are off (`feature_ads` master, `feature_ads_android`
 * on Android — ChatAdBanner returns null per banner). Callers gate visibility
 * by conditionally rendering the docks (e.g. hidden on the paywall and
 * sign-in screens).
 */
import React from 'react';
import { usePathname } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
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

export default function AdDock({
  position = 'bottom',
  maxBannerHeight,
}: {
  position?: 'top' | 'bottom';
  /** Cap for both slots' creative height — bracketed fixed-layout flows pass
   * a smaller cap so an uncapped creative can't squeeze the screen's CTA. */
  maxBannerHeight?: number;
}) {
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  if (position === 'top') {
    // Persistent slot — creative preloaded across screen changes. Mounted
    // once per flow, so the top banner never reloads between steps.
    // paddingTop: the dock sits ABOVE the Stack at y=0, so without the
    // safe-area inset the banner renders behind the notch/camera cutout.
    // No upgrade nudge here — one per screen (bottom banner) is enough.
    return (
      <View style={[styles.topDock, { paddingTop: insets.top }]}>
        <ChatAdBanner
          messages={AD_MESSAGES}
          showUpgradeNudge={false}
          maxAdHeight={maxBannerHeight}
        />
      </View>
    );
  }
  return (
    <View style={styles.bottomDock}>
      <ChatAdBanner
        key={pathname}
        messages={AD_MESSAGES}
        context={contextForPath(pathname)}
        maxAdHeight={maxBannerHeight}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  topDock: {
    paddingHorizontal: Spacing.lg,
    marginBottom: Spacing.xs,
  },
  bottomDock: {
    paddingHorizontal: Spacing.lg,
    marginTop: Spacing.sm,
    marginBottom: Spacing.xs,
  },
});
