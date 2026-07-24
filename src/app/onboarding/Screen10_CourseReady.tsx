/**
 * Screen 10 — Post-Signup Storyline: Intro/Loading → AI Roadmap → Create Course
 *
 * Redesigned (light/warm-paper theme). Replaces the earlier dark
 * `CourseProgressIndicator` reveal with the `TopicsSelection`-style topics +
 * subtopics accordion on a light surface, preceded by a dedicated intro +
 * loading beat.
 *
 * Flow within this screen (no new route — a phase transition):
 *   1. INTRO + LOADING — "We'll create a course for you on {subject}" + a
 *      spinner ("Building your topics…") WHILE `courseApi.generateRoadmap`
 *      fetches. A short minimum dwell guarantees the intro is actually seen.
 *   2. TOPICS — the roadmap rendered TopicsSelection-style: each topic row
 *      with its subtopics listed beneath it (expandable accordion, LIGHT).
 *
 * Storyline: Screen 10 (roadmap) → Screen 12 (hard paywall) → on purchase the
 * full course is created and the learner lands on /course/detail/[id].
 *
 * Resilience: if the roadmap fetch fails (or there's no subject), a neutral
 * fallback plan (with subtopics) is rendered and "Create course" still works —
 * the storyline never blocks on the preview.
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
import { useGamifiedOnboarding } from '@/context/GamifiedOnboardingContext';
import { SCREEN_PROGRESS } from '@/constants/onboarding';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { logOnboardingEvent, ANALYTICS_PARAMS } from '@/services/analytics';
import { courseApi, CourseRoadmapResponse } from '@/lib/api/client';

// Light + ember palette (warm paper, deep ink, ember accents).
// Ember is defined locally — the shared Colors theme is intentionally untouched.
const Ember = '#E8480C';
const EmberTint = '#E8480C20'; // 12.5% ember for icon backgrounds
const Ink = Colors.text.primary; // #1A1A1A deep ink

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

type Phase = 'loading' | 'ready';

// Minimum time the intro/loading beat stays on screen, even if the roadmap
// resolves instantly — the user explicitly wants to SEE the intro page before
// the topics render.
const INTRO_MIN_DWELL_MS = 800;

export default function Screen10_CourseReady() {
  const insets = useSafeAreaInsets();
  const { data: gamifiedData, sampleResult } = useGamifiedOnboarding();

  const [phase, setPhase] = useState<Phase>('loading');
  const [topics, setTopics] = useState<PreviewTopic[]>([]);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  const subject = gamifiedData.subject?.trim() || 'your subject';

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

  // Fetch the AI roadmap for the learner's subject on mount, then transition
  // from the intro/loading beat to the topics view. Non-fatal: on failure we
  // fall back to a neutral plan (with subtopics) so the CTA still converts.
  useEffect(() => {
    let cancelled = false;
    const trimmed = gamifiedData.subject?.trim();

    const load = async () => {
      // Guarantee the intro/loading beat is visible even on instant resolve.
      const minDwell = new Promise<void>((resolve) =>
        setTimeout(resolve, INTRO_MIN_DWELL_MS)
      );

      let resolved: PreviewTopic[];
      if (!trimmed) {
        // No subject to plan against — show the fallback and bail.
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

      await minDwell;
      if (cancelled) return;

      setTopics(resolved);
      // Default-expand every topic so subtopics are visible immediately —
      // the user's core complaint was "couldn't see the topics".
      setExpanded(new Set(resolved.map((t) => t.id)));
      setPhase('ready');
    };

    load().catch(console.error);

    return () => {
      cancelled = true;
    };
  }, [gamifiedData.subject, gamifiedData.studyLevel]);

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

    router.push('/onboarding/Screen12_Paywall');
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

        {phase === 'loading' ? (
          <IntroLoadingView subject={subject} />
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

      {/* Create Course CTA — routes to the hard paywall.
          Shown only once topics are ready (the loading beat has no CTA). */}
      {phase === 'ready' ? (
        <View
          style={[
            styles.bottomBar,
            { paddingBottom: insets.bottom + Spacing.md },
          ]}
        >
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
      ) : null}
    </View>
  );
}

/**
 * Intro + loading beat. Visible BEFORE the topics render: a clear headline
 * ("We'll create a course for you on {subject}") + a spinner with
 * "Building your topics…" while the roadmap fetches.
 */
function IntroLoadingView({ subject }: { subject: string }) {
  return (
    <Animated.View
      entering={FadeInUp.delay(80).duration(500)}
      style={styles.intro}
    >
      <View style={styles.chip}>
        <View style={styles.chipDot} />
        <Text style={styles.chipText}>Your AI learning path</Text>
      </View>

      <Text style={styles.headline}>
        We&apos;ll create a course for you on{'\n'}
        <Text style={styles.headlineSubject}>{subject}</Text>
      </Text>

      <Text style={styles.introSubtext}>
        Personalised to your level, goals and pace.
      </Text>

      <View style={styles.loadingRow}>
        <ActivityIndicator color={Ember} />
        <Text style={styles.loadingText}>Building your topics…</Text>
      </View>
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

  // ---- Intro / loading ----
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
    fontFamily: 'DMSans_400Regular',
    fontSize: 12,
    fontWeight: '600',
    color: Ember,
    letterSpacing: 0.2,
  },
  headline: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 30,
    lineHeight: 38,
    letterSpacing: -0.5,
    color: Ink,
    textAlign: 'left',
  },
  headlineSubject: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontStyle: 'italic',
    color: Ember,
  },
  introSubtext: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 15,
    lineHeight: 22,
    color: Colors.text.secondary,
    textAlign: 'left',
    marginTop: Spacing.md,
    maxWidth: '92%',
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: Spacing.xl,
    gap: Spacing.sm,
  },
  loadingText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    color: Colors.text.secondary,
  },

  // ---- Topics view ----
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
    fontFamily: 'DMSans_400Regular',
    fontSize: 12.5,
    fontWeight: '600',
    color: Ink,
  },
  topicsHeader: {
    marginBottom: Spacing.lg,
  },
  eyebrow: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 12.5,
    fontWeight: '700',
    color: Ember,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    marginBottom: Spacing.xs,
  },
  title: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 28,
    lineHeight: 34,
    letterSpacing: -0.4,
    color: Ink,
    marginBottom: Spacing.xs,
  },
  subtitle: {
    fontFamily: 'DMSans_400Regular',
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
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 16,
    fontWeight: '700',
    color: Ember,
  },
  topicMeta: {
    flex: 1,
    paddingRight: Spacing.sm,
  },
  topicName: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 16,
    fontWeight: '700',
    color: Ink,
    marginBottom: 2,
  },
  topicSubtext: {
    fontFamily: 'DMSans_400Regular',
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
    fontFamily: 'DMSans_400Regular',
    fontSize: 14.5,
    color: Ink,
  },

  // ---- CTA ----
  bottomBar: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    backgroundColor: Colors.background.primary, // LIGHT
    borderTopWidth: 1,
    borderTopColor: Colors.ui.divider,
  },
  createButton: {
    backgroundColor: Ember,
    borderRadius: BorderRadius.pill,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 58,
    shadowColor: Ember,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 16,
    elevation: 5,
  },
  createButtonText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 17,
    color: '#FFFFFF',
    fontWeight: '700',
    letterSpacing: 0.4,
  },
});
