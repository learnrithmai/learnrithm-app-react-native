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
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { usePathname } from 'expo-router';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { SafeAreaInsetsContext, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAndroidKeyboardHeight } from '@/components/KeyboardInset';
import ChatAdBanner, { type TpcMessage } from '@/components/ChatAdBanner';
import { AD_ZONES } from '@/components/chatAdHtml';
import { useCourseCreation } from '@/context/CourseCreationContext';
import { describeSetupChoices } from '@/lib/ads/setupContext';
import { onboardingAdMessages, useOnboardingChat } from '@/lib/ads/onboardingChat';
import { Colors, Spacing } from '@/styles/theme';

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

/** An ad stays at least this long before a new answer replaces it. */
const MIN_AD_ON_SCREEN_MS = 5000;

/**
 * `value`, but changes are applied no sooner than `holdMs` after the last
 * applied change (the latest value wins once the hold ends).
 */
function useHeldValue<T>(value: T, holdMs: number): T {
  const [held, setHeld] = useState(value);
  const lastApplied = useRef(0);
  useEffect(() => {
    if (value === held) return;
    const wait = Math.max(0, lastApplied.current + holdMs - Date.now());
    const t = setTimeout(() => {
      lastApplied.current = Date.now();
      setHeld(value);
    }, wait);
    return () => clearTimeout(t);
  }, [value, held, holdMs]);
  return held;
}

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
  const { state: courseSetup } = useCourseCreation();
  // Onboarding: the ads use the real Kito chat so far, and only change after a
  // new answer (held for a few seconds so an ad on screen gets seen).
  const onboarding = pathname.includes('/onboarding');
  const chat = useOnboardingChat();
  const chatMessages = useHeldValue(
    useMemo(() => onboardingAdMessages(chat), [chat]),
    MIN_AD_ON_SCREEN_MS,
  );
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  // Short phones get a lower cap so the banner stays a thin footer.
  const short = windowHeight < SHORT_SCREEN_HEIGHT;
  const cap = short ? Math.min(maxBannerHeight ?? SHORT_SCREEN_BANNER_CAP, SHORT_SCREEN_BANNER_CAP) : maxBannerHeight;
  if (position === 'top') {
    // No banner at the top any more: it sat over each step's question and
    // squeezed the screen. The dock still owns the status-bar spacing.
    // paddingTop: the dock sits ABOVE the Stack at y=0, so without the
    // safe-area inset the banner renders behind the notch/camera cutout.
    // No upgrade nudge here — one per screen (bottom banner) is enough.
    return (
      <View style={[styles.topDock, { paddingTop: insets.top }]} />
    );
  }
  return (
    // paddingBottom: the dock is the last thing on screen, so without the
    // inset its upgrade line sat underneath Android's gesture bar.
    <View style={[styles.bottomDock, { paddingBottom: insets.bottom }]}>
      {onboarding ? (
        // One persistent spot for the whole onboarding (no key per screen):
        // a new request only when the transcript changes, never on navigation.
        <ChatAdBanner
          messages={chatMessages}
          omitEmptyMessages
          context={chatMessages.length ? undefined : contextForPath(pathname)}
          maxAdHeight={cap}
          compact
          pair={!short}
          placementId={AD_ZONES.setup}
        />
      ) : (
        <ChatAdBanner
          key={pathname}
          messages={AD_MESSAGES}
          context={describeSetupChoices(contextForPath(pathname), courseSetup)}
          maxAdHeight={cap}
          compact
          pair={!short}
          placementId={AD_ZONES.setup}
        />
      )}
    </View>
  );
}

/**
 * AdDockFrame — a flow's screens bracketed by the two docks.
 *
 * The docks own the top and bottom safe-area insets (they are the first and
 * last things on screen), so the screens between them are told those insets
 * are 0. Without that every screen added its own status-bar padding under the
 * top dock and its own gesture-bar padding above the bottom one, which showed
 * up as a blank band at the top of each step. With `showAds` false the frame
 * is a plain column and the screens keep the real insets.
 *
 * While the Android keyboard is open the bottom dock is hidden (kept mounted,
 * so its ad is not requested again) and the keyboard's height is reserved, so
 * a step's Continue / Sign In button stays visible above the keyboard.
 */
export function AdDockFrame({
  showAds = true,
  maxBannerHeight,
  children,
}: {
  showAds?: boolean;
  maxBannerHeight?: number;
  children: React.ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const keyboardHeight = useAndroidKeyboardHeight();
  const keyboardOpen = keyboardHeight > 0;
  const innerInsets = React.useMemo(
    () => (showAds ? { ...insets, top: 0, bottom: 0 } : insets),
    [insets, showAds],
  );
  return (
    <View style={[styles.frame, styles.frameBackground]}>
      {showAds && <AdDock position="top" maxBannerHeight={maxBannerHeight} />}
      <SafeAreaInsetsContext.Provider value={innerInsets}>
        <View style={styles.frame}>{children}</View>
      </SafeAreaInsetsContext.Provider>
      {showAds && (
        <View style={keyboardOpen ? styles.hidden : undefined}>
          <AdDock position="bottom" maxBannerHeight={maxBannerHeight} />
        </View>
      )}
      {/* The reported keyboard height leaves out the system navigation bar. */}
      {keyboardOpen && <View style={{ height: keyboardHeight + insets.bottom }} />}
    </View>
  );
}

/** Window height (dp) below which only the bottom dock shows a banner. */
const SHORT_SCREEN_HEIGHT = 720;
/** Banner height cap (dp) on those short screens. */
const SHORT_SCREEN_BANNER_CAP = 110;

const styles = StyleSheet.create({
  frame: {
    flex: 1,
  },
  // The docks are transparent; without a colour of its own the frame showed
  // the dark window behind them on phones set to dark mode.
  frameBackground: {
    backgroundColor: Colors.background.primary,
  },
  hidden: {
    display: 'none',
  },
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
