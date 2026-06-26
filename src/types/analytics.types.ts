/**
 * Quiz Performance Analytics Types
 *
 * Comprehensive types for quiz performance analytics including
 * accuracy trends, topic strengths/weaknesses, and recommendations.
 */

// ============================================================================
// CORE ANALYTICS TYPES
// ============================================================================

export interface QuizPerformanceAnalytics {
  userId: string;
  timeRange: TimeRange;
  generatedAt: string;
  summary: PerformanceSummary;
  accuracyTrends: AccuracyTrends;
  topicAnalysis: TopicAnalysis[];
  performanceCharts: PerformanceCharts;
  recommendations: StudyRecommendation[];
  historicalComparison?: HistoricalComparison;
}

export interface PerformanceSummary {
  totalQuizzesTaken: number;
  totalQuestionsAnswered: number;
  overallAccuracy: number;
  averageTimePerQuestion: number; // in seconds
  totalPointsEarned: number;
  currentLevel: number;
  improvementRate: number; // percentage change from previous period
  strengthsCount: number;
  weaknessesCount: number;
}

export interface AccuracyTrends {
  daily: TrendDataPoint[];
  weekly: TrendDataPoint[];
  monthly: TrendDataPoint[];
  overall: number; // overall trend direction: -1 (declining), 0 (stable), 1 (improving)
}

export interface TrendDataPoint {
  date: string; // ISO date string
  accuracy: number;
  totalQuestions: number;
  correctAnswers: number;
  averageTime: number;
}

export interface TopicAnalysis {
  topic: string;
  totalQuestions: number;
  correctAnswers: number;
  accuracy: number;
  averageTime: number;
  difficulty: 'easy' | 'medium' | 'hard';
  strength: 'strong' | 'moderate' | 'weak';
  trend: 'improving' | 'stable' | 'declining';
  lastQuizDate: string;
  subTopics?: SubTopicAnalysis[];
}

export interface SubTopicAnalysis {
  subTopic: string;
  accuracy: number;
  questionCount: number;
}

export interface PerformanceCharts {
  accuracyOverTime: ChartData;
  topicDistribution: ChartData;
  difficultyBreakdown: ChartData;
  timeVsAccuracy: ChartData;
  streakPattern?: ChartData;
}

export interface ChartData {
  type: 'line' | 'bar' | 'pie' | 'radar' | 'scatter';
  labels: string[];
  datasets: ChartDataset[];
}

export interface ChartDataset {
  label: string;
  data: number[];
  backgroundColor?: string | string[];
  borderColor?: string;
  borderWidth?: number;
  fill?: boolean;
}

export interface StudyRecommendation {
  id: string;
  type: 'improvement' | 'maintenance' | 'challenge' | 'review';
  priority: 'high' | 'medium' | 'low';
  topic: string;
  title: string;
  description: string;
  estimatedStudyTime: number; // in minutes
  resources?: ResourceLink[];
  targetAccuracy?: number;
  currentAccuracy: number;
  actionItems: string[];
}

export interface ResourceLink {
  type: 'video' | 'article' | 'practice' | 'course';
  title: string;
  url?: string;
  duration?: number; // in minutes
}

export interface HistoricalComparison {
  previousPeriod: {
    accuracy: number;
    totalQuizzes: number;
    avgScore: number;
  };
  currentPeriod: {
    accuracy: number;
    totalQuizzes: number;
    avgScore: number;
  };
  change: {
    accuracy: number;
    totalQuizzes: number;
    avgScore: number;
  };
  period: 'week' | 'month' | 'quarter';
}

export interface TimeRange {
  start: string; // ISO date string
  end: string; // ISO date string
  type: 'week' | 'month' | 'quarter' | 'year' | 'all';
}

// ============================================================================
// ANALYTICS CALCULATION TYPES
// ============================================================================

export interface QuizResultForAnalytics {
  quizId: string;
  score: number;
  percentage: number;
  correctAnswers: number;
  incorrectAnswers: number;
  skippedAnswers: number;
  timeTaken: number;
  completedAt: string;
  answers: QuestionAnswerForAnalytics[];
  topic?: string;
  difficulty?: 'easy' | 'medium' | 'hard';
}

export interface QuestionAnswerForAnalytics {
  questionId: string;
  question: string;
  topic?: string;
  difficulty?: 'easy' | 'medium' | 'hard';
  selectedAnswer?: string | number;
  correctAnswer?: string;
  isCorrect: boolean;
  timeTaken?: number;
}

// ============================================================================
// ANALYTICS FILTERS
// ============================================================================

export interface AnalyticsFilter {
  timeRange?: TimeRange;
  topics?: string[];
  difficulty?: 'easy' | 'medium' | 'hard' | 'all';
  minAttempts?: number;
}

// ============================================================================
// ANALYTICS RESPONSE
// ============================================================================

export interface AnalyticsResponse {
  success: boolean;
  data?: QuizPerformanceAnalytics;
  error?: string;
  message?: string;
}

// ============================================================================
// PERFORMANCE INSIGHT TYPES
// ============================================================================

export interface PerformanceInsight {
  type: 'strength' | 'weakness' | 'trend' | 'achievement' | 'recommendation';
  category: string;
  title: string;
  description: string;
  value?: number;
  trend?: 'up' | 'down' | 'stable';
  priority?: 'high' | 'medium' | 'low';
  actionable: boolean;
}

export interface InsightSummary {
  totalInsights: number;
  strengths: number;
  weaknesses: number;
  trends: number;
  achievements: number;
  recommendations: number;
  priority: 'high' | 'medium' | 'low';
}

// ============================================================================
// COMPLETION METRICS
// ============================================================================

export interface CompletionMetrics {
  totalStarted: number;
  totalCompleted: number;
  totalAbandoned: number;
  overallCompletionRate: number;
  averageCompletionTime: number; // in seconds
  averageCompletionPercentage: number;
  completionByTopic: Record<string, {
    started: number;
    completed: number;
    rate: number;
  }>;
  completionByDifficulty: {
    easy: number;
    medium: number;
    hard: number;
  };
}

// ============================================================================
// ANSWER PATTERN METRICS
// ============================================================================

export interface AnswerPatternMetrics {
  totalAnswersTracked: number;
  correctAnswers: number;
  incorrectAnswers: number;
  skippedAnswers: number;
  changedAnswers: number;
  averageConfidenceLevel: 'high' | 'medium' | 'low';
  averageTimeToFirstAnswer: number; // in seconds
  averageTimeSpentOnReview: number; // in seconds
  patternsByTopic: Record<string, {
    totalAnswers: number;
    correctAnswers: number;
    averageTime: number;
    averageConfidence: string;
  }>;
  patternsByDifficulty: {
    easy: { accuracy: number; avgTime: number; totalAnswers: number };
    medium: { accuracy: number; avgTime: number; totalAnswers: number };
    hard: { accuracy: number; avgTime: number; totalAnswers: number };
  };
  commonMistakes: Array<{ topic: string; frequency: number }>;
  improvementAreas: Array<{
    topic: string;
    currentAccuracy: number;
    targetAccuracy: number;
    priority: 'high' | 'medium' | 'low';
  }>;
}

// ============================================================================
// ADVANCED PERFORMANCE METRICS
// ============================================================================

export interface AdvancedPerformanceMetrics {
  learningVelocity: number; // Rate of improvement over time
  consistencyScore: number; // How stable performance is (0-100)
  optimalDifficulty: {
    level: 'easy' | 'medium' | 'hard';
    confidence: number;
    reasoning: string;
  };
  masteryIndicators: {
    masteredTopics: string[];
    learningTopics: string[];
    strugglingTopics: string[];
    overallMasteryLevel: number;
  };
  performancePrediction: {
    predictedAccuracy: number;
    predictedCompletionRate: number;
    confidence: number;
    timeframe: string;
    factors: string[];
  };
  completionMetrics: CompletionMetrics;
  answerPatternMetrics: AnswerPatternMetrics;
  generatedAt: string;
}

// ============================================================================
// CHART CONFIGURATION
// ============================================================================

export interface ChartConfig {
  showLabels: boolean;
  showLegend: boolean;
  animate: boolean;
  colors?: ChartColors;
}

export interface ChartColors {
  primary: string;
  secondary: string;
  success: string;
  warning: string;
  danger: string;
  background: string[];
}
