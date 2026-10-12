/**
 * Comprehensive Course Quiz Screen
 *
 * A dedicated screen for comprehensive final quizzes featuring:
 * - Final Course Quiz branding and presentation
 * - All topics covered display
 * - 25 questions (5 topics × 5 questions)
 * - Overall course progress before quiz
 * - Detailed results breakdown by topic
 * - Celebration animations on completion
 * - Course completion certificate link
 * - Animated progress indicators and transitions
 */

import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Dimensions,
  ActivityIndicator,
  Animated,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import * as Progress from 'react-native-progress';
import { Colors, Typography, Spacing, BorderRadius, Shadows } from '@/styles/theme';
import { quizApi } from '@/lib/api/client';
import { describeGenerationError, DescribedGenerationError } from '@/lib/api/aiApi';
import { progressTracking, TopicProgress, CourseProgress } from '@/services/progressTracking';
import AppButton from '@/components/AppButton';
import ExplanationVideo from '@/components/quiz/ExplanationVideo';
import { QuizShareButton } from '@/components/QuizShareButton';
import { QuizShareData } from '@/types/quizSharing';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

// Types
interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctAnswer: number;
  explanation: string;
  /** YouTube video id — played under the question on a wrong answer. */
  explanationVideo?: string;
  topicId: string;
  topicName: string;
}

interface TopicQuizResult {
  topicId: string;
  topicName: string;
  totalQuestions: number;
  correctAnswers: number;
  score: number;
  questions: QuizQuestion[];
  userAnswers: { questionId: string; selectedAnswer: number; isCorrect: boolean }[];
}

interface ComprehensiveQuizData {
  courseId: string;
  courseName: string;
  topics: {
    id: string;
    name: string;
    order: number;
  }[];
  questions: QuizQuestion[];
  passingScore: number;
}

// Animation values
const CELEBRATION_DURATION = 3000;
const CONFETTI_COUNT = 50;

export default function ComprehensiveQuizScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { courseId } = useLocalSearchParams();

  // State
  const [quizData, setQuizData] = useState<ComprehensiveQuizData | null>(null);
  const [courseProgress, setCourseProgress] = useState<CourseProgress | null>(null);
  const [topics, setTopics] = useState<TopicProgress[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // BUG-018: the final quiz used to fail with one opaque message and only a
  // "Go Back" button — no retry, even when the backend's typed 502 said the
  // failure was retryable ("AI service busy"). Classify the failure and
  // offer the retry affordance it asks for.
  const [describedError, setDescribedError] = useState<DescribedGenerationError | null>(null);
  const [retryCountdown, setRetryCountdown] = useState<number | null>(null);
  const isLoadingRef = useRef(false); // single-flight guard for reload/retry

  // 429 Retry-After countdown for the Try Again button.
  useEffect(() => {
    if (retryCountdown === null) return;
    if (retryCountdown <= 0) {
      setRetryCountdown(null);
      return;
    }
    const timer = setTimeout(() => setRetryCountdown((s) => (s === null ? null : s - 1)), 1000);
    return () => clearTimeout(timer);
  }, [retryCountdown]);
  const [currentStep, setCurrentStep] = useState<'intro' | 'quiz' | 'results'>('intro');
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState<number | null>(null);
  const [showExplanation, setShowExplanation] = useState(false);
  const [userAnswers, setUserAnswers] = useState<
    { questionId: string; selectedAnswer: number; isCorrect: boolean }[]
  >([]);
  const [showCelebration, setShowCelebration] = useState(false);
  const [topicResults, setTopicResults] = useState<TopicQuizResult[]>([]);

  // Animation values
  const fadeAnim = React.useRef(new Animated.Value(0)).current;
  const scaleAnim = React.useRef(new Animated.Value(0.8)).current;
  const progressAnim = React.useRef(new Animated.Value(0)).current;
  const celebrationAnim = React.useRef(new Animated.Value(0)).current;

  // Load quiz data — shared by the mount effect and the manual retry, with
  // a synchronous single-flight guard (a double-tapped Try Again must not
  // run two generateTopicQuiz chains — double API fire, double rate-limit
  // burn). The `loading` state alone lags one render and cannot do this.
  const loadQuizData = async () => {
    if (!courseId) {
      setError('Course ID not provided');
      setDescribedError({
        kind: 'permanent',
        message: 'Course ID not provided',
        retryable: false,
        retryAfterSeconds: null,
      });
      setLoading(false);
      return;
    }
    if (isLoadingRef.current) return;
    isLoadingRef.current = true;

    try {
      setLoading(true);
      setError(null);
      setDescribedError(null);
      setRetryCountdown(null);

      // Fetch course data and topics
      const [courseResponse, progressData, topicsData] = await Promise.all([
        quizApi.getCourse(courseId as string),
        progressTracking.getOverallProgress(courseId as string),
        progressTracking.getCourseTopics(courseId as string),
      ]);

      if (!courseResponse.success || !courseResponse.course) {
        setError('Course not found');
        setDescribedError({
          kind: 'permanent',
          message: 'Course not found',
          retryable: false,
          retryAfterSeconds: null,
        });
        setLoading(false);
        return;
      }

      const course = courseResponse.course;

      // Generate REAL comprehensive questions from the course's actual
      // lesson content (previously this fabricated placeholder questions
      // with random correct answers).
      const questions = await generateComprehensiveQuestions(
        courseId as string,
        course.title || 'Course',
        topicsData,
        course.content
      );

      setQuizData({
        courseId: courseId as string,
        courseName: course.title || 'Course',
        topics: topicsData.map((t) => ({ id: t.id, name: t.title, order: t.order })),
        questions,
        passingScore: 70,
      });

      setCourseProgress(progressData);
      setTopics(topicsData);

      // Animate intro
      animateIntro();
    } catch (err: any) {
      console.error('Error loading quiz data:', err);
      // BUG-018: map onto the typed backend contract. A1's total-failure
      // 502 is `{error, retryable: true, message: "The AI service is busy
      // right now. Please try again in a few seconds.", detail}` — the old
      // code surfaced only `err.message` (or a generic fallback) with no
      // retry path at all.
      const described = describeGenerationError(err);
      setDescribedError(described);
      setRetryCountdown(described.retryAfterSeconds ?? null);
      setError(described.message || err.message || 'Failed to load quiz');
    } finally {
      isLoadingRef.current = false;
      setLoading(false);
    }
  };

  /** Manual retry — same single-flight guard as the loader, so a rapid
   *  double-tap runs exactly one reload (one API fire), never two. */
  const handleRetryLoad = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    loadQuizData();
  };

  useEffect(() => {
    loadQuizData();
  }, [courseId]);

  // Generate comprehensive quiz questions from REAL course content via the
  // backend. The course content JSON carries every lesson's theory; we build
  // a combined corpus (per-lesson excerpt) so the AI generates questions that
  // span the whole course. Falls back to per-topic generation if the combined
  // call fails — never to placeholder questions.
  const generateComprehensiveQuestions = async (
    courseId: string,
    courseName: string,
    topicsData: TopicProgress[],
    courseContentJson?: string
  ): Promise<QuizQuestion[]> => {
    // Collect each lesson's theory from the course content (both shapes:
    // {sections:[...]} legacy and {<mainTopic>:[...]} adaptive).
    const excerpts: string[] = [];
    let maxOrder = 0;
    try {
      if (courseContentJson) {
        const parsed = JSON.parse(courseContentJson);
        const moduleLists: any[][] = Array.isArray(parsed?.sections)
          ? parsed.sections
          : Object.values(parsed).filter((v: any) => Array.isArray(v) && v?.[0]?.subtopics);
        for (const modules of moduleLists) {
          for (const module of modules || []) {
            for (const sub of module?.subtopics || []) {
              if (sub?.title && sub?.theory) {
                excerpts.push(`### ${sub.title}\n${String(sub.theory).slice(0, 900)}`);
                maxOrder++;
              }
            }
          }
        }
      }
    } catch {
      // unparseable content — fall through to topic titles only
    }

    // Fallback corpus: lesson titles when no theory was recoverable
    if (excerpts.length === 0) {
      for (const t of topicsData.slice(0, 10)) {
        excerpts.push(`### ${t.title}`);
      }
    }

    const combinedTheory = `You are generating a comprehensive final exam for the course "${courseName}". ` +
      `The course covered these lessons:\n\n${excerpts.join('\n\n')}\n\n` +
      `Create questions that span the whole course, testing the most important concepts from across the lessons.`;

    const questions: QuizQuestion[] = [];
    // Preserve the underlying typed failure (429 + Retry-After, retryable
    // 502) so the caller's describeGenerationError mapping sees the REAL
    // server contract — the old final throw created a fresh generic Error
    // that erased it (BUG-018).
    let lastGenerationError: any = null;

    // Primary: one comprehensive generation over the whole corpus
    try {
      const response = await quizApi.generateTopicQuiz('comprehensive-final', combinedTheory);
      const raw = (response as any)?.questions || [];
      for (let i = 0; i < raw.length; i++) {
        const q = raw[i];
        // Normalize correctAnswer (letter/text/number) to a numeric index,
        // same as the /quiz screen's load path.
        const opts: string[] = Array.isArray(q.options) ? q.options : [];
        let correctIndex = 0;
        const ca = q.correctAnswer;
        if (typeof ca === 'number') correctIndex = ca;
        else if (typeof ca === 'string') {
          const textIdx = opts.indexOf(ca);
          if (textIdx >= 0) correctIndex = textIdx;
          else {
            const letterIdx = 'ABCDEFGH'.indexOf(ca.trim().toUpperCase());
            if (letterIdx >= 0 && letterIdx < opts.length) correctIndex = letterIdx;
          }
        }
        const owner = topicsData[i % Math.max(topicsData.length, 1)];
        questions.push({
          id: q.id ?? `final-q${i + 1}`,
          question: q.question,
          options: opts,
          correctAnswer: correctIndex,
          explanation: q.explanation || '',
          topicId: owner?.id,
          topicName: owner?.title,
        });
      }
    } catch (err) {
      console.error('[ComprehensiveQuiz] combined generation failed, trying per-topic:', err);
      lastGenerationError = err;
    }

    // Fallback: generate per-topic (still REAL content — topic titles + any
    // theory we recovered), 2 questions per topic, capped.
    if (questions.length === 0) {
      for (const topic of topicsData.slice(0, 4)) {
        try {
          const per = await quizApi.generateTopicQuiz(
            topic.id,
            `### ${topic.title}\n${excerpts.find((e) => e.includes(topic.title))?.split('\n').slice(1).join('\n') || `Review the key concepts of ${topic.title}.`}`
          );
          const raw = (per as any)?.questions || [];
          for (let i = 0; i < Math.min(2, raw.length); i++) {
            const q = raw[i];
            const opts: string[] = Array.isArray(q.options) ? q.options : [];
            let correctIndex = 0;
            const ca = q.correctAnswer;
            if (typeof ca === 'number') correctIndex = ca;
            else if (typeof ca === 'string') {
              const t2 = opts.indexOf(ca);
              const l2 = 'ABCDEFGH'.indexOf(ca.trim().toUpperCase());
              correctIndex = t2 >= 0 ? t2 : l2 >= 0 && l2 < opts.length ? l2 : 0;
            }
            questions.push({
              id: q.id ?? `${topic.id}-q${i}`,
              question: q.question,
              options: opts,
              correctAnswer: correctIndex,
              explanation: q.explanation || '',
              topicId: topic.id,
              topicName: topic.title,
            });
          }
        } catch (err) {
          // skip this topic, but keep the typed failure for the final throw
          lastGenerationError = lastGenerationError || err;
        }
      }
    }

    if (questions.length === 0) {
      // Rethrow the server's typed error when we have one (rate limit /
      // retryable 502); only fall back to the generic message when there is
      // no server error to describe.
      throw lastGenerationError ?? new Error('Could not generate final quiz questions. Please check your connection and try again.');
    }

    return questions;
  };

  // Animation functions
  const animateIntro = () => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 600,
        useNativeDriver: true,
      }),
      Animated.spring(scaleAnim, {
        toValue: 1,
        friction: 8,
        tension: 40,
        useNativeDriver: true,
      }),
    ]).start();
  };

  const animateProgress = (toValue: number) => {
    Animated.timing(progressAnim, {
      toValue,
      duration: 800,
      useNativeDriver: false,
    }).start();
  };

  const animateCelebration = () => {
    setShowCelebration(true);
    Animated.loop(
      Animated.timing(celebrationAnim, {
        toValue: 1,
        duration: 1500,
        useNativeDriver: true,
      })
    ).start();

    setTimeout(() => {
      setShowCelebration(false);
      celebrationAnim.stopAnimation();
      celebrationAnim.setValue(0);
    }, CELEBRATION_DURATION);
  };

  // Quiz flow handlers
  const handleStartQuiz = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setCurrentStep('quiz');
    setCurrentQuestionIndex(0);
    animateProgress(0);
  };

  const handleSelectAnswer = (answerIndex: number) => {
    if (showExplanation) return;

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setSelectedAnswer(answerIndex);
  };

  const handleSubmitAnswer = () => {
    if (selectedAnswer === null || !quizData) return;

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    const currentQuestion = quizData.questions[currentQuestionIndex];
    const isCorrect = selectedAnswer === currentQuestion.correctAnswer;

    if (isCorrect) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } else {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    }

    const answer = {
      questionId: currentQuestion.id,
      selectedAnswer,
      isCorrect,
    };

    setUserAnswers([...userAnswers, answer]);
    setShowExplanation(true);

    // Update progress
    const newProgress = ((userAnswers.length + 1) / quizData.questions.length) * 100;
    animateProgress(newProgress / 100);
  };

  const handleNextQuestion = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    if (currentQuestionIndex < (quizData?.questions.length || 0) - 1) {
      setCurrentQuestionIndex(currentQuestionIndex + 1);
      setSelectedAnswer(null);
      setShowExplanation(false);
    } else {
      handleQuizComplete();
    }
  };

  const handleQuizComplete = async () => {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);

    // Calculate topic-wise results
    const resultsByTopic = calculateTopicResults();

    // Check if passed
    const correctAnswers = userAnswers.filter((a) => a.isCorrect).length;
    const score = Math.round((correctAnswers / (quizData?.questions.length || 1)) * 100);
    const passed = score >= (quizData?.passingScore || 70);

    // Mark final quiz as completed in progress tracking
    if (courseId) {
      await progressTracking.markFinalQuizCompleted(courseId as string, score, passed);
    }

    if (passed) {
      animateCelebration();
    }

    setTopicResults(resultsByTopic);
    setCurrentStep('results');
  };

  const calculateTopicResults = (): TopicQuizResult[] => {
    if (!quizData) return [];

    const topicMap = new Map<string, TopicQuizResult>();

    // Initialize topics
    quizData.topics.forEach((topic) => {
      topicMap.set(topic.id, {
        topicId: topic.id,
        topicName: topic.name,
        totalQuestions: 0,
        correctAnswers: 0,
        score: 0,
        questions: [],
        userAnswers: [],
      });
    });

    // Process answers
    quizData.questions.forEach((question) => {
      const answer = userAnswers.find((a) => a.questionId === question.id);
      if (!answer) return;

      const topicResult = topicMap.get(question.topicId);
      if (!topicResult) return;

      topicResult.totalQuestions++;
      topicResult.questions.push(question);
      topicResult.userAnswers.push(answer);

      if (answer.isCorrect) {
        topicResult.correctAnswers++;
      }
    });

    // Calculate scores
    const results = Array.from(topicMap.values()).map((result) => ({
      ...result,
      score: result.totalQuestions > 0 ? Math.round((result.correctAnswers / result.totalQuestions) * 100) : 0,
    }));

    return results.sort((a, b) => b.score - a.score);
  };

  const handleRetryQuiz = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setCurrentQuestionIndex(0);
    setSelectedAnswer(null);
    setShowExplanation(false);
    setUserAnswers([]);
    setCurrentStep('intro');
    setTopicResults([]);
    animateIntro();
  };

  const handleViewCertificate = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (quizData) {
      router.push(`/course/certificate/${quizData.courseId}`);
    }
  };

  const handleBackToCourse = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    if (quizData) {
      router.push(`/course/detail/${quizData.courseId}`);
    }
  };

  // Calculate current results
  const correctAnswers = userAnswers.filter((a) => a.isCorrect).length;
  const score = Math.round((correctAnswers / (quizData?.questions.length || 1)) * 100);
  const passed = score >= (quizData?.passingScore || 70);

  const currentQuestion = quizData?.questions[currentQuestionIndex];
  const currentAnswer = userAnswers.find((a) => a.questionId === currentQuestion?.id);

  // Share functionality
  const getShareData = (): QuizShareData | null => {
    if (!quizData || currentStep !== 'results') return null;

    const totalTime = userAnswers.length * 60; // Estimate time if not tracked

    return {
      quizTitle: `${quizData.courseName} - Final Quiz`,
      score: correctAnswers,
      totalQuestions: quizData.questions.length,
      percentage: score,
      timeTaken: totalTime,
      completedAt: new Date().toISOString(),
      accuracy: score,
      topics: quizData.topics.map(t => t.name),
      analysis: {
        strengths: topicResults
          .filter(t => t.score >= 70)
          .map(t => `${t.topicName} (${t.score}%)`),
        improvements: topicResults
          .filter(t => t.score < 70)
          .map(t => `${t.topicName} (${t.score}%)`),
        suggestions: passed
          ? ['Excellent performance! Course completed successfully.']
          : ['Review topics that need improvement and try again.']
      },
      resultUrl: `https://learnrithm.com/course/${quizData.courseId}/results`,
      appUrl: 'https://learnrithm.com'
    };
  };

  const handleShare = async (platform: string) => {
    try {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      console.log(`[ComprehensiveQuiz] Sharing result on ${platform}`);
    } catch (error) {
      console.error('Error in share callback:', error);
    }
  };

  const handleShareComplete = (result: { success: boolean; platform: string }) => {
    if (result.success) {
      console.log(`[ComprehensiveQuiz] Successfully shared on ${result.platform}`);
    }
  };

  const handleShareError = (error: Error) => {
    console.error('[ComprehensiveQuiz] Share error:', error);
  };

  // Render functions
  const renderIntro = () => (
    <Animated.View style={[styles.introContainer, { opacity: fadeAnim, transform: [{ scale: scaleAnim }] }]}>
      {/* Header Badge */}
      <View style={styles.finalQuizBadge}>
        <Ionicons name="trophy" size={24} color={Colors.warning} />
        <Text style={styles.finalQuizText}>Final Course Quiz</Text>
      </View>

      {/* Course Name */}
      <Text style={styles.courseName}>{quizData?.courseName}</Text>

      {/* Topics Overview */}
      <View style={styles.topicsOverview}>
        <Text style={styles.topicsTitle}>Topics Covered</Text>
        <View style={styles.topicsList}>
          {quizData?.topics.map((topic, index) => (
            <View key={topic.id} style={styles.topicItem}>
              <View style={styles.topicNumber}>
                <Text style={styles.topicNumberText}>{index + 1}</Text>
              </View>
              <Text style={styles.topicName}>{topic.name}</Text>
              <View style={styles.topicQuestionsBadge}>
                <Text style={styles.topicQuestionsText}>5 Qs</Text>
              </View>
            </View>
          ))}
        </View>
      </View>

      {/* Quiz Stats */}
      <View style={styles.quizStats}>
        <View style={styles.statCard}>
          <Ionicons name="list" size={32} color={Colors.primary} />
          <Text style={styles.statValue}>{quizData?.questions.length}</Text>
          <Text style={styles.statLabel}>Total Questions</Text>
        </View>
        <View style={styles.statCard}>
          <Ionicons name="time" size={32} color={Colors.secondary} />
          <Text style={styles.statValue}>25:00</Text>
          <Text style={styles.statLabel}>Suggested Time</Text>
        </View>
        <View style={styles.statCard}>
          <Ionicons name="checkmark-circle" size={32} color={Colors.warning} />
          <Text style={styles.statValue}>{quizData?.passingScore}%</Text>
          <Text style={styles.statLabel}>Passing Score</Text>
        </View>
      </View>

      {/* Course Progress */}
      {courseProgress && (
        <View style={styles.courseProgressCard}>
          <Text style={styles.courseProgressTitle}>Your Course Progress</Text>
          <View style={styles.progressBarContainer}>
            <Progress.Bar
              progress={courseProgress.overallProgress / 100}
              width={null}
              height={12}
              color={Colors.secondary}
              unfilledColor={Colors.ui.divider}
              borderWidth={0}
              borderRadius={6}
            />
            <Text style={styles.progressText}>{courseProgress.overallProgress}% Complete</Text>
          </View>
          <View style={styles.progressStats}>
            <View style={styles.progressStat}>
              <Text style={styles.progressStatNumber}>{courseProgress.completedTopics}</Text>
              <Text style={styles.progressStatLabel}>Topics Done</Text>
            </View>
            <View style={styles.progressStatDivider} />
            <View style={styles.progressStat}>
              <Text style={styles.progressStatNumber}>{courseProgress.completedQuizzes}</Text>
              <Text style={styles.progressStatLabel}>Quizzes Passed</Text>
            </View>
            <View style={styles.progressStatDivider} />
            <View style={styles.progressStat}>
              <Text style={styles.progressStatNumber}>{courseProgress.totalTopics}</Text>
              <Text style={styles.progressStatLabel}>Total Topics</Text>
            </View>
          </View>
        </View>
      )}

      {/* Start Button */}
      <AppButton
        title="Start Final Quiz"
        onPress={handleStartQuiz}
        style={styles.startButton}
      />

      <TouchableOpacity
        style={styles.backButton}
        onPress={handleBackToCourse}
        activeOpacity={0.7}
      >
        <Ionicons name="chevron-back" size={20} color={Colors.text.secondary} />
        <Text style={styles.backButtonText}>Back to Course</Text>
      </TouchableOpacity>
    </Animated.View>
  );

  const renderOption = (option: string, index: number) => {
    const isSelected = selectedAnswer === index;
    const showResult = showExplanation;
    const isCorrectOption = index === currentQuestion?.correctAnswer;
    const isWrongSelection = isSelected && !isCorrectOption && showResult;

    return (
      <TouchableOpacity
        key={index}
        style={[
          styles.option,
          isSelected && !showResult && styles.optionSelected,
          showResult && isCorrectOption && styles.optionCorrect,
          showResult && isWrongSelection && styles.optionWrong,
        ]}
        onPress={() => handleSelectAnswer(index)}
        activeOpacity={0.7}
        disabled={showExplanation}
      >
        <View
          style={[
            styles.optionDot,
            isSelected && !showResult && styles.optionDotSelected,
            showResult && isCorrectOption && styles.optionDotCorrect,
            showResult && isWrongSelection && styles.optionDotWrong,
          ]}
        >
          {showResult && isCorrectOption && <Ionicons name="checkmark" size={16} color="#FFFFFF" />}
          {showResult && isWrongSelection && <Ionicons name="close" size={16} color="#FFFFFF" />}
          {!showResult && isSelected && <View style={styles.selectedDot} />}
        </View>
        <Text
          style={[
            styles.optionText,
            isSelected && !showResult && styles.optionTextSelected,
            showResult && isCorrectOption && styles.optionTextCorrect,
            showResult && isWrongSelection && styles.optionTextWrong,
          ]}
        >
          {option}
        </Text>
      </TouchableOpacity>
    );
  };

  const renderQuiz = () => (
    <View style={styles.quizContainer}>
      {/* Header */}
      <View style={styles.quizHeader}>
        <TouchableOpacity
          style={styles.headerBackButton}
          onPress={() => setCurrentStep('intro')}
          activeOpacity={0.7}
        >
          <Ionicons name="chevron-back" size={24} color={Colors.primary} />
        </TouchableOpacity>
        <View style={styles.progressContainer}>
          <Animated.View style={styles.animatedProgressBar}>
            <Progress.Bar
              progress={progressAnim as unknown as number}
              width={SCREEN_WIDTH - 120}
              height={6}
              color={Colors.primary}
              unfilledColor={Colors.ui.divider}
              borderWidth={0}
              borderRadius={3}
            />
          </Animated.View>
          <Text style={styles.progressText}>
            {currentQuestionIndex + 1}/{quizData?.questions.length}
          </Text>
        </View>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView style={styles.quizScrollView} showsVerticalScrollIndicator={false}>
        {currentQuestion && (
          <View style={styles.questionCard}>
            {/* Topic Badge */}
            <View style={styles.topicBadge}>
              <Text style={styles.topicBadgeText}>{currentQuestion.topicName}</Text>
            </View>

            {/* Question */}
            <Text style={styles.questionNumber}>Question {currentQuestionIndex + 1}</Text>
            <Text style={styles.questionText}>{currentQuestion.question}</Text>

            {/* Options */}
            <View style={styles.optionsContainer}>{currentQuestion.options.map((option, index) => renderOption(option, index))}</View>

            {/* Explanation */}
            {showExplanation && (
              <View style={styles.explanationContainer}>
                <View
                  style={[styles.answerStatus, { backgroundColor: currentAnswer?.isCorrect ? '#D1FAE5' : '#FEE2E2' }]}
                >
                  <Ionicons
                    name={currentAnswer?.isCorrect ? 'checkmark-circle' : 'close-circle'}
                    size={24}
                    color={currentAnswer?.isCorrect ? Colors.secondary : Colors.warning}
                  />
                  <Text style={[styles.answerStatusText, { color: currentAnswer?.isCorrect ? Colors.secondary : Colors.warning }]}>
                    {currentAnswer?.isCorrect ? 'Correct!' : 'Incorrect'}
                  </Text>
                </View>

                {!currentAnswer?.isCorrect && (
                  <View style={styles.correctAnswerContainer}>
                    <Text style={styles.correctAnswerLabel}>Correct Answer:</Text>
                    <View style={styles.correctAnswerBox}>
                      <Text style={styles.correctAnswerText}>
                        {currentQuestion.options[currentQuestion.correctAnswer]}
                      </Text>
                    </View>
                  </View>
                )}

                {currentQuestion.explanation && (
                  <View style={styles.explanationSection}>
                    <Text style={styles.explanationLabel}>Explanation:</Text>
                    <Text style={styles.explanationText}>{currentQuestion.explanation}</Text>
                  </View>
                )}

                {/* Video explanation — wrong answers only, when the backend
                    attached a YouTube video to this question. */}
                {!currentAnswer?.isCorrect && currentQuestion.explanationVideo && (
                  <View style={styles.videoExplanationSection}>
                    <Text style={styles.videoExplanationLabel}>
                      <Ionicons name="play-circle" size={20} color={Colors.primary} />
                      Video Explanation
                    </Text>
                    <ExplanationVideo videoId={currentQuestion.explanationVideo} />
                    <Text style={styles.videoExplanationSubtext}>
                      Watch this short video to understand why this is the correct answer.
                    </Text>
                  </View>
                )}
              </View>
            )}
          </View>
        )}
      </ScrollView>

      {/* Bottom Action */}
      <View style={[styles.bottomBar, { paddingBottom: insets.bottom }]}>
        {!showExplanation ? (
          <AppButton
            title="Submit Answer"
            onPress={handleSubmitAnswer}
            disabled={!selectedAnswer}
            style={styles.submitButton}
          />
        ) : (
          <AppButton
            title={currentQuestionIndex < (quizData?.questions.length || 0) - 1 ? 'Next Question' : 'See Results'}
            onPress={handleNextQuestion}
            style={styles.nextButton}
          />
        )}
      </View>
    </View>
  );

  const renderResults = () => (
    <View style={styles.resultsContainer}>
      {/* Header */}
      <View style={styles.resultsHeader}>
        <TouchableOpacity
          style={styles.headerBackButton}
          onPress={handleBackToCourse}
          activeOpacity={0.7}
        >
          <Ionicons name="chevron-back" size={24} color={Colors.primary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Quiz Results</Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView style={styles.resultsScrollView} showsVerticalScrollIndicator={false}>
        {/* Score Card */}
        <Animated.View style={[styles.scoreCard, { backgroundColor: passed ? Colors.primaryLight : '#FEE2E2' }]}>
          {showCelebration && passed && (
            <Animated.View
              style={[
                styles.celebrationOverlay,
                {
                  opacity: celebrationAnim.interpolate({
                    inputRange: [0, 0.5, 1],
                    outputRange: [0, 1, 0],
                  }),
                },
              ]}
            >
              <Ionicons name="trophy" size={80} color={Colors.warning} />
            </Animated.View>
          )}

          <View style={[styles.scoreIcon, { backgroundColor: passed ? Colors.primary : Colors.warning }]}>
            <Ionicons name={passed ? 'trophy' : 'close'} size={48} color="#FFFFFF" />
          </View>
          <Text style={styles.scoreNumber}>{score}%</Text>
          <Text style={[styles.scoreLabel, { color: passed ? Colors.primary : Colors.warning }]}>{passed ? 'Passed!' : 'Not Passed'}</Text>
          <Text style={styles.scoreSubtext}>
            {correctAnswers}/{quizData?.questions.length} correct • {quizData?.passingScore}% required to pass
          </Text>

          {passed && (
            <AppButton
              title="View Certificate"
              onPress={handleViewCertificate}
              style={styles.certificateButton}
            />
          )}
        </Animated.View>

        {/* Topic Breakdown */}
        <Text style={styles.sectionTitle}>Performance by Topic</Text>

        {topicResults.map((result) => (
          <View key={result.topicId} style={styles.topicResultCard}>
            <View style={styles.topicResultHeader}>
              <Text style={styles.topicResultName}>{result.topicName}</Text>
              <View style={[styles.topicResultBadge, { backgroundColor: getScoreColor(result.score).bg }]}>
                <Text style={[styles.topicResultScore, { color: getScoreColor(result.score).text }]}>
                  {result.score}%
                </Text>
              </View>
            </View>

            <View style={styles.topicProgressBarContainer}>
              <Progress.Bar
                progress={result.score / 100}
                width={null}
                height={8}
                color={getScoreColor(result.score).bar}
                unfilledColor={Colors.ui.divider}
                borderWidth={0}
                borderRadius={4}
              />
            </View>

            <View style={styles.topicResultStats}>
              <View style={styles.topicStat}>
                <Ionicons name="checkmark-circle" size={16} color={Colors.secondary} />
                <Text style={styles.topicStatText}>{result.correctAnswers} Correct</Text>
              </View>
              <View style={styles.topicStat}>
                <Ionicons name="close-circle" size={16} color={Colors.warning} />
                <Text style={styles.topicStatText}>
                  {result.totalQuestions - result.correctAnswers} Incorrect
                </Text>
              </View>
            </View>
          </View>
        ))}

        {/* Review Answers */}
        <Text style={styles.sectionTitle}>Answer Review</Text>

        {quizData?.questions.map((question, index) => {
          const answer = userAnswers.find((a) => a.questionId === question.id);
          if (!answer) return null;

          return (
            <View key={question.id} style={styles.reviewCard}>
              <View style={styles.reviewHeader}>
                <View style={[styles.reviewBadge, { backgroundColor: answer.isCorrect ? '#D1FAE5' : '#FEE2E2' }]}>
                  <Text style={[styles.reviewBadgeText, { color: answer.isCorrect ? Colors.secondary : Colors.warning }]}>
                    {answer.isCorrect ? 'Correct' : 'Incorrect'}
                  </Text>
                </View>
                <Text style={styles.reviewQuestionNumber}>Q{index + 1}</Text>
                <Text style={styles.reviewTopicName}>{question.topicName}</Text>
              </View>

              <Text style={styles.reviewQuestion}>{question.question}</Text>

              <View style={styles.reviewAnswerSection}>
                <Text style={styles.reviewAnswerLabel}>Your Answer:</Text>
                <Text style={[styles.reviewAnswer, !answer.isCorrect && styles.reviewAnswerWrong]}>
                  {question.options[answer.selectedAnswer]}
                </Text>
                {!answer.isCorrect && (
                  <>
                    <Text style={styles.reviewAnswerLabel}>Correct Answer:</Text>
                    <Text style={styles.correctAnswer}>{question.options[question.correctAnswer]}</Text>
                  </>
                )}
              </View>

              {question.explanation && (
                <View style={styles.explanationSection}>
                  <Text style={styles.explanationLabel}>Explanation:</Text>
                  <Text style={styles.explanationText}>{question.explanation}</Text>
                </View>
              )}
            </View>
          );
        })}
      </ScrollView>

      {/* Bottom Actions */}
      <View style={[styles.bottomBar, { paddingBottom: insets.bottom }]}>
        <AppButton
          title="Retry Quiz"
          variant="secondary"
          onPress={handleRetryQuiz}
        />
        <AppButton
          title="Back to Course"
          onPress={handleBackToCourse}
          style={styles.continueButton}
        />
      </View>
    </View>
  );

  const getScoreColor = (score: number) => {
    if (score >= 80) return { bg: '#D1FAE5', text: Colors.secondary, bar: '#22C55E' };
    if (score >= 60) return { bg: '#FEF3C7', text: Colors.warning, bar: '#F59E0B' };
    return { bg: '#FEE2E2', text: Colors.warning, bar: '#EF4444' };
  };

  if (loading) {
    return (
      <View style={[styles.screen, { paddingTop: insets.top }]}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={Colors.primary} />
          <Text style={styles.loadingText}>Loading comprehensive quiz...</Text>
        </View>
      </View>
    );
  }

  if (error || !quizData) {
    // BUG-018: typed error surface. Retryable failures (A1's 502 "AI is
    // busy", 429 with Retry-After, network blips) get an explicit Try Again
    // affordance — with the server's countdown for rate limits — instead of
    // stranding the user on a dead end with only "Go Back".
    const retryable = describedError?.retryable ?? false;
    const rateLimitedWaiting =
      describedError?.kind === 'rate_limited' && retryCountdown !== null && retryCountdown > 0;
    return (
      <View style={[styles.screen, { paddingTop: insets.top }]}>
        <View style={styles.errorContainer}>
          <Ionicons name="alert-circle" size={60} color={Colors.error} />
          <Text style={styles.errorTitle}>Error</Text>
          <Text style={styles.errorMessage}>{error || 'Failed to load quiz'}</Text>
          {retryable && (
            <AppButton
              title={rateLimitedWaiting ? `Wait ${retryCountdown}s` : 'Try Again'}
              onPress={handleRetryLoad}
              loading={loading}
              disabled={loading || rateLimitedWaiting}
              style={styles.errorButton}
              accessibilityLabel="Try generating the quiz again"
            />
          )}
          <AppButton
            title="Go Back"
            onPress={handleBackToCourse}
            style={styles.errorButton}
          />
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      {currentStep === 'intro' && renderIntro()}
      {currentStep === 'quiz' && renderQuiz()}
      {currentStep === 'results' && renderResults()}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.background.primary,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.xl,
  },
  loadingText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    color: Colors.text.secondary,
    marginTop: Spacing.md,
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.xl,
  },
  errorTitle: {
    ...Typography.display,
    fontSize: Typography.display.fontSize.title,
    color: Colors.text.primary,
    marginTop: Spacing.md,
  },
  errorMessage: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    color: Colors.text.secondary,
    textAlign: 'center',
    marginTop: Spacing.sm,
    marginBottom: Spacing.xl,
  },
  errorButton: {
    paddingHorizontal: Spacing.xl,
  },
  // Intro styles
  introContainer: {
    flex: 1,
    padding: Spacing.lg,
  },
  finalQuizBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    backgroundColor: '#FEF3C7',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.pill,
    gap: Spacing.xs,
    marginBottom: Spacing.lg,
    ...Shadows.small,
  },
  finalQuizText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    fontWeight: '700',
    color: Colors.warning,
  },
  courseName: {
    ...Typography.display,
    fontSize: Typography.display.fontSize.hero,
    fontWeight: '700',
    color: Colors.text.primary,
    textAlign: 'center',
    marginBottom: Spacing.xl,
  },
  topicsOverview: {
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    marginBottom: Spacing.lg,
    ...Shadows.small,
  },
  topicsTitle: {
    ...Typography.display,
    fontSize: Typography.display.fontSize.subtitle,
    fontWeight: '600',
    color: Colors.text.primary,
    marginBottom: Spacing.md,
  },
  topicsList: {
    gap: Spacing.sm,
  },
  topicItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.background.primary,
    borderRadius: BorderRadius.md,
    padding: Spacing.sm,
  },
  topicNumber: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.sm,
  },
  topicNumberText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    fontWeight: '700',
    color: Colors.background.secondary,
  },
  topicName: {
    flex: 1,
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    color: Colors.text.primary,
  },
  topicQuestionsBadge: {
    backgroundColor: Colors.primaryLight,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.sm,
  },
  topicQuestionsText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    fontWeight: '600',
    color: Colors.primary,
  },
  quizStats: {
    flexDirection: 'row',
    gap: Spacing.md,
    marginBottom: Spacing.lg,
  },
  statCard: {
    flex: 1,
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    alignItems: 'center',
    ...Shadows.small,
  },
  statValue: {
    ...Typography.display,
    fontSize: Typography.display.fontSize.title,
    fontWeight: '700',
    color: Colors.text.primary,
    marginTop: Spacing.sm,
  },
  statLabel: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    color: Colors.text.secondary,
    marginTop: Spacing.xs,
    textAlign: 'center',
  },
  courseProgressCard: {
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    marginBottom: Spacing.lg,
    ...Shadows.small,
  },
  courseProgressTitle: {
    ...Typography.display,
    fontSize: Typography.display.fontSize.subtitle,
    fontWeight: '600',
    color: Colors.text.primary,
    marginBottom: Spacing.md,
  },
  progressBarContainer: {
    marginBottom: Spacing.md,
  },
  progressTextSmall: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    fontWeight: '600',
    color: Colors.secondary,
    marginTop: Spacing.xs,
  },
  progressStats: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  progressStat: {
    flex: 1,
    alignItems: 'center',
  },
  progressStatNumber: {
    ...Typography.display,
    fontSize: Typography.display.fontSize.title,
    fontWeight: '700',
    color: Colors.primary,
  },
  progressStatLabel: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    color: Colors.text.secondary,
    marginTop: Spacing.xs,
  },
  progressStatDivider: {
    width: 1,
    height: 30,
    backgroundColor: Colors.ui.divider,
    marginHorizontal: Spacing.md,
  },
  startButton: {
    marginBottom: Spacing.md,
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.md,
  },
  backButtonText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    color: Colors.text.secondary,
    marginLeft: Spacing.xs,
  },
  // Quiz styles
  quizContainer: {
    flex: 1,
  },
  quizHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.ui.border,
    backgroundColor: Colors.background.secondary,
  },
  headerBackButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: Spacing.sm,
  },
  animatedProgressBar: {
    flex: 1,
  },
  progressText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    fontWeight: '600',
    color: Colors.primary,
    marginLeft: Spacing.sm,
  },
  headerSpacer: {
    width: 40,
  },
  quizScrollView: {
    flex: 1,
  },
  questionCard: {
    padding: Spacing.lg,
  },
  topicBadge: {
    alignSelf: 'flex-start',
    backgroundColor: Colors.primaryLight,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.pill,
    marginBottom: Spacing.md,
  },
  topicBadgeText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    fontWeight: '600',
    color: Colors.primary,
  },
  questionNumber: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    fontWeight: '600',
    color: Colors.secondary,
    marginBottom: Spacing.sm,
  },
  questionText: {
    ...Typography.display,
    fontSize: Typography.display.fontSize.title,
    color: Colors.text.primary,
    lineHeight: Typography.display.fontSize.title * 1.2,
    marginBottom: Spacing.lg,
  },
  optionsContainer: {
    gap: Spacing.md,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.primaryLight,
    borderWidth: 2,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    borderColor: 'transparent',
  },
  optionSelected: {
    backgroundColor: Colors.primaryLight,
    borderColor: Colors.primary,
  },
  optionCorrect: {
    backgroundColor: '#D1FAE5',
    borderColor: Colors.secondary,
  },
  optionWrong: {
    backgroundColor: '#FEE2E2',
    borderColor: Colors.warning,
  },
  optionDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: Colors.ui.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.sm,
  },
  optionDotSelected: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  optionDotCorrect: {
    backgroundColor: Colors.secondary,
    borderColor: Colors.secondary,
  },
  optionDotWrong: {
    backgroundColor: Colors.warning,
    borderColor: Colors.warning,
  },
  selectedDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: Colors.background.secondary,
  },
  optionText: {
    flex: 1,
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    fontWeight: '500',
    color: Colors.text.primary,
  },
  optionTextSelected: {
    color: Colors.primary,
  },
  optionTextCorrect: {
    color: Colors.secondary,
  },
  optionTextWrong: {
    color: Colors.warning,
  },
  explanationContainer: {
    marginTop: Spacing.lg,
  },
  answerStatus: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.md,
    borderRadius: BorderRadius.lg,
    marginBottom: Spacing.md,
  },
  answerStatusText: {
    ...Typography.display,
    fontSize: Typography.display.fontSize.title,
    fontWeight: '600',
    marginLeft: Spacing.sm,
  },
  correctAnswerContainer: {
    marginBottom: Spacing.md,
  },
  correctAnswerLabel: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    fontWeight: '600',
    color: Colors.text.secondary,
    marginBottom: Spacing.xs,
  },
  correctAnswerBox: {
    backgroundColor: '#D1FAE5',
    padding: Spacing.md,
    borderRadius: BorderRadius.lg,
    borderWidth: 2,
    borderColor: Colors.secondary,
  },
  correctAnswerText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    fontWeight: '600',
    color: Colors.secondary,
  },
  videoExplanationSection: {
    marginTop: Spacing.md,
  },
  videoExplanationLabel: {
    ...Typography.display,
    fontSize: Typography.display.fontSize.title,
    fontWeight: '600',
    color: Colors.primary,
    marginBottom: Spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  videoExplanationSubtext: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    color: Colors.text.secondary,
    textAlign: 'center',
    marginTop: Spacing.xs,
  },
  explanationSection: {
    backgroundColor: Colors.primaryLight,
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    marginBottom: Spacing.md,
  },
  explanationLabel: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    fontWeight: '600',
    color: Colors.text.secondary,
    marginBottom: Spacing.sm,
  },
  explanationText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    color: Colors.text.primary,
    lineHeight: Typography.body.fontSize.regular * 1.5,
  },
  bottomBar: {
    flexDirection: 'row',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: Colors.ui.border,
    backgroundColor: Colors.background.secondary,
    gap: Spacing.md,
  },
  submitButton: {
    flex: 1,
  },
  nextButton: {
    flex: 1,
  },
  // Results styles
  resultsContainer: {
    flex: 1,
  },
  resultsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.ui.border,
    backgroundColor: Colors.background.secondary,
  },
  headerTitle: {
    flex: 1,
    textAlign: 'center',
    ...Typography.display,
    fontSize: Typography.display.fontSize.subtitle,
    color: Colors.text.primary,
    marginHorizontal: 40,
  },
  resultsScrollView: {
    flex: 1,
  },
  scoreCard: {
    alignItems: 'center',
    borderRadius: BorderRadius.xl,
    padding: Spacing.xl,
    margin: Spacing.lg,
    position: 'relative',
    overflow: 'hidden',
    ...Shadows.large,
  },
  celebrationOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    zIndex: 10,
  },
  scoreIcon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.md,
    ...Shadows.medium,
  },
  scoreNumber: {
    ...Typography.display,
    fontSize: 64,
    fontWeight: '700',
    color: Colors.text.primary,
  },
  scoreLabel: {
    ...Typography.display,
    fontSize: Typography.display.fontSize.title,
    marginTop: Spacing.sm,
  },
  scoreSubtext: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    color: Colors.text.secondary,
    marginTop: Spacing.xs,
    textAlign: 'center',
  },
  certificateButton: {
    marginTop: Spacing.lg,
  },
  sectionTitle: {
    ...Typography.display,
    fontSize: Typography.display.fontSize.title,
    color: Colors.text.primary,
    marginBottom: Spacing.md,
    paddingHorizontal: Spacing.lg,
  },
  topicResultCard: {
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    marginBottom: Spacing.md,
    marginHorizontal: Spacing.lg,
    ...Shadows.small,
  },
  topicResultHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.sm,
  },
  topicResultName: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.large,
    fontWeight: '600',
    color: Colors.text.primary,
  },
  topicResultBadge: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.pill,
  },
  topicResultScore: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    fontWeight: '700',
  },
  topicProgressBarContainer: {
    marginBottom: Spacing.sm,
  },
  topicResultStats: {
    flexDirection: 'row',
    gap: Spacing.lg,
  },
  topicStat: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  topicStatText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    color: Colors.text.secondary,
  },
  reviewCard: {
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    marginBottom: Spacing.md,
    marginHorizontal: Spacing.lg,
  },
  reviewHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginBottom: Spacing.md,
  },
  reviewBadge: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.md,
  },
  reviewBadgeText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    fontWeight: '600',
  },
  reviewQuestionNumber: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    color: Colors.text.secondary,
  },
  reviewTopicName: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    color: Colors.primary,
    fontWeight: '500',
  },
  reviewQuestion: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.large,
    fontWeight: '500',
    color: Colors.text.primary,
    lineHeight: Typography.body.fontSize.large * 1.3,
    marginBottom: Spacing.md,
  },
  reviewAnswerSection: {
    marginBottom: Spacing.md,
  },
  reviewAnswerLabel: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    fontWeight: '600',
    color: Colors.text.secondary,
    marginBottom: Spacing.xs,
  },
  reviewAnswer: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    color: Colors.text.primary,
    marginLeft: Spacing.xs,
  },
  reviewAnswerWrong: {
    color: Colors.warning,
  },
  correctAnswer: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    fontWeight: '500',
    color: Colors.secondary,
    marginLeft: Spacing.xs,
  },
  continueButton: {
    flex: 1,
  },
});