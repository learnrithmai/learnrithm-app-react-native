/**
 * Quiz Leaderboard Types
 *
 * Comprehensive types for quiz leaderboard functionality including:
 * - Course rankings and leaderboards
 * - User position and comparisons
 * - Time-based filtering (weekly, monthly, all-time)
 * - Score comparisons with peers
 */

// ============================================================================
// CORE LEADERBOARD TYPES
// ============================================================================

export interface LeaderboardEntry {
  userId: string;
  userName: string;
  userAvatar?: string;
  score: number;
  totalQuestions: number;
  accuracy: number;
  timeSpent: number; // in seconds
  completedAt: string; // ISO date string
  rank: number;
  trend?: 'up' | 'down' | 'stable' | 'new';
  previousRank?: number;
  isCurrentUser?: boolean;
  badges?: LeaderboardBadge[];
}

export interface LeaderboardBadge {
  type: 'top_performer' | 'fastest' | 'most_accurate' | 'streak' | 'improvement';
  title: string;
  description: string;
  icon?: string;
}

export interface QuizLeaderboard {
  quizId: string;
  quizTitle: string;
  topic: string;
  totalParticipants: number;
  timeRange: LeaderboardTimeRange;
  entries: LeaderboardEntry[];
  currentUserPosition?: CurrentUserPosition;
  generatedAt: string;
}

export interface CurrentUserPosition {
  rank: number;
  score: number;
  accuracy: number;
  timeSpent: number;
  totalAhead: number; // number of users ahead
  totalBehind: number; // number of users behind
  percentile: number; // 0-100
  nextRank?: {
    rank: number;
    score: number;
    difference: number;
  };
  previousRank?: {
    rank: number;
    change: number; // positive = improved, negative = declined
  };
}

// ============================================================================
// TIME RANGE TYPES
// ============================================================================

export type LeaderboardTimeRange = 'week' | 'month' | 'all' | 'course';

export interface LeaderboardTimeFilter {
  current: LeaderboardTimeRange;
  available: LeaderboardTimeRange[];
  startDate?: string; // ISO date string
  endDate?: string; // ISO date string
}

// ============================================================================
// COURSE RANKINGS TYPES
// ============================================================================

export interface CourseRanking {
  courseId: string;
  courseTitle: string;
  topic: string;
  participantCount: number;
  averageScore: number;
  topScore: number;
  userRank?: number;
  userScore?: number;
  trend?: 'improving' | 'stable' | 'declining';
  difficulty?: 'easy' | 'medium' | 'hard';
  thumbnail?: string;
}

export interface CourseRankingsResponse {
  courseId?: string; // If rankings for a specific course
  rankings: CourseRanking[];
  timeRange: LeaderboardTimeRange;
  generatedAt: string;
}

// ============================================================================
// SCORE COMPARISON TYPES
// ============================================================================

export interface ScoreComparison {
  currentUser: {
    score: number;
    accuracy: number;
    timeSpent: number;
    rank: number;
  };
  average: {
    score: number;
    accuracy: number;
    timeSpent: number;
  };
  topPerformer: {
    score: number;
    accuracy: number;
    timeSpent: number;
    rank: number;
  };
  percentile: number;
  aboveAverage: boolean;
  inTopPercent?: number;
  comparisons: ComparisonMetric[];
}

export interface ComparisonMetric {
  metric: 'score' | 'accuracy' | 'time';
  label: string;
  userValue: number;
  averageValue: number;
  topValue: number;
  difference: number; // user - average
  percentDifference: number; // percentage difference
  rank: number;
  betterThanAverage: boolean;
}

export interface PeerComparison {
  userId: string;
  userName: string;
  userAvatar?: string;
  score: number;
  accuracy: number;
  timeSpent: number;
  rank: number;
  similarity: number; // 0-100, how similar performance is
  commonStrengths: string[];
  commonWeaknesses: string[];
}

// ============================================================================
// TOP PERFORMERS TYPES
// ============================================================================

export interface TopPerformers {
  timeRange: LeaderboardTimeRange;
  performers: PerformerEntry[];
  generatedAt: string;
}

export interface PerformerEntry {
  userId: string;
  userName: string;
  userAvatar?: string;
  totalScore: number;
  quizzesTaken: number;
  averageAccuracy: number;
  averageTime: number;
  bestTopic?: string;
  achievements: Achievement[];
  rank: number;
}

export interface Achievement {
  id: string;
  type: 'highest_score' | 'fastest_completion' | 'perfect_quiz' | 'streak' | 'consistent_top_performer';
  title: string;
  description: string;
  date: string;
  icon?: string;
}

// ============================================================================
// WEEKLY/MONTHLY LEADERBOARD TYPES
// ============================================================================

export interface TimeBasedLeaderboard {
  timeRange: LeaderboardTimeRange;
  period: {
    start: string; // ISO date string
    end: string; // ISO date string
    label: string; // e.g., "June 17-23, 2026"
  };
  previousPeriod?: {
    start: string;
    end: string;
    label: string;
  };
  entries: LeaderboardEntry[];
  summary: TimeBasedSummary;
  generatedAt: string;
}

export interface TimeBasedSummary {
  totalParticipants: number;
  averageScore: number;
  topScore: number;
  mostActive: string; // topic or quiz type
  averageImprovement?: number; // percentage change from previous period
}

// ============================================================================
// API REQUEST/RESPONSE TYPES
// ============================================================================

export interface GetLeaderboardRequest {
  quizId?: string;
  courseId?: string;
  timeRange?: LeaderboardTimeRange;
  limit?: number;
  offset?: number;
}

export interface GetLeaderboardResponse {
  success: boolean;
  leaderboard?: QuizLeaderboard;
  error?: string;
}

export interface GetCourseRankingsRequest {
  timeRange?: LeaderboardTimeRange;
  limit?: number;
}

export interface GetCourseRankingsResponse {
  success: boolean;
  rankings?: CourseRankingsResponse;
  error?: string;
}

export interface GetScoreComparisonRequest {
  quizId: string;
  includePeerComparison?: boolean;
  peerLimit?: number;
}

export interface GetScoreComparisonResponse {
  success: boolean;
  comparison?: ScoreComparison;
  peers?: PeerComparison[];
  error?: string;
}

export interface GetTopPerformersRequest {
  timeRange?: LeaderboardTimeRange;
  limit?: number;
  topic?: string;
}

export interface GetTopPerformersResponse {
  success: boolean;
  performers?: TopPerformers;
  error?: string;
}

export interface GetTimeBasedLeaderboardRequest {
  timeRange: LeaderboardTimeRange;
  quizId?: string;
  courseId?: string;
  limit?: number;
}

export interface GetTimeBasedLeaderboardResponse {
  success: boolean;
  leaderboard?: TimeBasedLeaderboard;
  error?: string;
}

// ============================================================================
// LEADERBOARD STATE TYPES
// ============================================================================

export interface LeaderboardState {
  leaderboard: QuizLeaderboard | null;
  courseRankings: CourseRanking[];
  scoreComparison: ScoreComparison | null;
  topPerformers: TopPerformers | null;
  timeBasedLeaderboard: TimeBasedLeaderboard | null;
  loading: boolean;
  error: string | null;
  selectedTimeRange: LeaderboardTimeRange;
}

export interface LeaderboardActions {
  fetchLeaderboard: (request: GetLeaderboardRequest) => Promise<void>;
  fetchCourseRankings: (request: GetCourseRankingsRequest) => Promise<void>;
  fetchScoreComparison: (request: GetScoreComparisonRequest) => Promise<void>;
  fetchTopPerformers: (request: GetTopPerformersRequest) => Promise<void>;
  fetchTimeBasedLeaderboard: (request: GetTimeBasedLeaderboardRequest) => Promise<void>;
  setTimeRange: (timeRange: LeaderboardTimeRange) => void;
  clearError: () => void;
  reset: () => void;
}

// ============================================================================
// LEADERBOARD FILTERS
// ============================================================================

export interface LeaderboardFilter {
  timeRange: LeaderboardTimeRange;
  topic?: string;
  difficulty?: 'easy' | 'medium' | 'hard' | 'all';
  minScore?: number;
  minAccuracy?: number;
}

export interface LeaderboardSortOption {
  value: 'score' | 'accuracy' | 'time' | 'rank';
  label: string;
  ascending?: boolean;
}

// ============================================================================
// UI COMPONENT TYPES
// ============================================================================

export interface LeaderboardDisplayOptions {
  showBadges: boolean;
  showTrends: boolean;
  showAvatars: boolean;
  showTimeSpent: boolean;
  showAccuracy: boolean;
  maxEntries?: number;
  highlightCurrentUser: boolean;
  animateChanges: boolean;
}

export interface LeaderboardTabConfig {
  id: LeaderboardTimeRange;
  label: string;
  icon?: string;
  enabled: boolean;
}

export interface LeaderboardCardData {
  entry: LeaderboardEntry;
  position: number;
  showRank: boolean;
  showBadge: boolean;
  highlightUser: boolean;
  comparison?: ScoreComparison;
}
