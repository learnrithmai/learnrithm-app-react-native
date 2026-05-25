/**
 * Quiz Data and Types
 *
 * Comprehensive types and mock data for the quiz feature.
 */

import { VideoView } from 'expo-video';

// ============================================================================
// TYPES
// ============================================================================

export interface Quiz {
  id: string;
  title: string;
  type: 'topic' | 'exam' | 'pdf';
  subject?: string;
  year?: number;
  difficulty?: 'easy' | 'medium' | 'hard';
  createdAt: string;
  questionCount: number;
  timeLimit?: number; // in seconds
}

export interface QuizQuestion {
  id: string | number;
  quizId: string;
  type: 'multiple-choice' | 'true-false' | 'fill-blank' | string;
  question: string;
  options: string[];
  correctAnswer: number; // index of correct option
  explanation: string;
  explanationVideo?: string;
  difficulty: 'easy' | 'medium' | 'hard' | string;
  topic?: string;
  points: number;
}

export interface QuizProgress {
  quizId: string;
  currentQuestionIndex: number;
  answers: Map<number, number>; // question index -> selected answer index
  score: number;
  streak: number;
  startTime: number;
  completed: boolean;
  skipped: number[];
}

export interface QuizResult {
  quizId: string;
  score: number;
  percentage: number;
  correctAnswers: number;
  incorrectAnswers: number;
  skippedAnswers: number;
  timeTaken: number; // in seconds
  maxStreak: number;
  totalPoints: number;
  completedAt: string;
  answers: QuizAnswerResult[];
}

export interface QuizAnswerResult {
  questionId: string;
  question: string;
  selectedAnswer?: string | number;
  correctAnswer?: string;
  isCorrect: boolean;
  options?: string[];
  explanation?: string;
  explanationVideo?: string;
  timeTaken?: number; // in seconds
}

export interface QuizStats {
  totalQuizzes: number;
  totalQuestions: number;
  correctAnswers: number;
  averageScore: number;
  currentStreak: number;
  longestStreak: number;
  totalPoints: number;
  level: number;
  badges: string[];
}

export interface AchievementBadge {
  id: string;
  title: string;
  description: string;
  icon: string;
  unlockedAt?: string;
  rarity: 'common' | 'rare' | 'epic' | 'legendary';
}

// ============================================================================
// MOCK DATA
// ============================================================================

export const mockQuizzes: Quiz[] = [
  {
    id: 'quiz-1',
    title: 'Algebra Fundamentals',
    type: 'topic',
    createdAt: '2026-04-01T10:00:00Z',
    questionCount: 10,
    timeLimit: 300,
  },
  {
    id: 'quiz-2',
    title: 'SAT Math Practice',
    type: 'exam',
    subject: 'SAT',
    year: 2025,
    difficulty: 'medium',
    createdAt: '2026-04-01T10:30:00Z',
    questionCount: 15,
    timeLimit: 600,
  },
  {
    id: 'quiz-3',
    title: 'History Quiz - Chapter 1',
    type: 'topic',
    createdAt: '2026-04-01T11:00:00Z',
    questionCount: 8,
    timeLimit: 240,
  },
];

export const mockQuestions: QuizQuestion[] = [
  {
    id: 'q1',
    quizId: 'quiz-1',
    type: 'multiple-choice',
    question: 'What is the value of x in the equation 2x + 5 = 13?',
    options: ['3', '4', '5', '6'],
    correctAnswer: 1,
    explanation: 'To solve for x, subtract 5 from both sides: 2x = 8. Then divide by 2: x = 4.',
    difficulty: 'easy',
    points: 10,
  },
  {
    id: 'q2',
    quizId: 'quiz-1',
    type: 'multiple-choice',
    question: 'Which of the following is a quadratic equation?',
    options: ['y = 2x + 3', 'y = x² + 4x + 4', 'y = 3x³ - 2', 'y = 5/x'],
    correctAnswer: 1,
    explanation: 'A quadratic equation is in the form y = ax² + bx + c, where a ≠ 0. The second option fits this form.',
    difficulty: 'medium',
    points: 15,
  },
  {
    id: 'q3',
    quizId: 'quiz-1',
    type: 'multiple-choice',
    question: 'What is the slope of the line y = 3x - 7?',
    options: ['3', '-7', '3/7', '-3'],
    correctAnswer: 0,
    explanation: 'In the equation y = mx + b, m represents the slope. Here, m = 3.',
    difficulty: 'easy',
    points: 10,
  },
  {
    id: 'q4',
    quizId: 'quiz-1',
    type: 'multiple-choice',
    question: 'Simplify: (x²)(x³)(x⁴)',
    options: ['x⁹', 'x²⁴', 'x⁶', 'x¹⁰'],
    correctAnswer: 0,
    explanation: 'When multiplying terms with the same base, add the exponents: 2 + 3 + 4 = 9. So, (x²)(x³)(x⁴) = x⁹.',
    difficulty: 'medium',
    points: 15,
  },
  {
    id: 'q5',
    quizId: 'quiz-1',
    type: 'true-false',
    question: 'A linear equation always has one solution.',
    options: ['True', 'False'],
    correctAnswer: 1,
    explanation: 'A linear equation can have one solution, infinitely many solutions (if the lines are the same), or no solution (if the lines are parallel).',
    difficulty: 'medium',
    points: 15,
  },
];

export const mockQuizStats: QuizStats = {
  totalQuizzes: 12,
  totalQuestions: 144,
  correctAnswers: 108,
  averageScore: 75,
  currentStreak: 5,
  longestStreak: 12,
  totalPoints: 2400,
  level: 5,
  badges: ['first-quiz', 'streak-5', 'perfect-score', 'week-streak'],
};

export const achievementBadges: AchievementBadge[] = [
  {
    id: 'first-quiz',
    title: 'First Steps',
    description: 'Complete your first quiz',
    icon: '🎯',
    rarity: 'common',
  },
  {
    id: 'streak-5',
    title: 'On Fire',
    description: 'Get 5 answers in a row correct',
    icon: '🔥',
    rarity: 'common',
  },
  {
    id: 'streak-10',
    title: 'Unstoppable',
    description: 'Get 10 answers in a row correct',
    icon: '⚡',
    rarity: 'rare',
  },
  {
    id: 'perfect-score',
    title: 'Perfectionist',
    description: 'Get 100% on a quiz',
    icon: '💎',
    rarity: 'rare',
  },
  {
    id: 'week-streak',
    title: 'Dedicated Learner',
    description: 'Quiz for 7 days in a row',
    icon: '📅',
    rarity: 'epic',
  },
  {
    id: 'expert',
    title: 'Quiz Master',
    description: 'Complete 50 quizzes',
    icon: '🏆',
    rarity: 'legendary',
  },
  {
    id: 'speed-demon',
    title: 'Lightning Fast',
    description: 'Answer correctly in under 5 seconds',
    icon: '⚡',
    rarity: 'rare',
  },
  {
    id: 'persistent',
    title: 'Never Give Up',
    description: 'Complete a quiz after getting all questions wrong initially',
    icon: '💪',
    rarity: 'epic',
  },
];

export const trendingTopics = [
  { id: 1, title: 'Calculus', icon: '📐', color: '#00A4EF' },
  { id: 2, title: 'US History', icon: '🗽', color: '#FF4B4B' },
  { id: 3, title: 'Chemistry', icon: '⚗️', color: '#FF9600' },
  { id: 4, title: 'Literature', icon: '📚', color: '#58CC02' },
  { id: 5, title: 'Physics', icon: '🔬', color: '#8842D2' },
];

export const examSubjects = [
  { id: 'SAT', title: 'SAT', icon: '📝' },
  { id: 'ACT', title: 'ACT', icon: '✏️' },
  { id: 'GRE', title: 'GRE', icon: '🎓' },
  { id: 'GMAT', title: 'GMAT', icon: '💼' },
  { id: 'AP', title: 'AP', icon: '🏫' },
  { id: 'IELTS', title: 'IELTS', icon: '🌍' },
  { id: 'TOEFL', title: 'TOEFL', icon: '🗣️' },
];

export const difficultyLevels = [
  { id: 'easy', title: 'Easy', description: 'Build confidence' },
  { id: 'medium', title: 'Medium', description: 'Challenge yourself' },
  { id: 'hard', title: 'Hard', description: 'Push your limits' },
];

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

export function getQuizById(quizId: string): Quiz | undefined {
  return mockQuizzes.find((quiz) => quiz.id === quizId);
}

export function getQuestionsByQuizId(quizId: string): QuizQuestion[] {
  return mockQuestions.filter((question) => question.quizId === quizId);
}

export function calculatePoints(streak: number, basePoints: number, timeTaken?: number): number {
  let points = basePoints;

  // Streak bonus
  if (streak >= 3) {
    points += Math.floor(points * 0.1 * Math.min(streak, 10));
  }

  // Speed bonus (if under 10 seconds)
  if (timeTaken && timeTaken < 10) {
    points += Math.floor(points * 0.2);
  }

  return points;
}

export function getLevelFromPoints(points: number): number {
  // Level up every 500 points
  return Math.floor(points / 500) + 1;
}

export function getNextLevelPoints(points: number): number {
  const currentLevel = getLevelFromPoints(points);
  return currentLevel * 500;
}
