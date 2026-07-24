/**
 * Screen 5 - Product Demo (Real Graded Value Moment)
 *
 * Phase 1 / audit RC-1: replaces the fake `setInterval` "course generation"
 * animation with a single real graded question fetched from the backend
 * (`GET /quiz/onboarding-sample`). The user answers, gets graded locally with
 * an explanation — their first taste of the real product, before the paywall.
 *
 * Flow: fetch → render question + A/B/C/D → grade on "Check answer" → reveal
 * result micro-panel with explanation → "Continue" advances to Screen 6.
 *
 * Resilience: if the sample fetch fails or returns an unusable payload, the
 * funnel is NOT blocked — a graceful "Continue" calls `completeScreen(5)` and
 * advances. Onboarding must never hard-depend on the sample endpoint.
 *
 * Visual: "Focused Ember" treatment for the value moment (warm paper card,
 * ember selection, dark focus result panel). Screen chrome (XP bar, bottom
 * bar) stays on the shared app palette to remain consistent with siblings.
 */

import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeInUp } from 'react-native-reanimated';
import { Colors, Spacing, BorderRadius } from '@/styles/theme';
import { useGamifiedOnboarding } from '@/context/GamifiedOnboardingContext';
import { SCREEN_XP_VALUES, SCREEN_PROGRESS } from '@/constants/onboarding';
import { XPBar } from '@/components/XPBar';
import { quizApi } from '@/lib/api/client';
import type { OnboardingSampleQuestion } from '@/types/quizApi';
import { logQuizEvent, logOnboardingEvent, ANALYTICS_PARAMS } from '@/services/analytics';

// "Focused Ember" tokens for the value-moment card. Kept local to this screen
// (the rest of onboarding stays on the shared app palette).
const EMBER = {
  paper: '#F4EEE2',
  paper2: '#EBE2D2',
  ink: '#17120C',
  inkSoft: '#5B5043',
  inkFaint: '#8A7C69',
  ember: '#E8480C',
  emberTint: '#FFF4EE',
  focus: '#150F09',
  cream: '#F6EFE1',
  correct: '#1F8A4D', // green for correct reveal
} as const;

const OPTION_KEYS = ['A', 'B', 'C', 'D'] as const;
const NEXT_ROUTE = '/onboarding/Screen6_GoalSetting';

type FetchStatus = 'loading' | 'ready' | 'error';

export default function Screen5_ProductDemo() {
  const insets = useSafeAreaInsets();
  const { data, addXP, completeScreen, setSampleResult } = useGamifiedOnboarding();

  const [question, setQuestion] = useState<OnboardingSampleQuestion | null>(null);
  const [status, setStatus] = useState<FetchStatus>('loading');
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [xpAwarded, setXpAwarded] = useState(false);

  // Fetch a single graded sample question on mount.
  useEffect(() => {
    let cancelled = false;
    const fetchSample = async () => {
      try {
        const sample = await quizApi.getOnboardingSample(data.subject, data.studyLevel);
        if (cancelled) return;

        // Guard: must have a usable question body + options + a valid index.
        if (
          !sample ||
          !sample.question ||
          !Array.isArray(sample.options) ||
          sample.options.length < 2 ||
          typeof sample.correctAnswer !== 'number' ||
          sample.correctAnswer < 0 ||
          sample.correctAnswer >= sample.options.length
        ) {
          setStatus('error');
          return;
        }

        setQuestion(sample);
        setStatus('ready');
      } catch (err) {
        if (cancelled) return;
        // Onboarding must never hard-depend on the sample endpoint.
        console.error('[Screen5] onboarding-sample fetch failed:', err);
        setStatus('error');
      }
    };

    fetchSample();
    return () => {
      cancelled = true;
    };
  }, [data.subject, data.studyLevel]);

  const isCorrect = revealed && question != null && selectedIndex === question.correctAnswer;

  const handleSelect = (index: number) => {
    if (revealed) return;
    setSelectedIndex(index);
  };

  const handleCheck = () => {
    if (!question || selectedIndex === null || revealed) return;
    const correct = selectedIndex === question.correctAnswer;

    setRevealed(true);

    // Bucket XP into screen 5 before bumping currentScreen via completeScreen.
    if (!xpAwarded) {
      addXP(SCREEN_XP_VALUES[5]);
      setXpAwarded(true);
    }

    setSampleResult({ subject: data.subject, correct, total: 1 });
    completeScreen(5);

    // Fire-and-forget analytics; never block the funnel on analytics.
    logOnboardingEvent('ONBOARDING_STEP_COMPLETED', {
      [ANALYTICS_PARAMS.STEP_NUMBER]: 5,
      [ANALYTICS_PARAMS.STEP_NAME]: 'ProductDemo',
    }).catch(console.error);
    logQuizEvent('QUIZ_QUESTION_ANSWERED', { subject: data.subject, correct }).catch(
      console.error
    );
  };

  // Resilience path: skip the sample and keep the funnel moving.
  const handleSkip = () => {
    completeScreen(5);
    logOnboardingEvent('ONBOARDING_STEP_COMPLETED', {
      [ANALYTICS_PARAMS.STEP_NUMBER]: 5,
      [ANALYTICS_PARAMS.STEP_NAME]: 'ProductDemo',
    }).catch(console.error);
    router.push(NEXT_ROUTE);
  };

  // Post-reveal advance. `completeScreen(5)` already ran in `handleCheck`;
  // navigation here matches the sibling advance pattern.
  const handleContinue = () => {
    router.push(NEXT_ROUTE);
  };

  const subjectLabel = data.subject || 'your subject';

  // ── Loading ──────────────────────────────────────────────────────────────
  if (status === 'loading') {
    return (
      <View style={[styles.screen, { paddingTop: insets.top }]}>
        <View style={styles.content}>
          <View style={styles.xpBarContainer}>
            <XPBar progress={SCREEN_PROGRESS[5]} xpEarned={SCREEN_XP_VALUES[5]} showXP />
          </View>
          <View style={styles.centerState}>
            <ActivityIndicator size="large" color={EMBER.ember} />
            <Text style={styles.centerStateText}>Preparing your sample question…</Text>
          </View>
        </View>
      </View>
    );
  }

  // ── Error / graceful skip ────────────────────────────────────────────────
  // Reached on fetch failure, empty payload, or invalid shape.
  if (status === 'error' || !question) {
    return (
      <View style={[styles.screen, { paddingTop: insets.top }]}>
        <View style={styles.content}>
          <View style={styles.xpBarContainer}>
            <XPBar progress={SCREEN_PROGRESS[5]} xpEarned={SCREEN_XP_VALUES[5]} showXP />
          </View>
          <View style={styles.centerState}>
            <Text style={styles.skipEmoji}>📝</Text>
            <Text style={styles.centerStateTitle}>
              We&apos;ll prep your sample on the way in.
            </Text>
            <Text style={styles.centerStateText}>
              Your personalized {subjectLabel} course is still being built. Continue to set your
              daily goal.
            </Text>
          </View>
        </View>
        <View style={[styles.bottomBar, { paddingBottom: insets.bottom }]}>
          <TouchableOpacity
            style={styles.primaryButtonEmber}
            onPress={handleSkip}
            activeOpacity={0.85}
            accessibilityLabel="Continue"
            accessibilityRole="button"
          >
            <Text style={styles.primaryButtonEmberText}>Continue →</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  // ── Ready: render the graded question ────────────────────────────────────
  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* XP Bar */}
        <View style={styles.xpBarContainer}>
          <XPBar progress={SCREEN_PROGRESS[5]} xpEarned={SCREEN_XP_VALUES[5]} showXP />
        </View>

        {/* Mono label */}
        <View style={styles.topRow}>
          <Text style={styles.monoLabel}>SAMPLE · 01</Text>
        </View>

        {/* Question card (Focused Ember) */}
        <Animated.View
          entering={FadeInUp.delay(80).duration(400)}
          style={styles.questionCard}
        >
          <View style={styles.subjectChip}>
            <View style={styles.subjectDot} />
            <Text style={styles.subjectChipText}>{subjectLabel}</Text>
          </View>
          <Text style={styles.questionText}>{question.question}</Text>
          <Text style={styles.questionSubtext}>
            Take a real shot — this is the actual tutor, not a demo.
          </Text>
        </Animated.View>

        {/* Options (A/B/C/D) */}
        <View style={styles.options}>
          {question.options.slice(0, 4).map((option: string, index: number) => {
            const isSelected = selectedIndex === index;
            const isCorrectAnswer = index === question.correctAnswer;
            const showCorrect = revealed && isCorrectAnswer;
            const showWrong = revealed && isSelected && !isCorrectAnswer;
            const key = OPTION_KEYS[index] ?? String(index + 1);

            return (
              <TouchableOpacity
                key={key}
                style={[
                  styles.option,
                  isSelected && !revealed && styles.optionSelected,
                  showCorrect && styles.optionCorrect,
                  showWrong && styles.optionWrong,
                ]}
                onPress={() => handleSelect(index)}
                activeOpacity={0.85}
                disabled={revealed}
                accessibilityLabel={`Option ${key}: ${option}`}
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected, disabled: revealed }}
              >
                <View
                  style={[
                    styles.optionKey,
                    isSelected && !revealed && styles.optionKeySelected,
                    showCorrect && styles.optionKeyCorrect,
                    showWrong && styles.optionKeyWrong,
                  ]}
                >
                  <Text
                    style={[
                      styles.optionKeyText,
                      (isSelected || showCorrect || showWrong) && styles.optionKeyTextActive,
                    ]}
                  >
                    {key}
                  </Text>
                </View>
                <Text style={styles.optionText}>{option}</Text>
                {showCorrect && <Text style={styles.optionMarkCorrect}>✓</Text>}
                {showWrong && <Text style={styles.optionMarkWrong}>✕</Text>}
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Result micro-panel (dark focus, after reveal) */}
        {revealed && (
          <Animated.View entering={FadeInUp.duration(400)} style={styles.resultPanel}>
            <View style={styles.resultBadgeRow}>
              <View
                style={[
                  styles.resultBadge,
                  isCorrect ? styles.badgeCorrect : styles.badgeIncorrect,
                ]}
              >
                <Text style={styles.resultBadgeText}>
                  {isCorrect ? `+${SCREEN_XP_VALUES[5]} XP` : 'Not quite'}
                </Text>
              </View>
              <Text style={styles.resultHeadline}>
                {isCorrect ? 'Correct!' : 'Good attempt.'}
              </Text>
            </View>
            <Text style={styles.explanationText}>
              {question.explanation || 'No explanation available.'}
            </Text>
          </Animated.View>
        )}
      </ScrollView>

      {/* Bottom bar: Check answer (pre-reveal) / Continue (post-reveal) */}
      <View style={[styles.bottomBar, { paddingBottom: insets.bottom }]}>
        {!revealed ? (
          <TouchableOpacity
            style={[styles.primaryButton, selectedIndex === null && styles.primaryButtonDisabled]}
            onPress={handleCheck}
            activeOpacity={0.85}
            disabled={selectedIndex === null}
            accessibilityLabel="Check answer"
            accessibilityRole="button"
            accessibilityState={{ disabled: selectedIndex === null }}
          >
            <Text
              style={[
                styles.primaryButtonText,
                selectedIndex === null && styles.primaryButtonTextDisabled,
              ]}
            >
              Check answer →
            </Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            style={styles.primaryButtonEmber}
            onPress={handleContinue}
            activeOpacity={0.85}
            accessibilityLabel="Continue"
            accessibilityRole="button"
          >
            <Text style={styles.primaryButtonEmberText}>Continue →</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.background.primary,
  },
  content: {
    flex: 1,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.lg,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.xl,
  },
  xpBarContainer: {
    marginBottom: Spacing.xl,
  },

  // center states (loading / error)
  centerState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.lg,
  },
  centerStateText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 15,
    color: Colors.text.secondary,
    textAlign: 'center',
    marginTop: Spacing.md,
    lineHeight: 22,
  },
  centerStateTitle: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 24,
    color: Colors.text.primary,
    textAlign: 'center',
    marginBottom: Spacing.sm,
    lineHeight: 30,
  },
  skipEmoji: {
    fontSize: 44,
    marginBottom: Spacing.md,
  },

  // top row / mono label
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.md,
  },
  monoLabel: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.4,
    color: EMBER.inkFaint,
    textTransform: 'uppercase',
  },

  // question card (Focused Ember)
  questionCard: {
    backgroundColor: EMBER.paper,
    borderRadius: BorderRadius.xl,
    padding: Spacing.lg,
    marginBottom: Spacing.lg,
    borderWidth: 1,
    borderColor: EMBER.paper2,
  },
  subjectChip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 7,
    backgroundColor: EMBER.paper2,
    borderRadius: BorderRadius.pill,
    paddingVertical: 6,
    paddingHorizontal: 11,
    marginBottom: Spacing.md,
  },
  subjectDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: EMBER.ember,
  },
  subjectChipText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 12,
    fontWeight: '600',
    color: EMBER.ink,
  },
  questionText: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 24,
    lineHeight: 30,
    color: EMBER.ink,
    marginBottom: Spacing.sm,
  },
  questionSubtext: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 13,
    color: EMBER.inkSoft,
    lineHeight: 19,
  },

  // options
  options: {
    gap: Spacing.sm + 2,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
    backgroundColor: Colors.background.secondary,
    borderWidth: 1.5,
    borderColor: Colors.ui.border,
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 15,
    minHeight: 56,
  },
  optionSelected: {
    borderColor: EMBER.ember,
    backgroundColor: EMBER.emberTint,
    shadowColor: EMBER.ember,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.12,
    shadowRadius: 3,
    elevation: 0,
  },
  optionCorrect: {
    borderColor: EMBER.correct,
    backgroundColor: 'rgba(31, 138, 77, 0.10)',
  },
  optionWrong: {
    borderColor: EMBER.ember,
    backgroundColor: 'rgba(232, 72, 12, 0.10)',
  },
  optionKey: {
    width: 26,
    height: 26,
    borderRadius: 8,
    backgroundColor: EMBER.paper2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionKeySelected: {
    backgroundColor: EMBER.ember,
  },
  optionKeyCorrect: {
    backgroundColor: EMBER.correct,
  },
  optionKeyWrong: {
    backgroundColor: EMBER.ember,
  },
  optionKeyText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 12,
    fontWeight: '700',
    color: EMBER.inkSoft,
  },
  optionKeyTextActive: {
    color: '#FFFFFF',
  },
  optionText: {
    flex: 1,
    fontFamily: 'DMSans_400Regular',
    fontSize: 16,
    fontWeight: '600',
    color: EMBER.ink,
  },
  optionMarkCorrect: {
    color: EMBER.correct,
    fontWeight: '800',
    fontSize: 18,
  },
  optionMarkWrong: {
    color: EMBER.ember,
    fontWeight: '800',
    fontSize: 18,
  },

  // result micro-panel (dark focus)
  resultPanel: {
    backgroundColor: EMBER.focus,
    borderRadius: 14,
    padding: Spacing.md,
    marginTop: Spacing.md,
  },
  resultBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    marginBottom: Spacing.sm,
  },
  resultBadge: {
    borderRadius: 7,
    paddingVertical: 3,
    paddingHorizontal: 8,
  },
  badgeCorrect: {
    backgroundColor: EMBER.correct,
  },
  badgeIncorrect: {
    backgroundColor: EMBER.ember,
  },
  resultBadgeText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 11,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: 0.4,
  },
  resultHeadline: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 16,
    color: EMBER.cream,
    flex: 1,
  },
  explanationText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 13,
    lineHeight: 19,
    color: EMBER.cream,
    opacity: 0.9,
  },

  // bottom bar + CTAs
  bottomBar: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    backgroundColor: Colors.background.primary,
    borderTopWidth: 1,
    borderTopColor: Colors.ui.divider,
  },
  primaryButton: {
    backgroundColor: EMBER.focus,
    borderRadius: 16,
    paddingVertical: 17,
    paddingHorizontal: Spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 58,
  },
  primaryButtonDisabled: {
    backgroundColor: Colors.ui.divider,
  },
  primaryButtonText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 16,
    fontWeight: '700',
    color: EMBER.cream,
    letterSpacing: 0.4,
  },
  primaryButtonTextDisabled: {
    color: Colors.text.tertiary,
  },
  primaryButtonEmber: {
    backgroundColor: EMBER.ember,
    borderRadius: 16,
    paddingVertical: 17,
    paddingHorizontal: Spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 58,
    shadowColor: EMBER.ember,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.35,
    shadowRadius: 16,
    elevation: 5,
  },
  primaryButtonEmberText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: 0.4,
  },
});
