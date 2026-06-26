/**
 * Quiz Results Screen
 *
 * Comprehensive results display with:
 * - Score card with animated percentage
 * - Performance message
 * - Stats grid
 * - Level progress
 * - Tab navigation (Overview/Review)
 * - Actions (Share, Try Again, Create New)
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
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
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import {
  Colors,
  Spacing,
  BorderRadius,
} from '@/styles/theme';
import { QuizResult, getLevelFromPoints } from '@/constants/quizData';
import { quizCopy } from '@/constants/quizCopy';
import { quizApi } from '@/lib/api/client';
import { FirstActionTracker } from '@/components/FirstActionTracker';
import { QuizRetry } from '@/components/QuizRetry';
import { QuizShareButton } from '@/components/QuizShareButton';
import { QuizReview } from '@/components/QuizReview';
import { QuizExportActions } from '@/components/QuizExportActions';
import { logQuizEvent } from '@/services/analytics';
import { useQuizRetry } from '@/hooks/useQuizRetry';
import QuizLeaderboard from '@/components/QuizLeaderboard';
import { useQuizLeaderboard } from '@/hooks/useQuizLeaderboard';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

export default function QuizResultsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { quizId, mode } = useLocalSearchParams();
  const isSoloMode = mode === 'solo';

  const [results, setResults] = useState<QuizResult | null>(null);
  const [activeTab, setActiveTab] = useState<'overview' | 'review' | 'leaderboard'>('overview');
  const [filter, setFilter] = useState<'all' | 'incorrect'>('all');
  const [analysis, setAnalysis] = useState<any>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isRetrying, setIsRetrying] = useState(false);
  const [showReviewModal, setShowReviewModal] = useState(false);

  // Retry functionality
  const {
    handleRetry,
    isRetryAvailable,
    currentRetries,
    remainingRetries,
    isRetryLimitReached,
  } = useQuizRetry({
    quizId: typeof quizId === 'string' ? quizId : String(quizId),
    maxRetries: 3,
  });

  // Leaderboard functionality
  const {
    leaderboard,
    currentTimeRange,
    loading: leaderboardLoading,
    error: leaderboardError,
    fetchLeaderboard,
    handleTimeRangeChange,
    retry: retryLeaderboard,
  } = useQuizLeaderboard({
    quizId: typeof quizId === 'string' ? quizId : String(quizId),
    initialTimeRange: 'all',
    autoFetch: false, // We'll fetch manually when tab is opened
    useMockData: __DEV__, // Use mock data in development
  });

  // Animation values
  const percentageAnimation = useRef(new Animated.Value(0));
  const levelProgressAnimation = useRef(new Animated.Value(0));

  useEffect(() => {
    loadResults();
  }, [quizId, loadResults]);

  useEffect(() => {
    if (results) {
      trackQuizCompletion(results);
      animateResults();
    }
  }, [results, trackQuizCompletion]);

  // Fetch leaderboard when leaderboard tab is opened
  useEffect(() => {
    if (activeTab === 'leaderboard' && !leaderboard && !leaderboardLoading) {
      fetchLeaderboard();
    }
  }, [activeTab, leaderboard, leaderboardLoading, fetchLeaderboard]);

  const animateResults = () => {
    // Animate percentage
    try {
      Animated.timing(percentageAnimation.current, {
        toValue: 1,
        duration: 1500,
        useNativeDriver: true,
      }).start();
    } catch (error) {
      console.warn('Failed to start percentage animation:', error);
    }

    // Animate level progress
    try {
      Animated.timing(levelProgressAnimation.current, {
        toValue: 1,
        duration: 1000,
        useNativeDriver: false,
      }).start();
    } catch (error) {
      console.warn('Failed to start level progress animation:', error);
    }
  };

  const trackQuizCompletion = useCallback((quizResults: QuizResult) => {
    try {
      logQuizEvent('QUIZ_COMPLETED', {
        quiz_id: quizResults.quizId,
        score: quizResults.score,
        total_questions: quizResults.correctAnswers + quizResults.incorrectAnswers + quizResults.skippedAnswers,
        percentage: quizResults.percentage,
        time_taken_seconds: quizResults.timeTaken,
        points_earned: quizResults.totalPoints,
        mode: isSoloMode ? 'solo' : 'group',
      });
      console.log('[QuizResults] Quiz completion tracked:', quizResults.quizId);

      // Send quiz completion notification
      sendQuizCompletionNotification(quizResults);
    } catch (error) {
      console.warn('[QuizResults] Failed to track quiz completion:', error);
      // Silently fail - don't break the app if analytics fails
    }
  }, [isSoloMode]);

  const sendQuizCompletionNotification = async (quizResults: QuizResult) => {
    try {
      // Dynamic import to avoid issues when expo-notifications isn't available
      let Notifications;
      try {
        Notifications = await import('expo-notifications');
      } catch {
        console.log('[QuizResults] expo-notifications not available');
        return;
      }

      // Check if notifications are available
      if (!Notifications || !Notifications.default) {
        console.log('[QuizResults] expo-notifications not available');
        return;
      }

      // Use the default export
      const notificationsModule = Notifications.default;

      // Check if user has granted permission
      const permissions = await notificationsModule.getPermissionsAsync();
      if (!permissions.granted) {
        console.log('[QuizResults] Notification permissions not granted');
        return;
      }

      // Calculate performance details
      const totalQuestions = quizResults.correctAnswers + quizResults.incorrectAnswers;
      const percentage = quizResults.percentage;

      // Gen Z student-friendly slang and relatable messages
      let performanceTitle = '';
      let performanceMessage = '';

      if (percentage >= 90) {
        performanceTitle = 'You absolutely slayed! 🔥';
        performanceMessage = `${quizResults.score}/${totalQuestions} (${percentage}%) - no cap, that's a W!`;
      } else if (percentage >= 80) {
        performanceTitle = 'You crushed it! 💅';
        performanceMessage = `${quizResults.score}/${totalQuestions} (${percentage}%) - lowkey impressive!`;
      } else if (percentage >= 70) {
        performanceTitle = 'Solid work! ⚡';
        performanceMessage = `${quizResults.score}/${totalQuestions} (${percentage}%) - keep that energy up!`;
      } else if (percentage >= 50) {
        performanceTitle = 'We move! 📈';
        performanceMessage = `${quizResults.score}/${totalQuestions} (${percentage}%) - you got this, just practice a bit more!`;
      } else {
        performanceTitle = 'Be Better! 💪';
        performanceMessage = `${quizResults.score}/${totalQuestions} (${percentage}%) - every L is a W!`;
      }

      // Time-based Gen Z slang
      let timeMessage = '';
      if (quizResults.timeTaken < 30) {
        timeMessage = '! 💨';
      } else if (quizResults.timeTaken < 60) {
        timeMessage = 'Eazy peezy! 😎';
      } else if (quizResults.timeTaken < 120) {
        timeMessage = 'Vibes check: chill pace ✌️';
      } else {
        timeMessage = 'Took your time, no rush 🕐';
      }

      // Schedule the notification
      await notificationsModule.scheduleNotificationAsync({
        content: {
          title: performanceTitle,
          body: `${performanceMessage} ${timeMessage}`,
          data: {
            type: 'quiz_completion',
            quizId: quizResults.quizId,
            score: quizResults.score,
            percentage: quizResults.percentage,
            totalQuestions: totalQuestions,
          },
          sound: 'default',
        },
        trigger: { seconds: 1, channelId: 'default' }, // Show in 1 second
      });

      console.log('[QuizResults] Quiz completion notification scheduled');
    } catch (error) {
      console.error('[QuizResults] Failed to send quiz notification:', error);
      // Don't break the app if notification fails
    }
  };

  const loadResults = useCallback(async () => {
    try {
      // Call the API to get quiz results
      const response = await quizApi.getResults();

      if (response.success && response.quizResults && response.quizResults.length > 0) {
        // Get the most recent quiz result
        // For solo quizzes, match by checking recent results
        const mostRecentResult = response.quizResults[0];

        const apiResults: QuizResult = {
          quizId: typeof quizId === 'string' ? quizId : String(quizId),
          score: mostRecentResult.score,
          percentage: mostRecentResult.accuracy,
          correctAnswers: mostRecentResult.score,
          incorrectAnswers: mostRecentResult.totalQuestions - mostRecentResult.score,
          skippedAnswers: 0,
          timeTaken: mostRecentResult.timeSpent || 0,
          maxStreak: 0, // Would need to be tracked during quiz
          totalPoints: mostRecentResult.score,
          completedAt: mostRecentResult.createdAt,
          answers: mostRecentResult.questions?.map((q: any, index: number) => ({
            questionId: q.id || index,
            question: q.question,
            selectedAnswer: q.userAnswer || q.selectedAnswer,
            correctAnswer: q.correctAnswer,
            isCorrect: q.userAnswer === q.correctAnswer || q.selectedAnswer === q.correctAnswer,
            options: q.options || [],
            explanation: q.explanation || ''
          })) || []
        };

        setResults(apiResults);

        // Call AI analysis for insights
        if (mostRecentResult.questions && mostRecentResult.questions.length > 0) {
          setIsAnalyzing(true);
          try {
            const answeredQuestions = mostRecentResult.questions.map((q: any) => ({
              question: q.question,
              userAnswer: q.userAnswer || q.selectedAnswer || '',
              correctAnswer: q.correctAnswer || '',
              isCorrect: q.userAnswer === q.correctAnswer || q.selectedAnswer === q.correctAnswer
            }));

            const analysisResponse = await quizApi.analyzeQuizResults({
              topic: mostRecentResult.questions[0]?.topic || 'Quiz',
              score: mostRecentResult.score,
              totalQuestions: mostRecentResult.totalQuestions,
              answeredQuestions
            });

            setAnalysis(analysisResponse);
          } catch (analysisError) {
            console.error('Failed to analyze results:', analysisError);
            // Continue without analysis if it fails
          } finally {
            setIsAnalyzing(false);
          }
        }
      } else {
        // No results found, show empty state
        setResults(null);
      }
    } catch (error) {
      console.error('Failed to load results:', error);
      Alert.alert(
        'Error',
        'Could not load quiz results. Please try again.',
        [{ text: 'OK' }]
      );
      setResults(null);
    }
  }, [quizId]);

  const handleShare = async (platform: string) => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

      // Log sharing analytics
      await logQuizEvent('QUIZ_RESULT_SHARED', {
        quiz_id: results?.quizId,
        platform,
        percentage: results?.percentage,
        score: results?.score
      });

      console.log(`[QuizResults] Shared result on ${platform}`);
    } catch (error) {
      console.error('Error in share callback:', error);
    }
  };

  const handleShareComplete = (result: { success: boolean; platform: string }) => {
    if (result.success) {
      console.log(`[QuizResults] Successfully shared on ${result.platform}`);
    }
  };

  const handleShareError = (error: Error) => {
    console.error('[QuizResults] Share error:', error);
    Alert.alert('Share Failed', error.message);
  };

  // Generate share data from quiz results
  const getShareData = () => {
    if (!results) return null;

    return {
      quizTitle: results.title || 'Quiz Results',
      score: results.score,
      totalQuestions: results.correctAnswers + results.incorrectAnswers + results.skippedAnswers,
      percentage: results.percentage,
      timeTaken: results.timeTaken,
      completedAt: results.completedAt,
      accuracy: results.percentage,
      resultUrl: `https://learnrithm.com/quiz/results/${results.quizId}`,
      appUrl: 'https://learnrithm.com'
    };
  };

  const handleTryAgain = async (retryOptions?: { mode?: 'standard' | 'review' | 'practice' }) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setIsRetrying(true);

    try {
      // Check if retry is available
      if (!isRetryAvailable || isRetryLimitReached) {
        Alert.alert(
          'Retry Limit Reached',
          `You have used all ${currentRetries} attempts for this quiz.`,
          [{ text: 'OK' }]
        );
        setIsRetrying(false);
        return;
      }

      // Call the retry handler from useQuizRetry hook
      await handleRetry(retryOptions);

      if (isSoloMode) {
        // For solo quizzes, try to reload from AsyncStorage first
        try {
          const quizData = await AsyncStorage.getItem(`solo-quiz-${quizId}`);
          if (quizData) {
            const parsedQuiz = JSON.parse(quizData);

            // Reset the quiz by removing completed status and navigating back
            await AsyncStorage.setItem(`solo-quiz-${quizId}`, JSON.stringify({
              ...parsedQuiz,
              completedAt: null, // Remove completion timestamp
            }));

            // Navigate to the quiz with retry mode
            const retryMode = retryOptions?.mode || 'standard';
            router.push(`/quiz/${quizId}?mode=solo&retry=${retryMode}`);
          } else {
            // Quiz data doesn't exist, offer to create new quiz with same topic
            Alert.alert(
              'Quiz Not Available',
              'The original quiz data is no longer available. Would you like to create a new quiz?',
              [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Create New', onPress: () => router.push('/quiz') }
              ]
            );
          }
        } catch (error) {
          console.error('Failed to check quiz data:', error);
          Alert.alert(
            'Error',
            'Could not reload the quiz. Please create a new one.',
            [
              { text: 'Create New', onPress: () => router.push('/quiz') }
            ]
          );
        }
      } else {
        // For group quizzes, navigate back to the quiz
        const retryMode = retryOptions?.mode || 'standard';
        router.push(`/quiz/${quizId}?retry=${retryMode}`);
      }
    } catch (error) {
      console.error('Failed to retry quiz:', error);
      Alert.alert(
        'Error',
        'Could not retry the quiz. Please try again.',
        [{ text: 'OK' }]
      );
    } finally {
      setIsRetrying(false);
    }
  };

  const handleCreateNew = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    router.push('/quiz');
  };

  const handleUpgradeToPro = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    router.push('/pricing');
  };

  // Export functionality
  const [exportData, setExportData] = useState<any>(null);

  useEffect(() => {
    if (results) {
      // Prepare export data when results are available
      const preparedExportData = {
        quizId: results.id || quizId,
        quizTitle: results.title || 'Quiz',
        quizType: results.quizType || 'topic',
        topicName: results.topicName,
        courseName: results.courseName || 'Course',
        courseId: results.courseId || '',
        score: results.score,
        totalQuestions: results.totalQuestions,
        accuracy: results.accuracy,
        percentage: results.percentage,
        timeSpent: results.timeTaken,
        timeSpentFormatted: `${Math.floor(results.timeTaken / 60)}m ${results.timeTaken % 60}s`,
        completedAt: results.completedAt || new Date().toISOString(),
        completedAtFormatted: new Date(results.completedAt || new Date()).toLocaleDateString(),
        userName: results.userName,
        userEmail: results.userEmail,
        userId: results.userId,
        questions: results.answers?.map((answer: any, index: number) => ({
          id: answer.id,
          questionNumber: index + 1,
          question: answer.question,
          userAnswer: answer.selectedAnswer,
          correctAnswer: answer.correctAnswer,
          isCorrect: answer.isCorrect,
          explanation: answer.explanation,
          difficulty: answer.difficulty,
          timeSpent: answer.timeSpent,
        })),
        statistics: {
          totalQuestions: results.totalQuestions,
          correctAnswers: results.correctAnswers,
          incorrectAnswers: results.incorrectAnswers,
          skippedAnswers: results.skippedAnswers,
          averageTimePerQuestion: results.timeTaken / results.totalQuestions,
        },
      };
      setExportData(preparedExportData);
    }
  }, [results, quizId]);

  const handleExportStart = (method: string) => {
    console.log('[QuizResults] Export started:', method);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    logQuizEvent('quiz_export_started', {
      quiz_id: quizId,
      export_method: method,
      score: results?.percentage,
    });
  };

  const handleExportComplete = (result: any) => {
    console.log('[QuizResults] Export completed:', result);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    logQuizEvent('quiz_export_completed', {
      quiz_id: quizId,
      export_method: result.method,
      score: results?.percentage,
    });
  };

  const handleExportError = (error: string) => {
    console.error('[QuizResults] Export error:', error);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    logQuizEvent('quiz_export_failed', {
      quiz_id: quizId,
      error: error,
      score: results?.percentage,
    });
  };

  if (!results) {
    return (
      <View style={[styles.screen, { paddingTop: insets.top }]}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={Colors.primary} />
          <Text style={styles.loadingText}>Loading results...</Text>
        </View>
      </View>
    );
  }

  const level = getLevelFromPoints(results.totalPoints);
  const nextLevelPoints = level * 500;
  const pointsToNextLevel = nextLevelPoints - results.totalPoints;
  const levelProgress = (results.totalPoints % 500) / 5;

  const getPerformanceMessage = () => {
    if (results.percentage >= 90) return 'Nailed it!';
    if (results.percentage >= 75) return 'Great job!';
    if (results.percentage >= 60) return 'Good effort!';
    if (results.percentage >= 40) return 'Keep practicing!';
    return 'Room for improvement';
  };

  return (
    <FirstActionTracker
      actionType="quiz"
      actionId={typeof quizId === 'string' ? quizId : String(quizId)}
      triggerWhen={!!results}
      onSuccess={() => {
        console.log('[QuizResults] First quiz completion tracked');
      }}
    >
      <View style={[styles.screen, { paddingTop: insets.top }]}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => router.push('/quiz')}
            activeOpacity={0.8}
          >
            <Ionicons name="close" size={24} color={Colors.text.secondary} />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.upgradeButton}
            onPress={handleUpgradeToPro}
            activeOpacity={0.9}
          >
            <View style={styles.upgradeButtonContent}>
              <Ionicons name="diamond" size={14} color={Colors.secondary} />
              <Text style={styles.upgradeButtonText}>Go Pro</Text>
            </View>
          </TouchableOpacity>
        </View>

        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* Score Card */}
          <View style={styles.scoreCard}>
            {/* Circular Progress */}
            <View style={styles.circularProgress}>
              <Animated.Text style={[
                styles.circularProgressText,
                {
                  color: percentageAnimation.current.interpolate({
                    inputRange: [0, 1],
                    outputRange: [Colors.background.secondary, Colors.primary],
                  }),
                },
              ]}>
                {results.percentage}%
              </Animated.Text>
            </View>

            {/* Performance Message */}
            <View style={styles.performanceSection}>
              <Text style={styles.performanceMessage}>{getPerformanceMessage()}</Text>
              <Text style={styles.pointsEarned}>+{results.totalPoints} points</Text>
            </View>

            {/* Timeout Message */}
            {results.timeout && (
              <View style={styles.timeoutMessage}>
                <Ionicons name="time-outline" size={20} color={Colors.error} />
                <Text style={styles.timeoutText}>
                  Time&apos;s up! You had {Math.floor(results.timeLimit / 60)} minutes but took {Math.floor(results.timeTaken / 60)}:{(results.timeTaken % 60).toString().padStart(2, '0')}
                </Text>
              </View>
            )}
          </View>

          {/* Stats Grid */}
          <View style={styles.statsGrid}>
            <View style={styles.statCard}>
              <Ionicons name="checkmark-circle" size={24} color={Colors.secondary} />
              <Text style={styles.statValue}>{results.correctAnswers}</Text>
              <Text style={styles.statLabel}>Correct</Text>
            </View>

            <View style={styles.statCard}>
              <Ionicons name="close-circle" size={24} color={Colors.warning} />
              <Text style={styles.statValue}>{results.incorrectAnswers}</Text>
              <Text style={styles.statLabel}>Incorrect</Text>
            </View>

            <View style={styles.statCard}>
              <Ionicons name={results.timeout ? "alert-circle" : "time"} size={24} color={results.timeout ? Colors.error : Colors.primary} />
              <Text style={styles.statValue}>{Math.floor(results.timeTaken / 60)}m</Text>
              <Text style={styles.statLabel}>{results.timeout ? 'Timeout!' : 'Time'}</Text>
            </View>

            <View style={styles.statCard}>
              <Ionicons name="flame" size={24} color={Colors.warning} />
              <Text style={styles.statValue}>{results.maxStreak}</Text>
              <Text style={styles.statLabel}>Best Streak</Text>
            </View>
          </View>

          {/* Level Progress */}
          <View style={styles.levelProgressCard}>
            <View style={styles.levelInfo}>
              <Text style={styles.levelText}>Level {level}</Text>
              <Text style={styles.levelPointsText}>{pointsToNextLevel} XP to Level {level + 1}</Text>
            </View>

            <View style={styles.progressBarContainer}>
              <Animated.View
                style={[
                  styles.progressBarFill,
                  {
                    width: levelProgressAnimation.current.interpolate({
                      inputRange: [0, 1],
                      outputRange: ['0%', `${levelProgress}%`],
                    }),
                  },
                ]}
              />
            </View>
          </View>

          {/* Tab Navigation */}
          <View style={styles.tabNavigation}>
            <TouchableOpacity
              style={[styles.tab, activeTab === 'overview' && styles.tabActive]}
              onPress={() => setActiveTab('overview')}
              activeOpacity={0.8}
            >
              <Text style={[styles.tabText, activeTab === 'overview' && styles.tabTextActive]}>
                {quizCopy.results.improvements}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.tab, activeTab === 'review' && styles.tabActive]}
              onPress={() => setActiveTab('review')}
              activeOpacity={0.8}
            >
              <Text style={[styles.tabText, activeTab === 'review' && styles.tabTextActive]}>
                {results.skippedAnswers === 0
                  ? quizCopy.results.reviewIncorrect
                  : quizCopy.results.reviewAll}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.tab, activeTab === 'leaderboard' && styles.tabActive]}
              onPress={() => setActiveTab('leaderboard')}
              activeOpacity={0.8}
            >
              <Ionicons
                name="trophy"
                size={16}
                color={activeTab === 'leaderboard' ? Colors.primary : Colors.text.secondary}
              />
              <Text style={[styles.tabText, activeTab === 'leaderboard' && styles.tabTextActive]}>
                Leaderboard
              </Text>
            </TouchableOpacity>
          </View>

          {/* Tab Content */}
          <View style={styles.tabContent}>
            {activeTab === 'overview' ? (
              <View style={styles.overviewContent}>
                {isAnalyzing ? (
                  <View style={styles.analyzingContainer}>
                    <ActivityIndicator size="large" color={Colors.primary} />
                    <Text style={styles.analyzingText}>Analyzing your results...</Text>
                  </View>
                ) : analysis ? (
                  <>
                    <View style={styles.improvementSection}>
                      <Text style={styles.sectionTitle}>{quizCopy.results.improvements}</Text>
                      {analysis.weaknesses && analysis.weaknesses.length > 0 ? (
                        analysis.weaknesses.map((weakness: string, index: number) => (
                          <Text key={index} style={styles.sectionText}>• {weakness}</Text>
                        ))
                      ) : (
                        <Text style={styles.sectionText}>
                          Keep practicing! Focus on challenging areas to improve your score.
                        </Text>
                      )}
                    </View>

                    <View style={styles.strengthSection}>
                      <Text style={styles.sectionTitle}>{quizCopy.results.strengths}</Text>
                      {analysis.strengths && analysis.strengths.length > 0 ? (
                        analysis.strengths.map((strength: string, index: number) => (
                          <Text key={index} style={styles.sectionText}>• {strength}</Text>
                        ))
                      ) : (
                        <Text style={styles.sectionText}>
                          You showed great effort! Keep working on building your knowledge.
                        </Text>
                      )}
                    </View>

                    {analysis.summary && (
                      <View style={styles.summarySection}>
                        <Text style={styles.sectionTitle}>Performance Summary</Text>
                        <Text style={styles.sectionText}>{analysis.summary}</Text>
                      </View>
                    )}

                    {analysis.recommendations && analysis.recommendations.length > 0 && (
                      <View style={styles.recommendationsSection}>
                        <Text style={styles.sectionTitle}>Personalized Recommendations</Text>
                        {analysis.recommendations.map((rec: string, index: number) => (
                          <Text key={index} style={styles.sectionText}>• {rec}</Text>
                        ))}
                      </View>
                    )}

                    {analysis.suggestedTopics && analysis.suggestedTopics.length > 0 && (
                      <View style={styles.topicsSection}>
                        <Text style={styles.sectionTitle}>Suggested Study Topics</Text>
                        <View style={styles.topicsContainer}>
                          {analysis.suggestedTopics.map((topic: string, index: number) => (
                            <View key={index} style={styles.topicChip}>
                              <Text style={styles.topicChipText}>{topic}</Text>
                            </View>
                          ))}
                        </View>
                      </View>
                    )}

                    {analysis.overallFeedback && (
                      <View style={styles.feedbackSection}>
                        <Text style={styles.sectionTitle}>Overall Feedback</Text>
                        <Text style={styles.feedbackText}>{analysis.overallFeedback}</Text>
                      </View>
                    )}
                  </>
                ) : (
                  <View style={styles.noAnalysisContainer}>
                    <Ionicons name="analytics-outline" size={48} color={Colors.text.tertiary} />
                    <Text style={styles.noAnalysisText}>Personalized analysis unavailable</Text>
                    <Text style={styles.noAnalysisSubtext}>
                      Review your incorrect answers below and focus on areas where you struggled.
                    </Text>
                  </View>
                )}
              </View>
            ) : activeTab === 'review' ? (
              <View style={styles.reviewContent}>
                <View style={styles.filterButtons}>
                  <TouchableOpacity
                    style={[styles.filterButton, filter === 'all' && styles.filterButtonActive]}
                    onPress={() => setFilter('all')}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.filterButtonText}>All Answers</Text>
                  </TouchableOpacity>

                  {results.incorrectAnswers > 0 && (
                    <TouchableOpacity
                      style={[styles.filterButton, filter === 'incorrect' && styles.filterButtonActive]}
                      onPress={() => setFilter('incorrect')}
                      activeOpacity={0.8}
                    >
                      <Text style={styles.filterButtonText}>Incorrect Only</Text>
                    </TouchableOpacity>
                  )}
                </View>

                {results?.answers && results.answers.length > 0 ? (
                  <View style={styles.questionsReview}>
                    {results.answers
                      .filter(answer => filter === 'all' || !answer.isCorrect)
                      .map((answer, index) => (
                        <View key={index} style={styles.questionReviewItem}>
                          <View style={[
                            styles.questionReviewHeader,
                            answer.isCorrect ? styles.questionReviewHeaderCorrect : styles.questionReviewHeaderIncorrect
                          ]}>
                            <Ionicons
                              name={answer.isCorrect ? "checkmark-circle" : "close-circle"}
                              size={20}
                              color={answer.isCorrect ? Colors.secondary : Colors.warning}
                            />
                            <Text style={styles.questionNumber}>Question {index + 1}</Text>
                          </View>
                          <Text style={styles.reviewQuestionText}>{answer.question}</Text>
                          <View style={styles.answerReview}>
                            <View style={styles.answerRow}>
                              <Text style={styles.answerLabel}>Your Answer:</Text>
                              <Text style={[
                                styles.answerValue,
                                !answer.isCorrect && styles.answerValueIncorrect
                              ]}>
                                {answer.selectedAnswer || 'Not answered'}
                              </Text>
                            </View>
                            {!answer.isCorrect && answer.correctAnswer && (
                              <View style={styles.correctAnswerRow}>
                                <Text style={styles.answerLabel}>Correct Answer:</Text>
                                <Text style={styles.answerValueCorrect}>
                                  {answer.correctAnswer}
                                </Text>
                              </View>
                            )}
                            {answer.explanation && (
                              <View style={styles.explanationContainer}>
                                <Text style={styles.explanationLabel}>Explanation:</Text>
                                <Text style={styles.explanationText}>{answer.explanation}</Text>
                              </View>
                            )}
                          </View>
                        </View>
                      ))}
                  </View>
                ) : (
                  <View style={styles.reviewPlaceholder}>
                    <Ionicons name="list" size={48} color={Colors.text.tertiary} />
                    <Text style={styles.reviewPlaceholderText}>No questions to review</Text>
                  </View>
                )}
              </View>
            ) : activeTab === 'leaderboard' ? (
              <View style={styles.leaderboardContent}>
                <QuizLeaderboard
                  quizId={typeof quizId === 'string' ? quizId : String(quizId)}
                  leaderboard={leaderboard}
                  loading={leaderboardLoading}
                  error={leaderboardError}
                  currentTimeRange={currentTimeRange}
                  onTimeRangeChange={handleTimeRangeChange}
                  onRetry={retryLeaderboard}
                  showScoreComparison={true}
                  maxEntries={20}
                  highlightCurrentUser={true}
                />
              </View>
            ) : null}
          </View>
        </ScrollView>

        {/* Action Buttons */}
        <View style={[styles.actionButtons, { paddingBottom: insets.bottom + Spacing.md }]}>
          {/* Review Answers Button */}
          <TouchableOpacity
            style={[styles.actionButton, styles.actionButtonSecondary, styles.reviewButton]}
            onPress={() => setShowReviewModal(true)}
            activeOpacity={0.8}
          >
            <View style={styles.buttonContent}>
              <Ionicons name="eye-outline" size={18} color={Colors.primary} />
              <Text style={[styles.actionButtonText, styles.actionButtonTextSecondary]} numberOfLines={1}>Review</Text>
            </View>
          </TouchableOpacity>

          <QuizShareButton
            shareData={getShareData()}
            title="Share Results"
            variant="primary"
            onShare={handleShare}
            onShareComplete={handleShareComplete}
            onError={handleShareError}
            style={styles.shareButton}
          />

          {/* QuizExportActions Component */}
          {exportData && (
            <View style={styles.exportButtonContainer}>
              <QuizExportActions
                quizData={exportData}
                onExportStart={handleExportStart}
                onExportComplete={handleExportComplete}
                onExportError={handleExportError}
                disabled={!results}
              />
            </View>
          )}

          {/* QuizRetry Component */}
          <QuizRetry
            quizId={typeof quizId === 'string' ? quizId : String(quizId)}
            quizTitle={results?.title || 'Quiz'}
            currentRetries={currentRetries}
            maxRetries={3}
            onRetry={handleTryAgain}
            onRetryLimitReached={() => {
              Alert.alert(
                'Retry Limit Reached',
                'You have used all attempts for this quiz.',
                [{ text: 'OK' }]
              );
            }}
            isLoading={isRetrying}
            showOptions={true}
            showWarning={remainingRetries === 1}
            warningMessage="This is your last attempt!"
            containerStyle={styles.retryButtonContainer}
          />

          <TouchableOpacity
            style={[styles.actionButton, styles.actionButtonTertiary]}
            onPress={handleCreateNew}
            activeOpacity={0.8}
          >
            <View style={styles.buttonContent}>
              <Ionicons name="add" size={18} color={Colors.primary} />
              <Text style={[styles.actionButtonText, styles.actionButtonTextTertiary]} numberOfLines={2} adjustsFontSizeToFit={true} minimumFontScale={0.7}>New Quiz</Text>
            </View>
          </TouchableOpacity>
        </View>

        {/* Quiz Review Modal */}
        <QuizReview
          visible={showReviewModal}
          quizResults={results?.answers || []}
          onClose={() => setShowReviewModal(false)}
          onQuestionPress={(questionId, index) => {
            console.log('Question pressed:', questionId, 'at index:', index);
            // Navigate to specific question or show explanation modal
          }}
        />
      </View>
    </FirstActionTracker>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.background.primary,
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 18,
    color: Colors.text.secondary,
    marginTop: Spacing.md,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: Spacing.md,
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
  upgradeButton: {
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FEF3E7',
    borderColor: '#FED7AA',
    borderWidth: 2,
    paddingHorizontal: Spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: 'rgba(245, 158, 11, 0.2)',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 1,
    shadowRadius: 4,
    elevation: 3,
  },
  upgradeButtonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  upgradeButtonText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 11,
    color: '#D97706',
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: Spacing.md,
    paddingBottom: 200,
  },
  scoreCard: {
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.xl,
    padding: Spacing.xl,
    alignItems: 'center',
    marginBottom: Spacing.xl,
    shadowColor: 'rgba(26, 95, 159, 0.15)',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 1,
    shadowRadius: 16,
    elevation: 8,
  },
  circularProgress: {
    width: 120,
    height: 120,
    borderRadius: 60,
    borderWidth: 8,
    borderColor: Colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.lg,
  },
  circularProgressText: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 36,
    fontWeight: '700',
  },
  performanceSection: {
    alignItems: 'center',
  },
  performanceMessage: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 28,
    color: Colors.text.primary,
    marginBottom: Spacing.sm,
  },
  pointsEarned: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 18,
    fontWeight: '700',
    color: Colors.secondary,
  },
  timeoutMessage: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
    marginTop: Spacing.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    backgroundColor: '#FEE2E2',
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  timeoutText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    color: Colors.error,
    fontWeight: '600',
    textAlign: 'center',
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: Spacing.xl,
  },
  statCard: {
    width: (SCREEN_WIDTH - Spacing.md * 2) / 2 - Spacing.sm,
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    alignItems: 'center',
    marginBottom: Spacing.md,
    shadowColor: 'rgba(26, 95, 159, 0.12)',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 1,
    shadowRadius: 8,
    elevation: 4,
  },
  statValue: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 28,
    color: Colors.text.primary,
    fontWeight: '700',
    marginBottom: Spacing.xs,
  },
  statLabel: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    color: Colors.text.secondary,
  },
  levelProgressCard: {
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    marginBottom: Spacing.xl,
    shadowColor: 'rgba(26, 95, 159, 0.12)',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 1,
    shadowRadius: 8,
    elevation: 4,
  },
  levelInfo: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  levelText: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 28,
    color: Colors.text.primary,
    fontWeight: '700',
  },
  levelPointsText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 16,
    color: Colors.text.secondary,
  },
  progressBarContainer: {
    height: 8,
    backgroundColor: Colors.ui.divider,
    borderRadius: BorderRadius.pill,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: Colors.warning,
    borderRadius: BorderRadius.pill,
  },
  tabNavigation: {
    flexDirection: 'row',
    marginBottom: Spacing.lg,
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.md,
    padding: Spacing.xs,
  },
  tab: {
    flex: 1,
    paddingVertical: Spacing.md,
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'center',
    gap: Spacing.xs,
  },
  tabActive: {
    borderBottomWidth: 2,
    borderBottomColor: Colors.primary,
  },
  tabText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 16,
    color: Colors.text.secondary,
  },
  tabTextActive: {
    color: Colors.primary,
    fontWeight: '700',
  },
  tabContent: {
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    marginBottom: Spacing.xl,
    shadowColor: 'rgba(26, 95, 159, 0.08)',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 1,
    shadowRadius: 4,
    elevation: 2,
  },
  overviewContent: {
    gap: Spacing.lg,
  },
  improvementSection: {
    backgroundColor: Colors.warning + '10',
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
  },
  strengthSection: {
    backgroundColor: Colors.primary + '10',
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
  },
  summarySection: {
    backgroundColor: Colors.ui.divider,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
  },
  feedbackSection: {
    backgroundColor: Colors.warning + '10',
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    marginTop: Spacing.sm,
  },
  feedbackText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 16,
    color: Colors.text.primary,
    lineHeight: 24,
    fontStyle: 'italic',
  },
  sectionTitle: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 18,
    color: Colors.text.primary,
    fontWeight: '700',
    marginBottom: Spacing.sm,
  },
  sectionText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 16,
    color: Colors.text.primary,
    lineHeight: 24,
  },
  reviewContent: {
    gap: Spacing.lg,
  },
  leaderboardContent: {
    flex: 1,
    minHeight: 400,
  },
  filterButtons: {
    flexDirection: 'row',
    marginBottom: Spacing.lg,
    gap: Spacing.sm,
  },
  filterButton: {
    flex: 1,
    paddingVertical: Spacing.sm,
    alignItems: 'center',
    backgroundColor: Colors.background.primary,
    borderRadius: BorderRadius.md,
  },
  filterButtonActive: {
    backgroundColor: Colors.primary,
  },
  filterButtonText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    color: Colors.text.primary,
    fontWeight: '600',
  },
  reviewPlaceholder: {
    alignItems: 'center',
    padding: Spacing.xl,
  },
  reviewPlaceholderText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 18,
    color: Colors.text.tertiary,
    marginTop: Spacing.md,
  },
  analyzingContainer: {
    alignItems: 'center',
    padding: Spacing.xl,
  },
  analyzingText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 16,
    color: Colors.text.secondary,
    marginTop: Spacing.md,
  },
  noAnalysisContainer: {
    alignItems: 'center',
    padding: Spacing.xl,
  },
  noAnalysisText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 16,
    color: Colors.text.tertiary,
    marginTop: Spacing.md,
  },
  noAnalysisSubtext: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    color: Colors.text.secondary,
    marginTop: Spacing.sm,
    textAlign: 'center',
    paddingHorizontal: Spacing.md,
  },
  recommendationsSection: {
    backgroundColor: Colors.primary + '10',
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
  },
  topicsSection: {
    backgroundColor: Colors.warning + '10',
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
  },
  topicsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
    marginTop: Spacing.sm,
  },
  topicChip: {
    backgroundColor: Colors.background.primary,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.sm,
  },
  topicChipText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    color: Colors.text.primary,
  },
  questionsReview: {
    gap: Spacing.md,
  },
  questionReviewItem: {
    backgroundColor: Colors.background.primary,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    marginBottom: Spacing.sm,
  },
  questionReviewHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginBottom: Spacing.sm,
  },
  questionReviewHeaderCorrect: {
    backgroundColor: Colors.secondary + '10',
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.sm,
  },
  questionReviewHeaderIncorrect: {
    backgroundColor: Colors.warning + '10',
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.sm,
  },
  questionNumber: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    fontWeight: '600',
    color: Colors.text.primary,
  },
  reviewQuestionText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 16,
    color: Colors.text.primary,
    marginBottom: Spacing.md,
    lineHeight: 22,
  },
  answerReview: {
    gap: Spacing.sm,
  },
  answerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  correctAnswerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  answerLabel: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    color: Colors.text.secondary,
  },
  answerValue: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    fontWeight: '600',
    color: Colors.text.primary,
  },
  answerValueIncorrect: {
    color: Colors.warning,
  },
  answerValueCorrect: {
    color: Colors.secondary,
  },
  explanationContainer: {
    backgroundColor: Colors.ui.divider,
    borderRadius: BorderRadius.sm,
    padding: Spacing.md,
    marginTop: Spacing.sm,
  },
  explanationLabel: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    fontWeight: '600',
    color: Colors.text.primary,
    marginBottom: Spacing.xs,
  },
  explanationText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    color: Colors.text.secondary,
    lineHeight: 20,
  },
  actionButtons: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    backgroundColor: Colors.background,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    gap: Spacing.sm,
  },
  reviewButton: {
    flex: 1,
    marginRight: Spacing.sm,
  },
  retryButtonContainer: {
    flex: 1,
    marginLeft: Spacing.sm,
  },
  shareButton: {
    flex: 1,
    marginRight: Spacing.sm,
  },
  exportButtonContainer: {
    flex: 1,
    marginRight: Spacing.sm,
  },
  actionButton: {
    flex: 1,
    backgroundColor: Colors.primary,
    borderRadius: BorderRadius.pill,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.xs,
    shadowColor: 'rgba(26, 95, 159, 0.12)',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 1,
    shadowRadius: 8,
    elevation: 4,
    minHeight: 50,
  },
  buttonContent: {
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: Spacing.xs,
    width: '100%',
    paddingHorizontal: Spacing.xs,
  },
  actionButtonSecondary: {
    backgroundColor: '#FEF3E7',
    borderWidth: 2,
    borderColor: Colors.primary,
  },
  actionButtonTertiary: {
    backgroundColor: '#E0F2FE',
    borderWidth: 2,
    borderColor: Colors.primary,
  },
  actionButtonText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    color: '#FFFFFF',
    fontWeight: '600',
    textAlign: 'center',
    flexShrink: 1,
  },
  actionButtonTextPrimary: {
    color: Colors.background.secondary,
  },
  actionButtonTextSecondary: {
    color: '#D97706',
  },
  actionButtonTextTertiary: {
    color: Colors.primary,
  },
});
