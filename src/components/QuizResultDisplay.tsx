/**
 * Quiz Result Display Component
 *
 * Shows comprehensive quiz results with:
 * - Score breakdown and accuracy metrics
 * - Topic performance analysis
 * - Detailed answer review
 * - Pass/fail status with visual feedback
 * - Retry and continue options
 * - Integration with quizApi for results data
 *
 * Editorial Learning Aesthetic:
 * - Celebratory success states
 * - Clear performance visualization
 * - Actionable feedback
 * - Encouraging next steps
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Dimensions,
  ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import {
  Colors,
  Typography,
  Spacing,
  BorderRadius,
  Shadows,
} from '@/styles/theme';
import { quizApi, type QuizSubmitResult, type CompletedQuestion } from '@/lib/api/client';
import { logQuizEvent, ANALYTICS_PARAMS } from '@/services/analytics';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

// Topic performance interface
interface TopicPerformance {
  topic: string;
  correct: number;
  total: number;
  accuracy: number;
}

// Result data interface
interface QuizResultData {
  result: QuizSubmitResult;
  questions: CompletedQuestion[];
  topicPerformance: TopicPerformance[];
  passed: boolean;
  passThreshold: number;
  timeTaken?: string;
}

interface QuizResultDisplayProps {
  sessionCode?: string;
  quizId?: string;
  resultData?: QuizResultData;
  onRetry?: () => void;
  onContinue?: () => void;
  onClose?: () => void;
  showLeaderboard?: boolean;
}

export default function QuizResultDisplay({
  sessionCode,
  quizId,
  resultData: initialResultData,
  onRetry,
  onContinue,
  onClose,
  showLeaderboard = true,
}: QuizResultDisplayProps) {
  const [resultData, setResultData] = useState<QuizResultData | null>(initialResultData || null);
  const [loading, setLoading] = useState(!initialResultData);
  const [error, setError] = useState<string | null>(null);
  const [selectedAnswer, setSelectedAnswer] = useState<number | null>(null);
  const router = useRouter();
  const insets = useSafeAreaInsets();

  // Fetch result data if not provided
  useEffect(() => {
    if (!initialResultData && sessionCode) {
      fetchResults();
    }
  }, [sessionCode, initialResultData]);

  const fetchResults = async () => {
    try {
      setLoading(true);
      setError(null);

      // Get results from API
      const response = await quizApi.getResults();

      if (response.success && response.quizResults) {
        // Find the specific result for this session
        const result = response.quizResults.find(
          (r: any) => r.sessionCode === sessionCode || r.id === quizId
        );

        if (result) {
          // Calculate topic performance
          const topicPerformance = calculateTopicPerformance(result.questions || []);

          // Determine pass/fail (70% threshold)
          const passThreshold = 70;
          const passed = (result.accuracy || 0) >= passThreshold;

          setResultData({
            result: {
              id: result.id,
              score: result.score,
              total: result.totalQuestions,
              accuracy: result.accuracy,
              timeSpent: result.timeSpent,
            },
            questions: result.questions || [],
            topicPerformance,
            passed,
            passThreshold,
            timeTaken: formatTime(result.timeSpent),
          });
        } else {
          setError('Quiz results not found');
        }
      } else {
        setError('Failed to load results');
      }
    } catch (err) {
      console.error('Error fetching quiz results:', err);
      setError('Failed to load quiz results');
    } finally {
      setLoading(false);
    }
  };

  const calculateTopicPerformance = (questions: CompletedQuestion[]): TopicPerformance[] => {
    const topicMap = new Map<string, { correct: number; total: number }>();

    questions.forEach((q) => {
      const topic = q.topic || 'General';
      const current = topicMap.get(topic) || { correct: 0, total: 0 };

      current.total++;
      if (q.userAnswer === q.correctAnswer) {
        current.correct++;
      }

      topicMap.set(topic, current);
    });

    return Array.from(topicMap.entries()).map(([topic, data]) => ({
      topic,
      correct: data.correct,
      total: data.total,
      accuracy: Math.round((data.correct / data.total) * 100),
    })).sort((a, b) => b.accuracy - a.accuracy);
  };

  const formatTime = (seconds: number | null | undefined): string => {
    if (!seconds) return 'N/A';

    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;

    if (mins > 0) {
      return `${mins}m ${secs}s`;
    }
    return `${secs}s`;
  };

  const handleRetry = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    logQuizEvent('quiz_retry_attempted', {
      [ANALYTICS_PARAMS.QUIZ_ID]: quizId,
      [ANALYTICS_PARAMS.SESSION_CODE]: sessionCode,
    });

    if (onRetry) {
      onRetry();
    } else {
      // Default retry behavior
      router.back();
    }
  };

  const handleContinue = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    logQuizEvent('quiz_result_continue', {
      [ANALYTICS_PARAMS.QUIZ_ID]: quizId,
      [ANALYTICS_PARAMS.SESSION_CODE]: sessionCode,
      [ANALYTICS_PARAMS.PASSED]: resultData?.passed,
    });

    if (onContinue) {
      onContinue();
    } else {
      // Default continue behavior
      router.push('/dashboard');
    }
  };

  const handleViewLeaderboard = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    logQuizEvent('leaderboard_viewed', {
      [ANALYTICS_PARAMS.SESSION_CODE]: sessionCode,
    });

    if (sessionCode) {
      router.push(`/quiz/leaderboard/${sessionCode}`);
    }
  };

  const handleAnswerPress = (index: number) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setSelectedAnswer(selectedAnswer === index ? null : index);
  };

  if (loading) {
    return (
      <View
        style={[styles.container, styles.centerContent]}
        accessible={true}
        accessibilityLabel="Loading quiz results"
        accessibilityRole="alert"
      >
        <ActivityIndicator
          size="large"
          color={Colors.primary}
          accessible={true}
          accessibilityLabel="Loading quiz results"
        />
        <Text
          style={styles.loadingText}
          accessible={true}
          accessibilityLabel="Loading results, please wait"
          accessibilityRole="text"
        >
          Loading results...
        </Text>
      </View>
    );
  }

  if (error || !resultData) {
    return (
      <View
        style={[styles.container, styles.centerContent]}
        accessible={true}
        accessibilityLabel="Error loading quiz results"
        accessibilityRole="alert"
      >
        <Ionicons
          name="alert-circle-outline"
          size={64}
          color={Colors.error}
          accessible={true}
          accessibilityLabel="Error alert icon"
        />
        <Text
          style={styles.errorTitle}
          accessible={true}
          accessibilityLabel="Oops, there was an error"
          accessibilityRole="text"
        >
          Oops!
        </Text>
        <Text
          style={styles.errorText}
          accessible={true}
          accessibilityLabel={error || 'Failed to load results'}
          accessibilityRole="text"
        >
          {error || 'Failed to load results'}
        </Text>
        <TouchableOpacity
          style={styles.retryButton}
          onPress={fetchResults}
          accessible={true}
          accessibilityLabel="Try loading results again"
          accessibilityHint="Double tap to retry loading quiz results"
          accessibilityRole="button"
          testID="retry-load-results-button"
        >
          <Text style={styles.retryButtonText}>Try Again</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const { result, questions, topicPerformance, passed, passThreshold, timeTaken } = resultData;
  const accuracy = result.accuracy || Math.round((result.score / result.total) * 100);

  return (
    <View
      style={[styles.container, { paddingBottom: insets.bottom + Spacing.xl }]}
      accessible={true}
      accessibilityLabel="Quiz results screen"
      accessibilityRole="region"
    >
      {/* Header */}
      <View
        style={styles.header}
        accessible={true}
        accessibilityRole="header"
      >
        <TouchableOpacity
          style={styles.closeButton}
          onPress={onClose}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          accessible={true}
          accessibilityLabel="Close quiz results"
          accessibilityHint="Double tap to close results and return to previous screen"
          accessibilityRole="button"
          testID="close-results-button"
        >
          <Ionicons name="close-outline" size={28} color={Colors.text.primary} />
        </TouchableOpacity>

        <View
          style={styles.titleContainer}
          accessible={true}
          accessibilityRole="region"
        >
          <Text
            style={styles.title}
            accessible={true}
            accessibilityLabel="Quiz Complete! Here's how you performed"
            accessibilityRole="text"
          >
            Quiz Complete!
          </Text>
          <Text
            style={styles.subtitle}
            accessible={true}
            accessibilityLabel="Here's your detailed performance breakdown"
            accessibilityRole="text"
          >
            Here's how you performed
          </Text>
        </View>
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Pass/Fail Status Card */}
        <View
          style={[styles.statusCard, passed ? styles.passedCard : styles.failedCard]}
          accessible={true}
          accessibilityLabel={passed
            ? `Congratulations! You passed with ${accuracy}% accuracy. Score: ${result.score} out of ${result.total}`
            : `Keep learning! You need ${passThreshold}% to pass. Current accuracy: ${accuracy}%. Score: ${result.score} out of ${result.total}`
          }
          accessibilityRole="alert"
          accessibilityLiveRegion="assertive"
        >
          <View
            style={styles.statusIconContainer}
            accessible={true}
            accessibilityLabel={passed ? 'Success trophy icon' : 'Learning icon'}
          >
            <Ionicons
              name={passed ? 'trophy' : 'school-outline'}
              size={48}
              color={passed ? Colors.secondary : Colors.warning}
              accessible={true}
              accessibilityLabel={passed ? 'Trophy icon' : 'School icon'}
            />
          </View>

          <View
            style={styles.statusContent}
            accessible={true}
            accessibilityRole="text"
          >
            <Text
              style={[styles.statusText, passed ? styles.passedText : styles.failedText]}
              accessible={true}
              accessibilityLabel={passed ? 'Congratulations!' : 'Keep Learning!'}
              accessibilityRole="text"
            >
              {passed ? 'Congratulations!' : 'Keep Learning!'}
            </Text>
            <Text
              style={styles.statusSubtext}
              accessible={true}
              accessibilityLabel={passed
                ? `You passed with ${accuracy}% accuracy`
                : `You need ${passThreshold}% to pass. Try again!`
              }
              accessibilityRole="text"
            >
              {passed
                ? `You passed with ${accuracy}% accuracy`
                : `You need ${passThreshold}% to pass. Try again!`}
            </Text>
          </View>

          <View
            style={styles.scoreBadge}
            accessible={true}
            accessibilityLabel={`Score: ${result.score} out of ${result.total}`}
            accessibilityRole="text"
          >
            <Text
              style={styles.scoreNumber}
              accessible={true}
              accessibilityLabel={`${result.score} points`}
            >
              {result.score}
            </Text>
            <Text
              style={styles.scoreDivider}
              accessible={false}
            >
              /
            </Text>
            <Text
              style={styles.scoreTotal}
              accessible={true}
              accessibilityLabel={`out of ${result.total} total points`}
            >
              {result.total}
            </Text>
          </View>
        </View>

        {/* Performance Metrics */}
        <View
          style={styles.metricsSection}
          accessible={true}
          accessibilityLabel="Performance metrics section"
          accessibilityRole="region"
        >
          <Text
            style={styles.sectionTitle}
            accessible={true}
            accessibilityLabel="Performance Metrics"
            accessibilityRole="header"
          >
            Performance Metrics
          </Text>

          <View
            style={styles.metricsGrid}
            accessible={true}
            accessibilityRole="grid"
          >
            {/* Accuracy */}
            <View
              style={styles.metricCard}
              accessible={true}
              accessibilityLabel={`Accuracy: ${accuracy} percent`}
              accessibilityRole="text"
            >
              <View
                style={styles.metricIconContainer}
                accessible={true}
                accessibilityLabel="Target icon"
              >
                <Ionicons name="target-outline" size={24} color={Colors.primary} />
              </View>
              <Text
                style={styles.metricValue}
                accessible={true}
                accessibilityLabel={`${accuracy} percent`}
              >
                {accuracy}%
              </Text>
              <Text
                style={styles.metricLabel}
                accessible={true}
                accessibilityLabel="Accuracy"
              >
                Accuracy
              </Text>
            </View>

            {/* Time Taken */}
            <View
              style={styles.metricCard}
              accessible={true}
              accessibilityLabel={`Time taken: ${timeTaken}`}
              accessibilityRole="text"
            >
              <View
                style={styles.metricIconContainer}
                accessible={true}
                accessibilityLabel="Clock icon"
              >
                <Ionicons name="time-outline" size={24} color={Colors.primary} />
              </View>
              <Text
                style={styles.metricValue}
                accessible={true}
                accessibilityLabel={timeTaken}
              >
                {timeTaken}
              </Text>
              <Text
                style={styles.metricLabel}
                accessible={true}
                accessibilityLabel="Time taken"
              >
                Time
              </Text>
            </View>

            {/* Correct Answers */}
            <View
              style={styles.metricCard}
              accessible={true}
              accessibilityLabel={`${result.score} correct answers`}
              accessibilityRole="text"
            >
              <View
                style={styles.metricIconContainer}
                accessible={true}
                accessibilityLabel="Checkmark icon"
              >
                <Ionicons name="checkmark-circle-outline" size={24} color={Colors.secondary} />
              </View>
              <Text
                style={styles.metricValue}
                accessible={true}
                accessibilityLabel={`${result.score} correct`}
              >
                {result.score}
              </Text>
              <Text
                style={styles.metricLabel}
                accessible={true}
                accessibilityLabel="Correct answers"
              >
                Correct
              </Text>
            </View>

            {/* Wrong Answers */}
            <View
              style={styles.metricCard}
              accessible={true}
              accessibilityLabel={`${result.total - result.score} incorrect answers`}
              accessibilityRole="text"
            >
              <View
                style={styles.metricIconContainer}
                accessible={true}
                accessibilityLabel="Close icon"
              >
                <Ionicons name="close-circle-outline" size={24} color={Colors.error} />
              </View>
              <Text
                style={styles.metricValue}
                accessible={true}
                accessibilityLabel={`${result.total - result.score} incorrect`}
              >
                {result.total - result.score}
              </Text>
              <Text
                style={styles.metricLabel}
                accessible={true}
                accessibilityLabel="Incorrect answers"
              >
                Wrong
              </Text>
            </View>
          </View>
        </View>

        {/* Topic Performance */}
        {topicPerformance.length > 0 && (
          <View
            style={styles.topicsSection}
            accessible={true}
            accessibilityLabel="Topic performance section"
            accessibilityRole="region"
          >
            <Text
              style={styles.sectionTitle}
              accessible={true}
              accessibilityLabel="Topic Performance"
              accessibilityRole="header"
            >
              Topic Performance
            </Text>

            {topicPerformance.map((topic, index) => (
              <View
                key={index}
                style={styles.topicCard}
                accessible={true}
                accessibilityLabel={`${topic.topic}: ${topic.accuracy} percent accuracy. ${topic.correct} out of ${topic.total} questions correct. ${topic.accuracy >= 70 ? 'Good performance' : 'Needs improvement'}`}
                accessibilityRole="text"
              >
                <View
                  style={styles.topicHeader}
                  accessible={true}
                  accessibilityRole="region"
                >
                  <Text
                    style={styles.topicName}
                    accessible={true}
                    accessibilityLabel={`Topic: ${topic.topic}`}
                  >
                    {topic.topic}
                  </Text>
                  <Text
                    style={[
                      styles.topicAccuracy,
                      topic.accuracy >= 70 ? styles.highAccuracy : styles.lowAccuracy
                    ]}
                    accessible={true}
                    accessibilityLabel={`${topic.accuracy} percent accuracy${topic.accuracy >= 70 ? ', high accuracy' : ', low accuracy'}`}
                  >
                    {topic.accuracy}%
                  </Text>
                </View>

                <View
                  style={styles.topicProgressBar}
                  accessible={true}
                  accessibilityRole="progressbar"
                  accessibilityValue={{ min: 0, max: 100, now: topic.accuracy }}
                >
                  <View
                    style={[
                      styles.topicProgressFill,
                      {
                        width: `${topic.accuracy}%`,
                        backgroundColor: topic.accuracy >= 70 ? Colors.secondary : Colors.error,
                      },
                    ]}
                  />
                </View>

                <Text
                  style={styles.topicStats}
                  accessible={true}
                  accessibilityLabel={`${topic.correct} out of ${topic.total} questions correct`}
                >
                  {topic.correct} out of {topic.total} correct
                </Text>
              </View>
            ))}
          </View>
        )}

        {/* Answer Review */}
        <View
          style={styles.reviewSection}
          accessible={true}
          accessibilityLabel="Answer review section"
          accessibilityRole="region"
        >
          <Text
            style={styles.sectionTitle}
            accessible={true}
            accessibilityLabel="Answer Review"
            accessibilityRole="header"
          >
            Answer Review
          </Text>

          {questions.map((question, index) => {
            const isCorrect = question.userAnswer === question.correctAnswer;
            const isSelected = selectedAnswer === index;

            return (
              <TouchableOpacity
                key={index}
                style={[styles.questionCard, isSelected && styles.questionCardExpanded]}
                onPress={() => handleAnswerPress(index)}
                activeOpacity={0.7}
                accessible={true}
                accessibilityLabel={`Question ${index + 1}: ${isCorrect ? 'Correct' : 'Incorrect'}. ${isSelected ? 'Expanded' : 'Collapsed'}`}
                accessibilityHint={isSelected ? 'Double tap to collapse details' : 'Double tap to expand details'}
                accessibilityRole="button"
                accessibilityState={{ expanded: isSelected, selected: isSelected }}
              >
                <View
                  style={styles.questionHeader}
                  accessible={true}
                  accessibilityRole="region"
                >
                  <View
                    style={[styles.answerIndicator, isCorrect ? styles.correctIndicator : styles.wrongIndicator]}
                    accessible={true}
                    accessibilityLabel={isCorrect ? 'Correct answer indicator' : 'Incorrect answer indicator'}
                  >
                    <Ionicons
                      name={isCorrect ? 'checkmark' : 'close'}
                      size={16}
                      color={Colors.background.secondary}
                      accessible={true}
                      accessibilityLabel={isCorrect ? 'Checkmark' : 'Cross'}
                    />
                  </View>

                  <Text
                    style={styles.questionNumber}
                    accessible={true}
                    accessibilityLabel={`Question ${index + 1}`}
                  >
                    Question {index + 1}
                  </Text>

                  {!isSelected && (
                    <Ionicons
                      name="chevron-down"
                      size={20}
                      color={Colors.text.secondary}
                      accessible={true}
                      accessibilityLabel="Collapsed"
                    />
                  )}
                  {isSelected && (
                    <Ionicons name="chevron-up" size={20} color={Colors.text.secondary} />
                  )}
                </View>

                {isSelected && (
                  <View style={styles.questionDetails}>
                    <Text style={styles.questionText}>{question.question}</Text>

                    <View style={styles.answerOptions}>
                      {question.options?.map((option, optIndex) => {
                        const isCorrectAnswer = option === question.correctAnswer;
                        const isUserAnswer = option === question.userAnswer;

                        return (
                          <View
                            key={optIndex}
                            style={[
                              styles.option,
                              isCorrectAnswer && styles.correctOption,
                              isUserAnswer && !isCorrectAnswer && styles.wrongOption,
                            ]}
                          >
                            <View style={[styles.optionBullet,
                              (isCorrectAnswer || isUserAnswer) && styles.optionBulletSelected]} />
                            <Text style={[
                              styles.optionText,
                              (isCorrectAnswer || isUserAnswer) && styles.optionTextSelected
                            ]}>
                              {option}
                            </Text>
                            {isCorrectAnswer && (
                              <Ionicons name="checkmark-circle" size={20} color={Colors.secondary} />
                            )}
                            {isUserAnswer && !isCorrectAnswer && (
                              <Ionicons name="close-circle" size={20} color={Colors.error} />
                            )}
                          </View>
                        );
                      })}
                    </View>

                    {question.explanation && (
                      <View style={styles.explanationBox}>
                        <Ionicons name="bulb-outline" size={16} color={Colors.warning} />
                        <Text style={styles.explanationText}>{question.explanation}</Text>
                      </View>
                    )}
                  </View>
                )}
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Leaderboard Button */}
        {showLeaderboard && sessionCode && (
          <TouchableOpacity
            style={styles.leaderboardButton}
            onPress={handleViewLeaderboard}
            accessible={true}
            accessibilityLabel="View leaderboard"
            accessibilityHint="Double tap to see how you rank against other quiz takers"
            accessibilityRole="button"
            testID="view-leaderboard-button"
          >
            <Ionicons
              name="podium-outline"
              size={24}
              color={Colors.primary}
              accessible={true}
              accessibilityLabel="Podium icon"
            />
            <Text
              style={styles.leaderboardButtonText}
              accessible={true}
              accessibilityLabel="View Leaderboard"
            >
              View Leaderboard
            </Text>
            <Ionicons
              name="chevron-forward"
              size={20}
              color={Colors.primary}
              accessible={true}
              accessibilityLabel="Forward arrow"
            />
          </TouchableOpacity>
        )}
      </ScrollView>

      {/* Action Buttons */}
      <View
        style={styles.actionButtons}
        accessible={true}
        accessibilityLabel="Quiz result actions"
        accessibilityRole="toolbar"
      >
        {!passed && onRetry && (
          <TouchableOpacity
            style={[styles.actionButton, styles.retryActionButton]}
            onPress={handleRetry}
            accessible={true}
            accessibilityLabel="Retry quiz"
            accessibilityHint="Double tap to retry this quiz and improve your score"
            accessibilityRole="button"
            testID="retry-quiz-button"
          >
            <Ionicons
              name="refresh-outline"
              size={20}
              color={Colors.primary}
              accessible={true}
              accessibilityLabel="Refresh icon"
            />
            <Text
              style={styles.retryActionText}
              accessible={true}
              accessibilityLabel="Retry Quiz"
            >
              Retry Quiz
            </Text>
          </TouchableOpacity>
        )}

        <TouchableOpacity
          style={[styles.actionButton, styles.continueActionButton]}
          onPress={handleContinue}
          accessible={true}
          accessibilityLabel={passed ? 'Continue learning' : 'Back to dashboard'}
          accessibilityHint={passed ? 'Double tap to continue with your learning journey' : 'Double tap to return to the dashboard'}
          accessibilityRole="button"
          testID="continue-button"
        >
          <Text
            style={styles.continueActionText}
            accessible={true}
            accessibilityLabel={passed ? 'Continue Learning' : 'Back to Dashboard'}
          >
            {passed ? 'Continue Learning' : 'Back to Dashboard'}
          </Text>
          <Ionicons
            name="arrow-forward"
            size={20}
            color={Colors.background.secondary}
            accessible={true}
            accessibilityLabel="Forward arrow"
          />
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background.primary,
  },
  centerContent: {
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
  errorTitle: {
    ...Typography.display,
    fontSize: Typography.display.fontSize.title,
    color: Colors.text.primary,
    marginTop: Spacing.lg,
    marginBottom: Spacing.sm,
  },
  errorText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    color: Colors.text.secondary,
    textAlign: 'center',
    marginBottom: Spacing.xl,
  },
  retryButton: {
    backgroundColor: Colors.primary,
    borderRadius: BorderRadius.pill,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.xl,
    ...Shadows.medium,
  },
  retryButtonText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.large,
    color: Colors.background.secondary,
    fontWeight: '700',
  },
  header: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.md,
  },
  closeButton: {
    alignSelf: 'flex-end',
    padding: Spacing.xs,
  },
  titleContainer: {
    marginTop: Spacing.md,
    alignItems: 'center',
  },
  title: {
    ...Typography.display,
    fontSize: Typography.display.fontSize.title,
    color: Colors.text.primary,
    fontWeight: '700',
    textAlign: 'center',
  },
  subtitle: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    color: Colors.text.secondary,
    textAlign: 'center',
    marginTop: Spacing.xs,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
  },
  statusCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: BorderRadius.xl,
    padding: Spacing.lg,
    marginBottom: Spacing.lg,
    ...Shadows.large,
  },
  passedCard: {
    backgroundColor: Colors.secondaryLight + '20',
    borderWidth: 2,
    borderColor: Colors.secondary,
  },
  failedCard: {
    backgroundColor: Colors.warningLight + '20',
    borderWidth: 2,
    borderColor: Colors.warning,
  },
  statusIconContainer: {
    width: 64,
    height: 64,
    borderRadius: BorderRadius.lg,
    backgroundColor: Colors.background.secondary,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: Spacing.md,
  },
  statusContent: {
    flex: 1,
  },
  statusText: {
    ...Typography.display,
    fontSize: Typography.display.fontSize.subtitle,
    fontWeight: '700',
    marginBottom: Spacing.xs,
  },
  passedText: {
    color: Colors.secondaryDark,
  },
  failedText: {
    color: Colors.warningDark,
  },
  statusSubtext: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    color: Colors.text.secondary,
  },
  scoreBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.lg,
    padding: Spacing.sm,
    paddingHorizontal: Spacing.md,
  },
  scoreNumber: {
    ...Typography.display,
    fontSize: 28,
    color: Colors.primary,
    fontWeight: '700',
  },
  scoreDivider: {
    ...Typography.body,
    fontSize: 20,
    color: Colors.text.tertiary,
    marginHorizontal: Spacing.xs,
  },
  scoreTotal: {
    ...Typography.body,
    fontSize: 18,
    color: Colors.text.secondary,
  },
  metricsSection: {
    marginBottom: Spacing.lg,
  },
  sectionTitle: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.large,
    color: Colors.text.primary,
    fontWeight: '700',
    marginBottom: Spacing.md,
  },
  metricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginHorizontal: -Spacing.sm,
  },
  metricCard: {
    width: (SCREEN_WIDTH - Spacing.lg * 2 - Spacing.sm * 2) / 2,
    marginHorizontal: Spacing.sm,
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    alignItems: 'center',
    marginBottom: Spacing.md,
    ...Shadows.small,
  },
  metricIconContainer: {
    width: 40,
    height: 40,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  metricValue: {
    ...Typography.display,
    fontSize: 24,
    color: Colors.text.primary,
    fontWeight: '700',
    marginBottom: Spacing.xs,
  },
  metricLabel: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    color: Colors.text.secondary,
  },
  topicsSection: {
    marginBottom: Spacing.lg,
  },
  topicCard: {
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    marginBottom: Spacing.sm,
    ...Shadows.small,
  },
  topicHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  topicName: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    color: Colors.text.primary,
    fontWeight: '600',
    flex: 1,
  },
  topicAccuracy: {
    ...Typography.display,
    fontSize: 18,
    fontWeight: '700',
  },
  highAccuracy: {
    color: Colors.secondary,
  },
  lowAccuracy: {
    color: Colors.error,
  },
  topicProgressBar: {
    height: 8,
    backgroundColor: Colors.ui.divider,
    borderRadius: BorderRadius.pill,
    overflow: 'hidden',
    marginBottom: Spacing.xs,
  },
  topicProgressFill: {
    height: '100%',
    borderRadius: BorderRadius.pill,
  },
  topicStats: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    color: Colors.text.tertiary,
  },
  reviewSection: {
    marginBottom: Spacing.lg,
  },
  questionCard: {
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.lg,
    marginBottom: Spacing.sm,
    ...Shadows.small,
    overflow: 'hidden',
  },
  questionCardExpanded: {
    ...Shadows.medium,
  },
  questionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.md,
  },
  answerIndicator: {
    width: 24,
    height: 24,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: Spacing.sm,
  },
  correctIndicator: {
    backgroundColor: Colors.secondary,
  },
  wrongIndicator: {
    backgroundColor: Colors.error,
  },
  questionNumber: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    color: Colors.text.primary,
    fontWeight: '600',
    flex: 1,
  },
  questionDetails: {
    paddingHorizontal: Spacing.md,
    paddingBottom: Spacing.md,
  },
  questionText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    color: Colors.text.primary,
    marginBottom: Spacing.md,
    lineHeight: 22,
  },
  answerOptions: {
    marginBottom: Spacing.md,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.background.primary,
    borderRadius: BorderRadius.md,
    padding: Spacing.sm,
    paddingHorizontal: Spacing.md,
    marginBottom: Spacing.xs,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  correctOption: {
    backgroundColor: Colors.secondaryLight + '30',
    borderColor: Colors.secondary,
  },
  wrongOption: {
    backgroundColor: Colors.error + '10',
    borderColor: Colors.error,
  },
  optionBullet: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.ui.border,
    marginRight: Spacing.sm,
  },
  optionBulletSelected: {
    backgroundColor: Colors.primary,
  },
  optionText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    color: Colors.text.primary,
    flex: 1,
  },
  optionTextSelected: {
    fontWeight: '600',
  },
  explanationBox: {
    flexDirection: 'row',
    backgroundColor: Colors.warningLight + '20',
    borderRadius: BorderRadius.md,
    padding: Spacing.sm,
    alignItems: 'flex-start',
  },
  explanationText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    color: Colors.text.primary,
    marginLeft: Spacing.sm,
    flex: 1,
    lineHeight: 18,
  },
  leaderboardButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.primaryLight + '30',
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    marginBottom: Spacing.md,
    borderWidth: 2,
    borderColor: Colors.primaryLight,
  },
  leaderboardButtonText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    color: Colors.primary,
    fontWeight: '600',
    marginHorizontal: Spacing.sm,
  },
  actionButtons: {
    flexDirection: 'row',
    paddingHorizontal: Spacing.lg,
    gap: Spacing.md,
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: BorderRadius.pill,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.lg,
    minHeight: 56,
    gap: Spacing.sm,
  },
  retryActionButton: {
    backgroundColor: Colors.background.secondary,
    borderWidth: 2,
    borderColor: Colors.primary,
  },
  retryActionText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    color: Colors.primary,
    fontWeight: '700',
  },
  continueActionButton: {
    backgroundColor: Colors.primary,
    ...Shadows.medium,
  },
  continueActionText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    color: Colors.background.secondary,
    fontWeight: '700',
  },
});
