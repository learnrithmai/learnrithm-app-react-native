/**
 * Difficulty Utility Functions
 *
 * Helper functions for calculating and managing difficulty-related metrics:
 * - Progress calculations
 * - Difficulty recommendations
 * - Achievement tracking
 * - Level progression
 */

import { QuizResult, QuizQuestion } from '@/constants/quizData';

// ============================================================================
// TYPES
// ============================================================================

export interface DifficultyStats {
  easy: {
    completed: number;
    total: number;
    correct: number;
    percentage: number;
  };
  medium: {
    completed: number;
    total: number;
    correct: number;
    percentage: number;
  };
  hard: {
    completed: number;
    total: number;
    correct: number;
    percentage: number;
  };
}

export interface DifficultyProgress {
  easyProgress: number;
  mediumProgress: number;
  hardProgress: number;
  totalQuizzes: number;
  easyQuizzes: number;
  mediumQuizzes: number;
  hardQuizzes: number;
  achievements: string[];
}

// ============================================================================
// PROGRESS CALCULATIONS
// ============================================================================

/**
 * Calculate progress statistics for each difficulty level
 */
export function calculateDifficultyStats(
  quizResults: QuizResult[],
  questions: QuizQuestion[]
): DifficultyStats {
  const stats: DifficultyStats = {
    easy: { completed: 0, total: 0, correct: 0, percentage: 0 },
    medium: { completed: 0, total: 0, correct: 0, percentage: 0 },
    hard: { completed: 0, total: 0, correct: 0, percentage: 0 },
  };

  // Count questions by difficulty
  questions.forEach((question) => {
    const difficulty = (question.difficulty || 'medium').toLowerCase() as keyof DifficultyStats;
    if (stats[difficulty]) {
      stats[difficulty].total++;
    }
  });

  // Calculate correct answers by difficulty
  quizResults.forEach((result) => {
    result.answers.forEach((answer) => {
      const question = questions.find((q) => q.id === answer.questionId);
      if (question) {
        const difficulty = (question.difficulty || 'medium').toLowerCase() as keyof DifficultyStats;
        if (stats[difficulty]) {
          stats[difficulty].completed++;
          if (answer.isCorrect) {
            stats[difficulty].correct++;
          }
        }
      }
    });
  });

  // Calculate percentages
  Object.keys(stats).forEach((difficulty) => {
    const diff = difficulty as keyof DifficultyStats;
    if (stats[diff].total > 0) {
      stats[diff].percentage = (stats[diff].correct / stats[diff].total) * 100;
    }
  });

  return stats;
}

/**
 * Calculate overall progress by difficulty level
 */
export function calculateDifficultyProgress(
  quizResults: QuizResult[],
  questions: QuizQuestion[]
): DifficultyProgress {
  const stats = calculateDifficultyStats(quizResults, questions);

  // Count quizzes by difficulty
  const quizDifficultyCount = {
    easy: 0,
    medium: 0,
    hard: 0,
  };

  quizResults.forEach((result) => {
    const resultQuestions = result.answers.map((answer) =>
      questions.find((q) => q.id === answer.questionId)
    ).filter(Boolean) as QuizQuestion[];

    // Determine quiz difficulty based on average question difficulty
    const difficulties = resultQuestions.map((q) => q.difficulty || 'medium');
    const avgDifficulty =
      difficulties.length > 0
        ? difficulties.reduce((acc, d) => {
            const value = d === 'easy' ? 1 : d === 'medium' ? 2 : 3;
            return acc + value;
          }, 0) / difficulties.length
        : 2;

    const quizDifficulty = avgDifficulty < 1.5 ? 'easy' : avgDifficulty < 2.5 ? 'medium' : 'hard';
    quizDifficultyCount[quizDifficulty as keyof typeof quizDifficultyCount]++;
  });

  // Calculate progress percentages
  const masteryThreshold = {
    easy: 20,
    medium: 15,
    hard: 10,
  };

  const easyProgress = Math.min(
    (quizDifficultyCount.easy / masteryThreshold.easy) * 100,
    100
  );
  const mediumProgress = Math.min(
    (quizDifficultyCount.medium / masteryThreshold.medium) * 100,
    100
  );
  const hardProgress = Math.min(
    (quizDifficultyCount.hard / masteryThreshold.hard) * 100,
    100
  );

  // Calculate achievements
  const achievements: string[] = [];
  if (easyProgress >= 100) achievements.push('Easy Master');
  if (mediumProgress >= 100) achievements.push('Medium Master');
  if (hardProgress >= 100) achievements.push('Hard Master');
  if (stats.easy.correct >= stats.easy.total * 0.9 && stats.easy.total >= 10)
    achievements.push('Easy Expert');
  if (stats.medium.correct >= stats.medium.total * 0.8 && stats.medium.total >= 10)
    achievements.push('Medium Expert');
  if (stats.hard.correct >= stats.hard.total * 0.7 && stats.hard.total >= 10)
    achievements.push('Hard Expert');

  return {
    easyProgress: Math.round(easyProgress),
    mediumProgress: Math.round(mediumProgress),
    hardProgress: Math.round(hardProgress),
    totalQuizzes: quizResults.length,
    easyQuizzes: quizDifficultyCount.easy,
    mediumQuizzes: quizDifficultyCount.medium,
    hardQuizzes: quizDifficultyCount.hard,
    achievements,
  };
}

/**
 * Get recommended difficulty based on performance
 */
export function getRecommendedDifficulty(
  quizResults: QuizResult[],
  questions: QuizQuestion[]
): 'easy' | 'medium' | 'hard' {
  const stats = calculateDifficultyStats(quizResults, questions);

  // If user performs well on current difficulty, recommend next level
  if (stats.easy.percentage >= 80 && stats.easy.total >= 10) {
    if (stats.medium.percentage < 70) return 'medium';
    if (stats.medium.percentage >= 80 && stats.medium.total >= 10) {
      return 'hard';
    }
  }

  // If user struggles, recommend easier level
  if (stats.hard.percentage < 50 && stats.hard.total >= 5) {
    return 'medium';
  }
  if (stats.medium.percentage < 60 && stats.medium.total >= 5) {
    return 'easy';
  }

  // Default recommendation
  if (stats.easy.total < 5) return 'easy';
  if (stats.medium.total < 5) return 'medium';
  return 'hard';
}

/**
 * Check if user should unlock next difficulty level
 */
export function shouldUnlockNextDifficulty(
  currentDifficulty: 'easy' | 'medium' | 'hard',
  quizResults: QuizResult[],
  questions: QuizQuestion[]
): boolean {
  const stats = calculateDifficultyStats(quizResults, questions);
  const currentStats = stats[currentDifficulty];

  const thresholds = {
    easy: { minQuizzes: 10, minAccuracy: 80 },
    medium: { minQuizzes: 15, minAccuracy: 75 },
    hard: { minQuizzes: 20, minAccuracy: 70 },
  };

  const threshold = thresholds[currentDifficulty];

  return (
    currentStats.total >= threshold.minQuizzes &&
    currentStats.percentage >= threshold.minAccuracy
  );
}

/**
 * Get difficulty achievement message
 */
export function getDifficultyAchievementMessage(
  difficulty: 'easy' | 'medium' | 'hard',
  stats: DifficultyStats
): string {
  const diffStats = stats[difficulty];

  if (diffStats.total === 0) {
    return `Start ${difficulty} quizzes to track your progress!`;
  }

  if (diffStats.percentage >= 90) {
    return `Amazing! You're a ${difficulty} master! 🏆`;
  }

  if (diffStats.percentage >= 75) {
    return `Great work! Keep practicing ${difficulty} questions!`;
  }

  if (diffStats.percentage >= 50) {
    return `Good progress! Focus on ${difficulty} to improve!`;
  }

  return `Keep practicing! ${difficulty} questions will get easier!`;
}
