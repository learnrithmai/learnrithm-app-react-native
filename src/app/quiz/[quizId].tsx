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

import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Dimensions,
  Animated,
  Modal,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { VideoView, useVideoPlayer } from 'expo-video';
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
import type { QuizQuestion as ApiQuizQuestion, CompletedQuestion } from '@/lib/api/client';
import { logQuizEvent, ANALYTICS_PARAMS } from '@/services/analytics';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

export default function QuizTakingScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { quizId, questionCount: questionCountParam, mode } = useLocalSearchParams();
  const questionCount = parseInt(typeof questionCountParam === 'string' ? questionCountParam : '10') || 10;
  const isSoloQuiz = mode === 'solo';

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
  const [showExplanationVideo, setShowExplanationVideo] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [loadingMessage, setLoadingMessage] = useState(quizCopy.loading.loadingQuestions);
  const [loadingProgress, setLoadingProgress] = useState(0);
  const [userAnswers, setUserAnswers] = useState<Record<number, number>>({}); // Track all user answers
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Animation values
  const shakeAnimation = useRef(new Animated.Value(0)).current;
  const confettiScale = useRef(new Animated.Value(0)).current;
  const feedbackOpacity = useRef(new Animated.Value(0)).current;
  const progressWidth = useRef(new Animated.Value(0)).current;
  const scoreScale = useRef(new Animated.Value(1)).current;
  const streakPulse = useRef(new Animated.Value(1)).current;

  const currentQuestion = questions[currentQuestionIndex];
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
  }, [quizId]);

  const loadQuestions = async () => {
    setIsLoading(true);
    try {
      if (isSoloQuiz) {
        // Load solo quiz questions from AsyncStorage
        const quizData = await AsyncStorage.getItem(`solo-quiz-${quizId}`);

        if (quizData) {
          const parsedQuiz = JSON.parse(quizData);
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

          setQuestions(formattedQuestions);
          setStartTime(Date.now());
          setQuestionStartTime(Date.now());

          // Log quiz started event
          logQuizEvent('QUIZ_STARTED', {
            [ANALYTICS_PARAMS.QUESTION_COUNT]: formattedQuestions.length,
          }).catch(console.error);
        } else {
          // Quiz data not found, offer to create new quiz
          Alert.alert(
            'Quiz Not Found',
            'The quiz data is no longer available. Would you like to create a new quiz?',
            [
              {
                text: 'Go Back',
                onPress: () => router.push('/quiz'),
                style: 'default'
              },
              {
                text: 'Create New',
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

        console.log('Group quiz response:', response);

        if (!response || !response.questions || response.questions.length === 0) {
          throw new Error('No questions found in quiz response');
        }

        const { questions: apiQuestions, timeLimit, showAnswersAfter, metadata } = response;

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

        setQuestions(formattedQuestions);
        setStartTime(Date.now());
        setQuestionStartTime(Date.now());

        // Log quiz started event
        logQuizEvent('QUIZ_STARTED', {
          [ANALYTICS_PARAMS.QUESTION_COUNT]: formattedQuestions.length,
        }).catch(console.error);
      }

      // Clear loading state after successfully loading questions
      setIsLoading(false);

    } catch (error) {
      console.error('Failed to load questions:', error);
      setIsLoading(false);

      // Show error and don't provide fallback data
      Alert.alert(
        'Quiz Loading Failed',
        'Could not load quiz questions. Please check your internet connection and try again.',
        [
          {
            text: 'Go Back',
            onPress: () => router.push('/quiz'),
            style: 'default'
          }
        ]
      );
    }
  };

  // Animate progress bar
  useEffect(() => {
    Animated.timing(progressWidth, {
      toValue: progress,
      duration: 500,
      useNativeDriver: false,
    }).start();
  }, [currentQuestionIndex, questions.length]);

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

  // Handle answer selection
  const handleAnswerSelect = async (answerIndex: number) => {
    if (selectedAnswer !== null || showFeedback) return;

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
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

    if (correct) {
      // Correct answer
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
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
        }
        return newStreak;
      });
    } else {
      // Wrong answer
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      triggerShake();
      setStreak(0);
    }
  };

  // Handle skip
  const handleSkip = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setSkipped((prev) => [...prev, currentQuestionIndex]);
    feedbackOpacity.setValue(0);
    handleNextQuestion();
  };

  // Handle next question
  const handleNextQuestion = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    if (currentQuestionIndex < questions.length - 1) {
      setCurrentQuestionIndex((prev) => prev + 1);
      setSelectedAnswer(null);
      setShowFeedback(false);
      setIsCorrect(false);
      setQuestionStartTime(Date.now());
      feedbackOpacity.setValue(0);
    } else {
      // Quiz complete
      completeQuiz();
    }
  };

  // Handle video explanation close
  const handleCloseExplanation = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setShowExplanationVideo(false);
    feedbackOpacity.setValue(0);
    handleNextQuestion();
  };

  // Complete quiz and show results
  const completeQuiz = async () => {
    const totalTime = Math.round((Date.now() - startTime) / 1000);
    setIsSubmitting(true);

    try {
      // Prepare completed questions for submission
      const completedQuestions: CompletedQuestion[] = questions.map((q, index) => {
        const userAnswerIndex = userAnswers[index];
        const userAnswer = userAnswerIndex !== undefined
          ? q.options[userAnswerIndex]
          : null;

        return {
          id: q.id,
          question: q.question,
          options: q.options,
          correctAnswer: q.options[q.correctAnswer],
          userAnswer: userAnswer,
          selectedAnswer: userAnswerIndex !== undefined ? userAnswerIndex.toString() : null,
          explanation: q.explanation,
        };
      });

      let quizResults: any;

      if (isSoloQuiz) {
        // For solo quizzes, use save-result API
        const response = await quizApi.saveResult({
          topic: questions[0]?.topic || 'Quiz',
          score: Object.values(userAnswers).filter((answerIndex, index) => answerIndex === questions[index].correctAnswer).length,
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
        };
      }

      setResults(quizResults);
      setCompleted(true);

      // Log quiz completed event
      logQuizEvent('QUIZ_COMPLETED', {
        [ANALYTICS_PARAMS.SCORE]: quizResults.score,
        [ANALYTICS_PARAMS.TOTAL_QUESTIONS]: questions.length,
        [ANALYTICS_PARAMS.PASS_RATE]: quizResults.percentage,
      }).catch(console.error);

      // Navigate to results screen
      setTimeout(() => {
        router.push(`/quiz/${quizId}/results?mode=${mode || 'solo'}`);
      }, 500);

    } catch (error) {
      console.error('Failed to submit quiz:', error);

      // Calculate local results as fallback
      const correctCount = Object.values(userAnswers).filter(
        (answerIndex, index) => answerIndex === questions[index].correctAnswer
      ).length;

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
                router.push(`/quiz/${quizId}/results`);
              }, 500);
            },
          },
        ]
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  // Get progress message
  const getProgressMessage = () => {
    const total = questions.length;
    if (currentQuestionIndex === 0) return quizCopy.progress.firstQuestion.replace('{total}', total.toString());
    if (currentQuestionIndex === total - 1) return quizCopy.progress.lastQuestion;
    if (currentQuestionIndex === Math.floor(total / 2)) return quizCopy.progress.midQuiz;
    return quizCopy.progress.almostDone.replace('{count}', (total - currentQuestionIndex).toString());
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

  // Video player for explanations
  const player = useVideoPlayer(currentQuestion?.explanationVideo || '', (player) => {
    player.loop = false;
    player.play();
  });

  if (isLoading) {
    return (
      <View style={[styles.screen, { paddingTop: insets.top }]}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={Colors.primary} />
          <Text style={styles.loadingText}>{loadingMessage}</Text>
          <View style={styles.loadingProgressContainer}>
            <View style={styles.loadingProgressBar}>
              <View style={[styles.loadingProgressFill, { width: `${loadingProgress}%` }]} />
            </View>
            <Text style={styles.loadingProgressText}>{Math.round(loadingProgress)}%</Text>
          </View>
          <TouchableOpacity
            style={styles.cancelButton}
            onPress={() => router.push('/quiz')}
            activeOpacity={0.8}
          >
            <Text style={styles.cancelButtonText}>Cancel</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  if (isSubmitting) {
    return (
      <View style={[styles.screen, { paddingTop: insets.top }]}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={Colors.primary} />
          <Text style={styles.loadingText}>Submitting your results...</Text>
        </View>
      </View>
    );
  }

  if (completed && results) {
    return null; // Will navigate to results screen
  }

  if (!currentQuestion) {
    return (
      <View style={[styles.screen, { paddingTop: insets.top }]}>
        <View style={styles.loadingContainer}>
          <Ionicons name="alert-circle" size={48} color={Colors.warning} />
          <Text style={styles.loadingText}>No questions available</Text>
          <TouchableOpacity
            style={styles.retryButton}
            onPress={() => router.push('/quiz/group')}
            activeOpacity={0.8}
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
              router.back();
            } catch (error) {
              console.error('Navigation error:', error);
              router.replace('/dashboard');
            }
          }}
          activeOpacity={0.8}
        >
          <Ionicons name="close" size={24} color={Colors.text.secondary} />
        </TouchableOpacity>

        {/* Score and Streak */}
        <View style={styles.headerStats}>
          <Animated.View style={{ transform: [{ scale: scoreScale }] }}>
            <View style={styles.scoreBadge}>
              <Ionicons name="star" size={16} color={Colors.warning} />
              <Text style={styles.scoreText}>{score}</Text>
            </View>
          </Animated.View>
          {streak >= 3 && (
            <Animated.View style={[styles.streakBadge, { transform: [{ scale: streakPulse }] }]}>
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
        <View style={styles.progressContainer}>
          <View style={styles.progressInfo}>
            <Text style={styles.progressText}>
              {quizCopy.quizTaking.question.replace('{current}', (currentQuestionIndex + 1).toString()).replace('{total}', questions.length.toString())}
            </Text>
            <Text style={styles.progressMessage}>{getProgressMessage()}</Text>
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
        >
          <Text style={styles.questionText}>{currentQuestion.question}</Text>
        </Animated.View>

        {/* Answer Options */}
        <View style={styles.answersContainer}>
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
              >
                <View
                  style={[
                    styles.answerIndicator,
                    isSelected && styles.answerIndicatorSelected,
                    showCorrect && styles.answerIndicatorCorrect,
                    showIncorrect && styles.answerIndicatorIncorrect,
                  ]}
                >
                  {showCorrect ? (
                    <Ionicons name="checkmark" size={20} color={Colors.background.secondary} />
                  ) : showIncorrect ? (
                    <Ionicons name="close" size={20} color={Colors.background.secondary} />
                  ) : (
                    <Text style={styles.answerIndicatorText}>{String.fromCharCode(65 + index)}</Text>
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
          >
            {isCorrect ? (
              <View style={styles.correctFeedback}>
                <Text style={styles.feedbackTitle}>{getCorrectFeedback()}</Text>
                <Text style={styles.feedbackSubtitle}>
                  {streak >= 3 ? getStreakMessage() : `+${currentQuestion.points} points`}
                </Text>
              </View>
            ) : (
              <View style={styles.incorrectFeedback}>
                <Text style={styles.feedbackTitle}>{getIncorrectFeedback()}</Text>
                <Text style={styles.feedbackSubtitle}>
                  The correct answer is: {currentQuestion.options[currentQuestion.correctAnswer]}
                </Text>
              </View>
            )}

            {/* Action Buttons */}
            <View style={styles.feedbackActions}>
              {currentQuestion.explanationVideo && !isCorrect && (
                <TouchableOpacity
                  style={styles.videoButton}
                  onPress={() => setShowExplanationVideo(true)}
                  activeOpacity={0.8}
                >
                  <Ionicons name="play-circle" size={24} color={Colors.primary} />
                  <Text style={styles.videoButtonText}>Watch Explanation</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity
                style={styles.nextButton}
                onPress={handleNextQuestion}
                activeOpacity={0.8}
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
        {showFeedback && isCorrect && (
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
          >
            <Text style={styles.confettiEmoji}>🎉</Text>
          </Animated.View>
        )}
      </ScrollView>

      {/* Skip Button */}
      {!showFeedback && (
        <TouchableOpacity
          style={[styles.skipButton, { paddingBottom: insets.bottom + Spacing.md }]}
          onPress={handleSkip}
          activeOpacity={0.8}
        >
          <Text style={styles.skipButtonText}>{quizCopy.quizTaking.skipButton}</Text>
        </TouchableOpacity>
      )}

      {/* Video Explanation Modal */}
      <Modal
        visible={showExplanationVideo}
        animationType="slide"
        transparent={true}
        onRequestClose={handleCloseExplanation}
      >
        <View style={styles.videoModalOverlay}>
          <View style={styles.videoModalContent}>
            {/* Video Header */}
            <View style={styles.videoModalHeader}>
              <TouchableOpacity
                style={styles.videoModalClose}
                onPress={handleCloseExplanation}
                activeOpacity={0.8}
              >
                <Ionicons name="close" size={24} color={Colors.text.primary} />
              </TouchableOpacity>
              <Text style={styles.videoModalTitle}>Explanation</Text>
              <View style={styles.videoModalSpacer} />
            </View>

            {/* Video Player */}
            <View style={styles.videoPlayerContainer}>
              <VideoView
                style={styles.videoPlayer}
                player={player}
                allowsPictureInPicture
                nativeControls
              />
            </View>

            {/* Explanation Text */}
            <ScrollView style={styles.explanationTextContainer}>
              <Text style={styles.explanationText}>{currentQuestion.explanation}</Text>
            </ScrollView>

            {/* Continue Button */}
            <TouchableOpacity
              style={[styles.continueButton, { paddingBottom: insets.bottom + Spacing.md }]}
              onPress={handleCloseExplanation}
              activeOpacity={0.8}
            >
              <Text style={styles.continueButtonText}>{quizCopy.buttons.gotIt}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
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
  questionText: {
    ...Typography.display,
    fontSize: Typography.display.fontSize.title,
    color: Colors.text.primary,
    lineHeight: Typography.display.fontSize.title * 1.3,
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
  videoButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.pill,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.xl,
    ...Shadows.medium,
  },
  videoButtonText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.large,
    fontWeight: '600',
    color: Colors.primary,
    marginLeft: Spacing.sm,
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
  videoModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.9)',
  },
  videoModalContent: {
    flex: 1,
    backgroundColor: Colors.background.primary,
  },
  videoModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: Spacing.md,
    backgroundColor: Colors.background.secondary,
    borderBottomWidth: 1,
    borderBottomColor: Colors.ui.border,
  },
  videoModalClose: {
    width: 36,
    height: 36,
    borderRadius: BorderRadius.pill,
    backgroundColor: Colors.background.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  videoModalTitle: {
    ...Typography.display,
    fontSize: Typography.display.fontSize.title,
    color: Colors.text.primary,
  },
  videoModalSpacer: {
    width: 36,
  },
  videoPlayerContainer: {
    backgroundColor: Colors.background.dark,
    aspectRatio: 16 / 9,
  },
  videoPlayer: {
    flex: 1,
  },
  explanationTextContainer: {
    flex: 1,
    padding: Spacing.lg,
  },
  explanationText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.large,
    color: Colors.text.primary,
    lineHeight: Typography.body.fontSize.large * 1.6,
  },
  continueButton: {
    backgroundColor: Colors.primary,
    margin: Spacing.md,
    borderRadius: BorderRadius.pill,
    paddingVertical: Spacing.md,
    alignItems: 'center',
    ...Shadows.medium,
  },
  continueButtonText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.large,
    fontWeight: '700',
    color: Colors.background.secondary,
  },
});
