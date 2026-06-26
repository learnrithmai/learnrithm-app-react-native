/**
 * Quiz Statistics Dashboard Types
 *
 * Comprehensive types for quiz statistics dashboard including
 * performance metrics, trends, time analysis, and personal bests.
 */

// ============================================================================
// CORE STATISTICS TYPES
// ============================================================================

export interface QuizStatisticsDashboard {
  userId: string;
  generatedAt: string;
  timeRange: StatisticsTimeRange;
  overallPerformance: OverallPerformanceMetrics;
  accuracyTrends: AccuracyTrendData;
  timeAnalysis: TimeAnalysisData;
  topicMastery: TopicMasteryData[];
  personalBests: PersonalBestRecords;
  recentAchievements: Achievement[];
}

export interface StatisticsTimeRange {
  start: string; // ISO date string
  end: string; // ISO date string
  type: 'week' | 'month' | 'quarter' | 'year' | 'all';
}

export interface OverallPerformanceMetrics {
  totalQuizzesTaken: number;
  totalQuestionsAnswered: number;
  overallAccuracy: number;
  averageScore: number;
  completionRate: number;
  totalTimeSpent: number; // in seconds
  averageTimePerQuiz: number; // in seconds
  averageTimePerQuestion: number; // in seconds
  improvementRate: number; // percentage change from previous period
  currentStreak: number;
  longestStreak: number;
  totalPoints: number;
  currentLevel: number;
}

// ============================================================================
// ACCURACY TRENDS
// ============================================================================

export interface AccuracyTrendData {
  daily: TrendDataPoint[];
  weekly: TrendDataPoint[];
  monthly: TrendDataPoint[];
  overall: number; // -1 (declining), 0 (stable), 1 (improving)
  movingAverage: number;
  bestAccuracy: number;
  worstAccuracy: number;
  averageAccuracy: number;
}

export interface TrendDataPoint {
  date: string; // ISO date string
  accuracy: number;
  totalQuestions: number;
  correctAnswers: number;
  quizzesTaken: number;
  averageTime: number;
}

// ============================================================================
// TIME ANALYSIS
// ============================================================================

export interface TimeAnalysisData {
  timeByQuizType: QuizTypeTimeData[];
  timeByDifficulty: DifficultyTimeData[];
  timeByTopic: TopicTimeData[];
  timeVsAccuracy: TimeAccuracyCorrelation[];
  fastestQuizzes: FastestQuizRecord[];
  slowestQuizzes: SlowestQuizRecord[];
  averageTimeTrends: TimeTrendData[];
}

export interface QuizTypeTimeData {
  quizType: string;
  totalTime: number; // in seconds
  averageTime: number; // in seconds
  quizCount: number;
  percentageOfTotal: number;
}

export interface DifficultyTimeData {
  difficulty: 'easy' | 'medium' | 'hard';
  totalTime: number; // in seconds
  averageTime: number; // in seconds
  quizCount: number;
  averageAccuracy: number;
}

export interface TopicTimeData {
  topic: string;
  totalTime: number; // in seconds
  averageTime: number; // in seconds
  quizCount: number;
  averageAccuracy: number;
  efficiency: number; // accuracy per unit time
}

export interface TimeAccuracyCorrelation {
  timeSpent: number; // in seconds
  accuracy: number;
  quizCount: number;
  date: string;
}

export interface FastestQuizRecord {
  quizId: string;
  topic: string;
  score: number;
  timeSpent: number; // in seconds
  accuracy: number;
  completedAt: string;
  questionsCount: number;
}

export interface SlowestQuizRecord {
  quizId: string;
  topic: string;
  score: number;
  timeSpent: number; // in seconds
  accuracy: number;
  completedAt: string;
  questionsCount: number;
}

export interface TimeTrendData {
  date: string;
  averageTime: number;
  accuracy: number;
  quizzesCount: number;
}

// ============================================================================
// TOPIC MASTERY
// ============================================================================

export interface TopicMasteryData {
  topic: string;
  masteryLevel: 'beginner' | 'intermediate' | 'advanced' | 'expert';
  totalQuestions: number;
  correctAnswers: number;
  accuracy: number;
  averageTime: number;
  quizzesCount: number;
  trend: 'improving' | 'stable' | 'declining';
  strengthScore: number; // 0-100
  subTopics?: SubTopicMastery[];
  lastQuizDate: string;
  firstQuizDate: string;
  improvementRate: number;
}

export interface SubTopicMastery {
  subTopic: string;
  accuracy: number;
  questionCount: number;
  averageTime: number;
}

// ============================================================================
// PERSONAL BESTS
// ============================================================================

export interface PersonalBestRecords {
  highestScore: ScoreRecord;
  bestAccuracy: AccuracyRecord;
  fastestCompletion: TimeRecord;
  longestStreak: StreakRecord;
  mostPoints: PointsRecord;
  mostQuizzesInDay: ActivityRecord;
  bestDifficulty: DifficultyRecord;
  mostImproved: ImprovementRecord;
}

export interface ScoreRecord {
  quizId: string;
  topic: string;
  score: number;
  totalQuestions: number;
  accuracy: number;
  timeSpent: number;
  completedAt: string;
}

export interface AccuracyRecord {
  quizId: string;
  topic: string;
  accuracy: number;
  score: number;
  totalQuestions: number;
  completedAt: string;
}

export interface TimeRecord {
  quizId: string;
  topic: string;
  timeSpent: number;
  score: number;
  accuracy: number;
  totalQuestions: number;
  completedAt: string;
}

export interface StreakRecord {
  streakCount: number;
  startDate: string;
  endDate: string;
  totalQuizzes: number;
  averageAccuracy: number;
}

export interface PointsRecord {
  totalPoints: number;
  quizCount: number;
  averagePointsPerQuiz: number;
  achievedAt: string;
}

export interface ActivityRecord {
  quizCount: number;
  date: string;
  totalScore: number;
  averageAccuracy: number;
}

export interface DifficultyRecord {
  difficulty: 'easy' | 'medium' | 'hard';
  bestAccuracy: number;
  averageAccuracy: number;
  totalQuizzes: number;
  completionRate: number;
}

export interface ImprovementRecord {
  topic: string;
  initialAccuracy: number;
  currentAccuracy: number;
  improvementPercentage: number;
  timePeriod: number; // in days
  quizzesCount: number;
}

// ============================================================================
// ACHIEVEMENTS
// ============================================================================

export interface Achievement {
  id: string;
  type: 'score' | 'accuracy' | 'speed' | 'streak' | 'consistency' | 'mastery' | 'special';
  title: string;
  description: string;
  icon: string;
  rarity: 'common' | 'rare' | 'epic' | 'legendary';
  achievedAt: string;
  progress: number; // 0-100
  targetValue: number;
  currentValue: number;
  tier?: number; // for multi-tier achievements
}

// ============================================================================
// API RESPONSE TYPES
// ============================================================================

export interface QuizStatisticsResponse {
  success: boolean;
  statistics?: QuizStatisticsDashboard;
  error?: string;
  message?: string;
}

export interface QuizStatisticsFilter {
  timeRange?: StatisticsTimeRange;
  topics?: string[];
  difficulty?: 'easy' | 'medium' | 'hard' | 'all';
  minQuizzes?: number;
}

// ============================================================================
// CHART DATA TYPES
// ============================================================================

export interface StatisticsChartData {
  type: 'line' | 'bar' | 'pie' | 'radar' | 'scatter' | 'area';
  title: string;
  labels: string[];
  datasets: StatisticsChartDataset[];
  options?: ChartOptions;
}

export interface StatisticsChartDataset {
  label: string;
  data: number[];
  backgroundColor?: string | string[];
  borderColor?: string;
  borderWidth?: number;
  fill?: boolean;
  tension?: number;
  pointRadius?: number;
}

export interface ChartOptions {
  responsive?: boolean;
  maintainAspectRatio?: boolean;
  scales?: ChartScales;
  plugins?: ChartPlugins;
}

export interface ChartScales {
  y?: {
    beginAtZero?: boolean;
    max?: number;
    min?: number;
  };
  x?: {
    display?: boolean;
  };
}

export interface ChartPlugins {
  legend?: {
    display?: boolean;
    position?: 'top' | 'bottom' | 'left' | 'right';
  };
  tooltip?: {
    enabled?: boolean;
  };
}

// ============================================================================
// COMPARISON TYPES
// ============================================================================

export interface PeriodComparison {
  previousPeriod: PeriodStatistics;
  currentPeriod: PeriodStatistics;
  change: StatisticsChange;
  periodType: 'week' | 'month' | 'quarter';
}

export interface PeriodStatistics {
  accuracy: number;
  totalQuizzes: number;
  averageScore: number;
  totalTime: number;
  averageTimePerQuiz: number;
  completionRate: number;
}

export interface StatisticsChange {
  accuracy: number;
  totalQuizzes: number;
  averageScore: number;
  totalTime: number;
  averageTimePerQuiz: number;
  completionRate: number;
}

// ============================================================================
// INSIGHT TYPES
// ============================================================================

export interface StatisticsInsight {
  id: string;
  type: 'strength' | 'weakness' | 'trend' | 'achievement' | 'recommendation';
  category: string;
  title: string;
  description: string;
  value?: number;
  trend?: 'up' | 'down' | 'stable';
  priority?: 'high' | 'medium' | 'low';
  actionable: boolean;
  suggestedActions?: string[];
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