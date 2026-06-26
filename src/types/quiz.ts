/**
 * Quiz Types
 *
 * Core types and interfaces for quiz functionality including:
 * - Difficulty levels
 * - Quiz metadata
 * - Quiz statistics
 * - Quiz filters
 */

// ============================================================================
// DIFFICULTY TYPES
// ============================================================================

export type QuizDifficulty = 'easy' | 'medium' | 'hard';

export interface DifficultyConfig {
  level: QuizDifficulty;
  label: string;
  color: string;
  icon: string;
  description: string;
  pointsMultiplier: number;
  timeBonus: number;
}

export const DIFFICULTY_CONFIGS: Record<QuizDifficulty, DifficultyConfig> = {
  easy: {
    level: 'easy',
    label: 'Easy',
    color: '#4CAF50',
    icon: 'checkmark-circle',
    description: 'Build confidence',
    pointsMultiplier: 1,
    timeBonus: 0,
  },
  medium: {
    level: 'medium',
    label: 'Medium',
    color: '#FF9800',
    icon: 'alert-circle',
    description: 'Challenge yourself',
    pointsMultiplier: 1.5,
    timeBonus: 10,
  },
  hard: {
    level: 'hard',
    label: 'Hard',
    color: '#F44336',
    icon: 'warning',
    description: 'Push your limits',
    pointsMultiplier: 2,
    timeBonus: 20,
  },
};

// ============================================================================
// QUIZ METADATA
// ============================================================================

export interface QuizMetadata {
  id: string;
  title: string;
  topic: string;
  difficulty: QuizDifficulty;
  questionCount: number;
  createdAt: string;
  updatedAt: string;
  createdBy?: string;
  tags?: string[];
  description?: string;
  thumbnail?: string;
}

// ============================================================================
// QUIZ FILTER TYPES
// ============================================================================

export interface QuizFilters {
  difficulty?: QuizDifficulty | 'all';
  topic?: string;
  minQuestions?: number;
  maxQuestions?: number;
  dateRange?: {
    start: string;
    end: string;
  };
  tags?: string[];
  searchQuery?: string;
}

export interface QuizFilterOptions {
  difficulties: QuizDifficulty[];
  topics: string[];
  questionCounts: number[];
  tags: string[];
}

// ============================================================================
// QUIZ STATISTICS BY DIFFICULTY
// ============================================================================

export interface DifficultyStatistics {
  difficulty: QuizDifficulty;
  totalQuizzes: number;
  completedQuizzes: number;
  averageScore: number;
  averageAccuracy: number;
  averageTimeSpent: number;
  bestScore: number;
  completionRate: number;
  totalPoints: number;
}

export interface QuizDifficultyBreakdown {
  easy: DifficultyStatistics;
  medium: DifficultyStatistics;
  hard: DifficultyStatistics;
  overallDifficulty: QuizDifficulty;
  improvementSuggestions: string[];
}

// ============================================================================
// QUIZ RESULT TYPES
// ============================================================================

export interface QuizResultByDifficulty {
  difficulty: QuizDifficulty;
  score: number;
  accuracy: number;
  timeSpent: number;
  completedAt: string;
  points: number;
  correctAnswers: number;
  totalQuestions: number;
}

// ============================================================================
// QUIZ DIFFICULTY RECOMMENDATION
// ============================================================================

export interface DifficultyRecommendation {
  recommendedDifficulty: QuizDifficulty;
  reason: string;
  confidence: number;
  alternativeOptions: QuizDifficulty[];
  basedOnPerformance: boolean;
}

export interface DifficultyProgress {
  currentDifficulty: QuizDifficulty;
  nextDifficulty?: QuizDifficulty;
  progress: number;
  requirements: {
    quizzesCompleted: number;
    averageAccuracy: number;
    totalPoints: number;
  };
  currentProgress: {
    quizzesCompleted: number;
    averageAccuracy: number;
    totalPoints: number;
  };
}

// ============================================================================
// QUIZ CARD DISPLAY TYPES
// ============================================================================

export interface QuizCardDisplay {
  id: string;
  title: string;
  topic: string;
  difficulty: QuizDifficulty;
  questionCount: number;
  estimatedTime: number;
  points: number;
  tags?: string[];
  thumbnail?: string;
  isCompleted?: boolean;
  isFavorite?: boolean;
  completionRate?: number;
}