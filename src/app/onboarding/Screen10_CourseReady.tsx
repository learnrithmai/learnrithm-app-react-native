/**
 * Screen 10 — Post-Signup Storyline: Intro/CTA → Generate → Topics → Create Course
 *
 * Two-step flow on a single screen (no new route — a phase transition):
 *   1. INTRO (Page A) — a headline built ONLY from what actually happened:
 *      if the learner took the Screen 5 sample quiz, it references the real
 *      score ("You scored X/Y on {subject}"); if they skipped it, it credits
 *      the subject they chose on Screen 3 ("You chose {subject}") — it NEVER
 *      claims a quiz was taken (BUG-017: the old fallback said "Saw you took
 *      a quiz on {subject}" even when the sample was skipped). + a prominent
 *      ember CTA ("Generate my topics"). NO fetch on mount — the roadmap is
 *      only requested when the learner taps the button.
 *   2. LOADING — spinner with "Building your topics…" while
 *      `courseApi.generateRoadmap(subject, studyLevel?)` resolves.
 *   3. READY (Page B) — the roadmap rendered TopicsSelection-style: each
 *      topic row with its subtopics listed beneath it (expandable accordion,
 *      LIGHT) + a "Create course" CTA.
 *
 * State machine: `phase: 'intro' | 'loading' | 'ready'`. Starts at 'intro'.
 *
 * Storyline: Screen 10 (roadmap) → Screen 12 (hard paywall) → on purchase the
 * full course is created and the learner lands on /course/detail/[id].
 *
 * Resilience: if the roadmap fetch fails (or there's no subject), a neutral
 * fallback plan (with subtopics) is rendered and "Create course" still works —
 * the storyline never blocks on the preview, and the user always advances.
 *
 * Visual: warm paper (`Colors.background.primary`), deep ink text, ember
 * (#E8480C) accents. No dark backgrounds anywhere.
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
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import Animated, { FadeInUp } from 'react-native-reanimated';
import { Spacing, BorderRadius, Colors } from '@/styles/theme';
import {
  useGamifiedOnboarding,
  OnboardingSampleResult,
} from '@/context/GamifiedOnboardingContext';
import { SCREEN_PROGRESS } from '@/constants/onboarding';
import AppButton from '@/components/AppButton';
import Mascot from '@/components/mascot/Mascot';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { logOnboardingEvent, ANALYTICS_PARAMS } from '@/services/analytics';
import { useScreenTimeTracking } from '@/hooks/useScreenTimeTracking';
import { isHardPaywall } from '@/services/remoteConfig';
import { courseApi, CourseRoadmapResponse } from '@/lib/api/client';
import { submitOnboardingContextSafe } from '@/lib/api/onboardingContextApi';
import { flushOnboardingQuiz } from '@/services/onboardingQuizCarryOver';
import { flushPendingExam } from '@/lib/studyFlow/onboardingCarryOver';

// Light + ember palette (warm paper, deep ink, ember accents).
// Ember is defined locally — the shared Colors theme is intentionally untouched.
const Ember = '#E8480C';
const EmberTint = '#E8480C20'; // 12.5% ember for icon backgrounds
const Ink = Colors.text.primary; // #0A0910 deep ink

// Shape consumed by the TopicsSelection-style accordion. The roadmap payload
// (`RoadmapTopic`) uses `title` + `subtopics: string[]`; we map it into the
// `{ id, name, subtopics: {id,name}[] }` structure the accordion renders.
interface PreviewSubtopic {
  id: string;
  name: string;
}
interface PreviewTopic {
  id: string;
  name: string;
  subtopics: PreviewSubtopic[];
}

// Neutral plan (WITH subtopics) shown when the fetch fails or there's no
// subject. The storyline must still reach "Create course" and the user must
// still see real topics + subtopics — so the fallback is never empty.
const FALLBACK_ROADMAP: { title: string; subtopics: string[] }[] = [
  {
    title: 'Foundations',
    subtopics: ['Overview', 'Key terms', 'Core principles'],
  },
  {
    title: 'Core Concepts',
    subtopics: ['Main ideas', 'How they connect', 'Worked examples'],
  },
  {
    title: 'Common Pitfalls',
    subtopics: ['Mistakes to avoid', 'Why they happen', 'How to fix them'],
  },
  {
    title: 'Applied Practice',
    subtopics: ['Guided problems', 'Independent practice'],
  },
  {
    title: 'Mastery & Review',
    subtopics: ['Mixed review', 'Self-check'],
  },
];

// Map the roadmap payload to the accordion's `PreviewTopic` shape.
const toPreviewTopics = (roadmap: CourseRoadmapResponse): PreviewTopic[] =>
  roadmap.topics.map((t, index) => {
    const id = t.id || `topic-${index + 1}`;
    const subs =
      t.subtopics && t.subtopics.length > 0 ? t.subtopics : ['Overview'];
    return {
      id,
      name: t.title,
      subtopics: subs.map((name, j) => ({
        id: `${id}-sub-${j + 1}`,
        name,
      })),
    };
  });

const fallbackTopics = (): PreviewTopic[] =>
  FALLBACK_ROADMAP.map((t, index) => ({
    id: `fallback-topic-${index + 1}`,
    name: t.title,
    subtopics: t.subtopics.map((name, j) => ({
      id: `fallback-topic-${index + 1}-sub-${j + 1}`,
      name,
    })),
  }));

// Three-phase state machine:
//   'intro'   — Page A: headline + "Generate my topics" CTA (no fetch yet).
//   'loading' — fetch in flight; spinner with "Building your topics…".
//   'ready'   — Page B: topics accordion + "Create course" CTA.
type Phase = 'intro' | 'loading' | 'ready';

export default function Screen10_CourseReady() {
  const insets = useSafeAreaInsets();
  useScreenTimeTracking(10, 'course_ready');
  const { data: gamifiedData, sampleResult } = useGamifiedOnboarding();

  const [phase, setPhase] = useState<Phase>('intro');
  const [topics, setTopics] = useState<PreviewTopic[]>([]);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  const subject = gamifiedData.subject?.trim() || 'your subject';

  // Ensure onboarding is marked complete.
  // The ONBOARDING_COMPLETED analytics event MUST stay — it is keyed downstream.
  // The completion FLAG is deferred in hard-paywall mode (it is set on the
  // paywall screen after purchase/restore) so the gate stays enforced across
  // app restarts.
  // Every signup path lands here signed in: save the Screen 5 sample quiz to
  // the new account (once, non-blocking).
  useEffect(() => {
    flushOnboardingQuiz().catch(() => {});
    // ...and the exam they told Kito about (Screen 6a).
    flushPendingExam().catch(() => {});
  }, []);

  useEffect(() => {
    const markOnboardingComplete = async () => {
      try {
        if (!isHardPaywall()) {
          await AsyncStorage.setItem('@learnrithm/onboarding_complete', 'true');
        }
        await logOnboardingEvent('ONBOARDING_COMPLETED').catch(console.error);
      } catch (error) {
        console.error('[Onboarding] Failed to mark completion:', error);
      }
    };

    markOnboardingComplete();
  }, []);

  // Button-triggered roadmap generation. Called ONLY when the learner taps
  // "Generate my topics" on Page A — there is no auto-fetch on mount.
  // Non-fatal: on failure or empty payload we still advance to Page B with
  // the fallback plan so the storyline never blocks on the preview.
  const handleGenerate = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(console.error);
    setPhase('loading');

    const trimmed = gamifiedData.subject?.trim();
    const generate = async () => {
      let resolved: PreviewTopic[];
      if (!trimmed) {
        // No subject to plan against — show the fallback and advance.
        resolved = fallbackTopics();
      } else {
        try {
          const roadmap = await courseApi.generateRoadmap(
            trimmed,
            gamifiedData.studyLevel || undefined
          );
          resolved =
            roadmap.topics.length > 0
              ? toPreviewTopics(roadmap)
              : fallbackTopics();
        } catch (error) {
          console.error('[Onboarding] Roadmap fetch failed:', error);
          resolved = fallbackTopics();
        }
      }

      setTopics(resolved);
      // Default-expand every topic so subtopics are visible immediately —
      // the user's core complaint was "couldn't see the topics".
      setExpanded(new Set(resolved.map((t) => t.id)));
      setPhase('ready');
    };

    generate().catch(console.error);
  };

  const toggleTopic = (topicId: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(console.error);
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(topicId)) {
        next.delete(topicId);
      } else {
        next.add(topicId);
      }
      return next;
    });
  };

  const handleCreateCourse = () => {
    // Step completed = the learner committed to creating their course.
    logOnboardingEvent('ONBOARDING_STEP_COMPLETED', {
      [ANALYTICS_PARAMS.STEP_NUMBER]: 10,
      [ANALYTICS_PARAMS.STEP_NAME]: 'Roadmap — Create course',
      [ANALYTICS_PARAMS.SUBJECT]: gamifiedData.subject || 'Unknown',
    }).catch(console.error);

    // PASSIVE, fail-safe telemetry emit — fire-and-forget POST of the answers
    // collected during onboarding. Never awaited, deduped inside the api
    // module, errors swallowed: a backend outage must never affect onboarding.
    submitOnboardingContextSafe({
      subject: gamifiedData.subject?.trim() || undefined,
      educationLevel: gamifiedData.studyLevel || undefined,
      interests: gamifiedData.painPoints?.length
        ? gamifiedData.painPoints
        : undefined,
    });

    // Through the teacher first — the Olivia video ends on "Ready? Tap Teach
    // Me Now", so the paywall becomes the answer to the student's own tap.
    router.push('/onboarding/Screen11_MeetYourTeacher');
  };

  return (
    <View
      style={[
        styles.screen,
        { paddingTop: insets.top, paddingBottom: insets.bottom },
      ]}
    >
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Slim progress indicator (no XP, just progress) */}
        <View style={styles.progressIndicator}>
          <View style={styles.progressTrack}>
            <View
              style={[styles.progressFill, { width: `${SCREEN_PROGRESS[10]}%` }]}
            />
          </View>
        </View>

        {phase === 'intro' ? (
          <IntroCtaView subject={subject} sampleResult={sampleResult} />
        ) : phase === 'loading' ? (
          <LoadingView />
        ) : (
          <>
            {/* Brief score opener from the Screen 5 sample, when present */}
            {sampleResult ? (
              <Animated.View
                entering={FadeInUp.delay(40).duration(500)}
                style={styles.scoreChipWrap}
              >
                <View style={styles.scoreChip}>
                  <Ionicons
                    name="sparkles"
                    size={13}
                    color={Ember}
                    style={{ marginRight: 6 }}
                  />
                  <Text style={styles.scoreChipText}>
                    Built from your {sampleResult.correct}/{sampleResult.total}{' '}
                    on {subject}
                  </Text>
                </View>
              </Animated.View>
            ) : null}

            {/* Topics header */}
            <Animated.View
              entering={FadeInUp.delay(80).duration(500)}
              style={styles.topicsHeader}
            >
              <Text style={styles.eyebrow}>Your AI learning path</Text>
              <Text style={styles.title}>{subject}</Text>
              <Text style={styles.subtitle}>
                {topics.length} topic{topics.length === 1 ? '' : 's'} · tailored
                to you
              </Text>
            </Animated.View>

            {/* Topics + subtopics (TopicsSelection-style accordion, LIGHT) */}
            <Animated.View
              entering={FadeInUp.delay(180).duration(500)}
              style={styles.topicsList}
            >
              {topics.map((topic, index) => (
                <RoadmapTopicRow
                  key={topic.id}
                  index={index + 1}
                  topic={topic}
                  expanded={expanded.has(topic.id)}
                  onToggle={toggleTopic}
                />
              ))}
            </Animated.View>
          </>
        )}
      </ScrollView>

      {/* Bottom CTA:
          - Page A ('intro'):  "Generate my topics" → triggers the roadmap fetch.
          - Page B ('ready'):  "Create course"      → routes to the hard paywall.
          - Loading:           no CTA (fetch in flight). */}
      {phase === 'intro' || phase === 'ready' ? (
        <View
          style={[
            styles.bottomBar,
            { paddingBottom: insets.bottom + Spacing.md },
          ]}
        >
          <AppButton
            title={phase === 'intro' ? 'Generate my topics' : 'Create course'}
            onPress={phase === 'intro' ? handleGenerate : handleCreateCourse}
            style={styles.createButton}
          />
        </View>
      ) : null}
    </View>
  );
}

/**
 * Page A — intro + CTA. Visible first: a headline that only ever claims what
 * actually happened — the real sample score when the learner took the Screen
 * 5 quiz, otherwise the subject they chose on Screen 3 (never a fabricated
 * "took a quiz" claim) — plus a short supporting line. NO spinner here — the
 * fetch only starts when the learner taps "Generate my topics" in the bottom
 * bar.
 */
function IntroCtaView({
  subject,
  sampleResult,
}: {
  subject: string;
  sampleResult: OnboardingSampleResult | null;
}) {
  return (
    <Animated.View
      entering={FadeInUp.delay(80).duration(500)}
      style={styles.intro}
    >
      <Mascot mood="cheer" size={132} style={{ alignSelf: 'center' }} />
      <View style={styles.chip}>
        <View style={styles.chipDot} />
        <Text style={styles.chipText}>Your AI learning path</Text>
      </View>

      <Text style={styles.introHeadline}>
        {sampleResult ? (
          <>
            You scored {sampleResult.correct}/{sampleResult.total} on{' '}
            <Text style={styles.headlineSubject}>{subject}</Text>
            {' — '}
            let&apos;s take a course on it so you understand it better.
          </>
        ) : (
          // No sampleResult = the learner skipped the Screen 5 sample (or it
          // failed to load). Credit what we actually know — the subject they
          // chose on Screen 3 — never a quiz they didn't take (BUG-017).
          <>
            You chose{' '}
            <Text style={styles.headlineSubject}>{subject}</Text>
            {' — '}
            let&apos;s take a course on it so you understand it better.
          </>
        )}
      </Text>

      <Text style={styles.introSubtext}>
        We&apos;ll build a personalised learning path with topics and
        subtopics tailored to your level, goals and pace.
      </Text>
    </Animated.View>
  );
}

/**
 * Loading beat — spinner with "Building your topics…" while the roadmap fetch
 * is in flight. Centered, on the same warm-paper surface (no dark panel).
 */
function LoadingView() {
  return (
    <Animated.View
      entering={FadeInUp.delay(60).duration(400)}
      style={styles.loadingScreen}
    >
      <ActivityIndicator size="large" color={Ember} />
      <Text style={styles.loadingText}>Building your topics…</Text>
    </Animated.View>
  );
}

/**
 * A single topic row rendered TopicsSelection-style: a white card with a
 * header (numbered ember icon + topic name + subtopic count + chevron) and an
 * expandable list of subtopics beneath it. Read-only preview (no selection
 * checkboxes) — subtopics show as simple rows with an ember dot.
 */
interface RoadmapTopicRowProps {
  index: number;
  topic: PreviewTopic;
  expanded: boolean;
  onToggle: (topicId: string) => void;
}

function RoadmapTopicRow({
  index,
  topic,
  expanded,
  onToggle,
}: RoadmapTopicRowProps) {
  const subCount = topic.subtopics.length;
  return (
    <View style={styles.topicCard}>
      <TouchableOpacity
        style={styles.topicHeader}
        onPress={() => onToggle(topic.id)}
        activeOpacity={0.8}
        accessibilityLabel={`${expanded ? 'Collapse' : 'Expand'} topic ${topic.name}`}
        accessibilityRole="button"
      >
        <View style={styles.topicInfo}>
          <View style={styles.topicIcon}>
            <Text style={styles.topicIconText}>{index}</Text>
          </View>
          <View style={styles.topicMeta}>
            <Text style={styles.topicName} numberOfLines={2}>
              {topic.name}
            </Text>
            <Text style={styles.topicSubtext}>
              {subCount} subtopic{subCount === 1 ? '' : 's'}
            </Text>
          </View>
        </View>
        <Ionicons
          name={expanded ? 'chevron-up' : 'chevron-down'}
          size={20}
          color={Colors.text.secondary}
        />
      </TouchableOpacity>

      {expanded ? (
        <View style={styles.subtopicsList}>
          {topic.subtopics.map((subtopic) => (
            <View key={subtopic.id} style={styles.subtopicItem}>
              <View style={styles.subtopicDot} />
              <Text style={styles.subtopicText}>{subtopic.name}</Text>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.background.primary, // warm cream paper — LIGHT
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.xxl,
  },

  // Progress
  progressIndicator: {
    width: '100%',
    marginBottom: Spacing.xl,
  },
  progressTrack: {
    height: 4,
    backgroundColor: Colors.ui.divider,
    borderRadius: 1000,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: Ember,
    borderRadius: 1000,
  },

  // ---- Intro / Page A ----
  intro: {
    alignItems: 'flex-start',
    paddingTop: Spacing.xl,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: EmberTint,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 999,
    marginBottom: Spacing.lg,
  },
  chipDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Ember,
    marginRight: 8,
  },
  chipText: {
    fontFamily: 'Syne_400Regular',
    fontSize: 12,
    fontWeight: '600',
    color: Ember,
    letterSpacing: 0.2,
  },
  // Slightly smaller than the topics `headline` — the Page A sentence is
  // longer and would crowd at 30px. Keeps the hero feel without wrapping tall.
  introHeadline: {
    fontFamily: 'Urbanist_600SemiBold',
    fontSize: 26,
    lineHeight: 34,
    letterSpacing: -0.4,
    color: Ink,
    textAlign: 'left',
  },
  headlineSubject: {
    fontFamily: 'Urbanist_600SemiBold',
    fontStyle: 'italic',
    color: Ember,
  },
  introSubtext: {
    fontFamily: 'Syne_400Regular',
    fontSize: 15,
    lineHeight: 22,
    color: Colors.text.secondary,
    textAlign: 'left',
    marginTop: Spacing.md,
    maxWidth: '92%',
  },

  // ---- Loading beat ----
  loadingScreen: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: Spacing.xxl * 3,
    paddingHorizontal: Spacing.lg,
  },
  loadingText: {
    fontFamily: 'Syne_400Regular',
    fontSize: 14,
    color: Colors.text.secondary,
    marginTop: Spacing.md,
  },

  // ---- Topics view (Page B) ----
  scoreChipWrap: {
    marginBottom: Spacing.md,
  },
  scoreChip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: Colors.background.secondary,
    borderWidth: 1,
    borderColor: Colors.ui.border,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 999,
  },
  scoreChipText: {
    fontFamily: 'Syne_400Regular',
    fontSize: 12.5,
    fontWeight: '600',
    color: Ink,
  },
  topicsHeader: {
    marginBottom: Spacing.lg,
  },
  eyebrow: {
    fontFamily: 'Syne_400Regular',
    fontSize: 12.5,
    fontWeight: '700',
    color: Ember,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    marginBottom: Spacing.xs,
  },
  title: {
    fontFamily: 'Urbanist_600SemiBold',
    fontSize: 28,
    lineHeight: 34,
    letterSpacing: -0.4,
    color: Ink,
    marginBottom: Spacing.xs,
  },
  subtitle: {
    fontFamily: 'Syne_400Regular',
    fontSize: 14.5,
    lineHeight: 20,
    color: Colors.text.secondary,
  },

  // ---- TopicsSelection-style accordion ----
  topicsList: {
    paddingBottom: Spacing.md,
  },
  topicCard: {
    backgroundColor: Colors.background.secondary, // white card — LIGHT
    borderRadius: BorderRadius.lg,
    marginBottom: Spacing.md,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: Colors.ui.divider,
  },
  topicHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: Spacing.md,
  },
  topicInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  topicIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: EmberTint,
    marginRight: Spacing.md,
  },
  topicIconText: {
    fontFamily: 'Urbanist_600SemiBold',
    fontSize: 16,
    fontWeight: '700',
    color: Ember,
  },
  topicMeta: {
    flex: 1,
    paddingRight: Spacing.sm,
  },
  topicName: {
    fontFamily: 'Syne_400Regular',
    fontSize: 16,
    fontWeight: '700',
    color: Ink,
    marginBottom: 2,
  },
  topicSubtext: {
    fontFamily: 'Syne_400Regular',
    fontSize: 12,
    color: Colors.text.secondary,
  },
  subtopicsList: {
    paddingHorizontal: Spacing.md,
    paddingBottom: Spacing.md,
    paddingTop: Spacing.xs,
    borderTopWidth: 1,
    borderTopColor: Colors.ui.divider,
  },
  subtopicItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.sm,
  },
  subtopicDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Ember,
    marginRight: Spacing.md,
    opacity: 0.7,
  },
  subtopicText: {
    flex: 1,
    fontFamily: 'Syne_400Regular',
    fontSize: 14.5,
    color: Ink,
  },

  // ---- CTA (shared by Page A "Generate my topics" + Page B "Create course") ----
  bottomBar: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    backgroundColor: Colors.background.primary, // LIGHT
    borderTopWidth: 1,
    borderTopColor: Colors.ui.divider,
  },
  createButton: {
    minHeight: 58,
  },
});
