/**
 * Quiz Result Details Screen
 *
 * Shows detailed information about a completed quiz from the database.
 * Displays performance metrics, questions with answers, and AI analysis.
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  TouchableOpacity,
  Modal,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors, Spacing, BorderRadius } from '@/styles/theme';
import { quizApi } from '@/lib/api/client';
import { QuizShareButton } from '@/components/QuizShareButton';
import { QuestionExplanationModal } from '@/components/QuestionExplanationModal';
import QuizLeaderboard from '@/components/QuizLeaderboard';
import { useQuizLeaderboard } from '@/hooks/useQuizLeaderboard';

interface QuizResultDetail {
  id: string;
  topic: string;
  subtopics: string[];
  score: number;
  totalQuestions: number;
  accuracy: number;
  timeSpent?: number;
  questions: any[];
  failedQuestionIds: string[];
  failedConcepts?: any;
  createdAt: string;
  analysis?: {
    bestTopics: string[];
    needsImprovement: string[];
    aiSuggestions: string[];
    detailedAnalysis: string;
    strengthsAnalysis: string;
  };
}

export default function QuizResultDetailsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { resultId } = useLocalSearchParams();

  const [quizResult, setQuizResult] = useState<QuizResultDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | 'incorrect'>('all');
  const [selectedQuestion, setSelectedQuestion] = useState<any>(null);
  const [showExplanationModal, setShowExplanationModal] = useState(false);
  const [showLeaderboard, setShowLeaderboard] = useState(false);

  // Leaderboard functionality
  const {
    leaderboard,
    currentTimeRange,
    loading: leaderboardLoading,
    error: leaderboardError,
    fetchLeaderboard,
    fetchScoreComparison,
    handleTimeRangeChange,
    retry: retryLeaderboard,
  } = useQuizLeaderboard({
    quizId: resultId,
    initialTimeRange: 'all',
    autoFetch: true,
    useMockData: __DEV__,
  });

  useEffect(() => {
    const fetchQuizResult = async () => {
      if (!resultId) {
        setError('Quiz result ID not provided');
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        // Get all results and find the specific one
        const response = await quizApi.getResults();

        if (response.success && response.quizResults) {
          const result = response.quizResults.find((r: any) => r.id === resultId);

          if (result) {
            setQuizResult(result);
          } else {
            setError('Quiz result not found');
          }
        } else {
          setError('Failed to fetch quiz results');
        }
      } catch (err: any) {
        setError(err.message || 'Failed to load quiz details');
        console.error('Error fetching quiz result:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchQuizResult();
  }, [resultId]);

  const formatTime = (seconds?: number) => {
    if (!seconds) return 'N/A';
    const minutes = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return minutes > 0 ? `${minutes}m ${secs}s` : `${secs}s`;
  };

  const formatDate = (dateString: string) => {
    try {
      const date = new Date(dateString);
      return date.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return dateString;
    }
  };

  const handleViewExplanation = (question: any) => {
    setSelectedQuestion(question);
    setShowExplanationModal(true);
  };

  const handleCloseExplanation = () => {
    setShowExplanationModal(false);
    setSelectedQuestion(null);
  };

  const getUserRankingHighlight = () => {
    if (!leaderboard?.currentUserPosition) return null;

    const { currentUserPosition } = leaderboard;
    const { rank, percentile, score, accuracy } = currentUserPosition;

    // Determine ranking category
    let rankCategory = 'bronze';
    let rankMessage = 'Keep practicing!';
    let rankColor = '#CD7F32'; // bronze

    if (rank <= 3) {
      rankCategory = 'gold';
      rankMessage = 'Excellent! Top performer!';
      rankColor = '#FFD700'; // gold
    } else if (rank <= 10) {
      rankCategory = 'silver';
      rankMessage = 'Great job! Top 10!';
      rankColor = '#C0C0C0'; // silver
    } else if (percentile >= 75) {
      rankCategory = 'silver';
      rankMessage = 'Top 25% performer!';
      rankColor = '#C0C0C0'; // silver
    } else if (percentile >= 50) {
      rankCategory = 'bronze';
      rankMessage = 'Above average!';
      rankColor = '#CD7F32'; // bronze
    }

    return {
      rank,
      percentile,
      score,
      accuracy,
      rankCategory,
      rankMessage,
      rankColor,
    };
  };

  const handleOpenLeaderboard = () => {
    setShowLeaderboard(true);
    if (!leaderboard) {
      fetchLeaderboard();
    }
  };

  const handleViewFullLeaderboard = () => {
    router.push(`/quiz-leaderboard/${resultId}`);
  };

  if (loading) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </View>
    );
  }

  if (error || !quizResult) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <View style={styles.errorContainer}>
          <Ionicons name="alert-circle" size={60} color={Colors.error} />
          <Text style={styles.errorTitle}>Error</Text>
          <Text style={styles.errorMessage}>{error || 'Quiz result not found'}</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Back Button */}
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
        <Ionicons name="arrow-back" size={24} color={Colors.text.primary} />
      </TouchableOpacity>

      <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.topic}>{quizResult.topic}</Text>
          <Text style={styles.date}>{formatDate(quizResult.createdAt)}</Text>
        </View>

        {/* Score Card */}
        <View style={styles.scoreCard}>
          <View style={styles.scoreContainer}>
            <Text style={styles.score}>{quizResult.score}</Text>
            <Text style={styles.scoreLabel}>out of {quizResult.totalQuestions}</Text>
          </View>
          <View style={styles.accuracyBadge}>
            <Text style={styles.accuracyText}>{quizResult.accuracy.toFixed(1)}%</Text>
          </View>
        </View>

        {/* Stats Grid */}
        <View style={styles.statsGrid}>
          <View style={styles.statItem}>
            <Ionicons name="time-outline" size={24} color={Colors.primary} />
            <Text style={styles.statValue}>{formatTime(quizResult.timeSpent)}</Text>
            <Text style={styles.statLabel}>Time Spent</Text>
          </View>
          <View style={styles.statItem}>
            <Ionicons name="checkmark-circle" size={24} color="#10B981" />
            <Text style={styles.statValue}>{quizResult.score}</Text>
            <Text style={styles.statLabel}>Correct</Text>
          </View>
          <View style={styles.statItem}>
            <Ionicons name="close-circle" size={24} color="#EF4444" />
            <Text style={styles.statValue}>{quizResult.totalQuestions - quizResult.score}</Text>
            <Text style={styles.statLabel}>Incorrect</Text>
          </View>
        </View>

        {/* Leaderboard Ranking Highlight */}
        {leaderboardLoading ? (
          <View style={styles.leaderboardHighlight}>
            <ActivityIndicator size="small" color={Colors.primary} />
            <Text style={styles.leaderboardLoadingText}>Loading rankings...</Text>
          </View>
        ) : leaderboardError ? (
          <View style={styles.leaderboardHighlight}>
            <Ionicons name="alert-circle-outline" size={20} color={Colors.error} />
            <Text style={styles.leaderboardErrorText}>Ranking unavailable</Text>
            <TouchableOpacity onPress={retryLeaderboard} style={styles.retryLink}>
              <Text style={styles.retryLinkText}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : leaderboard?.currentUserPosition ? (
          <TouchableOpacity
            style={styles.leaderboardHighlight}
            onPress={handleOpenLeaderboard}
            activeOpacity={0.8}
          >
            <View style={styles.leaderboardHighlightHeader}>
              <View style={styles.leaderboardHighlightLeft}>
                <Ionicons name="trophy" size={24} color={Colors.primary} />
                <View style={styles.leaderboardTitle}>
                  <Text style={styles.leaderboardTitleText}>Your Ranking</Text>
                  {getUserRankingHighlight() && (
                    <Text style={[styles.leaderboardMessage, { color: getUserRankingHighlight()!.rankColor }]}>
                      {getUserRankingHighlight()!.rankMessage}
                    </Text>
                  )}
                </View>
              </View>
              <Ionicons name="chevron-forward" size={20} color={Colors.text.secondary} />
            </View>

            {getUserRankingHighlight() && (
              <View style={styles.leaderboardStats}>
                <View style={styles.leaderboardStat}>
                  <Text style={[styles.leaderboardStatValue, { color: getUserRankingHighlight()!.rankColor }]}>
                    #{getUserRankingHighlight()!.rank}
                  </Text>
                  <Text style={styles.leaderboardStatLabel}>Rank</Text>
                </View>
                <View style={styles.leaderboardStatDivider} />
                <View style={styles.leaderboardStat}>
                  <Text style={styles.leaderboardStatValue}>{getUserRankingHighlight()!.percentile}%</Text>
                  <Text style={styles.leaderboardStatLabel}>Percentile</Text>
                </View>
                <View style={styles.leaderboardStatDivider} />
                <View style={styles.leaderboardStat}>
                  <Text style={styles.leaderboardStatValue}>{leaderboard.totalParticipants}</Text>
                  <Text style={styles.leaderboardStatLabel}>Participants</Text>
                </View>
              </View>
            )}
          </TouchableOpacity>
        ) : null}

        {/* Subtopics */}
        {quizResult.subtopics && quizResult.subtopics.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Topics Covered</Text>
            <View style={styles.subtopicsContainer}>
              {quizResult.subtopics.map((subtopic, index) => (
                <View key={index} style={styles.subtopicTag}>
                  <Text style={styles.subtopicText}>{subtopic}</Text>
                </View>
              ))}
            </View>
          </View>
        )}

        {/* Question Review Section */}
        <View style={styles.section}>
          <View style={styles.filterButtons}>
            <TouchableOpacity
              style={[styles.filterButton, filter === 'all' && styles.filterButtonActive]}
              onPress={() => setFilter('all')}
              activeOpacity={0.8}
            >
              <Text style={styles.filterButtonText}>All Answers</Text>
            </TouchableOpacity>

            {quizResult.totalQuestions - quizResult.score > 0 && (
              <TouchableOpacity
                style={[styles.filterButton, filter === 'incorrect' && styles.filterButtonActive]}
                onPress={() => setFilter('incorrect')}
                activeOpacity={0.8}
              >
                <Text style={styles.filterButtonText}>Incorrect Only</Text>
              </TouchableOpacity>
            )}
          </View>

          {quizResult.questions && quizResult.questions.length > 0 ? (
            <View style={styles.questionsReview}>
              {quizResult.questions
                .filter((q: any, index: number) => {
                  const isCorrect = q.userAnswer === q.correctAnswer || q.selectedAnswer === q.correctAnswer;
                  return filter === 'all' || !isCorrect;
                })
                .map((question: any, index: number) => {
                  const isCorrect = question.userAnswer === question.correctAnswer || question.selectedAnswer === question.correctAnswer;
                  const userAnswer = question.userAnswer || question.selectedAnswer || 'Not answered';

                  return (
                    <View key={index} style={styles.questionReviewItem}>
                      <View style={[
                        styles.questionReviewHeader,
                        isCorrect ? styles.questionReviewHeaderCorrect : styles.questionReviewHeaderIncorrect
                      ]}>
                        <Ionicons
                          name={isCorrect ? "checkmark-circle" : "close-circle"}
                          size={20}
                          color={isCorrect ? "#10B981" : "#EF4444"}
                        />
                        <Text style={styles.questionNumber}>Question {index + 1}</Text>
                      </View>
                      <Text style={styles.reviewQuestionText}>{question.question}</Text>
                      <View style={styles.answerReview}>
                        <View style={styles.answerRow}>
                          <Text style={styles.answerLabel}>Your Answer:</Text>
                          <Text style={[
                            styles.answerValue,
                            !isCorrect && styles.answerValueIncorrect
                          ]}>
                            {userAnswer}
                          </Text>
                        </View>
                        {!isCorrect && question.correctAnswer && (
                          <View style={styles.correctAnswerRow}>
                            <Text style={styles.answerLabel}>Correct Answer:</Text>
                            <Text style={styles.answerValueCorrect}>
                              {question.correctAnswer}
                            </Text>
                          </View>
                        )}
                        {question.explanation && (
                          <View style={styles.explanationContainer}>
                            <Text style={styles.explanationLabel}>Explanation:</Text>
                            <Text style={styles.explanationText}>{question.explanation}</Text>
                          </View>
                        )}
                      </View>
                    </View>
                  );
                })}
            </View>
          ) : (
            <View style={styles.reviewPlaceholder}>
              <Ionicons name="list" size={48} color={Colors.text.tertiary} />
              <Text style={styles.reviewPlaceholderText}>No questions to review</Text>
            </View>
          )}
        </View>

        {/* AI Analysis */}
        {quizResult.analysis && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>AI Analysis</Text>

            {quizResult.analysis.bestTopics && quizResult.analysis.bestTopics.length > 0 && (
              <View style={styles.analysisSection}>
                <View style={styles.analysisHeader}>
                  <Ionicons name="trophy" size={20} color="#10B981" />
                  <Text style={styles.analysisTitle}>Strengths</Text>
                </View>
                {quizResult.analysis.bestTopics.map((topic, index) => (
                  <Text key={index} style={styles.analysisItem}>• {topic}</Text>
                ))}
              </View>
            )}

            {quizResult.analysis.needsImprovement && quizResult.analysis.needsImprovement.length > 0 && (
              <View style={styles.analysisSection}>
                <View style={styles.analysisHeader}>
                  <Ionicons name="trending-up" size={20} color="#F59E0B" />
                  <Text style={styles.analysisTitle}>Areas for Improvement</Text>
                </View>
                {quizResult.analysis.needsImprovement.map((topic, index) => (
                  <Text key={index} style={styles.analysisItem}>• {topic}</Text>
                ))}
              </View>
            )}

            {quizResult.analysis.aiSuggestions && quizResult.analysis.aiSuggestions.length > 0 && (
              <View style={styles.analysisSection}>
                <View style={styles.analysisHeader}>
                  <Ionicons name="bulb" size={20} color={Colors.primary} />
                  <Text style={styles.analysisTitle}>Suggestions</Text>
                </View>
                {quizResult.analysis.aiSuggestions.map((suggestion, index) => (
                  <Text key={index} style={styles.analysisItem}>• {suggestion}</Text>
                ))}
              </View>
            )}

            {quizResult.analysis.detailedAnalysis && (
              <View style={styles.analysisSection}>
                <Text style={styles.detailedAnalysisText}>
                  {quizResult.analysis.detailedAnalysis}
                </Text>
              </View>
            )}
          </View>
        )}
      </ScrollView>

      {/* Action Buttons */}
      <View style={[styles.actionButtonsContainer, { paddingBottom: insets.bottom + Spacing.md }]}>
        {/* Leaderboard Button */}
        <TouchableOpacity
          style={[styles.leaderboardButton, leaderboard?.currentUserPosition && styles.leaderboardButtonWithData]}
          onPress={handleOpenLeaderboard}
          activeOpacity={0.8}
        >
          <Ionicons name="trophy" size={20} color={Colors.primary} />
          <View style={styles.leaderbuttonContent}>
            <Text style={styles.leaderboardButtonText}>View Leaderboard</Text>
            {leaderboard?.currentUserPosition && (
              <Text style={styles.leaderbuttonSubtext}>
                You're #{leaderboard.currentUserPosition.rank}
              </Text>
            )}
          </View>
        </TouchableOpacity>

        {/* Share Button */}
        <View style={styles.shareButtonWrapper}>
          <QuizShareButton
            shareData={{
              quizTitle: quizResult?.topic || 'Quiz Results',
              score: quizResult?.score || 0,
              totalQuestions: quizResult?.totalQuestions || 0,
              percentage: quizResult?.accuracy || 0,
              timeTaken: quizResult?.timeSpent || 0,
              completedAt: quizResult?.createdAt || '',
              topics: quizResult?.subtopics,
              analysis: quizResult?.analysis ? {
                strengths: quizResult.analysis.bestTopics,
                improvements: quizResult.analysis.needsImprovement,
              suggestions: quizResult.analysis.aiSuggestions
            } : undefined,
            resultUrl: `https://learnrithm.com/quiz/results/${quizResult?.id}`,
            appUrl: 'https://learnrithm.com'
          }}
          title="Share Results"
          variant="primary"
          style={styles.shareButton}
        />
        </View>
      </View>

      {/* Leaderboard Modal */}
      <Modal
        visible={showLeaderboard}
        animationType="slide"
        onRequestClose={() => setShowLeaderboard(false)}
      >
        <QuizLeaderboard
          quizId={resultId}
          leaderboard={leaderboard}
          loading={leaderboardLoading}
          error={leaderboardError}
          currentTimeRange={currentTimeRange}
          onTimeRangeChange={handleTimeRangeChange}
          onRetry={retryLeaderboard}
          onClose={() => setShowLeaderboard(false)}
          showScoreComparison={true}
          maxEntries={20}
          highlightCurrentUser={true}
        />
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background.primary,
  },
  backButton: {
    position: 'absolute',
    top: Spacing.xl,
    left: Spacing.md,
    zIndex: 10,
    backgroundColor: Colors.background.secondary,
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: 'rgba(0, 0, 0, 0.1)',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 1,
    shadowRadius: 4,
    elevation: 3,
  },
  scrollView: {
    flex: 1,
    padding: Spacing.md,
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.xl,
  },
  errorTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: Colors.text.primary,
    marginTop: Spacing.md,
  },
  errorMessage: {
    fontSize: 14,
    color: Colors.text.secondary,
    textAlign: 'center',
    marginTop: Spacing.sm,
  },
  header: {
    marginBottom: Spacing.xl,
  },
  topic: {
    fontSize: 28,
    fontWeight: 'bold',
    color: Colors.text.primary,
    marginBottom: Spacing.xs,
  },
  date: {
    fontSize: 14,
    color: Colors.text.secondary,
  },
  scoreCard: {
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.lg,
    padding: Spacing.xl,
    marginBottom: Spacing.xl,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.ui.border,
  },
  scoreContainer: {
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  score: {
    fontSize: 48,
    fontWeight: 'bold',
    color: Colors.text.primary,
  },
  scoreLabel: {
    fontSize: 16,
    color: Colors.text.secondary,
  },
  accuracyBadge: {
    backgroundColor: '#10B981',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.md,
  },
  accuracyText: {
    color: 'white',
    fontSize: 18,
    fontWeight: 'bold',
  },
  statsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: Spacing.xl,
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
    padding: Spacing.md,
  },
  statValue: {
    fontSize: 20,
    fontWeight: 'bold',
    color: Colors.text.primary,
    marginTop: Spacing.xs,
  },
  statLabel: {
    fontSize: 12,
    color: Colors.text.secondary,
    marginTop: Spacing.xs,
  },
  section: {
    marginBottom: Spacing.xl,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: Colors.text.primary,
    marginBottom: Spacing.md,
  },
  subtopicsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  subtopicTag: {
    backgroundColor: Colors.primary + '20',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.md,
  },
  subtopicText: {
    color: Colors.primary,
    fontSize: 12,
    fontWeight: '600',
  },
  analysisSection: {
    marginBottom: Spacing.md,
  },
  analysisHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.sm,
    gap: Spacing.xs,
  },
  analysisTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.text.primary,
  },
  analysisItem: {
    fontSize: 14,
    color: Colors.text.secondary,
    marginBottom: Spacing.xs,
    marginLeft: Spacing.xl + Spacing.xs,
  },
  detailedAnalysisText: {
    fontSize: 14,
    color: Colors.text.secondary,
    lineHeight: 20,
    backgroundColor: Colors.background.secondary,
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.ui.border,
  },
  filterButtons: {
    flexDirection: 'row',
    gap: Spacing.md,
    marginBottom: Spacing.md,
  },
  filterButton: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.background.secondary,
    borderWidth: 1,
    borderColor: Colors.ui.border,
  },
  filterButtonActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  filterButtonText: {
    fontSize: 14,
    color: Colors.text.secondary,
    fontWeight: '600',
  },
  questionsReview: {
    gap: Spacing.md,
  },
  questionReviewItem: {
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.ui.border,
  },
  questionReviewHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginBottom: Spacing.md,
  },
  questionReviewHeaderCorrect: {
    // Default styling
  },
  questionReviewHeaderIncorrect: {
    // Default styling
  },
  questionNumber: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.text.primary,
  },
  reviewQuestionText: {
    fontSize: 15,
    color: Colors.text.primary,
    lineHeight: 22,
    marginBottom: Spacing.md,
  },
  answerReview: {
    gap: Spacing.md,
  },
  answerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
    flexWrap: 'wrap',
  },
  answerLabel: {
    fontSize: 13,
    color: Colors.text.secondary,
    fontWeight: '600',
  },
  answerValue: {
    fontSize: 14,
    color: Colors.text.primary,
    fontWeight: '500',
    flex: 1,
    flexWrap: 'wrap',
  },
  answerValueIncorrect: {
    color: '#EF4444',
  },
  correctAnswerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
    flexWrap: 'wrap',
  },
  answerValueCorrect: {
    fontSize: 14,
    color: '#10B981',
    fontWeight: '600',
    flex: 1,
    flexWrap: 'wrap',
  },
  explanationContainer: {
    backgroundColor: Colors.background.primary,
    padding: Spacing.md,
    borderRadius: BorderRadius.sm,
    marginTop: Spacing.xs,
  },
  explanationLabel: {
    fontSize: 13,
    color: Colors.text.secondary,
    fontWeight: '600',
    marginBottom: Spacing.xs,
  },
  explanationText: {
    fontSize: 13,
    color: Colors.text.primary,
    lineHeight: 18,
  },
  reviewPlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.xl,
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.ui.border,
  },
  actionButtonsContainer: {
    padding: Spacing.md,
    backgroundColor: Colors.background.primary,
    borderTopWidth: 1,
    borderTopColor: Colors.ui.border,
    flexDirection: 'row',
    gap: Spacing.md,
  },
  leaderboardButton: {
    flex: 1,
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    borderWidth: 1,
    borderColor: Colors.ui.border,
  },
  leaderboardButtonWithData: {
    backgroundColor: Colors.primaryLight,
    borderColor: Colors.primary,
  },
  leaderboardButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.primary,
  },
  leaderbuttonContent: {
    flexDirection: 'column',
    alignItems: 'flex-start',
  },
  leaderbuttonSubtext: {
    fontSize: 11,
    color: Colors.text.secondary,
    marginTop: 2,
  },
  leaderboardHighlight: {
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    marginBottom: Spacing.xl,
    borderWidth: 1,
    borderColor: Colors.ui.border,
  },
  leaderboardHighlightHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.md,
  },
  leaderboardHighlightLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    flex: 1,
  },
  leaderboardTitle: {
    flexDirection: 'column',
  },
  leaderboardTitleText: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.text.primary,
  },
  leaderboardMessage: {
    fontSize: 13,
    fontWeight: '600',
    marginTop: 2,
  },
  leaderboardStats: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingTop: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: Colors.ui.border,
  },
  leaderboardStat: {
    alignItems: 'center',
    flex: 1,
  },
  leaderboardStatValue: {
    fontSize: 18,
    fontWeight: '700',
    color: Colors.text.primary,
  },
  leaderboardStatLabel: {
    fontSize: 12,
    color: Colors.text.secondary,
    marginTop: 4,
  },
  leaderboardStatDivider: {
    width: 1,
    height: 30,
    backgroundColor: Colors.ui.divider,
  },
  leaderboardLoadingText: {
    fontSize: 14,
    color: Colors.text.secondary,
    marginLeft: Spacing.md,
  },
  leaderboardErrorText: {
    fontSize: 14,
    color: Colors.error,
    marginLeft: Spacing.md,
  },
  retryLink: {
    marginLeft: Spacing.md,
  },
  retryLinkText: {
    fontSize: 14,
    color: Colors.primary,
    fontWeight: '600',
  },
  shareButtonWrapper: {
    flex: 1,
  },
  shareButtonContainer: {
    padding: Spacing.md,
    backgroundColor: Colors.background.primary,
    borderTopWidth: 1,
    borderTopColor: Colors.ui.border,
  },
  shareButton: {
    width: '100%',
  },
  reviewPlaceholderText: {
    fontSize: 14,
    color: Colors.text.tertiary,
    marginTop: Spacing.md,
  },
});