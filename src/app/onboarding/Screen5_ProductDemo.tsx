/**
 * Screen 5 - Product Demo (Real Graded Value Moment · 3-question mini-quiz)
 *
 * Phase 2 upgrade: the value moment is now a 3-question graded mini-quiz
 * fetched from the backend (`GET /quiz/onboarding-sample`), which returns an
 * array of 3 questions. The user works through them one at a time
 * (Q1 → Q2 → Q3). After EVERY answered question — correct or wrong — the
 * reveal shows the explanation text, then a YouTube video (from
 * `explanationVideo`) rendered EXACTLY like the course lesson page (WebView
 * embed + "Open in YouTube App" fallback); the badge tone reflects
 * correctness. This is the user's first taste of the real tutor, before the
 * paywall.
 *
 * Flow per question: render question + A/B/C/D → "Check answer" → grade
 * locally → reveal (explanation + video, badge by correctness) → "Next".
 * After the final question: record the score, award XP once, fire analytics,
 * and advance to Screen 6.
 *
 * Resilience: the screen renders immediately (never a blocking spinner) with
 * an inline loading card in the quiz area; a "Skip for now" link is available
 * during loading AND during the quiz. The fetch has a 15s timeout, and if it
 * fails, times out, or returns <1 usable question the funnel is NOT blocked —
 * a graceful "Continue" calls `completeScreen(5)` and advances. Onboarding
 * must never hard-depend on the sample endpoint. If
 * `explanationVideo` is missing on a wrong answer, only the text explanation is
 * shown (no video) — still a complete teaching moment.
 *
 * Visual: "Focused Ember" treatment for the value moment (warm paper card,
 * ember selection, dark focus result panel). Screen chrome (XP bar, bottom
 * bar) stays on the shared app palette to remain consistent with siblings.
 */

import Mascot from '@/components/mascot/Mascot';
import MascotSays from '@/components/mascot/MascotSays';
import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Linking,
} from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import Animated, { FadeInUp } from 'react-native-reanimated';
import { Colors, Spacing, BorderRadius } from '@/styles/theme';
import { useGamifiedOnboarding } from '@/context/GamifiedOnboardingContext';
import { SCREEN_XP_VALUES, SCREEN_PROGRESS } from '@/constants/onboarding';
import { XPBar } from '@/components/XPBar';
import AppButton from '@/components/AppButton';
import { quizApi } from '@/lib/api/client';
import type { OnboardingSampleQuestion } from '@/types/quizApi';
import { logQuizEvent, logOnboardingEvent, ANALYTICS_PARAMS } from '@/services/analytics';
import { maybePromptReview } from '@/services/appReview';
import { useScreenTimeTracking } from '@/hooks/useScreenTimeTracking';
import { storeOnboardingQuiz, OnboardingQuizAnswer } from '@/services/onboardingQuizCarryOver';
import { haptic } from '@/lib/haptics';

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

// Hard ceiling on the sample-quiz fetch. On slow networks this is where users
// bail — after 15s we fall back to the skip card instead of spinning forever.
const QUIZ_FETCH_TIMEOUT_MS = 15_000;

type FetchStatus = 'loading' | 'ready' | 'error';

// Guard: a usable graded question needs a body, >=2 options, and an in-range
// numeric correctAnswer index. We filter the backend payload through this.
const isValidQuestion = (q: unknown): q is OnboardingSampleQuestion => {
  if (!q || typeof q !== 'object') return false;
  const o = q as Record<string, unknown>;
  return (
    typeof o.question === 'string' &&
    o.question.trim().length > 0 &&
    Array.isArray(o.options) &&
    o.options.length >= 2 &&
    typeof o.correctAnswer === 'number' &&
    o.correctAnswer >= 0 &&
    o.correctAnswer < (o.options as unknown[]).length
  );
};

// Normalize `explanationVideo` (raw video ID or a YouTube URL) down to the
// bare video ID the lesson-page embed URL expects. Returns null when nothing
// usable is present — the caller then renders the text explanation only (no
// video), which is still a complete teaching moment. No-op when already an ID.
const getYouTubeId = (value?: string): string | null => {
  if (!value || typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  const match = trimmed.match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/|v\/|shorts\/)|youtu\.be\/)([^&?/\s]{6,})/
  );
  if (match && match[1]) return match[1];
  return trimmed;
};

export default function Screen5_ProductDemo() {
  const insets = useSafeAreaInsets();
  useScreenTimeTracking(5, 'product_demo');
  const { data, addXP, completeScreen, setSampleResult } = useGamifiedOnboarding();

  const [questions, setQuestions] = useState<OnboardingSampleQuestion[]>([]);
  const [status, setStatus] = useState<FetchStatus>('loading');

  // Per-question interaction state.
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [lastCorrect, setLastCorrect] = useState(false);
  // Inline lesson-page-style video error state for the current wrong-answer
  // reveal. Reset whenever we move to the next question.
  const [videoError, setVideoError] = useState<string | null>(null);

  // Whole-quiz aggregates.
  const [correctCount, setCorrectCount] = useState(0);
  const [xpAwarded, setXpAwarded] = useState(false);

  // Non-reentrancy guard for the advance/finalize transition (prevents a fast
  // double-tap from skipping a question or double-firing finalize/analytics).
  const advanceLock = useRef(false);
  const finalizedRef = useRef(false);
  // Real answers, saved to the account after signup (onboardingQuizCarryOver).
  const answersRef = useRef<OnboardingQuizAnswer[]>([]);
  // Reset the advance lock once the next question has committed.
  useEffect(() => {
    advanceLock.current = false;
  }, [currentIndex]);

  // Fetch the 3-question mini-quiz on mount. The screen renders immediately
  // (chrome + inline loading card) — this fetch never blocks entry. A 15s
  // timeout falls back to the error/skip card so the funnel keeps moving.
  useEffect(() => {
    let cancelled = false;
    let timedOut = false;

    const timeoutId = setTimeout(() => {
      timedOut = true;
      if (!cancelled) {
        // Only flip if we're still waiting; a late response is ignored below.
        setStatus((prev) => (prev === 'loading' ? 'error' : prev));
      }
    }, QUIZ_FETCH_TIMEOUT_MS);

    const run = async () => {
      try {
        const raw = await quizApi.getOnboardingSample(data.subject, data.studyLevel);
        if (cancelled || timedOut) return;
        const valid = Array.isArray(raw) ? raw.filter(isValidQuestion) : [];
        if (valid.length < 1) {
          setStatus('error');
          return;
        }
        setQuestions(valid);
        setStatus('ready');
      } catch (err) {
        if (cancelled || timedOut) return;
        // Onboarding must never hard-depend on the sample endpoint.
        console.error('[Screen5] onboarding-sample fetch failed:', err);
        setStatus('error');
      }
    };

    run();
    return () => {
      cancelled = true;
      clearTimeout(timeoutId);
    };
  }, [data.subject, data.studyLevel]);

  const currentQuestion = questions[currentIndex] ?? null;

  const handleSelect = (index: number) => {
    if (revealed) return;
    haptic.select();
    setSelectedIndex(index);
  };

  const handleCheck = () => {
    if (!currentQuestion || selectedIndex === null || revealed) return;
    const correct = selectedIndex === currentQuestion.correctAnswer;

    setRevealed(true);
    setLastCorrect(correct);
    if (correct) haptic.correct();
    else haptic.wrong();
    answersRef.current.push({
      id: currentQuestion.id ?? currentIndex,
      question: currentQuestion.question,
      options: currentQuestion.options,
      correctAnswer: currentQuestion.correctAnswer,
      userAnswer: selectedIndex,
      explanation: currentQuestion.explanation,
    });
    // THE bug: correctCount was never incremented, so the score sent to
    // Screen10's sampleResult was always 0 regardless of actual answers.
    if (correct) setCorrectCount((c) => c + 1);

    // No extra work on wrong — the inline reveal panel (explanation + video)
    // renders from `revealed && !lastCorrect` below.

    // Fire-and-forget per-question analytics; never block the funnel.
    logQuizEvent('QUIZ_QUESTION_ANSWERED', {
      subject: data.subject,
      correct,
    }).catch(console.error);
  };

  const finalize = () => {
    if (finalizedRef.current) return;
    finalizedRef.current = true;
    haptic.success();
    storeOnboardingQuiz({ subject: data.subject, answers: answersRef.current }).catch(console.error);

    // Record the score (shape: { subject, correct, total }) for Screen 10.
    setSampleResult({
      subject: data.subject,
      correct: correctCount,
      total: questions.length,
    });

    // Funnel KPI: how users actually score on the graded value moment.
    // (Skipped quizzes never reach finalize, so skips are excluded by design.)
    logOnboardingEvent('SAMPLE_QUIZ_COMPLETED', {
      [ANALYTICS_PARAMS.SCORE]: correctCount,
      [ANALYTICS_PARAMS.TOTAL]: questions.length,
      [ANALYTICS_PARAMS.SUBJECT]: data.subject,
    }).catch(console.error);

    // Bucket XP into screen 5 exactly once before advancing.
    if (!xpAwarded) {
      addXP(SCREEN_XP_VALUES[5]);
      setXpAwarded(true);
    }

    completeScreen(5);

    logOnboardingEvent('ONBOARDING_STEP_COMPLETED', {
      [ANALYTICS_PARAMS.STEP_NUMBER]: 5,
      [ANALYTICS_PARAMS.STEP_NAME]: 'ProductDemo',
    }).catch(console.error);

    // After the demo quiz completes, gently ask for a rating via the native
    // in-app dialog. Frequency-gated (once per version / 60-day cooldown),
    // fire-and-forget — never blocks the funnel. Delayed so it doesn't collide
    // with the screen-transition animation.
    setTimeout(() => {
      void maybePromptReview();
    }, 1500);

    router.push(NEXT_ROUTE);
  };

  // Advance after a "Next" tap (correct or wrong reveal). Resets the
  // per-question state and the inline video error.
  const advance = () => {
    if (advanceLock.current) return;
    advanceLock.current = true;

    setVideoError(null);

    if (currentIndex < questions.length - 1) {
      // Move to the next question; the [currentIndex] effect clears the lock.
      setCurrentIndex((i) => i + 1);
      setSelectedIndex(null);
      setRevealed(false);
      setLastCorrect(false);
    } else {
      finalize();
    }
  };

  // Resilience path: skip the mini-quiz and keep the funnel moving.
  const handleSkip = () => {
    haptic.tap();
    completeScreen(5);
    logOnboardingEvent('ONBOARDING_STEP_COMPLETED', {
      [ANALYTICS_PARAMS.STEP_NUMBER]: 5,
      [ANALYTICS_PARAMS.STEP_NAME]: 'ProductDemo',
    }).catch(console.error);
    router.push(NEXT_ROUTE);
  };

  const subjectLabel = data.subject || 'your subject';

  // ── Loading (non-blocking) ───────────────────────────────────────────────
  // The screen renders immediately (title/XP chrome + inline loading card in
  // the quiz content area) — never a full-screen spinner. The skip link is
  // available right away so slow networks can't trap the user here.
  if (status === 'loading') {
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

          {/* Mono label (question count unknown until the fetch lands) */}
          <View style={styles.topRow}>
            <Text style={styles.monoLabel}>SAMPLE</Text>
          </View>

          {/* The mascot fills the wait instead of a spinner. */}
          <MascotSays
            text={`Finding a real ${subjectLabel} question for you…`}
            detail="This usually takes a few seconds."
            mood="think"
          />

          {/* Skip (available during loading) */}
          <TouchableOpacity
            style={styles.skipLink}
            onPress={handleSkip}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel="Skip the sample quiz for now"
          >
            <Text style={styles.skipLinkText}>Skip for now →</Text>
          </TouchableOpacity>
        </ScrollView>
      </View>
    );
  }

  // ── Error / graceful skip ────────────────────────────────────────────────
  // Reached on fetch failure, empty payload, or no valid questions.
  if (status === 'error' || questions.length < 1) {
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
          <AppButton
            title="Continue →"
            onPress={handleSkip}
            style={styles.primaryButton}
          />
        </View>
      </View>
    );
  }

  // ── Ready: render the current question ───────────────────────────────────
  // On a wrong answer we render the explanation + a YouTube video inline,
  // exactly like the course lesson page (WebView embed + fallback). Resolve
  // the video id once per question; null means "text only" (graceful).
  const explanationVideoId = currentQuestion
    ? getYouTubeId(currentQuestion.explanationVideo)
    : null;

  const totalLabel = String(questions.length).padStart(2, '0');
  const indexLabel = String(currentIndex + 1).padStart(2, '0');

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

        {/* Mono label + progress dots */}
        <View style={styles.topRow}>
          <Text style={styles.monoLabel}>
            SAMPLE · {indexLabel}/{totalLabel}
          </Text>
          <View style={styles.dotsRow} accessibilityLabel={`Question ${currentIndex + 1} of ${questions.length}`}>
            {questions.map((_, i) => (
              <View
                key={i}
                style={[
                  styles.dot,
                  i === currentIndex && styles.dotActive,
                  i < currentIndex && styles.dotDone,
                ]}
              />
            ))}
          </View>
        </View>

        {/* Question card (Focused Ember) */}
        <Animated.View
          // Re-mount the card per question so the entrance animation replays.
          key={currentIndex}
          entering={FadeInUp.delay(80).duration(400)}
          style={styles.questionCard}
        >
          <View style={styles.subjectChip}>
            <View style={styles.subjectDot} />
            <Text style={styles.subjectChipText}>{subjectLabel}</Text>
          </View>
          <Text style={styles.questionText}>{currentQuestion?.question}</Text>
          <Text style={styles.questionSubtext}>
            Take a real shot — this is the actual tutor, not a demo.
          </Text>
        </Animated.View>

        {/* Options (A/B/C/D) */}
        <View style={styles.options}>
          {currentQuestion?.options.slice(0, 4).map((option: string, index: number) => {
            const isSelected = selectedIndex === index;
            const isCorrectAnswer = index === currentQuestion.correctAnswer;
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

        {/* Skip (available during the quiz too — the demo must never trap the
            funnel; slow readers or uninterested users can jump to Screen 6) */}
        <TouchableOpacity
          style={styles.skipLink}
          onPress={handleSkip}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel="Skip the sample quiz for now"
        >
          <Text style={styles.skipLinkText}>Skip for now →</Text>
        </TouchableOpacity>

        {/* Per-question reveal (EVERY answered question — correct or wrong).
            Badge tone reflects correctness; the explanation text + a YouTube
            video (rendered EXACTLY like the course lesson page: WebView embed +
            "Open in YouTube App" fallback) always follow. Text-only when no
            explanationVideo is present. Videos are pre-fetched for all 3
            questions on the backend, so this is display-only. */}
        {revealed && currentQuestion && (
          <Animated.View entering={FadeInUp.duration(400)} style={styles.resultPanel}>
            <View style={styles.resultBadgeRow}>
              <View
                style={[
                  styles.resultBadge,
                  lastCorrect ? styles.badgeCorrect : styles.badgeIncorrect,
                ]}
              >
                <Text style={styles.resultBadgeText}>
                  {lastCorrect ? 'Correct' : 'Not quite'}
                </Text>
              </View>
              <Text style={styles.resultHeadline}>
                {lastCorrect ? 'Nice!' : 'Good attempt.'}
              </Text>
              <Mascot mood={lastCorrect ? 'cheer' : 'sad'} size={56} style={styles.resultMascot} />
            </View>

            {/* Explanation TEXT (above the video). */}
            <Text style={styles.explanationText}>
              {currentQuestion.explanation || 'No explanation available.'}
            </Text>

            {/* Video explanation — lesson-page rendering. */}
            {explanationVideoId && (
              <View style={styles.explanationVideoWrap}>
                {videoError ? (
                  <View style={styles.videoErrorContainer}>
                    <Text style={styles.videoErrorText}>Unable to play video in-app</Text>
                    <TouchableOpacity
                      style={styles.fallbackButton}
                      onPress={() => {
                        const youtubeUrl = `https://www.youtube.com/watch?v=${explanationVideoId}`;
                        Linking.openURL(youtubeUrl);
                      }}
                    >
                      <Text style={styles.fallbackButtonText}>📺 Open in YouTube App</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.retryButton}
                      onPress={() => setVideoError(null)}
                    >
                      <Text style={styles.retryButtonText}>Retry In-App Player</Text>
                    </TouchableOpacity>
                  </View>
                ) : (
                  <WebView
                    style={styles.webView}
                    source={{
                      uri: `https://www.youtube.com/embed/${explanationVideoId}?rel=0&modestbranding=1&playsinline=1&autoplay=1&controls=1&showinfo=1&iv_load_policy=3&hl=en`,
                      headers: {
                        Referer: 'com.learnrithm.learnrithmai',
                      },
                    }}
                    allowsFullscreenVideo={true}
                    javaScriptEnabled={true}
                    domStorageEnabled={true}
                    mediaPlaybackRequiresUserAction={false}
                    allowsInlineMediaPlayback={true}
                    scalesPageToFit={true}
                    bounces={false}
                    onError={(syntheticEvent) => {
                      console.error('[Screen5] WebView error:', syntheticEvent.nativeEvent);
                      setVideoError('Unable to load video. The video may not be available for embedding.');
                    }}
                    onLoad={() => {
                      setVideoError(null);
                    }}
                    onHttpError={(syntheticEvent) => {
                      console.error('[Screen5] WebView HTTP error:', syntheticEvent.nativeEvent);
                      setVideoError('Video not available or embed restricted.');
                    }}
                  />
                )}
              </View>
            )}
          </Animated.View>
        )}
      </ScrollView>

      {/* Bottom bar: Check answer (pre-reveal) / Next (post-reveal). */}
      <View style={[styles.bottomBar, { paddingBottom: insets.bottom }]}>
        {!revealed ? (
          <AppButton
            title="Check answer →"
            onPress={handleCheck}
            disabled={selectedIndex === null}
            style={styles.primaryButton}
          />
        ) : (
          <AppButton
            title="Next →"
            onPress={advance}
            style={styles.primaryButton}
          />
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
    fontFamily: 'Syne_400Regular',
    fontSize: 15,
    color: Colors.text.secondary,
    textAlign: 'center',
    marginTop: Spacing.md,
    lineHeight: 22,
  },
  centerStateTitle: {
    fontFamily: 'Urbanist_600SemiBold',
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

  // top row / mono label + dots
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.md,
  },
  monoLabel: {
    fontFamily: 'Syne_400Regular',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.4,
    color: EMBER.inkFaint,
    textTransform: 'uppercase',
  },
  dotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: EMBER.paper2,
  },
  dotActive: {
    backgroundColor: EMBER.ember,
    width: 18,
  },
  dotDone: {
    backgroundColor: EMBER.ember,
    opacity: 0.45,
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
    fontFamily: 'Syne_400Regular',
    fontSize: 12,
    fontWeight: '600',
    color: EMBER.ink,
  },
  questionText: {
    fontFamily: 'Urbanist_600SemiBold',
    fontSize: 24,
    lineHeight: 30,
    color: EMBER.ink,
    marginBottom: Spacing.sm,
  },
  questionSubtext: {
    fontFamily: 'Syne_400Regular',
    fontSize: 13,
    color: EMBER.inkSoft,
    lineHeight: 19,
  },

  // inline loading card (inside the question card while the quiz fetch runs)
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: Spacing.sm,
  },
  loadingRowText: {
    fontFamily: 'Urbanist_600SemiBold',
    fontSize: 18,
    color: EMBER.ink,
    flex: 1,
  },

  // skip link (loading + quiz states)
  skipLink: {
    alignSelf: 'center',
    paddingVertical: Spacing.md,
    marginTop: Spacing.xs,
  },
  skipLinkText: {
    fontFamily: 'Syne_400Regular',
    fontSize: 14,
    color: Colors.text.secondary,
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
    borderWidth: 2,
    borderBottomWidth: 5,
    borderColor: Colors.ui.border,
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 15,
    minHeight: 56,
  },
  resultMascot: {
    marginLeft: 'auto',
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
    fontFamily: 'Syne_400Regular',
    fontSize: 12,
    fontWeight: '700',
    color: EMBER.inkSoft,
  },
  optionKeyTextActive: {
    color: '#FFFFFF',
  },
  optionText: {
    flex: 1,
    fontFamily: 'Syne_400Regular',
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

  // result micro-panel (dark focus) — correct reveal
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
  resultBadgeText: {
    fontFamily: 'Syne_400Regular',
    fontSize: 11,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: 0.4,
  },
  resultHeadline: {
    fontFamily: 'Urbanist_600SemiBold',
    fontSize: 16,
    color: EMBER.cream,
    flex: 1,
  },
  explanationText: {
    fontFamily: 'Syne_400Regular',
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
    minHeight: 58,
  },

  // wrong-answer video (lesson-page rendering, inside the dark result panel)
  explanationVideoWrap: {
    marginTop: Spacing.md,
    borderRadius: BorderRadius.lg,
    overflow: 'hidden',
    backgroundColor: '#000',
  },
  webView: {
    width: '100%',
    height: 240,
  },
  videoErrorContainer: {
    height: 240,
    backgroundColor: Colors.background.dark,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.md,
  },
  videoErrorText: {
    color: Colors.text.secondary,
    fontSize: 14,
    textAlign: 'center',
    marginBottom: Spacing.md,
  },
  fallbackButton: {
    backgroundColor: EMBER.ember,
    borderRadius: BorderRadius.md,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.xl,
    marginBottom: Spacing.sm,
  },
  fallbackButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  retryButton: {
    backgroundColor: Colors.ui.divider,
    borderRadius: BorderRadius.md,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
  },
  retryButtonText: {
    color: Colors.text.primary,
    fontSize: 14,
    fontWeight: '600',
  },
});
