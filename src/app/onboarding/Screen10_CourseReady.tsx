/**
 * Screen 10 — Post-Signup Storyline: Score → AI Roadmap → Create Course
 *
 * The conversion storyline opener. The learner's own quiz score opens the
 * story, an AI-generated roadmap for their subject is revealed (rendered with
 * the same `CourseProgressIndicator` used on the course-detail topics page —
 * this IS the "topics page" look, reused verbatim), and a prominent ember
 * "Create course" CTA routes to the hard paywall (Screen 12).
 *
 * Storyline: Screen 10 (roadmap) → Screen 12 (hard paywall) → on purchase the
 * full course is created and the learner lands on /course/detail/[id].
 * Screen 11 (Reviews) and Screen 13 (FOMO) are dropped — this screen replaces
 * them.
 *
 * Visual: Focused Ember — dark focus panel for the reveal; the roadmap card is
 * the product's native light topics surface so `CourseProgressIndicator` reads
 * exactly as it does on the course page.
 *
 * Resilience: if the roadmap fetch fails, a neutral fallback plan is rendered
 * and "Create course" still works — the storyline never blocks on the preview.
 */

import React, { useEffect, useState } from 'react';
import {
  View,
  StyleSheet,
  Text,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSpring,
  Easing,
  FadeInUp,
} from 'react-native-reanimated';
import { Spacing, BorderRadius, Colors } from '@/styles/theme';
import { useGamifiedOnboarding } from '@/context/GamifiedOnboardingContext';
import { SCREEN_PROGRESS } from '@/constants/onboarding';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { logOnboardingEvent, ANALYTICS_PARAMS } from '@/services/analytics';
import { courseApi } from '@/lib/api/client';
import {
  CourseProgressIndicator,
  Topic,
} from '@/components/CourseProgressIndicator';

// Focused Ember palette (onboarding visual direction).
// Defined locally — the shared Colors theme is intentionally untouched.
const Ember = {
  focus: '#150F09', // dark focus panel background
  ember: '#E8480C',
  emberBright: '#FF5A1F', // emphasized subject + CTA fill
  cream: '#F6EFE1', // primary text on dark
  creamMuted: '#CDBFA7', // secondary text on dark
  line: 'rgba(255,255,255,0.10)', // progress track on dark
};

// Neutral plan shown when the roadmap fetch fails. The storyline must still
// reach "Create course" even if the AI preview is unavailable.
const FALLBACK_ROADMAP_TITLES = [
  'Foundations',
  'Core Concepts',
  'Common Pitfalls',
  'Applied Practice',
  'Mastery & Review',
];

// Map the roadmap payload to the `Topic` shape consumed by
// `CourseProgressIndicator`. The first topic is marked "current" so the path
// has a clear starting point (mirrors the course-detail learning path); the
// rest are "pending" — an honest "not started yet" preview.
const toTopics = (titles: string[]): Topic[] =>
  titles.map((title, index) => ({
    id: `roadmap-${index + 1}`,
    title,
    order: index + 1,
    status: index === 0 ? 'current' : 'pending',
    hasQuiz: false,
  }));

export default function Screen10_CourseReady() {
  const insets = useSafeAreaInsets();
  const { data: gamifiedData, sampleResult } = useGamifiedOnboarding();

  const [loading, setLoading] = useState(true);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [fetchError, setFetchError] = useState(false);

  // Animation values
  const scale = useSharedValue(0.96);
  const opacity = useSharedValue(0);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    opacity: opacity.value,
  }));

  // Trigger entrance animations on mount
  useEffect(() => {
    scale.value = withSpring(1, {
      damping: 18,
      stiffness: 150,
      mass: 1,
    });
    opacity.value = withTiming(1, {
      duration: 600,
      easing: Easing.out(Easing.cubic),
    });
  }, []);

  // Ensure onboarding is marked complete.
  // The ONBOARDING_COMPLETED analytics event MUST stay — it is keyed downstream.
  useEffect(() => {
    const markOnboardingComplete = async () => {
      try {
        await AsyncStorage.setItem('@learnrithm/onboarding_complete', 'true');
        await logOnboardingEvent('ONBOARDING_COMPLETED').catch(console.error);
      } catch (error) {
        console.error('[Onboarding] Failed to mark completion:', error);
      }
    };

    markOnboardingComplete();
  }, []);

  // Fetch the AI roadmap for the learner's subject on mount. Non-fatal: on
  // failure we fall back to a neutral plan so the CTA still converts.
  useEffect(() => {
    let cancelled = false;
    const subject = gamifiedData.subject?.trim();

    const loadRoadmap = async () => {
      if (!subject) {
        // No subject to plan against — show the fallback and bail.
        if (!cancelled) {
          setTopics(toTopics(FALLBACK_ROADMAP_TITLES));
          setFetchError(true);
          setLoading(false);
        }
        return;
      }

      try {
        const roadmap = await courseApi.generateRoadmap(
          subject,
          gamifiedData.studyLevel || undefined
        );
        if (cancelled) return;

        const titles =
          roadmap.topics.length > 0
            ? roadmap.topics.map((t) => t.title)
            : FALLBACK_ROADMAP_TITLES;
        setTopics(toTopics(titles));
        setFetchError(roadmap.topics.length === 0);
      } catch (error) {
        console.error('[Onboarding] Roadmap fetch failed:', error);
        if (!cancelled) {
          setTopics(toTopics(FALLBACK_ROADMAP_TITLES));
          setFetchError(true);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    loadRoadmap();

    return () => {
      cancelled = true;
    };
  }, [gamifiedData.subject, gamifiedData.studyLevel]);

  const handleCreateCourse = () => {
    // Step completed = the learner committed to creating their course.
    logOnboardingEvent('ONBOARDING_STEP_COMPLETED', {
      [ANALYTICS_PARAMS.STEP_NUMBER]: 10,
      [ANALYTICS_PARAMS.STEP_NAME]: 'Roadmap — Create course',
      [ANALYTICS_PARAMS.SUBJECT]: gamifiedData.subject || 'Unknown',
    }).catch(console.error);

    router.push('/onboarding/Screen12_Paywall');
  };

  const getSubject = () => gamifiedData.subject || 'your subject';

  // Storyline opener — driven by the real Screen 5 outcome (a score out of
  // `total`, or null if the sample was skipped). The user's own subject is
  // emphasized in italic ember to mirror the Focused Ember outcome-headline
  // pattern (data reflected back at the user), then bridged into "here's your
  // plan".
  const renderHeadline = () => {
    const subject = getSubject();
    const subjectEl = <Text style={styles.headlineSubject}>{subject}</Text>;

    if (sampleResult) {
      const scoreEl = (
        <Text style={styles.headlineScore}>
          {sampleResult.correct}/{sampleResult.total}
        </Text>
      );

      return (
        <Text style={styles.headline}>
          <Text style={styles.headlineText}>You scored </Text>
          {scoreEl}
          <Text style={styles.headlineText}> on </Text>
          {subjectEl}
          <Text style={styles.headlineText}> — let&apos;s turn it into your plan.</Text>
        </Text>
      );
    }

    // Skipped or no sample result — still opens the storyline honestly.
    return (
      <Text style={styles.headline}>
        <Text style={styles.headlineText}>Here&apos;s your plan for </Text>
        {subjectEl}
        <Text style={styles.headlineText}>.</Text>
      </Text>
    );
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      {/* Ambient ember glow — evokes the radial gradient of the focus panel */}
      <View style={styles.glow} pointerEvents="none" />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Progress Indicator (no XP, just progress) */}
        <View style={styles.progressIndicator}>
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${SCREEN_PROGRESS[10]}%` }]} />
          </View>
        </View>

        {/* Focus panel reveal */}
        <Animated.View style={[styles.focusPanel, animatedStyle]}>
          {/* Built-from-your-answers chip */}
          <Animated.View
            entering={FadeInUp.delay(120).duration(600)}
            style={styles.chipWrap}
          >
            <View style={styles.chip}>
              <View style={styles.chipDot} />
              <Text style={styles.chipText}>Your AI learning path</Text>
            </View>
          </Animated.View>

          {/* Headline — score opens the story */}
          <Animated.View
            entering={FadeInUp.delay(220).duration(600)}
            style={styles.messageContainer}
          >
            {renderHeadline()}
          </Animated.View>

          {/* Subtext — bridges into the roadmap reveal */}
          <Animated.Text
            entering={FadeInUp.delay(360).duration(600)}
            style={styles.subtext}
          >
            {fetchError
              ? 'A preview of the path we’ll build for you.'
              : 'Here’s what your course will cover — tap Create course to unlock it.'}
          </Animated.Text>
        </Animated.View>

        {/* Roadmap card — the product’s native topics UI (reused verbatim via
            CourseProgressIndicator), on its intended light surface. */}
        <Animated.View
          entering={FadeInUp.delay(480).duration(600)}
          style={styles.roadmapCard}
        >
          <View style={styles.roadmapHeader}>
            <Text style={styles.roadmapLabel}>Learning Path</Text>
            <Text style={styles.roadmapCount}>
              {topics.length} topic{topics.length === 1 ? '' : 's'}
            </Text>
          </View>

          {loading ? (
            <View style={styles.roadmapLoading}>
              <ActivityIndicator color={Colors.primary} />
              <Text style={styles.roadmapLoadingText}>
                Generating your roadmap…
              </Text>
            </View>
          ) : (
            <CourseProgressIndicator topics={topics} horizontal={false} showLabels />
          )}
        </Animated.View>
      </ScrollView>

      {/* Create Course CTA — routes to the hard paywall */}
      <View style={[styles.buttonContainer, { paddingBottom: insets.bottom + Spacing.md }]}>
        <TouchableOpacity
          style={styles.createButton}
          onPress={handleCreateCourse}
          activeOpacity={0.85}
          accessibilityLabel="Create course"
          accessibilityRole="button"
        >
          <Text style={styles.createButtonText}>Create course</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Ember.focus,
  },
  glow: {
    position: 'absolute',
    top: -140,
    right: -90,
    width: 360,
    height: 360,
    borderRadius: 180,
    backgroundColor: Ember.ember,
    opacity: 0.12,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.xl,
    paddingBottom: Spacing.xl,
  },
  progressIndicator: {
    width: '100%',
    marginBottom: Spacing.xl,
  },
  progressTrack: {
    height: 4,
    backgroundColor: Ember.line,
    borderRadius: 1000,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: Ember.ember,
    borderRadius: 1000,
  },
  focusPanel: {
    alignItems: 'flex-start',
  },
  chipWrap: {
    marginBottom: Spacing.lg,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    paddingVertical: 6,
    paddingHorizontal: 11,
    borderRadius: 999,
  },
  chipDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Ember.ember,
    marginRight: 7,
  },
  chipText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 11.5,
    fontWeight: '600',
    color: Ember.creamMuted,
    letterSpacing: 0.2,
  },
  messageContainer: {
    marginBottom: Spacing.md,
  },
  headline: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 30,
    lineHeight: 36,
    letterSpacing: -0.5,
    color: Ember.cream,
    textAlign: 'left',
  },
  headlineText: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontWeight: '600',
    color: Ember.cream,
  },
  headlineSubject: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontStyle: 'italic',
    fontWeight: '600',
    color: Ember.emberBright,
  },
  headlineScore: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontWeight: '700',
    color: Ember.emberBright,
  },
  subtext: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    lineHeight: 20,
    color: Ember.creamMuted,
    textAlign: 'left',
    maxWidth: '92%',
  },
  roadmapCard: {
    marginTop: Spacing.xl,
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
  },
  roadmapHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.sm,
  },
  roadmapLabel: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 13,
    fontWeight: '700',
    color: Colors.text.secondary,
    letterSpacing: 0.2,
  },
  roadmapCount: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 12,
    color: Colors.text.tertiary,
  },
  roadmapLoading: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.xl,
    gap: Spacing.sm,
  },
  roadmapLoadingText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 13,
    color: Colors.text.secondary,
  },
  buttonContainer: {
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.md,
    backgroundColor: Ember.focus,
  },
  createButton: {
    backgroundColor: Ember.ember,
    borderRadius: BorderRadius.lg,
    paddingVertical: Spacing.lg,
    paddingHorizontal: Spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 60,
    shadowColor: Ember.ember,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.45,
    shadowRadius: 18,
    elevation: 6,
  },
  createButtonText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 16,
    color: '#FFFFFF',
    fontWeight: '700',
    letterSpacing: 0.4,
  },
});
