/**
 * Quiz Practice Mode Types
 *
 * Types and interfaces for practice mode functionality including:
 * - No-score practice sessions
 * - Untimed practice option
 * - Mistake review and learning
 * - Practice analytics
 */

// ============================================================================
// PRACTICE MODE CONFIGURATION
// ============================================================================

export interface PracticeModeConfig {
  /** Enable practice mode (no scoring, no time pressure) */
  enabled: boolean;
  /** Remove timer for untimed practice */
  untimed: boolean;
  /** Show immediate feedback on answers */
  immediateFeedback: boolean;
  /** Allow reviewing all questions at the end */
  allowReview: boolean;
  /** Track mistakes for focused learning */
  trackMistakes: boolean;
  /** Show hints during practice */
  showHints: boolean;
  /** Maximum number of attempts per question (0 = unlimited) */
  maxAttemptsPerQuestion: number;
}

// ============================================================================
// PRACTICE SESSION
// ============================================================================

export interface PracticeSession {
  /** Unique practice session identifier */
  id: string;
  /** Original quiz ID */
  quizId: string;
  /** Quiz title */
  quizTitle: string;
  /** Topic/subject */
  topic: string;
  /** Questions in practice session */
  questions: PracticeQuestion[];
  /** Current question index */
  currentIndex: number;
  /** Session start timestamp */
  startTime: number;
  /** Session end timestamp (if completed) */
  endTime?: number;
  /** Practice configuration */
  config: PracticeModeConfig;
  /** User answers during practice */
  answers: PracticeAnswer[];
  /** Questions user struggled with */
  mistakes: PracticeMistake[];
  /** Session status */
  status: 'active' | 'completed' | 'abandoned';
  /** Learning metrics */
  metrics: PracticeMetrics;
  /** Session metadata */
  metadata?: {
    difficulty?: string;
    topicId?: string;
    courseId?: string;
  };
}

export interface PracticeQuestion {
  /** Question identifier */
  id: string | number;
  /** Question text */
  question: string;
  /** Answer options */
  options: string[];
  /** Correct answer index */
  correctAnswer: number;
  /** Question explanation */
  explanation: string;
  /** Explanation video URL (optional) */
  explanationVideo?: string;
  /** Difficulty level */
  difficulty: 'easy' | 'medium' | 'hard';
  /** Topic tag */
  topic?: string;
  /** Number of attempts in practice */
  attempts: number;
  /** Whether user answered correctly in practice */
  mastered: boolean;
}

export interface PracticeAnswer {
  /** Question ID */
  questionId: string | number;
  /** Selected answer */
  selectedAnswer: number;
  /** Whether answer was correct */
  isCorrect: boolean;
  /** Time spent on question (seconds) */
  timeSpent: number;
  /** Attempt number (for tracking retries) */
  attemptNumber: number;
  /** Timestamp of answer */
  timestamp: number;
  /** Whether user viewed explanation */
  viewedExplanation: boolean;
}

export interface PracticeMistake {
  /** Question ID */
  questionId: string | number;
  /** Incorrect answers given */
  incorrectAnswers: number[];
  /** Correct answer */
  correctAnswer: number;
  /** Number of attempts */
  attempts: number;
  /** Whether eventually mastered */
  eventuallyCorrect: boolean;
  /** Time spent on this question */
  totalTimeSpent: number;
  /** Question difficulty */
  difficulty: 'easy' | 'medium' | 'hard';
  /** Topic for focused review */
  topic?: string;
  /** Learning timestamp */
  timestamp: number;
}

// ============================================================================
// PRACTICE RESULTS
// ============================================================================

export interface PracticeResult {
  /** Practice session ID */
  sessionId: string;
  /** Quiz ID */
  quizId: string;
  /** Quiz title */
  quizTitle: string;
  /** Topic */
  topic: string;
  /** Practice completion timestamp */
  completedAt: string;
  /** Practice configuration */
  config: PracticeModeConfig;
  /** Learning metrics */
  metrics: PracticeMetrics;
  /** Questions mastered */
  masteredQuestions: PracticeQuestion[];
  /** Questions needing review */
  needsReview: PracticeMistake[];
  /** Overall session status */
  status: 'completed' | 'incomplete' | 'abandoned';
  /** Session metadata */
  metadata?: {
    difficulty?: string;
    topicId?: string;
    courseId?: string;
  };
}

export interface PracticeMetrics {
  /** Total questions practiced */
  totalQuestions: number;
  /** Questions answered correctly */
  correctAnswers: number;
  /** Questions mastered (correct on first or second try) */
  masteredQuestions: number;
  /** Questions needing more practice */
  needsPractice: number;
  /** Total time spent (seconds) */
  totalTimeSpent: number;
  /** Average time per question */
  averageTimePerQuestion: number;
  /** Total attempts made */
  totalAttempts: number;
  /** Average attempts per question */
  averageAttemptsPerQuestion: number;
  /** Topics mastered */
  topicsMastered: string[];
  /** Topics needing improvement */
  topicsNeedingImprovement: string[];
  /** Improvement score (0-100) */
  improvementScore: number;
}

// ============================================================================
// PRACTICE ANALYTICS
// ============================================================================

export interface PracticeAnalytics {
  /** Total practice sessions */
  totalSessions: number;
  /** Total questions practiced */
  totalQuestionsPracticed: number;
  /** Total mistakes made */
  totalMistakes: number;
  /** Mistakes corrected through practice */
  mistakesCorrected: number;
  /** Current improvement streak */
  improvementStreak: number;
  /** Strongest topics */
  strongestTopics: string[];
  /** Weakest topics (needs practice) */
  weakestTopics: string[];
  /** Recent practice results */
  recentResults: PracticeResult[];
  /** Learning velocity (questions per hour) */
  learningVelocity: number;
  /** Practice consistency score (0-100) */
  consistencyScore: number;
}

// ============================================================================
// PRACTICE FEEDBACK
// ============================================================================

export interface PracticeFeedback {
  /** Question being feedback for */
  questionId: string | number;
  /** Whether answer was correct */
  isCorrect: boolean;
  /** User's answer */
  userAnswer: number;
  /** Correct answer */
  correctAnswer: number;
  /** Explanation text */
  explanation: string;
  /** Explanation video URL */
  explanationVideo?: string;
  /** Improvement suggestions */
  suggestions?: string[];
  /** Related topics to review */
  relatedTopics?: string[];
  /** Whether to show encouragement */
  showEncouragement: boolean;
  /** Encouragement message */
  encouragementMessage?: string;
}

// ============================================================================
// PRACTICE MODE DEFAULTS
// ============================================================================

export const DEFAULT_PRACTICE_CONFIG: PracticeModeConfig = {
  enabled: true,
  untimed: true,
  immediateFeedback: true,
  allowReview: true,
  trackMistakes: true,
  showHints: true,
  maxAttemptsPerQuestion: 0, // Unlimited
};

export const PRACTICE_MODES = {
  UNTIMED: 'untimed',
  GUIDED: 'guided',
  FOCUS: 'focus',
} as const;

export type PracticeModeType = typeof PRACTICE_MODES[keyof typeof PRACTICE_MODES];
