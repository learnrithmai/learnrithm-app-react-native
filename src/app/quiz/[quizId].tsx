/**
 * Quiz Taking Screen
 *
 * Gamified quiz interface with:
 * - Progress indicator with smooth animations
 * - Timer (optional)
 * - Large, readable questions
 * - Multiple choice answers with delightful feedback
 * - Confetti effects for correct answers
 * - Shake animation for wrong answers
 * - Points system with streak bonuses
 * - Video explanations for wrong answers
 *
 * Editorial Learning Aesthetic:
 * - Clean, focused layout
 * - Playful animations
 * - Encouraging feedback
 * - Student-friendly design
 */

import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { useQuizNavigationContext, storeQuizResultsForLesson, storeNextLessonData } from '@/hooks/useQuizNavigationContext';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Dimensions,
  Animated,
  ActivityIndicator,
  Alert,
  AccessibilityInfo,
  Linking,
} from 'react-native';
import { WebView } from 'react-native-webview';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import {
  Colors,
  Typography,
  Spacing,
  BorderRadius,
  Shadows,
} from '@/styles/theme';
import { QuizQuestion, calculatePoints } from '@/constants/quizData';
import { quizCopy } from '@/constants/quizCopy';
import { quizApi } from '@/lib/api/client';
import { useQuizVibration } from '@/hooks/useQuizVibration';
import type { QuizQuestion as ApiQuizQuestion, CompletedQuestion } from '@/lib/api/client';
import { logQuizEvent, ANALYTICS_PARAMS } from '@/services/analytics';
import { quizErrorHandler, QuizError } from '@/utils/quizErrorHandler';
import QuizErrorModal from '@/components/QuizErrorModal';
import { QuizTimer } from '@/components/QuizTimer';
import { QuizTimerWarningModal } from '@/components/QuizTimerWarningModal';
import { useQuizProgressPersistence } from '@/hooks/useQuizProgressPersistence';
import { QuizState } from '@/services/quizProgressStorage';
import {
  announceAnswer,
  announceProgress,
} from '@/utils/quizAccessibility';
import QuizResumeModal from '@/components/QuizResumeModal';
import { QuizHint as QuizHintComponent } from '@/components/QuizHint';
import { useQuizHints } from '@/hooks/useQuizHints';
import { QuizHint as QuizHintType, HintConfig } from '@/types/quizHints';
import { QuizBookmarkButton } from '@/components/quiz/QuizBookmarkButton';
import { useQuizBookmarks } from '@/hooks/useQuizBookmarks';
import {
  shuffleQuizQuestions,
  deshuffleQuizAnswers,
  advancedShuffleQuizQuestions,
  trackOriginalOrder,
  type ShuffleResult,
  type AdvancedShuffleConfig,
} from '@/utils/quizShuffle';
import {
  getQuizShufflePreference,
  type QuizShuffleSettings,
} from '@/utils/quizSettingsStorage';
import { useLanguage } from '@/context/LanguageContext';
import {} from '@/utils/accessibility/quizAccessibility';
import { useQuizSession } from '@/hooks/useQuizErrorHandling';
import { useUserProgress } from '@/hooks/useUserProgress';
import LevelUpCelebrationModal from '@/components/LevelUpCelebrationModal';
import { scheduleXpCelebrationNotification } from '@/services/xpCelebrationNotificationService';
import {
  LevelUpCelebration,
  DailyTaskType,
} from '@/types/quizGamification';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

const getYouTubeId = (value?: string): string | null => {
  if (!value || typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  const match = trimmed.match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/|v\/|shorts\/)|youtu\.be\/)([^&?/\s]{6,})/
  );
  if (match && match[1]) return match[1];
  if (/^[a-zA-Z0-9_-]{6,12}$/.test(trimmed)) return trimmed;
  return null;
};

// Bookmark Button Wrapper Component

// Bookmark Button Wrapper Component
const QuizBookmarkButtonWrapper: React.FC<{
  questionId: string | number;
  quizId: string;
  question: any;
  disabled?: boolean;
}> = ({ questionId, quizId, question, disabled = false }) => {
  const {
    isBookmarked,
    toggleBookmark,
    addBookmark,
    isLoading: isBookmarkLoading,
  } = useQuizBookmarks(questionId, quizId);

  const handleBookmarkPress = async () => {
    if (!isBookmarked) {
      // Add bookmark with current question data
      await addBookmark({
        questionId: String(questionId),
        quizId,
        question: question.question,
        options: question.options,
        correctAnswer: question.correctAnswer,
        explanation: question.explanation,
        explanationVideo: question.explanationVideo,
        difficulty: question.difficulty,
        topic: question.topic,
        points: question.points,
      });
    } else {
      // Remove bookmark
      await toggleBookmark();
    }
  };

  return (
    <QuizBookmarkButton
      isBookmarked={isBookmarked}
      onPress={handleBookmarkPress}
      disabled={disabled || isBookmarkLoading}
      size={20}
      testID="quiz-bookmark-button"
    />
  );
};

export default function QuizTakingScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t, isRTL, currentLanguage } = useLanguage();
  const {
    quizId,
    questionCount: questionCountParam,
    mode,
    quizType,
    topicsCovered: topicsCoveredParam,
  } = useLocalSearchParams();

  const questionCount = parseInt(typeof questionCountParam === 'string' ? questionCountParam : '10') || 10;
  const isSoloQuiz = mode === 'solo';

  // Parse quiz type and topics covered
  const currentQuizType = (quizType as 'topic' | 'comprehensive') || 'topic';
  const topicsCovered = topicsCoveredParam
    ? typeof topicsCoveredParam === 'string'
      ? topicsCoveredParam.split(',').map(t => t.trim())
      : []
    : [];

  // Use the navigation context hook
  const lessonContext = useQuizNavigationContext();

  // Quiz progress persistence
  const [showResumeModal, setShowResumeModal] = useState(false);
  const currentQuizId = useMemo(() => String(quizId || 'quiz-' + Date.now()), [quizId]);

  const {
    quizState: savedQuizState,
    hasSavedProgress,
    isLoading: isPersistenceLoading,
    error: persistenceError,
    saveProgress,
    updateAnswer,
    navigateToQuestion,
    skipQuestion,
    completeQuiz: persistQuizComplete,
    clearProgress,
    resetQuiz,
    getProgressSummary,
  } = useQuizProgressPersistence(currentQuizId, {
    autoSaveInterval: 30000, // Auto-save every 30 seconds
    onProgressRestored: (restoredState) => {
      console.log('Quiz progress restored:', restoredState);
    },
    onProgressExpired: () => {
      console.log('Quiz progress expired');
      Alert.alert(t('alerts.timeUp.title'), t('alerts.timeUp.message'));
    },
  });

  // Quiz state
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState<number | null>(null);
  const [showFeedback, setShowFeedback] = useState(false);
  const [isCorrect, setIsCorrect] = useState(false);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [maxStreak, setMaxStreak] = useState(0);
  const [skipped, setSkipped] = useState<number[]>([]);
  const [startTime, setStartTime] = useState(Date.now());
  const [questionStartTime, setQuestionStartTime] = useState(Date.now());
  const [completed, setCompleted] = useState(false);
  const [results, setResults] = useState<any>(null);
  // Inline YouTube explanation error state (mirrors onboarding Screen5).
  // When set, we render the "Open in YouTube App" fallback instead of the
  // in-app WebView embed. Reset on Next.
  const [videoError, setVideoError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadingMessage, setLoadingMessage] = useState(quizCopy.loading.loadingQuestions);
  const [loadingProgress, setLoadingProgress] = useState(0);
  const [userAnswers, setUserAnswers] = useState<Record<number, number>>({}); // Track all user answers
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Unified XP read (single source of truth app-wide) — refreshed after a quiz
  // result so the level-up modal and +XP toast reflect the server's award.
  const { refresh: refreshUserProgress } = useUserProgress();

  // Gamification UI state driven by the saveResult response.
  const [levelUpCelebration, setLevelUpCelebration] = useState<LevelUpCelebration | null>(null);
  const [xpToastValue, setXpToastValue] = useState<number | null>(null);
  const xpToastAnim = useRef(new Animated.Value(0)).current;
  const xpToastTimerRef = useRef<NodeJS.Timeout | null>(null);
  const postCompletionNavTimerRef = useRef<NodeJS.Timeout | null>(null);
  // Holds the result of the just-saved solo quiz so the deferred navigation
  // (after the level-up modal closes) still runs with the right payload.
  const pendingCompletionRef = useRef<{ results: any; totalTime: number } | null>(null);

  // Shuffle state
  const [shuffleResult, setShuffleResult] = useState<ShuffleResult | null>(null);
  const [shuffleSettings, setShuffleSettings] = useState<QuizShuffleSettings>({
    shuffleQuestions: true,
    shuffleOptions: true,
  });
  const [showShuffleControls, setShowShuffleControls] = useState(false);
  const [originalQuestionOrder, setOriginalQuestionOrder] = useState<number[]>([]);

  // Error handling state
  const [quizError, setQuizError] = useState<QuizError | null>(null);
  const [showErrorModal, setShowErrorModal] = useState(false);

  // Difficulty explanation modal state
  const [showDifficultyExplanation, setShowDifficultyExplanation] = useState(false);

  // Timer state
  const [timeLimit, setTimeLimit] = useState<number | null>(null);
  const [isTimerPaused, setIsTimerPaused] = useState(false);
  const [showTimeoutWarning, setShowTimeoutWarning] = useState(false);
  const [quizTimeout, setQuizTimeout] = useState(false);
  const [remainingSecondsForWarning, setRemainingSecondsForWarning] = useState(0);

  // Accessibility state
  const [screenReaderEnabled, setScreenReaderEnabled] = useState(false);
  const [reduceMotionEnabled, setReduceMotionEnabled] = useState(false);

  // Setup accessibility listeners
  useEffect(() => {
    // Check screen reader status
    const checkScreenReader = async () => {
      try {
        const enabled = await AccessibilityInfo.isScreenReaderEnabled();
        setScreenReaderEnabled(enabled);
      } catch (error) {
        console.warn('Could not check screen reader status:', error);
      }
    };

    // Check reduce motion preference
    const checkReduceMotion = async () => {
      try {
        const enabled = await AccessibilityInfo.isReduceMotionEnabled();
        setReduceMotionEnabled(enabled);
      } catch (error) {
        console.warn('Could not check reduce motion status:', error);
      }
    };

    checkScreenReader();
    checkReduceMotion();

    // Listen for changes
    const screenReaderSubscription = AccessibilityInfo.addEventListener(
      'screenReaderChanged',
      (enabled) => {
        setScreenReaderEnabled(enabled);
        console.log('[Accessibility] Screen reader changed:', enabled);
      }
    );

    const reduceMotionSubscription = AccessibilityInfo.addEventListener(
      'reduceMotionChanged',
      (enabled) => {
        setReduceMotionEnabled(enabled);
        console.log('[Accessibility] Reduce motion changed:', enabled);
      }
    );

    return () => {
      screenReaderSubscription?.remove();
      reduceMotionSubscription?.remove();
    };
  }, []);

  // Hint system
  const [hints, setHints] = useState<QuizHintType[]>([]);
  const hintConfig: HintConfig = {
    maxHintsPerQuiz: 5,
    maxHintsPerQuestion: 2,
    defaultPenalty: 10,
    allowMultipleHints: true,
    showHintCount: true,
  };

  const {
    hintState,
    useHint,
    getAvailableHints,
    getRemainingHintCount,
    getQuestionHints,
    getTotalPenalty,
  } = useQuizHints({
    allHints: hints,
    config: hintConfig,
    onHintUsed: (hint, penalty) => {
      console.log('Hint used:', hint.id, 'Penalty:', penalty);
    },
  });

  // Bookmark system - Get current question for bookmarking
  const getCurrentQuestion = () => {
    if (questions.length > 0 && currentQuestionIndex < questions.length) {
      return questions[currentQuestionIndex];
    }
    return null;
  };

  // Note: Bookmark hook will be initialized when currentQuestion is available
  // This will be handled in the bookmark button component itself to avoid
  // initialization issues with missing question data

  // Use error handling hooks
  const {
    startSession: startQuizSession,
    submitSession: submitQuizSession,
    navigateBack: handleNavigateBack,
    isLoading: sessionLoading,
    error: sessionError,
    retry: retrySession,
  } = useQuizSession();

  // Vibration feedback hook
  const {
    triggerAnswerVibration,
    triggerStreakVibration,
    triggerCompletionVibration,
    triggerWarningVibration,
    triggerSelectionVibration,
    isEnabled: isVibrationEnabled,
  } = useQuizVibration();

  // Quiz metadata state
  const [quizMetadata, setQuizMetadata] = useState<{
    quizType: 'topic' | 'comprehensive';
    topicsCovered: string[];
    totalQuestions: number;
    difficulty?: 'easy' | 'medium' | 'hard';
  }>({
    quizType: currentQuizType,
    topicsCovered,
    totalQuestions: 0,
    difficulty: 'medium'
  });

  // Animation values
  const shakeAnimation = useRef(new Animated.Value(0)).current;
  const confettiScale = useRef(new Animated.Value(0)).current;
  const feedbackOpacity = useRef(new Animated.Value(0)).current;
  const progressWidth = useRef(new Animated.Value(0)).current;
  const scoreScale = useRef(new Animated.Value(1)).current;
  const streakPulse = useRef(new Animated.Value(1)).current;

  const currentQuestion = questions[currentQuestionIndex];

  // Normalize the per-question explanation video (raw ID or full YouTube URL)
  // down to a bare video ID for the embed URL — mirrors onboarding Screen5.
  // null means "no video" (we render the text explanation only, if any).
  const explanationVideoId = currentQuestion
    ? getYouTubeId(currentQuestion.explanationVideo)
    : null;
  const progress = ((currentQuestionIndex + 1) / questions.length) * 100;

  // Load questions
  useEffect(() => {
    loadQuestions();

    // Update loading messages over time to make the wait feel shorter
    const loadingMessages = [
      quizCopy.loading.loadingQuestions,
      "Generating quiz questions...",
      "Creating questions...",
      "Almost ready...",
      "Finalizing your quiz..."
    ];

    let messageIndex = 0;
    const intervalId = setInterval(() => {
      messageIndex = (messageIndex + 1) % loadingMessages.length;
      setLoadingMessage(loadingMessages[messageIndex]);
      setLoadingProgress((messageIndex + 1) / loadingMessages.length * 100);
    }, 2000); // Update every 2 seconds

    return () => clearInterval(intervalId);
  }, [quizId, loadQuestions]);

  // Handle saved progress restoration
  useEffect(() => {
    if (!isPersistenceLoading && questions.length > 0) {
      if (hasSavedProgress && savedQuizState) {
        // Show resume modal if there's saved progress
        setShowResumeModal(true);
      }
    }
  }, [isPersistenceLoading, hasSavedProgress, savedQuizState, questions.length]);

  // Resume handlers
  const handleResumeQuiz = () => {
    if (savedQuizState) {
      // Restore state from saved progress
      setCurrentQuestionIndex(savedQuizState.currentQuestionIndex);
      setUserAnswers(savedQuizState.answers);
      setScore(savedQuizState.score);
      setStreak(savedQuizState.streak);
      setMaxStreak(savedQuizState.maxStreak);
      setSkipped(savedQuizState.skipped);
      setStartTime(savedQuizState.startTime);
      setShowResumeModal(false);
    }
  };

  const handleRestartQuiz = async () => {
    await resetQuiz();
    // Reset local state
    setCurrentQuestionIndex(0);
    setUserAnswers({});
    setScore(0);
    setStreak(0);
    setMaxStreak(0);
    setSkipped([]);
    setStartTime(Date.now());
    setShowResumeModal(false);
  };

  const handleDismissResume = () => {
    setShowResumeModal(false);
    // Navigate back to previous screen
    router.back();
  };

  const loadQuestions = useCallback(async () => {
    setIsLoading(true);
    try {
      // Load shuffle settings
      const settings = await getQuizShufflePreference();
      setShuffleSettings(settings);

      if (isSoloQuiz) {
        // Load solo quiz questions from AsyncStorage
        const quizData = await AsyncStorage.getItem(`solo-quiz-${quizId}`);

        if (quizData) {
          const parsedQuiz = JSON.parse(quizData);

          // Extract quiz metadata from response
          const metadata = {
            quizType: parsedQuiz.quizType || currentQuizType,
            topicsCovered: parsedQuiz.topicsCovered || topicsCovered,
            totalQuestions: parsedQuiz.questions?.length || 0
          };
          setQuizMetadata(metadata);

          const formattedQuestions: QuizQuestion[] = parsedQuiz.questions.map((q: any, index: number) => {
            // Handle different correctAnswer formats from OpenAI
            let correctAnswerIndex: number;
            if (typeof q.correctAnswer === 'number') {
              correctAnswerIndex = q.correctAnswer;
            } else if (typeof q.correctAnswer === 'string') {
              // Check if it's a letter like "A", "B", "C", "D"
              const letterMatch = q.correctAnswer.match(/^[A-D]$/i);
              if (letterMatch) {
                // Convert letter to index (A=0, B=1, C=2, D=3)
                correctAnswerIndex = q.correctAnswer.toUpperCase().charCodeAt(0) - 65;
              } else {
                // Try to find the answer text in options
                const indexInOptions = (q.options || []).indexOf(q.correctAnswer);
                if (indexInOptions !== -1) {
                  correctAnswerIndex = indexInOptions;
                } else {
                  // Fallback to 0 if we can't determine
                  correctAnswerIndex = 0;
                }
              }
            } else {
              correctAnswerIndex = 0;
            }

            return {
              id: q.id || `q-${index}`,
              quizId: quizId as string,
              type: q.type || 'multiple-choice',
              question: q.question,
              options: q.options || [],
              correctAnswer: correctAnswerIndex,
              explanation: q.explanation || '',
              explanationVideo: q.explanationVideo,
              difficulty: q.difficulty || 'medium',
              topic: q.topic,
              points: q.points || 10
            };
          });

          // Validate that we have questions
          if (!formattedQuestions || formattedQuestions.length === 0) {
            throw new Error('No valid questions could be loaded from quiz data');
          }

          // Validate question count based on quiz type
          const expectedQuestionCount = metadata.quizType === 'comprehensive' ? 25 : 5;
          if (formattedQuestions.length !== expectedQuestionCount) {
            console.warn(`Question count mismatch: expected ${expectedQuestionCount} for ${metadata.quizType} quiz, got ${formattedQuestions.length}`);
          }

          // Apply shuffle if enabled
          const finalQuestions = await applyShuffleIfNeeded(formattedQuestions);
          setQuestions(finalQuestions.questions);
          setStartTime(Date.now());
          setQuestionStartTime(Date.now());

          // Log quiz started event
          logQuizEvent('QUIZ_STARTED', {
            [ANALYTICS_PARAMS.QUESTION_COUNT]: formattedQuestions.length,
            [ANALYTICS_PARAMS.QUIZ_TYPE]: metadata.quizType,
          }).catch(console.error);
        } else {
          // Quiz data not found, offer to create new quiz
          Alert.alert(
            t('errors.invalidQuiz'),
            t('errors.noQuestions'),
            [
              {
                text: t('buttons.goBack'),
                onPress: () => router.push('/quiz'),
                style: 'default'
              },
              {
                text: t('buttons.startQuiz'),
                onPress: () => router.push('/quiz'),
                style: 'default'
              }
            ]
          );
          return; // Exit early to prevent error alert
        }
      } else {
        // Load group quiz from backend API
        const response = await quizApi.startSession(quizId as string);


        if (!response || !response.questions || response.questions.length === 0) {
          throw new Error('No questions found in quiz response');
        }

        const { questions: apiQuestions, timeLimit, showAnswersAfter, metadata } = response;

        // Set time limit for timer
        if (timeLimit && timeLimit > 0) {
          setTimeLimit(timeLimit);
          console.log(`[Quiz] Time limit set: ${timeLimit} seconds`);
        }

        // Extract quiz metadata from response
        const quizMeta = {
          quizType: metadata?.quizType || currentQuizType,
          topicsCovered: metadata?.topicsCovered || topicsCovered,
          totalQuestions: apiQuestions?.length || 0
        };
        setQuizMetadata(quizMeta);

        // Transform backend questions to match frontend format
        const formattedQuestions: QuizQuestion[] = apiQuestions.map((q: ApiQuizQuestion, index: number) => {
          // Handle different correctAnswer formats from OpenAI
          let correctAnswerIndex: number;
          if (typeof q.correctAnswer === 'number') {
            correctAnswerIndex = q.correctAnswer;
          } else if (typeof q.correctAnswer === 'string') {
            // Check if it's a letter like "A", "B", "C", "D"
            const letterMatch = q.correctAnswer.match(/^[A-D]$/i);
            if (letterMatch) {
              // Convert letter to index (A=0, B=1, C=2, D=3)
              correctAnswerIndex = q.correctAnswer.toUpperCase().charCodeAt(0) - 65;
            } else {
              // Try to find the answer text in options
              const indexInOptions = (q.options || []).indexOf(q.correctAnswer);
              if (indexInOptions !== -1) {
                correctAnswerIndex = indexInOptions;
              } else {
                // Fallback to 0 if we can't determine
                correctAnswerIndex = 0;
              }
            }
          } else {
            correctAnswerIndex = 0;
          }

          return {
            id: q.id || `q-${index}`,
            quizId: quizId as string,
            type: q.type || 'multiple-choice',
            question: q.question,
            options: q.options || [],
            correctAnswer: correctAnswerIndex,
            explanation: q.explanation || '',
            explanationVideo: q.explanationVideo,
            difficulty: q.difficulty || 'medium',
            topic: q.topic || metadata?.topic,
            points: q.points || 10
          };
        });

        // Validate that we have questions
        if (!formattedQuestions || formattedQuestions.length === 0) {
          throw new Error('No valid questions could be loaded from group quiz');
        }

        // Validate question count based on quiz type
        const expectedQuestionCount = quizMeta.quizType === 'comprehensive' ? 25 : 5;
        if (formattedQuestions.length !== expectedQuestionCount) {
          console.warn(`Question count mismatch: expected ${expectedQuestionCount} for ${quizMeta.quizType} quiz, got ${formattedQuestions.length}`);
        }

        // Apply shuffle if enabled
        const finalQuestions = await applyShuffleIfNeeded(formattedQuestions);
        setQuestions(finalQuestions.questions);
        setStartTime(Date.now());
        setQuestionStartTime(Date.now());

        // Generate hints for questions
        const generatedHints: QuizHintType[] = formattedQuestions.flatMap((q, index) => {
          const hintsForQuestion: QuizHintType[] = [];

          // Add first hint if question has explanation
          if (q.explanation) {
            hintsForQuestion.push({
              id: `hint-${index}-1`,
              questionId: q.id || `q-${index}`,
              text: `Think about: ${q.explanation.substring(0, 100)}...`,
              type: 'text',
              penalty: 10,
              order: 1,
            });
          }

          // Add second hint for certain topics
          if (q.topic || q.difficulty) {
            hintsForQuestion.push({
              id: `hint-${index}-2`,
              questionId: q.id || `q-${index}`,
              text: `This is a ${q.difficulty || 'medium'} difficulty question about ${q.topic || 'this topic'}. Consider the key concepts.`,
              type: 'text',
              penalty: 15,
              order: 2,
            });
          }

          return hintsForQuestion;
        });

        setHints(generatedHints);

        // Log quiz started event
        logQuizEvent('QUIZ_STARTED', {
          [ANALYTICS_PARAMS.QUESTION_COUNT]: formattedQuestions.length,
          [ANALYTICS_PARAMS.QUIZ_TYPE]: quizMeta.quizType,
        }).catch(console.error);
      }

      // Clear loading state after successfully loading questions
      setIsLoading(false);

    } catch (error) {
      console.error('Failed to load questions:', error);
      setIsLoading(false);

      // Use comprehensive error handling
      const parsedError = quizErrorHandler.parseError(error, {
        operation: 'loadQuestions',
        quizId,
        isSoloQuiz,
        timestamp: new Date().toISOString(),
      });

      setQuizError(parsedError);
      setShowErrorModal(true);

      // Log to analytics
      logQuizEvent('QUIZ_ERROR', {
        [ANALYTICS_PARAMS.ERROR_TYPE]: parsedError.errorType,
        [ANALYTICS_PARAMS.ERROR_SEVERITY]: parsedError.severity,
      }).catch(console.error);
    }
  }, [quizId, isSoloQuiz, currentQuizType, topicsCovered, resetQuiz]);

  // Animate progress bar
  useEffect(() => {
    Animated.timing(progressWidth, {
      toValue: progress,
      duration: 500,
      useNativeDriver: false,
    }).start();
  }, [progress, progressWidth]);

  // Animate score update
  const animateScoreUpdate = () => {
    Animated.sequence([
      Animated.timing(scoreScale, {
        toValue: 1.2,
        duration: 100,
        useNativeDriver: true,
      }),
      Animated.timing(scoreScale, {
        toValue: 1,
        duration: 200,
        useNativeDriver: true,
      }),
    ]).start();
  };

  // Animate streak pulse
  const animateStreakPulse = () => {
    Animated.sequence([
      Animated.timing(streakPulse, {
        toValue: 1.3,
        duration: 150,
        useNativeDriver: true,
      }),
      Animated.timing(streakPulse, {
        toValue: 1,
        duration: 300,
        useNativeDriver: true,
      }),
    ]).start();
  };

  // Confetti animation
  const triggerConfetti = () => {
    confettiScale.setValue(0);
    Animated.sequence([
      Animated.timing(confettiScale, {
        toValue: 1,
        duration: 600,
        useNativeDriver: true,
      }),
      Animated.timing(confettiScale, {
        toValue: 0,
        duration: 400,
        useNativeDriver: true,
      }),
    ]).start();
  };

  // Show feedback overlay animation
  const showFeedbackAnimation = () => {
    feedbackOpacity.setValue(0);
    Animated.timing(feedbackOpacity, {
      toValue: 1,
      duration: 200,
      useNativeDriver: true,
    }).start();
  };

  // Shake animation for wrong answer
  const triggerShake = () => {
    shakeAnimation.setValue(0);
    Animated.sequence([
      Animated.timing(shakeAnimation, {
        toValue: 10,
        duration: 50,
        useNativeDriver: true,
      }),
      Animated.timing(shakeAnimation, {
        toValue: -10,
        duration: 50,
        useNativeDriver: true,
      }),
      Animated.timing(shakeAnimation, {
        toValue: 5,
        duration: 50,
        useNativeDriver: true,
      }),
      Animated.timing(shakeAnimation, {
        toValue: -5,
        duration: 50,
        useNativeDriver: true,
      }),
      Animated.timing(shakeAnimation, {
        toValue: 0,
        duration: 50,
        useNativeDriver: true,
      }),
    ]).start();
  };

  // Handle answer selection with shuffle support
  const handleAnswerSelect = async (answerIndex: number) => {
    if (selectedAnswer !== null || showFeedback) return;

    // Trigger selection vibration
    await triggerSelectionVibration();

    const currentQuestion = questions[currentQuestionIndex];
    const isAnswerCorrect = answerIndex === currentQuestion.correctAnswer;
    setSelectedAnswer(answerIndex);

    // Store user's answer
    setUserAnswers(prev => ({
      ...prev,
      [currentQuestionIndex]: answerIndex
    }));

    // Log quiz question answered event
    logQuizEvent('QUIZ_QUESTION_ANSWERED', {
      [ANALYTICS_PARAMS.QUESTION_INDEX]: currentQuestionIndex + 1,
      [ANALYTICS_PARAMS.IS_CORRECT]: answerIndex === currentQuestion.correctAnswer,
    }).catch(console.error);

    const timeTaken = (Date.now() - questionStartTime) / 1000;
    const correct = answerIndex === currentQuestion.correctAnswer;
    const basePoints = currentQuestion.points || 10;
    const pointsEarned = calculatePoints(streak, basePoints, timeTaken);

    setIsCorrect(correct);
    setShowFeedback(true);
    showFeedbackAnimation();

    // Update persistence
    const quizState: QuizState = {
      quizId: currentQuizId,
      currentQuestionIndex,
      answers: {
        ...userAnswers,
        [currentQuestionIndex]: answerIndex
      },
      score: score + (correct ? pointsEarned : 0),
      streak: correct ? streak + 1 : 0,
      maxStreak: correct ? Math.max(maxStreak, streak + 1) : maxStreak,
      skipped,
      startTime,
      lastUpdated: Date.now(),
      isCompleted: false,
      timeLimit: timeLimit || undefined,
      metadata: {
        topic: quizMetadata.topicsCovered.join(', '),
        difficulty: 'medium',
        totalQuestions: questions.length,
      },
    };

    await saveProgress(quizState);
    await updateAnswer(currentQuestionIndex, answerIndex, correct, pointsEarned);

    if (correct) {
      // Correct answer
      await triggerAnswerVibration(true);

      // Accessibility announcement for correct answer
      if (screenReaderEnabled) {
        const announcement = announceAnswer({
          isCorrect: true,
          optionText: currentQuestion.options[answerIndex],
          optionIndex: answerIndex,
          correctAnswer: currentQuestion.options[currentQuestion.correctAnswer],
          hasExplanation: !!currentQuestion.explanation
        });
        AccessibilityInfo.announceForAccessibility(announcement);
      }

      triggerConfetti();
      setScore((prev) => {
        const newScore = prev + pointsEarned;
        animateScoreUpdate();
        return newScore;
      });
      setStreak((prev) => {
        const newStreak = prev + 1;
        if (newStreak > maxStreak) {
          setMaxStreak(newStreak);
        }
        if (newStreak >= 3) {
          animateStreakPulse();
          triggerStreakVibration(newStreak); // Trigger streak vibration
        }
        return newStreak;
      });
    } else {
      // Wrong answer
      await triggerAnswerVibration(false);

      // Accessibility announcement for incorrect answer
      if (screenReaderEnabled) {
        const announcement = announceAnswer({
          isCorrect: false,
          optionText: currentQuestion.options[answerIndex],
          optionIndex: answerIndex,
          correctAnswer: currentQuestion.options[currentQuestion.correctAnswer],
          hasExplanation: !!currentQuestion.explanation
        });
        AccessibilityInfo.announceForAccessibility(announcement);
      }

      triggerShake();
      setStreak(0);
    }
  };

  // Handle skip
  const handleSkip = async () => {
    await triggerSelectionVibration();
    const newSkipped = [...skipped, currentQuestionIndex];
    setSkipped(newSkipped);

    // Update persistence
    await skipQuestion(currentQuestionIndex);

    feedbackOpacity.setValue(0);
    handleNextQuestion();
  };

  // Handle next question
  const handleNextQuestion = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    if (currentQuestionIndex < questions.length - 1) {
      const nextIndex = currentQuestionIndex + 1;
      setCurrentQuestionIndex(nextIndex);
      await navigateToQuestion(nextIndex);

      // Accessibility announcement for navigation
      if (screenReaderEnabled) {
        const announcement = announceProgress({
          currentQuestion: nextIndex + 1,
          totalQuestions: questions.length,
          score: Math.round((score / (questions.length * 10)) * 100),
          correctAnswers: Object.values(userAnswers).filter((ans, idx) =>
            ans === questions[idx]?.correctAnswer
          ).length,
        });
        AccessibilityInfo.announceForAccessibility(announcement);
      }

      setSelectedAnswer(null);
      setShowFeedback(false);
      setIsCorrect(false);
      setQuestionStartTime(Date.now());
      feedbackOpacity.setValue(0);
      // Clear the inline explanation-video error for the next question.
      setVideoError(null);
    } else {
      // Quiz complete
      await completeQuiz();
    }
  };

  // Handle timer timeout
  const handleTimerTimeout = () => {
    console.log('[Quiz] Timer timeout - forcing quiz completion');
    setQuizTimeout(true);
    setIsTimerPaused(true);
    completeQuiz();
  };

  // Handle timer warning
  const handleTimerWarning = (percentage: number, remainingSeconds: number) => {
    console.log(`[Quiz] Timer warning: ${percentage}% remaining (${remainingSeconds}s)`);

    // Show warning modal at critical levels
    if (percentage <= 25 && !showTimeoutWarning) {
      setShowTimeoutWarning(true);
      // Auto-hide warning after 3 seconds
      setTimeout(() => {
        setShowTimeoutWarning(false);
      }, 3000);
    }

    // Store remaining seconds for warning modal
    setRemainingSecondsForWarning(remainingSeconds);

    // Log warning event
    logQuizEvent('QUIZ_TIMER_WARNING', {
      percentage,
      remainingSeconds,
      totalQuestions: questions.length,
      currentQuestion: currentQuestionIndex + 1
    }).catch(console.error);
  };

  // Apply shuffle to questions if enabled in settings
  const applyShuffleIfNeeded = async (
    questions: QuizQuestion[],
    advancedConfig?: AdvancedShuffleConfig
  ): Promise<{ questions: QuizQuestion[] }> => {
    // Check if any shuffle is enabled
    const hasBasicShuffle = shuffleSettings.shuffleQuestions || shuffleSettings.shuffleOptions;
    const hasAdvancedShuffle = advancedConfig && (
      advancedConfig.groupByDifficulty ||
      advancedConfig.groupByTopic ||
      advancedConfig.maintainSpread ||
      advancedConfig.ensureDistribution
    );

    if (!hasBasicShuffle && !hasAdvancedShuffle) {
      setOriginalQuestionOrder(questions.map((_, i) => i));
      return { questions };
    }

    try {
      // Generate seed for this quiz attempt
      const seed = Date.now() + Math.floor(Math.random() * 1000000);

      let result: ShuffleResult;

      // Use advanced shuffle if advanced config is provided
      if (advancedConfig) {
        const advancedResult = advancedShuffleQuizQuestions(questions, {
          ...advancedConfig,
          seed,
          shuffleQuestions: shuffleSettings.shuffleQuestions,
          shuffleOptions: shuffleSettings.shuffleOptions,
        });

        // Store original order mapping
        if (advancedResult.originalOrderMapping) {
          setOriginalQuestionOrder(advancedResult.originalOrderMapping);
        }

        result = {
          questions: advancedResult.questions,
          seed: advancedResult.seed,
          timestamp: advancedResult.timestamp,
        };

        console.log('Advanced shuffle quality:', advancedResult.shuffleQuality);
      } else {
        // Use basic shuffle
        result = shuffleQuizQuestions(questions, {
          seed,
          shuffleQuestions: shuffleSettings.shuffleQuestions,
          shuffleOptions: shuffleSettings.shuffleOptions,
        });

        // Track original order for basic shuffle
        const orderMapping = trackOriginalOrder(
          questions,
          result.questions.map(q => ({
            id: q.id,
            quizId: q.quizId,
            type: q.type,
            question: q.question,
            options: q.options,
            correctAnswer: q.shuffledCorrectAnswer,
            explanation: q.explanation,
            explanationVideo: q.explanationVideo,
            difficulty: q.difficulty,
            topic: q.topic,
            points: q.points,
          }))
        );
        setOriginalQuestionOrder(orderMapping);
      }

      // Store shuffle result for answer validation
      setShuffleResult(result);

      // Return the shuffled questions (converting ShuffledQuestion back to QuizQuestion format)
      return {
        questions: result.questions.map(q => ({
          id: q.id,
          quizId: q.quizId,
          type: q.type,
          question: q.question,
          options: q.options,
          correctAnswer: q.shuffledCorrectAnswer, // Use shuffled correct answer for validation
          explanation: q.explanation,
          explanationVideo: q.explanationVideo,
          difficulty: q.difficulty,
          topic: q.topic,
          points: q.points,
        }))
      };
    } catch (error) {
      console.error('Error applying shuffle:', error);
      // Return original questions if shuffle fails
      setOriginalQuestionOrder(questions.map((_, i) => i));
      return { questions };
    }
  };

  // Run the post-completion navigation (lesson-context vs results screen).
  // Extracted from completeQuiz so the level-up modal can defer it until the
  // user dismisses the celebration.
  const runPostCompletionNavigation = useCallback(
    async (results: any, totalTime: number) => {
      try {
        if (
          lessonContext.shouldReturnToLesson &&
          lessonContext.returnWithResults
        ) {
          await storeQuizResultsForLesson(results, lessonContext);
          if (lessonContext.hasNextTopic) {
            await storeNextLessonData(lessonContext);
          }
          router.replace('/course/lesson');
        } else {
          const params = new URLSearchParams();
          params.set('mode', mode === 'string' ? mode : 'solo');
          params.set('quizType', quizMetadata.quizType);
          params.set('timeTaken', totalTime.toString());
          if (quizMetadata.topicsCovered.length > 0) {
            params.set('topicsCovered', quizMetadata.topicsCovered.join(','));
          }
          router.push(`/quiz/${quizId}/results?${params.toString()}`);
        }
      } catch (error) {
        console.error('Error handling navigation:', error);
        const params = new URLSearchParams();
        params.set('mode', mode === 'string' ? mode : 'solo');
        params.set('quizType', quizMetadata.quizType);
        params.set('timeTaken', totalTime.toString());
        if (quizMetadata.topicsCovered.length > 0) {
          params.set('topicsCovered', quizMetadata.topicsCovered.join(','));
        }
        router.push(`/quiz/${quizId}/results?${params.toString()}`);
      }
    },
    [lessonContext, mode, quizMetadata, quizId, router]
  );

  // Brief "+N XP" toast overlay.
  const showXpToast = useCallback(
    (xp: number) => {
      if (xp <= 0) return;
      setXpToastValue(xp);
      xpToastAnim.setValue(0);
      Animated.timing(xpToastAnim, {
        toValue: 1,
        duration: 300,
        useNativeDriver: true,
      }).start();
      if (xpToastTimerRef.current) {
        clearTimeout(xpToastTimerRef.current);
      }
      xpToastTimerRef.current = setTimeout(() => {
        Animated.timing(xpToastAnim, {
          toValue: 0,
          duration: 300,
          useNativeDriver: true,
        }).start(() => setXpToastValue(null));
      }, 2200);
    },
    [xpToastAnim]
  );

  // Process the XP/level-up award attached to the saveResult response:
  // refresh unified XP, fire a local celebration notification, credit daily
  // tasks, show the toast, and (if leveled up) the modal — deferring
  // navigation until the celebration is dismissed.
  const handleGamificationAward = useCallback(
    (params: {
      xpEarned: number;
      leveledUp: boolean;
      newLevel: number;
      nextLevelThreshold: number;
      totalXp: number;
      results: any;
      totalTime: number;
      percentage: number;
    }) => {
      const {
        xpEarned,
        leveledUp,
        newLevel,
        nextLevelThreshold,
        totalXp,
        results,
        totalTime,
        percentage,
      } = params;

      // Refresh the unified XP state (non-blocking) so every surface updates.
      refreshUserProgress().catch((e) =>
        console.error('[completeQuiz] refreshUserProgress failed:', e)
      );

      // Fire a local celebration notification for meaningful awards.
      scheduleXpCelebrationNotification({
        xpEarned,
        leveledUp,
        newLevel,
      }).catch(console.error);

      // Always show the +XP toast.
      showXpToast(xpEarned);

      // Credit quiz-based daily tasks (best-effort, non-blocking). Backend is
      // idempotent for today, so firing on every completion is safe.
      const tasksToCredit: DailyTaskType[] = ['complete_quiz'];
      if (percentage >= 80) {
        tasksToCredit.push('get_80_percent');
      }
      tasksToCredit.forEach((taskType) => {
        quizApi.completeDailyTask(taskType).catch((e) =>
          console.error(`[completeQuiz] daily task ${taskType} failed:`, e)
        );
      });

      if (leveledUp) {
        // Mirrors the DEFAULT_GAMIFICATION_CONFIG 500-XP-per-level curve to
        // derive a presentable progress percentage for the celebration modal.
        const levelStartApprox = Math.max(0, (newLevel - 1) * 500);
        const span = nextLevelThreshold - levelStartApprox;
        const progressPct =
          span > 0
            ? Math.min(
                100,
                Math.max(0, ((totalXp - levelStartApprox) / span) * 100)
              )
            : 0;

        setLevelUpCelebration({
          previousLevel: Math.max(1, newLevel - 1),
          newLevel,
          totalXP: totalXp,
          xpForNextLevel: nextLevelThreshold,
          progressPercentage: progressPct,
          rewards: [],
          animationType:
            newLevel > 0 && newLevel % 25 === 0
              ? 'legendary'
              : newLevel % 10 === 0
                ? 'epic'
                : 'standard',
          unlockedAtLevel: [],
        });
        pendingCompletionRef.current = { results, totalTime };
        // Navigation deferred until the modal closes (handleLevelUpModalClose).
      } else {
        if (postCompletionNavTimerRef.current) {
          clearTimeout(postCompletionNavTimerRef.current);
        }
        postCompletionNavTimerRef.current = setTimeout(() => {
          runPostCompletionNavigation(results, totalTime);
        }, 900);
      }
    },
    [refreshUserProgress, showXpToast, runPostCompletionNavigation]
  );

  const handleLevelUpModalClose = useCallback(() => {
    setLevelUpCelebration(null);
    const pending = pendingCompletionRef.current;
    pendingCompletionRef.current = null;
    if (pending) {
      runPostCompletionNavigation(pending.results, pending.totalTime);
    }
  }, [runPostCompletionNavigation]);

  // Clear timers on unmount.
  useEffect(() => {
    return () => {
      if (xpToastTimerRef.current) clearTimeout(xpToastTimerRef.current);
      if (postCompletionNavTimerRef.current) clearTimeout(postCompletionNavTimerRef.current);
    };
  }, []);

  // Complete quiz and show results
  const completeQuiz = async () => {
    const totalTime = Math.round((Date.now() - startTime) / 1000);
    setIsSubmitting(true);

    try {
      // Calculate score based on user answers matching questions' correct answers
      const calculatedScore = questions.filter((q, index) => {
        const userAnswerIndex = userAnswers[index];
        return userAnswerIndex !== undefined && userAnswerIndex !== null && userAnswerIndex === q.correctAnswer;
      }).length;

      // Prepare completed questions for submission
      const completedQuestions: CompletedQuestion[] = questions.map((q, index) => {
        const userAnswerIndex = userAnswers[index];
        const userAnswer = userAnswerIndex !== undefined && userAnswerIndex !== null
          ? (q.options[userAnswerIndex] || null)
          : null;

        const correctAnswerText = typeof q.correctAnswer === 'number'
          ? (q.options[q.correctAnswer] || String(q.correctAnswer))
          : String(q.correctAnswer);

        return {
          id: q.id,
          question: q.question,
          options: q.options,
          correctAnswer: correctAnswerText,
          userAnswer: userAnswer,
          selectedAnswer: userAnswerIndex !== undefined && userAnswerIndex !== null ? userAnswerIndex.toString() : null,
          explanation: q.explanation,
        };
      });

      let quizResults: any;
      // Gamification award captured from the solo saveResult response (null for
      // group quizzes, which don't award XP via submitSession).
      let gamificationAward: {
        xpEarned: number;
        leveledUp: boolean;
        newLevel: number;
        nextLevelThreshold: number;
        totalXp: number;
      } | null = null;

      if (isSoloQuiz) {
        // For solo quizzes, use save-result API
        const response = await quizApi.saveResult({
          topic: quizMetadata.quizType === 'topic'
            ? (questions[0]?.topic || quizMetadata.topicsCovered[0] || 'Quiz')
            : 'Comprehensive Quiz',
          score: calculatedScore,
          totalQuestions: questions.length,
          timeSpent: totalTime,
          questions: completedQuestions
        });

        quizResults = {
          score: response.quizResult.score,
          percentage: response.quizResult.accuracy,
          correctAnswers: response.quizResult.score,
          incorrectAnswers: response.quizResult.totalQuestions - response.quizResult.score,
          skippedAnswers: skipped.length,
          timeTaken: response.quizResult.timeSpent || totalTime,
          maxStreak,
          totalPoints: response.quizResult.score,
          completedAt: new Date().toISOString(),
          quizType: quizMetadata.quizType,
          topicsCovered: quizMetadata.topicsCovered,
          timeLimit,
          timeout: quizTimeout,
        };

        // Capture the XP/level-up award attached to the saveResult response.
        // Defensive: the backend always sends these, but older builds / partial
        // payloads shouldn't break the flow.
        gamificationAward = {
          xpEarned: Number(response.xpEarned ?? 0),
          leveledUp: !!response.leveledUp,
          newLevel: Number(response.newLevel ?? 1),
          nextLevelThreshold: Number(response.nextLevelThreshold ?? 0),
          totalXp: Number(response.balance?.xp ?? 0),
        };
      } else {
        // For group quizzes, use submitSession API
        const response = await quizApi.submitSession(quizId as string, {
          completedQuestions,
          timeSpent: totalTime
        });

        const { score: apiScore, total, accuracy, timeSpent } = response.result;

        quizResults = {
          score: apiScore,
          percentage: accuracy,
          correctAnswers: apiScore,
          incorrectAnswers: total - apiScore,
          skippedAnswers: skipped.length,
          timeTaken: timeSpent || totalTime,
          maxStreak,
          totalPoints: apiScore,
          completedAt: new Date().toISOString(),
          quizType: quizMetadata.quizType,
          topicsCovered: quizMetadata.topicsCovered,
          timeLimit,
          timeout: quizTimeout,
        };
      }

      setResults(quizResults);
      setCompleted(true);

      // Accessibility announcement for quiz completion
      if (screenReaderEnabled) {
        const announcement = announceProgress({
          currentQuestion: questions.length,
          totalQuestions: questions.length,
          score: quizResults.percentage,
          correctAnswers: quizResults.correctAnswers,
          completed: true,
        });
        AccessibilityInfo.announceForAccessibility(announcement);
      }

      await triggerCompletionVibration(); // Trigger completion vibration

      // Mark quiz as completed in persistence
      await persistQuizComplete(quizResults.score, questions.length, true);

      // Log quiz completed event with quiz type metadata
      logQuizEvent('QUIZ_COMPLETED', {
        [ANALYTICS_PARAMS.SCORE]: quizResults.score,
        [ANALYTICS_PARAMS.TOTAL_QUESTIONS]: questions.length,
        [ANALYTICS_PARAMS.PASS_RATE]: quizResults.percentage,
        [ANALYTICS_PARAMS.QUIZ_TYPE]: quizMetadata.quizType,
        [ANALYTICS_PARAMS.TOPICS_COVERED]: quizMetadata.topicsCovered.length,
      }).catch(console.error);

      // Handle gamification award + navigation.
      if (gamificationAward) {
        // Solo quiz with an XP award: drive the level-up modal / toast /
        // notification and let handleGamificationAward schedule (or defer)
        // navigation.
        handleGamificationAward({
          ...gamificationAward,
          results: quizResults,
          totalTime,
          percentage: quizResults.percentage,
        });
      } else {
        // Group quiz (no XP award): navigate after the original short delay.
        if (postCompletionNavTimerRef.current) {
          clearTimeout(postCompletionNavTimerRef.current);
        }
        postCompletionNavTimerRef.current = setTimeout(() => {
          runPostCompletionNavigation(quizResults, totalTime);
        }, 500);
      }

    } catch (error) {
      console.error('Failed to submit quiz:', error);

      // Use comprehensive error handling
      const parsedError = quizErrorHandler.parseError(error, {
        operation: 'submitQuiz',
        quizId,
        isSoloQuiz,
        timestamp: new Date().toISOString(),
      });

      // For submission errors, calculate local results and show warning
      if (parsedError.severity !== 'critical') {
        // Calculate correct answers accounting for shuffle
        let correctCount = 0;
        Object.entries(userAnswers).forEach(([questionIndex, answerIndex]) => {
          const question = questions[parseInt(questionIndex)];
          if (question && answerIndex === question.correctAnswer) {
            correctCount++;
          }
        });

      const localResults = {
        score: correctCount * 10,
        percentage: Math.round((correctCount / questions.length) * 100),
        correctAnswers: correctCount,
        incorrectAnswers: questions.length - correctCount - skipped.length,
        skippedAnswers: skipped.length,
        timeTaken: totalTime,
        maxStreak,
        totalPoints: correctCount * 10,
        completedAt: new Date().toISOString(),
        quizType: quizMetadata.quizType,
        topicsCovered: quizMetadata.topicsCovered,
      };

      setResults(localResults);
      setCompleted(true);

      Alert.alert(
        'Submission Failed',
        'Could not submit results to server. Showing local results instead.',
        [
          {
            text: 'View Results',
            onPress: () => {
              setTimeout(() => {
                const params = new URLSearchParams();
                params.set('quizType', quizMetadata.quizType);

                if (quizMetadata.topicsCovered.length > 0) {
                  params.set('topicsCovered', quizMetadata.topicsCovered.join(','));
                }

                router.push(`/quiz/${quizId}/results?${params.toString()}`);
              }, 500);
            },
          },
        ]
      );
    } else {
      // For critical errors, show error modal
      setQuizError(parsedError);
      setShowErrorModal(true);
    }
    } finally {
      setIsSubmitting(false);
    }
  };

  // Get progress message
  const getProgressMessage = () => {
    const total = questions.length;
    const isComprehensive = quizMetadata.quizType === 'comprehensive';

    if (isComprehensive) {
      // For comprehensive quizzes, show more encouraging progress messages
      if (currentQuestionIndex === 0) return `Let's begin! ${total} questions to go.`;
      if (currentQuestionIndex === Math.floor(total / 4)) return 'Great progress! Keep going!';
      if (currentQuestionIndex === Math.floor(total / 2)) return 'Halfway there! You\'re doing great!';
      if (currentQuestionIndex === Math.floor(total * 3 / 4)) return 'Almost there! Finish strong!';
      if (currentQuestionIndex === total - 1) return 'Final question! You\'ve got this!';
      return `${total - currentQuestionIndex} questions remaining. Stay focused!`;
    } else {
      // For topic quizzes, use original messages
      if (currentQuestionIndex === 0) return quizCopy.progress.firstQuestion.replace('{total}', total.toString());
      if (currentQuestionIndex === total - 1) return quizCopy.progress.lastQuestion;
      if (currentQuestionIndex === Math.floor(total / 2)) return quizCopy.progress.midQuiz;
      return quizCopy.progress.almostDone.replace('{count}', (total - currentQuestionIndex).toString());
    }
  };

  // Get quiz type display
  const getQuizTypeDisplay = () => {
    return quizMetadata.quizType === 'comprehensive' ? 'Comprehensive Quiz' : 'Topic Quiz';
  };

  // Get quiz type description
  const getQuizTypeDescription = () => {
    if (quizMetadata.quizType === 'comprehensive') {
      const topicCount = quizMetadata.topicsCovered.length;
      return `Comprehensive assessment covering ${topicCount} topic${topicCount > 1 ? 's' : ''}`;
    } else {
      return `Topic-specific quiz focusing on ${quizMetadata.topicsCovered[0] || 'this topic'}`;
    }
  };

  // Check if we should show milestone celebrations for comprehensive quizzes
  const shouldShowMilestone = () => {
    if (quizMetadata.quizType !== 'comprehensive') return false;

    const milestones = [5, 10, 15, 20];
    return milestones.includes(currentQuestionIndex + 1);
  };

  // Get correct feedback message
  const getCorrectFeedback = () => {
    const messages = quizCopy.feedback.correct;
    return messages[Math.floor(Math.random() * messages.length)];
  };

  // Get incorrect feedback message
  const getIncorrectFeedback = () => {
    const messages = quizCopy.feedback.incorrect;
    return messages[Math.floor(Math.random() * messages.length)];
  };

  // Get streak message
  const getStreakMessage = () => {
    const messages = quizCopy.feedback.streak;
    return messages[Math.floor(Math.random() * messages.length)].replace('{count}', streak.toString());
  };

  if (isLoading) {
    return (
      <View
        style={[styles.screen, { paddingTop: insets.top }]}
        accessible={true}
        accessibilityLabel="Loading quiz questions"
        accessibilityRole="alert"
      >
        <View
          style={styles.loadingContainer}
          accessible={true}
          accessibilityRole="region"
        >
          <ActivityIndicator
            size="large"
            color={Colors.primary}
            accessible={true}
            accessibilityLabel="Loading quiz"
          />
          <Text
            style={styles.loadingText}
            accessible={true}
            accessibilityLabel={loadingMessage}
            accessibilityRole="text"
          >
            {loadingMessage}
          </Text>
          <View
            style={styles.loadingProgressContainer}
            accessible={true}
            accessibilityLabel={`Loading progress: ${Math.round(loadingProgress)} percent`}
            accessibilityRole="progressbar"
            accessibilityValue={{ min: 0, max: 100, now: Math.round(loadingProgress) }}
          >
            <View style={styles.loadingProgressBar}>
              <View style={[styles.loadingProgressFill, { width: `${loadingProgress}%` }]} />
            </View>
            <Text
              style={styles.loadingProgressText}
              accessible={true}
              accessibilityLabel={`${Math.round(loadingProgress)} percent loaded`}
              accessibilityRole="text"
            >
              {Math.round(loadingProgress)}%
            </Text>
          </View>
          <TouchableOpacity
            style={styles.cancelButton}
            onPress={() => router.push('/quiz')}
            activeOpacity={0.8}
            accessible={true}
            accessibilityLabel="Cancel quiz loading"
            accessibilityHint="Double tap to cancel and return to quiz menu"
            accessibilityRole="button"
            testID="cancel-quiz-loading-button"
          >
            <Text style={styles.cancelButtonText}>Cancel</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  if (isSubmitting) {
    return (
      <View
        style={[styles.screen, { paddingTop: insets.top }]}
        accessible={true}
        accessibilityLabel="Submitting quiz results"
        accessibilityRole="alert"
      >
        <View
          style={styles.loadingContainer}
          accessible={true}
          accessibilityRole="region"
        >
          <ActivityIndicator
            size="large"
            color={Colors.primary}
            accessible={true}
            accessibilityLabel="Submitting quiz"
          />
          <Text
            style={styles.loadingText}
            accessible={true}
            accessibilityLabel="Submitting your quiz results, please wait"
            accessibilityRole="text"
          >
            Submitting your results...
          </Text>
        </View>
      </View>
    );
  }

  if (completed && results) {
    return null; // Will navigate to results screen
  }

  if (!currentQuestion) {
    return (
      <View
        style={[styles.screen, { paddingTop: insets.top }]}
        accessible={true}
        accessibilityLabel="Quiz error: no questions available"
        accessibilityRole="alert"
      >
        <View
          style={styles.loadingContainer}
          accessible={true}
          accessibilityRole="region"
        >
          <Ionicons
            name="alert-circle"
            size={48}
            color={Colors.warning}
            accessible={true}
            accessibilityLabel="Error alert icon"
          />
          <Text
            style={styles.loadingText}
            accessible={true}
            accessibilityLabel="No questions available. There was an error loading the quiz."
            accessibilityRole="text"
          >
            No questions available
          </Text>
          <TouchableOpacity
            style={styles.retryButton}
            onPress={() => router.push('/quiz/group')}
            activeOpacity={0.8}
            accessible={true}
            accessibilityLabel="Back to quiz menu"
            accessibilityHint="Double tap to return to the quiz menu"
            accessibilityRole="button"
            testID="back-to-quiz-menu-button"
          >
            <Text style={styles.retryButtonText}>Back to Quiz Menu</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => {
            try {
              // If in lesson context, navigate back to lesson
              if (lessonContext.shouldReturnToLesson) {
                router.replace('/course/lesson');
              } else {
                router.back();
              }
            } catch (error) {
              console.error('Navigation error:', error);
              router.replace('/dashboard');
            }
          }}
          activeOpacity={0.8}
          accessible={true}
          accessibilityLabel="Close quiz"
          accessibilityHint="Exit the quiz and return to previous screen"
          accessibilityRole="button"
        >
          <Ionicons name="close" size={24} color={Colors.text.secondary} />
        </TouchableOpacity>

        {/* Timer - shows when time limit is set */}
        {timeLimit && !quizTimeout && (
          <QuizTimer
            duration={timeLimit}
            onTimeout={handleTimerTimeout}
            onWarning={handleTimerWarning}
            isPaused={isTimerPaused || showFeedback}
            enableHaptics={true}
            quizId={typeof quizId === 'string' ? quizId : undefined}
            quizCompleted={completed}
          />
        )}

        {/* Score and Streak */}
        <View
          style={styles.headerStats}
          accessible={true}
          accessibilityLabel={`Current score: ${score} points${streak >= 3 ? `, ${streak} answer streak` : ''}`}
          accessibilityRole="text"
        >
          <Animated.View style={{ transform: [{ scale: scoreScale }] }}>
            <View
              style={styles.scoreBadge}
              accessible={true}
              accessibilityLabel={`${score} points`}
              accessibilityRole="text"
            >
              <Ionicons name="star" size={16} color={Colors.warning} />
              <Text style={styles.scoreText}>{score}</Text>
            </View>
          </Animated.View>
          {streak >= 3 && (
            <Animated.View
              style={[styles.streakBadge, { transform: [{ scale: streakPulse }] }]}
              accessible={true}
              accessibilityLabel={`${streak} correct answers in a row`}
              accessibilityRole="text"
            >
              <Ionicons name="flame" size={16} color={Colors.warning} />
              <Text style={styles.streakText}>{streak}</Text>
            </Animated.View>
          )}
        </View>
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Progress Bar */}
        <View
          style={styles.progressContainer}
          accessible={true}
          accessibilityLabel={`Question ${currentQuestionIndex + 1} of ${questions.length}. Progress: ${Math.round((currentQuestionIndex + 1) / questions.length * 100)} percent`}
          accessibilityRole="progress"
          accessibilityLiveRegion="polite"
        >
          <View style={styles.progressInfo}>
            {/* Quiz Type Badge */}
            <View style={[styles.quizTypeBadge, {
              backgroundColor: quizMetadata.quizType === 'comprehensive' ? Colors.primaryLight : '#D1FAE5'
            }]}>
              <Text style={[styles.quizTypeBadgeText, {
                color: quizMetadata.quizType === 'comprehensive' ? Colors.primary : Colors.secondary
              }]}>
                {getQuizTypeDisplay()}
              </Text>
            </View>

            <Text
              style={styles.progressText}
              accessible={true}
              accessibilityLabel={`Question ${currentQuestionIndex + 1} of ${questions.length}`}
              accessibilityRole="text"
            >
              {quizCopy.quizTaking.question.replace('{current}', (currentQuestionIndex + 1).toString()).replace('{total}', questions.length.toString())}
            </Text>
            <Text
              style={styles.progressMessage}
              accessible={true}
              accessibilityLabel={getProgressMessage()}
              accessibilityRole="text"
            >
              {getProgressMessage()}
            </Text>

            {/* Show topics covered for comprehensive quizzes */}
            {quizMetadata.quizType === 'comprehensive' && quizMetadata.topicsCovered.length > 0 && (
              <View
                style={styles.topicsContainer}
                accessible={true}
                accessibilityLabel={`Topics covered: ${quizMetadata.topicsCovered.slice(0, 3).join(', ')}${quizMetadata.topicsCovered.length > 3 ? ` and ${quizMetadata.topicsCovered.length - 3} more topics` : ''}`}
                accessibilityRole="text"
              >
                <Text style={styles.topicsLabel}>Topics: </Text>
                {quizMetadata.topicsCovered.slice(0, 3).map((topic, index) => (
                  <View key={index} style={styles.topicPill}>
                    <Text style={styles.topicPillText}>{topic}</Text>
                  </View>
                ))}
                {quizMetadata.topicsCovered.length > 3 && (
                  <Text style={styles.moreTopicsText}>+{quizMetadata.topicsCovered.length - 3} more</Text>
                )}
              </View>
            )}
          </View>
          <View style={styles.progressBar}>
            <Animated.View
              style={[
                styles.progressFill,
                {
                  width: progressWidth.interpolate({
                    inputRange: [0, 100],
                    outputRange: ['0%', '100%'],
                  }),
                },
              ]}
            />
          </View>
        </View>

        {/* Question Card */}
        <Animated.View
          style={[
            styles.questionCard,
            {
              transform: [{ translateX: shakeAnimation }],
            },
          ]}
          accessible={true}
          accessibilityLabel={`Question ${currentQuestionIndex + 1} of ${questions.length}`}
          accessibilityRole="region"
          accessibilityLiveRegion="polite"
        >
          <View
            style={styles.questionHeader}
            accessible={true}
            accessibilityRole="region"
          >
            <Text
              style={styles.questionText}
              accessible={true}
              accessibilityLabel={`Question ${currentQuestionIndex + 1}: ${currentQuestion.question}`}
              accessibilityRole="text"
              accessibilityLiveRegion="polite"
            >
              {currentQuestion.question}
            </Text>
            <View
              style={styles.headerActions}
              accessible={true}
              accessibilityLabel="Question actions"
              accessibilityRole="toolbar"
            >
              {/* Bookmark Button */}
              {currentQuestion && (
                <QuizBookmarkButtonWrapper
                  questionId={currentQuestion.id || `q-${currentQuestionIndex}`}
                  quizId={currentQuizId}
                  question={currentQuestion}
                  disabled={selectedAnswer !== null || showFeedback}
                />
              )}
              {/* Hint Button */}
              {getQuestionHints(currentQuestion.id || `q-${currentQuestionIndex}`).available.length > 0 && (
                <QuizHintComponent
                  questionId={currentQuestion.id || `q-${currentQuestionIndex}`}
                  hints={getQuestionHints(currentQuestion.id || `q-${currentQuestionIndex}`).available}
                  usedHintIds={hintState.hintsUsed
                    .filter(h => h.questionId === (currentQuestion.id || `q-${currentQuestionIndex}`))
                    .map(h => h.hintId)}
                  remainingHints={getRemainingHintCount()}
                  config={hintConfig}
                  onHintUsed={(hint, penalty) => {
                    // Hint penalty is handled by the useQuizHints hook
                    console.log('Hint used:', hint.id, 'Penalty:', penalty);
                  }}
                  disabled={selectedAnswer !== null || showFeedback}
                />
              )}
            </View>
          </View>
        </Animated.View>

        {/* Answer Options */}
        <View
          style={styles.answersContainer}
          accessible={true}
          accessibilityLabel={`Answer options for question ${currentQuestionIndex + 1}`}
          accessibilityRole="radiogroup"
          importantForAccessibility="yes"
        >
          {currentQuestion.options.map((option, index) => {
            const isSelected = selectedAnswer === index;
            const isCorrectAnswer = index === currentQuestion.correctAnswer;
            const showCorrect = showFeedback && isCorrectAnswer;
            const showIncorrect = showFeedback && isSelected && !isCorrectAnswer;

            return (
              <TouchableOpacity
                key={index}
                style={[
                  styles.answerOption,
                  isSelected && styles.answerSelected,
                  showCorrect && styles.answerCorrect,
                  showIncorrect && styles.answerIncorrect,
                ]}
                onPress={() => handleAnswerSelect(index)}
                disabled={selectedAnswer !== null}
                activeOpacity={0.8}
                accessible={true}
                accessibilityLabel={`Option ${String.fromCharCode(65 + index)}: ${option}${isSelected ? '. Selected' : ''}${showCorrect ? '. Correct answer' : ''}${showIncorrect ? '. Incorrect answer' : ''}`}
                accessibilityHint={`Double tap to select ${String.fromCharCode(65 + index)}${isSelected ? ' (currently selected)' : ''}`}
                accessibilityRole="button"
                accessibilityState={{
                  selected: isSelected,
                  disabled: selectedAnswer !== null,
                }}
                accessibilityLiveRegion={showFeedback ? 'polite' : 'none'}
                testID={`quiz-answer-option-${index}`}
              >
                <View
                  style={[
                    styles.answerIndicator,
                    isSelected && styles.answerIndicatorSelected,
                    showCorrect && styles.answerIndicatorCorrect,
                    showIncorrect && styles.answerIndicatorIncorrect,
                  ]}
                  accessible={true}
                  accessibilityLabel={showCorrect ? 'Correct answer indicator' : showIncorrect ? 'Incorrect answer indicator' : `Answer option ${String.fromCharCode(65 + index)}`}
                  accessibilityRole="text"
                >
                  {showCorrect ? (
                    <Ionicons
                      name="checkmark"
                      size={20}
                      color={Colors.background.secondary}
                      accessible={true}
                      accessibilityLabel="Correct answer checkmark"
                    />
                  ) : showIncorrect ? (
                    <Ionicons
                      name="close"
                      size={20}
                      color={Colors.background.secondary}
                      accessible={true}
                      accessibilityLabel="Incorrect answer cross"
                    />
                  ) : (
                    <Text
                      style={styles.answerIndicatorText}
                      accessible={true}
                      accessibilityLabel={`Option ${String.fromCharCode(65 + index)}`}
                    >
                      {String.fromCharCode(65 + index)}
                    </Text>
                  )}
                </View>
                <Text
                  style={[
                    styles.answerText,
                    isSelected && styles.answerTextSelected,
                    showCorrect && styles.answerTextCorrect,
                    showIncorrect && styles.answerTextIncorrect,
                  ]}
                >
                  {option}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Feedback Overlay */}
        {showFeedback && (
          <Animated.View
            style={[
              styles.feedbackOverlay,
              {
                opacity: feedbackOpacity.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0, 1],
                }),
              },
            ]}
            accessible={true}
            accessibilityLabel={isCorrect ? 'Correct answer feedback' : 'Incorrect answer feedback'}
            accessibilityRole="alert"
            accessibilityLiveRegion="assertive"
            importantForAccessibility="yes"
          >
            {isCorrect ? (
              <View
                style={styles.correctFeedback}
                accessible={true}
                accessibilityLabel={`Correct! ${getCorrectFeedback()}. ${streak >= 3 ? getStreakMessage() : `You earned ${currentQuestion.points} points`}`}
                accessibilityRole="text"
              >
                <Text
                  style={styles.feedbackTitle}
                  accessible={true}
                  accessibilityLabel={getCorrectFeedback()}
                  accessibilityRole="text"
                >
                  {getCorrectFeedback()}
                </Text>
                <Text
                  style={styles.feedbackSubtitle}
                  accessible={true}
                  accessibilityLabel={streak >= 3 ? getStreakMessage() : `You earned ${currentQuestion.points} points`}
                  accessibilityRole="text"
                >
                  {streak >= 3 ? getStreakMessage() : `+${currentQuestion.points} points`}
                </Text>
              </View>
            ) : (
              <View
                style={styles.incorrectFeedback}
                accessible={true}
                accessibilityLabel={`Incorrect. ${getIncorrectFeedback()}. The correct answer is ${currentQuestion.options[currentQuestion.correctAnswer]}`}
                accessibilityRole="alert"
              >
                <Text
                  style={styles.feedbackTitle}
                  accessible={true}
                  accessibilityLabel={getIncorrectFeedback()}
                  accessibilityRole="text"
                >
                  {getIncorrectFeedback()}
                </Text>
                <Text
                  style={styles.feedbackSubtitle}
                  accessible={true}
                  accessibilityLabel={`The correct answer is ${currentQuestion.options[currentQuestion.correctAnswer]}`}
                  accessibilityRole="text"
                >
                  The correct answer is: {currentQuestion.options[currentQuestion.correctAnswer]}
                </Text>
              </View>
            )}

            {/* Explanation + inline YouTube video — mirrors onboarding Screen5.
                Shown for EVERY answered question that has an explanationVideo,
                correct or wrong. Text explanation first (when present), then the
                in-app WebView embed with an "Open in YouTube App" fallback. */}
            {currentQuestion.explanation ? (
              <Text
                style={styles.feedbackExplanation}
                accessible={true}
                accessibilityLabel={`Explanation: ${currentQuestion.explanation}`}
                accessibilityRole="text"
              >
                {currentQuestion.explanation}
              </Text>
            ) : null}
            {explanationVideoId && (
              <View style={styles.feedbackVideoWrap}>
                {videoError ? (
                  <View style={styles.feedbackVideoError}>
                    <Text style={styles.feedbackVideoErrorText}>
                      Unable to play video in-app
                    </Text>
                    <TouchableOpacity
                      style={styles.feedbackVideoFallback}
                      activeOpacity={0.85}
                      onPress={() =>
                        Linking.openURL(`https://www.youtube.com/watch?v=${explanationVideoId}`)
                      }
                      accessible={true}
                      accessibilityLabel="Open explanation video in YouTube"
                      accessibilityHint="Double tap to open this explanation in the YouTube app"
                      accessibilityRole="button"
                    >
                      <Text style={styles.feedbackVideoFallbackText}>
                        📺 Open in YouTube App
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.feedbackVideoRetry}
                      activeOpacity={0.85}
                      onPress={() => setVideoError(null)}
                      accessible={true}
                      accessibilityLabel="Retry in-app video player"
                      accessibilityHint="Double tap to retry loading the in-app video"
                      accessibilityRole="button"
                    >
                      <Text style={styles.feedbackVideoRetryText}>
                        Retry In-App Player
                      </Text>
                    </TouchableOpacity>
                  </View>
                ) : (
                  <WebView
                    style={styles.feedbackWebView}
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
                    onError={() => setVideoError('Unable to load video.')}
                    onLoad={() => setVideoError(null)}
                    onHttpError={() =>
                      setVideoError('Video not available or embed restricted.')
                    }
                  />
                )}
              </View>
            )}

            {/* Action Buttons */}
            <View
              style={styles.feedbackActions}
              accessible={true}
              accessibilityLabel="Quiz feedback actions"
              accessibilityRole="region"
            >
              <TouchableOpacity
                style={styles.nextButton}
                onPress={handleNextQuestion}
                activeOpacity={0.8}
                accessible={true}
                accessibilityLabel={currentQuestionIndex < questions.length - 1
                  ? `Next question. Go to question ${currentQuestionIndex + 2} of ${questions.length}`
                  : `Finish quiz. Submit all answers and see results`}
                accessibilityHint={currentQuestionIndex < questions.length - 1
                  ? 'Double tap to continue to next question'
                  : 'Double tap to complete quiz and view results'}
                accessibilityRole="button"
                testID="quiz-next-button"
              >
                <Text style={styles.nextButtonText}>
                  {currentQuestionIndex < questions.length - 1
                    ? quizCopy.quizTaking.nextButton
                    : quizCopy.quizTaking.finishButton}
                </Text>
              </TouchableOpacity>
            </View>
          </Animated.View>
        )}

        {/* Confetti Effect */}
        {showFeedback && isCorrect && !reduceMotionEnabled && (
          <Animated.View
            style={[
              styles.confetti,
              {
                opacity: confettiScale.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0, 1],
                }),
                transform: [
                  {
                    scale: confettiScale.interpolate({
                      inputRange: [0, 1],
                      outputRange: [0.5, 1.2],
                    }),
                  },
                ],
              },
            ]}
            accessible={true}
            accessibilityLabel="Celebration animation"
            accessibilityRole="image"
            importantForAccessibility="no"
          >
            <Text style={styles.confettiEmoji} accessibilityLabel="Celebration emoji">🎉</Text>
          </Animated.View>
        )}
      </ScrollView>

      {/* Skip Button */}
      {!showFeedback && (
        <TouchableOpacity
          style={[styles.skipButton, { paddingBottom: insets.bottom + Spacing.md }]}
          onPress={handleSkip}
          activeOpacity={0.8}
          accessible={true}
          accessibilityLabel={`Skip question ${currentQuestionIndex + 1} of ${questions.length}`}
          accessibilityHint="Double tap to skip this question and come back later"
          accessibilityRole="button"
          testID="quiz-skip-button"
        >
          <Text style={styles.skipButtonText}>{quizCopy.quizTaking.skipButton}</Text>
        </TouchableOpacity>
      )}

      {/* Quiz Error Modal */}
      <QuizErrorModal
        visible={showErrorModal}
        error={quizError}
        onRetry={() => {
          setShowErrorModal(false);
          retrySession();
        }}
        onNavigateBack={() => {
          setShowErrorModal(false);
          handleNavigateBack();
        }}
        onClearCache={async () => {
          setShowErrorModal(false);
          await quizErrorHandler.clearQuizCache();
          loadQuestions();
        }}
        onDismiss={() => {
          setShowErrorModal(false);
          setQuizError(null);
        }}
      />

      {/* Timer Warning Modal */}
      <QuizTimerWarningModal
        visible={showTimeoutWarning}
        remainingSeconds={remainingSecondsForWarning}
        onDismiss={() => setShowTimeoutWarning(false)}
      />

      {/* Quiz Resume Modal */}
      <QuizResumeModal
        visible={showResumeModal}
        onResume={handleResumeQuiz}
        onRestart={handleRestartQuiz}
        onDismiss={handleDismissResume}
        progressSummary={getProgressSummary()}
        quizTitle={quizMetadata.quizType === 'comprehensive' ? 'Comprehensive Quiz' : quizMetadata.topicsCovered[0] || 'Quiz'}
        timeLimit={timeLimit || undefined}
      />

      {/* Level-up celebration — shown when the saveResult response credits a
          level-up. Navigation is deferred until the user dismisses this. */}
      <LevelUpCelebrationModal
        visible={!!levelUpCelebration}
        levelUp={levelUpCelebration!}
        onClose={handleLevelUpModalClose}
      />

      {/* +XP toast overlay */}
      {xpToastValue !== null && (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.xpToast,
            {
              opacity: xpToastAnim,
              transform: [
                {
                  translateY: xpToastAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [-20, 0],
                  }),
                },
              ],
            },
          ]}
        >
          <Ionicons name="star" size={18} color="#FFFFFF" />
          <Text style={styles.xpToastText}>+{xpToastValue} XP</Text>
        </Animated.View>
      )}

    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.background.primary,
  },
  xpToast: {
    position: 'absolute',
    top: 64,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    backgroundColor: Colors.secondary,
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 24,
    zIndex: 9999,
    elevation: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
  },
  xpToastText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 15,
    marginLeft: 6,
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.large,
    color: Colors.text.secondary,
    marginTop: Spacing.md,
    marginBottom: Spacing.xl,
  },
  loadingProgressContainer: {
    width: '100%',
    alignItems: 'center',
    marginBottom: Spacing.xl,
  },
  loadingProgressBar: {
    width: '80%',
    height: 8,
    backgroundColor: Colors.ui.divider,
    borderRadius: BorderRadius.pill,
    overflow: 'hidden',
    marginBottom: Spacing.sm,
  },
  loadingProgressFill: {
    height: '100%',
    backgroundColor: Colors.primary,
    borderRadius: BorderRadius.pill,
  },
  loadingProgressText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    color: Colors.text.secondary,
    fontWeight: '600',
  },
  cancelButton: {
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.pill,
    borderWidth: 1,
    borderColor: Colors.ui.border,
  },
  cancelButtonText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    color: Colors.text.secondary,
    fontWeight: '600',
  },
  retryButton: {
    backgroundColor: Colors.primary,
    borderRadius: BorderRadius.pill,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.xl,
    marginTop: Spacing.lg,
    ...Shadows.medium,
  },
  retryButtonText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.large,
    fontWeight: '700',
    color: Colors.background.secondary,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
    backgroundColor: Colors.background.secondary,
    borderBottomWidth: 1,
    borderBottomColor: Colors.ui.border,
  },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: BorderRadius.pill,
    backgroundColor: Colors.background.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerStats: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  scoreBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.warning + '20',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.pill,
    gap: Spacing.xs,
  },
  scoreText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    fontWeight: '700',
    color: Colors.text.primary,
  },
  streakBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.warning + '30',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.pill,
    gap: Spacing.xs,
  },
  streakText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    fontWeight: '700',
    color: Colors.warning,
  },
  shuffleButton: {
    width: 44,
    height: 44,
    borderRadius: BorderRadius.pill,
    backgroundColor: Colors.background.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: Spacing.md,
    paddingBottom: 100,
  },
  progressContainer: {
    marginBottom: Spacing.xl,
  },
  progressInfo: {
    marginBottom: Spacing.sm,
  },
  progressText: {
    ...Typography.display,
    fontSize: Typography.display.fontSize.title,
    color: Colors.text.primary,
    marginBottom: Spacing.xs,
  },
  progressMessage: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    color: Colors.text.secondary,
  },
  quizTypeBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.pill,
    marginBottom: Spacing.sm,
  },
  quizTypeBadgeText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  topicsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    marginTop: Spacing.sm,
  },
  topicsLabel: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    color: Colors.text.secondary,
    marginRight: Spacing.xs,
  },
  topicPill: {
    backgroundColor: Colors.primaryLight,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
    borderRadius: BorderRadius.sm,
    marginRight: Spacing.xs,
    marginBottom: Spacing.xs,
  },
  topicPillText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    color: Colors.primary,
    fontWeight: '600',
  },
  moreTopicsText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    color: Colors.text.secondary,
    fontStyle: 'italic',
  },
  progressBar: {
    height: 8,
    backgroundColor: Colors.ui.divider,
    borderRadius: BorderRadius.pill,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: Colors.primary,
  },
  questionCard: {
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.xl,
    padding: Spacing.lg,
    marginBottom: Spacing.xl,
    ...Shadows.large,
  },
  questionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: Spacing.md,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  questionText: {
    ...Typography.display,
    fontSize: Typography.display.fontSize.title,
    color: Colors.text.primary,
    lineHeight: Typography.display.fontSize.title * 1.3,
    flex: 1,
    textAlign: 'left',
    alignSelf: 'flex-start',
  },
  answersContainer: {
    gap: Spacing.md,
  },
  answerOption: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    ...Shadows.medium,
  },
  answerSelected: {
    borderColor: Colors.primary,
    borderWidth: 2,
  },
  answerCorrect: {
    borderColor: Colors.secondary,
    borderWidth: 2,
    backgroundColor: Colors.secondary + '10',
  },
  answerIncorrect: {
    borderColor: Colors.warning,
    borderWidth: 2,
    backgroundColor: Colors.warning + '10',
  },
  answerIndicator: {
    width: 40,
    height: 40,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.background.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.md,
  },
  answerIndicatorSelected: {
    backgroundColor: Colors.primary,
  },
  answerIndicatorCorrect: {
    backgroundColor: Colors.secondary,
  },
  answerIndicatorIncorrect: {
    backgroundColor: Colors.warning,
  },
  answerIndicatorText: {
    ...Typography.display,
    fontSize: Typography.display.fontSize.title,
    color: Colors.text.primary,
    fontWeight: '700',
  },
  answerText: {
    flex: 1,
    ...Typography.body,
    fontSize: Typography.body.fontSize.large,
    color: Colors.text.primary,
    lineHeight: Typography.body.fontSize.large * 1.4,
  },
  answerTextSelected: {
    color: Colors.primary,
    fontWeight: '700',
  },
  answerTextCorrect: {
    color: Colors.secondary,
    fontWeight: '700',
  },
  answerTextIncorrect: {
    color: Colors.warning,
  },
  feedbackOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(253, 248, 240, 0.95)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.xl,
  },
  correctFeedback: {
    alignItems: 'center',
  },
  incorrectFeedback: {
    alignItems: 'center',
  },
  feedbackTitle: {
    ...Typography.display,
    fontSize: 32,
    color: Colors.text.primary,
    textAlign: 'center',
    marginBottom: Spacing.sm,
  },
  feedbackSubtitle: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.large,
    color: Colors.text.secondary,
    textAlign: 'center',
    marginBottom: Spacing.xl,
  },
  feedbackActions: {
    width: '100%',
    gap: Spacing.md,
  },
  // Inline explanation text + YouTube video (feedback overlay) — mirrors
  // onboarding Screen5. The video is rendered exactly like the course lesson
  // page: a WebView embed with an "Open in YouTube App" fallback on error.
  feedbackExplanation: {
    width: '100%',
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    color: Colors.text.secondary,
    textAlign: 'center',
    lineHeight: Typography.body.fontSize.regular * 1.5,
    marginBottom: Spacing.md,
  },
  feedbackVideoWrap: {
    width: '100%',
    height: 200,
    borderRadius: BorderRadius.lg,
    overflow: 'hidden',
    backgroundColor: Colors.background.dark,
    marginBottom: Spacing.md,
  },
  feedbackWebView: {
    width: '100%',
    height: 200,
  },
  feedbackVideoError: {
    flex: 1,
    backgroundColor: Colors.background.dark,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.md,
  },
  feedbackVideoErrorText: {
    color: Colors.text.secondary,
    fontSize: 14,
    textAlign: 'center',
    marginBottom: Spacing.md,
  },
  feedbackVideoFallback: {
    backgroundColor: Colors.primary,
    borderRadius: BorderRadius.md,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.xl,
    marginBottom: Spacing.sm,
  },
  feedbackVideoFallbackText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  feedbackVideoRetry: {
    backgroundColor: Colors.ui.divider,
    borderRadius: BorderRadius.md,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
  },
  feedbackVideoRetryText: {
    color: Colors.text.primary,
    fontSize: 14,
    fontWeight: '600',
  },
  nextButton: {
    backgroundColor: Colors.primary,
    borderRadius: BorderRadius.pill,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.xl,
    alignItems: 'center',
    ...Shadows.medium,
  },
  nextButtonText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.large,
    fontWeight: '700',
    color: Colors.background.secondary,
  },
  confetti: {
    position: 'absolute',
    top: '20%',
    left: '50%',
    transform: [{ translateX: -40 }],
  },
  confettiEmoji: {
    fontSize: 80,
  },
  skipButton: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    alignItems: 'center',
    backgroundColor: Colors.background.secondary,
    borderTopWidth: 1,
    borderTopColor: Colors.ui.border,
    paddingVertical: Spacing.md,
  },
  skipButtonText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    fontWeight: '600',
    color: Colors.text.secondary,
  },
  soundControlButton: {
    width: 44,
    height: 44,
    borderRadius: BorderRadius.pill,
    backgroundColor: Colors.background.primary,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Colors.ui.border,
  },
  soundModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  soundModalContent: {
    backgroundColor: Colors.background.primary,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '80%',
    overflow: 'hidden',
  },
});
