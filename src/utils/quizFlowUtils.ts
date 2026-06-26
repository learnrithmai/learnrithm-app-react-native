/**
 * Quiz Flow Utility Functions
 *
 * Comprehensive helper functions for quiz flow management:
 * - Determining quiz type
 * - Calculating pass scores
 * - Validating quiz data
 * - Formatting quiz results
 * - Estimating quiz duration
 * - Handling quiz retry logic
 * - Generating quiz reports
 *
 * All functions are designed to be reusable across components.
 */

import { QuizQuestion, QuizMetadata, QuizSubmitResult, CompletedQuestion } from '@/lib/api/client';
import { QuizAnswer, QuizResult, QuizProgress, QuizHistory } from '@/context/QuizFlowContext';

// ============================================================================
// TYPES & INTERFACES
// ============================================================================

export enum QuizType {
  SOLO = 'solo',
  GROUP = 'group',
  COURSE = 'course',
  ASSIGNMENT = 'assignment',
  COMPREHENSIVE = 'comprehensive',
  PRACTICE = 'practice',
  ASSESSMENT = 'assessment',
}

export enum QuizDifficulty {
  EASY = 'easy',
  MEDIUM = 'medium',
  HARD = 'hard',
  EXPERT = 'expert',
}

export interface QuizTypeConfig {
  type: QuizType;
  allowRetries: boolean;
  showAnswers: boolean;
  hasTimeLimit: boolean;
  allowSkipping: boolean;
  requiresCompletion: boolean;
}

export interface PassScoreConfig {
  minimumAccuracy: number;
  minimumCorrect: number;
  useBoth: boolean; // If true, both conditions must be met
}

export interface QuizDurationEstimate {
  estimatedMinutes: number;
  estimatedSeconds: number;
  confidence: 'high' | 'medium' | 'low';
  factors: string[];
}

export interface QuizRetryConfig {
  maxRetries: number;
  currentAttempt: number;
  retryDelay: number; // milliseconds
  allowSameQuestions: boolean;
  resetProgress: boolean;
}

export interface QuizReport {
  quizId: string;
  quizTitle: string;
  quizType: QuizType;
  completedAt: string;
  totalScore: number;
  maxScore: number;
  accuracy: number;
  timeSpent: number;
  passed: boolean;
  passScore: number;
  difficulty: QuizDifficulty;
  questionBreakdown: QuestionBreakdown[];
  performanceAnalysis: PerformanceAnalysis;
  recommendations: string[];
  strengths: string[];
  improvements: string[];
}

export interface QuestionBreakdown {
  questionId: string | number;
  questionNumber: number;
  isCorrect: boolean;
  timeSpent: number;
  difficulty: QuizDifficulty;
  topic: string;
  wasSkipped: boolean;
}

export interface PerformanceAnalysis {
  overallRating: 'excellent' | 'good' | 'average' | 'needs_improvement';
  speedRating: 'fast' | 'normal' | 'slow';
  accuracyRating: 'high' | 'medium' | 'low';
  consistencyRating: 'consistent' | 'variable' | 'struggling';
  strongTopics: string[];
  weakTopics: string[];
}

// ============================================================================
// QUIZ TYPE DETERMINATION
// ============================================================================

/**
 * Determine quiz type based on quiz metadata and context
 */
export function determineQuizType(
  metadata: Partial<QuizMetadata>,
  context: {
    hasSessionCode?: boolean;
    isCourseRelated?: boolean;
    isAssignment?: boolean;
    isComprehensive?: boolean;
  } = {}
): QuizType {
  // Check for specific types based on context
  if (context.isAssignment) {
    return QuizType.ASSIGNMENT;
  }

  if (context.isComprehensive) {
    return QuizType.COMPREHENSIVE;
  }

  if (context.isCourseRelated) {
    return QuizType.COURSE;
  }

  if (context.hasSessionCode) {
    return QuizType.GROUP;
  }

  // Determine from metadata or default to SOLO
  if (metadata.title?.toLowerCase().includes('practice')) {
    return QuizType.PRACTICE;
  }

  if (metadata.title?.toLowerCase().includes('assessment') ||
      metadata.title?.toLowerCase().includes('test')) {
    return QuizType.ASSESSMENT;
  }

  return QuizType.SOLO;
}

/**
 * Get configuration for a specific quiz type
 */
export function getQuizTypeConfig(type: QuizType): QuizTypeConfig {
  const configs: Record<QuizType, QuizTypeConfig> = {
    [QuizType.SOLO]: {
      type: QuizType.SOLO,
      allowRetries: true,
      showAnswers: true,
      hasTimeLimit: false,
      allowSkipping: true,
      requiresCompletion: false,
    },
    [QuizType.GROUP]: {
      type: QuizType.GROUP,
      allowRetries: false,
      showAnswers: false,
      hasTimeLimit: true,
      allowSkipping: false,
      requiresCompletion: true,
    },
    [QuizType.COURSE]: {
      type: QuizType.COURSE,
      allowRetries: true,
      showAnswers: true,
      hasTimeLimit: false,
      allowSkipping: true,
      requiresCompletion: true,
    },
    [QuizType.ASSIGNMENT]: {
      type: QuizType.ASSIGNMENT,
      allowRetries: false,
      showAnswers: false,
      hasTimeLimit: true,
      allowSkipping: false,
      requiresCompletion: true,
    },
    [QuizType.COMPREHENSIVE]: {
      type: QuizType.COMPREHENSIVE,
      allowRetries: true,
      showAnswers: true,
      hasTimeLimit: true,
      allowSkipping: false,
      requiresCompletion: true,
    },
    [QuizType.PRACTICE]: {
      type: QuizType.PRACTICE,
      allowRetries: true,
      showAnswers: true,
      hasTimeLimit: false,
      allowSkipping: true,
      requiresCompletion: false,
    },
    [QuizType.ASSESSMENT]: {
      type: QuizType.ASSESSMENT,
      allowRetries: false,
      showAnswers: false,
      hasTimeLimit: true,
      allowSkipping: false,
      requiresCompletion: true,
    },
  };

  return configs[type];
}

// ============================================================================
// PASS SCORE CALCULATION
// ============================================================================

/**
 * Calculate pass score based on difficulty and settings
 */
export function calculatePassScore(
  difficulty: QuizDifficulty,
  numberOfQuestions: number,
  customConfig?: Partial<PassScoreConfig>
): number {
  const baseAccuracy: Record<QuizDifficulty, number> = {
    [QuizDifficulty.EASY]: 0.7,      // 70%
    [QuizDifficulty.MEDIUM]: 0.6,    // 60%
    [QuizDifficulty.HARD]: 0.5,     // 50%
    [QuizDifficulty.EXPERT]: 0.4,   // 40%
  };

  const accuracy = customConfig?.minimumAccuracy ?? baseAccuracy[difficulty];
  const passScore = Math.ceil(numberOfQuestions * accuracy);

  return Math.max(1, Math.min(passScore, numberOfQuestions));
}

/**
 * Check if quiz result is passing
 */
export function isPassingScore(
  score: number,
  totalQuestions: number,
  difficulty: QuizDifficulty,
  customConfig?: PassScoreConfig
): boolean {
  const passScore = calculatePassScore(difficulty, totalQuestions, customConfig);

  if (customConfig?.useBoth) {
    const accuracyMet = (score / totalQuestions) >= (customConfig.minimumAccuracy / 100);
    const minimumMet = score >= customConfig.minimumCorrect;
    return accuracyMet && minimumMet;
  }

  return score >= passScore;
}

/**
 * Get passing score percentage
 */
export function getPassingPercentage(difficulty: QuizDifficulty): number {
  const percentages: Record<QuizDifficulty, number> = {
    [QuizDifficulty.EASY]: 70,
    [QuizDifficulty.MEDIUM]: 60,
    [QuizDifficulty.HARD]: 50,
    [QuizDifficulty.EXPERT]: 40,
  };

  return percentages[difficulty];
}

// ============================================================================
// QUIZ DATA VALIDATION
// ============================================================================

/**
 * Validate quiz questions array
 */
export function validateQuizQuestions(questions: QuizQuestion[]): {
  isValid: boolean;
  errors: string[];
  warnings: string[];
} {
  const result = {
    isValid: true,
    errors: [] as string[],
    warnings: [] as string[],
  };

  if (!questions || questions.length === 0) {
    result.isValid = false;
    result.errors.push('Questions array is empty');
    return result;
  }

  questions.forEach((question, index) => {
    const qNum = index + 1;

    // Validate question text
    if (!question.question || typeof question.question !== 'string' || question.question.trim().length === 0) {
      result.isValid = false;
      result.errors.push(`Question ${qNum}: Missing or invalid question text`);
    }

    // Validate options
    if (!question.options || !Array.isArray(question.options) || question.options.length < 2) {
      result.isValid = false;
      result.errors.push(`Question ${qNum}: Must have at least 2 options`);
    } else {
      question.options.forEach((option, optIndex) => {
        if (!option || typeof option !== 'string' || option.trim().length === 0) {
          result.isValid = false;
          result.errors.push(`Question ${qNum}: Option ${optIndex + 1} is invalid`);
        }
      });
    }

    // Validate correct answer
    if (question.correctAnswer === undefined || question.correctAnswer === null) {
      result.isValid = false;
      result.errors.push(`Question ${qNum}: Missing correct answer`);
    } else {
      const correctIndex = typeof question.correctAnswer === 'number'
        ? question.correctAnswer
        : question.options?.indexOf(question.correctAnswer as string);

      if (correctIndex < 0 || correctIndex >= (question.options?.length || 0)) {
        result.isValid = false;
        result.errors.push(`Question ${qNum}: Correct answer is out of range`);
      }
    }

    // Validate ID
    if (question.id === undefined || question.id === null) {
      result.warnings.push(`Question ${qNum}: Missing ID`);
    }
  });

  return result;
}

/**
 * Validate quiz metadata
 */
export function validateQuizMetadata(metadata: Partial<QuizMetadata>): {
  isValid: boolean;
  errors: string[];
  warnings: string[];
} {
  const result = {
    isValid: true,
    errors: [] as string[],
    warnings: [] as string[],
  };

  // Required fields
  if (!metadata.title || metadata.title.trim().length === 0) {
    result.isValid = false;
    result.errors.push('Title is required');
  }

  if (!metadata.topic || metadata.topic.trim().length === 0) {
    result.isValid = false;
    result.errors.push('Topic is required');
  }

  // Validate difficulty
  if (metadata.difficulty) {
    const validDifficulties = ['easy', 'medium', 'hard', 'expert'];
    if (!validDifficulties.includes(metadata.difficulty.toLowerCase())) {
      result.warnings.push(`Invalid difficulty: ${metadata.difficulty}`);
    }
  }

  // Validate number of questions
  if (metadata.numberOfQuestions !== undefined) {
    if (metadata.numberOfQuestions < 1) {
      result.isValid = false;
      result.errors.push('Number of questions must be at least 1');
    } else if (metadata.numberOfQuestions > 100) {
      result.warnings.push('Number of questions exceeds recommended maximum (100)');
    }
  }

  // Validate time limit
  if (metadata.timeLimit !== undefined && metadata.timeLimit !== null) {
    if (typeof metadata.timeLimit !== 'number' || metadata.timeLimit < 0) {
      result.isValid = false;
      result.errors.push('Time limit must be a positive number');
    }
  }

  return result;
}

// ============================================================================
// QUIZ RESULTS FORMATTING
// ============================================================================

/**
 * Format quiz result for display
 */
export function formatQuizResult(result: QuizSubmitResult, totalQuestions: number): {
  score: string;
  accuracy: string;
  timeSpent: string;
  passed: boolean;
  grade: string;
} {
  const accuracy = result.accuracy || (result.score / totalQuestions) * 100;
  const grade = calculateGrade(accuracy);

  return {
    score: `${result.score}/${totalQuestions}`,
    accuracy: `${accuracy.toFixed(1)}%`,
    timeSpent: result.timeSpent ? formatTime(result.timeSpent) : 'N/A',
    passed: result.score >= calculatePassScore(QuizDifficulty.MEDIUM, totalQuestions),
    grade,
  };
}

/**
 * Calculate grade based on accuracy
 */
export function calculateGrade(accuracy: number): string {
  if (accuracy >= 90) return 'A';
  if (accuracy >= 80) return 'B';
  if (accuracy >= 70) return 'C';
  if (accuracy >= 60) return 'D';
  return 'F';
}

/**
 * Format time in readable format
 */
export function formatTime(seconds: number): string {
  if (seconds < 60) {
    return `${seconds}s`;
  }

  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;

  if (minutes < 60) {
    return remainingSeconds > 0 ? `${minutes}m ${remainingSeconds}s` : `${minutes}m`;
  }

  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;

  return remainingMinutes > 0 ? `${hours}h ${remainingMinutes}m` : `${hours}h`;
}

/**
 * Format quiz progress
 */
export function formatQuizProgress(progress: QuizProgress): {
  answered: string;
  percentage: string;
  remaining: string;
  accuracy: string;
} {
  const total = progress.answeredQuestions + progress.skippedQuestions;
  const percentage = total > 0 ? (progress.answeredQuestions / total) * 100 : 0;
  const accuracy = progress.answeredQuestions > 0
    ? (progress.correctAnswers / progress.answeredQuestions) * 100
    : 0;

  return {
    answered: `${progress.answeredQuestions}/${total}`,
    percentage: `${percentage.toFixed(0)}%`,
    remaining: `${progress.skippedQuestions} left`,
    accuracy: `${accuracy.toFixed(1)}%`,
  };
}

// ============================================================================
// QUIZ DURATION ESTIMATION
// ============================================================================

/**
 * Estimate quiz duration based on various factors
 */
export function estimateQuizDuration(
  numberOfQuestions: number,
  difficulty: QuizDifficulty,
  hasTimeLimit?: boolean,
  customTimePerQuestion?: number
): QuizDurationEstimate {
  // Base time per question in seconds
  const baseTimePerQuestion: Record<QuizDifficulty, number> = {
    [QuizDifficulty.EASY]: 30,
    [QuizDifficulty.MEDIUM]: 45,
    [QuizDifficulty.HARD]: 60,
    [QuizDifficulty.EXPERT]: 90,
  };

  const timePerQuestion = customTimePerQuestion || baseTimePerQuestion[difficulty];
  const estimatedSeconds = numberOfQuestions * timePerQuestion;
  const estimatedMinutes = Math.ceil(estimatedSeconds / 60);

  // Determine confidence level
  let confidence: 'high' | 'medium' | 'low' = 'medium';
  const factors: string[] = [];

  if (numberOfQuestions < 5) {
    confidence = 'low';
    factors.push('Few questions - high variability');
  } else if (numberOfQuestions > 20) {
    confidence = 'high';
    factors.push('Many questions - more predictable');
  }

  if (hasTimeLimit) {
    confidence = 'high';
    factors.push('Fixed time limit set');
  }

  if (customTimePerQuestion) {
    factors.push('Custom timing configured');
  }

  return {
    estimatedMinutes,
    estimatedSeconds,
    confidence,
    factors,
  };
}

/**
 * Calculate average time spent per question
 */
export function calculateAverageTimePerQuestion(totalTimeSpent: number, numberOfQuestions: number): number {
  if (numberOfQuestions === 0) return 0;
  return Math.round(totalTimeSpent / numberOfQuestions);
}

/**
 * Check if time limit is approaching
 */
export function isTimeLimitWarning(threshold: number, timeSpent: number, timeLimit: number): boolean {
  const remainingPercentage = ((timeLimit - timeSpent) / timeLimit) * 100;
  return remainingPercentage <= threshold;
}

// ============================================================================
// QUIZ RETRY LOGIC
// ============================================================================

/**
 * Check if quiz can be retried
 */
export function canRetryQuiz(
  quizType: QuizType,
  currentAttempt: number,
  retryConfig?: Partial<QuizRetryConfig>
): boolean {
  const config = getQuizTypeConfig(quizType);

  if (!config.allowRetries) {
    return false;
  }

  const maxRetries = retryConfig?.maxRetries ?? 3;
  return currentAttempt < maxRetries;
}

/**
 * Get retry configuration
 */
export function getRetryConfig(
  quizType: QuizType,
  currentAttempt: number = 0,
  customConfig?: Partial<QuizRetryConfig>
): QuizRetryConfig {
  const typeConfig = getQuizTypeConfig(quizType);

  return {
    maxRetries: customConfig?.maxRetries ?? (typeConfig.allowRetries ? 3 : 0),
    currentAttempt,
    retryDelay: customConfig?.retryDelay ?? 0,
    allowSameQuestions: customConfig?.allowSameQuestions ?? false,
    resetProgress: customConfig?.resetProgress ?? true,
  };
}

/**
 * Calculate retry delay based on attempt number
 */
export function calculateRetryDelay(attemptNumber: number, baseDelay: number = 60000): number {
  // Exponential backoff: baseDelay * (2 ^ (attemptNumber - 1))
  return baseDelay * Math.pow(2, attemptNumber - 1);
}

/**
 * Check if retry should be delayed
 */
export function shouldDelayRetry(lastAttemptTime: number, retryDelay: number): boolean {
  const now = Date.now();
  const timeSinceLastAttempt = now - lastAttemptTime;
  return timeSinceLastAttempt < retryDelay;
}

/**
 * Get remaining retry attempts
 */
export function getRemainingRetries(
  quizType: QuizType,
  currentAttempt: number,
  maxRetries?: number
): number {
  const config = getQuizTypeConfig(quizType);
  const max = maxRetries ?? (config.allowRetries ? 3 : 0);
  return Math.max(0, max - currentAttempt);
}

// ============================================================================
// QUIZ REPORT GENERATION
// ============================================================================

/**
 * Generate comprehensive quiz report
 */
export function generateQuizReport(
  quizResult: QuizResult,
  questions: QuizQuestion[],
  answers: QuizAnswer[],
  quizType: QuizType,
  difficulty: QuizDifficulty
): QuizReport {
  const passScore = calculatePassScore(difficulty, questions.length);
  const questionBreakdown = generateQuestionBreakdown(questions, answers);
  const performanceAnalysis = analyzePerformance(questionBreakdown, difficulty);

  const strongTopics = identifyStrongTopics(questionBreakdown);
  const weakTopics = identifyWeakTopics(questionBreakdown);
  const recommendations = generateRecommendations(performanceAnalysis, strongTopics, weakTopics);

  return {
    quizId: quizResult.quizId,
    quizTitle: quizResult.quizTitle,
    quizType,
    completedAt: quizResult.completedAt,
    totalScore: quizResult.score,
    maxScore: quizResult.totalQuestions,
    accuracy: quizResult.accuracy,
    timeSpent: quizResult.timeSpent,
    passed: quizResult.passed,
    passScore,
    difficulty,
    questionBreakdown,
    performanceAnalysis,
    recommendations,
    strengths: strongTopics,
    improvements: weakTopics,
  };
}

/**
 * Generate question breakdown for report
 */
export function generateQuestionBreakdown(
  questions: QuizQuestion[],
  answers: QuizAnswer[]
): QuestionBreakdown[] {
  return questions.map((question, index) => {
    const answer = answers.find(a => a.questionId === question.id);
    const isCorrect = answer?.isCorrect ?? false;
    const wasSkipped = answer === undefined;

    return {
      questionId: question.id,
      questionNumber: index + 1,
      isCorrect,
      timeSpent: answer?.timeSpent ?? 0,
      difficulty: (question.difficulty?.toLowerCase() as QuizDifficulty) || QuizDifficulty.MEDIUM,
      topic: question.topic || 'General',
      wasSkipped,
    };
  });
}

/**
 * Analyze overall performance
 */
export function analyzePerformance(
  breakdown: QuestionBreakdown[],
  difficulty: QuizDifficulty
): PerformanceAnalysis {
  const totalQuestions = breakdown.length;
  const correctCount = breakdown.filter(q => q.isCorrect).length;
  const accuracy = (correctCount / totalQuestions) * 100;

  // Overall rating
  let overallRating: PerformanceAnalysis['overallRating'];
  if (accuracy >= 90) overallRating = 'excellent';
  else if (accuracy >= 70) overallRating = 'good';
  else if (accuracy >= 50) overallRating = 'average';
  else overallRating = 'needs_improvement';

  // Speed analysis
  const avgTime = breakdown.reduce((sum, q) => sum + q.timeSpent, 0) / totalQuestions;
  let speedRating: PerformanceAnalysis['speedRating'];
  if (avgTime < 30) speedRating = 'fast';
  else if (avgTime < 60) speedRating = 'normal';
  else speedRating = 'slow';

  // Accuracy rating
  let accuracyRating: PerformanceAnalysis['accuracyRating'];
  if (accuracy >= 80) accuracyRating = 'high';
  else if (accuracy >= 60) accuracyRating = 'medium';
  else accuracyRating = 'low';

  // Consistency analysis
  const correctByTopic = new Map<string, number[]>();
  breakdown.forEach(q => {
    if (!correctByTopic.has(q.topic)) {
      correctByTopic.set(q.topic, []);
    }
    correctByTopic.get(q.topic)!.push(q.isCorrect ? 1 : 0);
  });

  const topicVariances = Array.from(correctByTopic.values()).map(scores => {
    const avg = scores.reduce((a, b) => a + b, 0) / scores.length;
    const variance = scores.reduce((sum, score) => sum + Math.pow(score - avg, 2), 0) / scores.length;
    return variance;
  });

  const avgVariance = topicVariances.reduce((a, b) => a + b, 0) / topicVariances.length;
  let consistencyRating: PerformanceAnalysis['consistencyRating'];
  if (avgVariance < 0.1) consistencyRating = 'consistent';
  else if (avgVariance < 0.25) consistencyRating = 'variable';
  else consistencyRating = 'struggling';

  // Topic analysis
  const topicPerformance = new Map<string, { correct: number; total: number }>();
  breakdown.forEach(q => {
    if (!topicPerformance.has(q.topic)) {
      topicPerformance.set(q.topic, { correct: 0, total: 0 });
    }
    const stats = topicPerformance.get(q.topic)!;
    stats.total++;
    if (q.isCorrect) stats.correct++;
  });

  const strongTopics = Array.from(topicPerformance.entries())
    .filter(([_, stats]) => (stats.correct / stats.total) >= 0.7)
    .map(([topic]) => topic);

  const weakTopics = Array.from(topicPerformance.entries())
    .filter(([_, stats]) => (stats.correct / stats.total) < 0.5)
    .map(([topic]) => topic);

  return {
    overallRating,
    speedRating,
    accuracyRating,
    consistencyRating,
    strongTopics,
    weakTopics,
  };
}

/**
 * Identify strong topics
 */
export function identifyStrongTopics(breakdown: QuestionBreakdown[]): string[] {
  const topicStats = new Map<string, { correct: number; total: number }>();

  breakdown.forEach(q => {
    if (!topicStats.has(q.topic)) {
      topicStats.set(q.topic, { correct: 0, total: 0 });
    }
    const stats = topicStats.get(q.topic)!;
    stats.total++;
    if (q.isCorrect) stats.correct++;
  });

  return Array.from(topicStats.entries())
    .filter(([_, stats]) => (stats.correct / stats.total) >= 0.7)
    .map(([topic]) => topic);
}

/**
 * Identify weak topics
 */
export function identifyWeakTopics(breakdown: QuestionBreakdown[]): string[] {
  const topicStats = new Map<string, { correct: number; total: number }>();

  breakdown.forEach(q => {
    if (!topicStats.has(q.topic)) {
      topicStats.set(q.topic, { correct: 0, total: 0 });
    }
    const stats = topicStats.get(q.topic)!;
    stats.total++;
    if (q.isCorrect) stats.correct++;
  });

  return Array.from(topicStats.entries())
    .filter(([_, stats]) => (stats.correct / stats.total) < 0.5 && stats.total >= 2)
    .map(([topic]) => topic);
}

/**
 * Generate personalized recommendations
 */
export function generateRecommendations(
  analysis: PerformanceAnalysis,
  strongTopics: string[],
  weakTopics: string[]
): string[] {
  const recommendations: string[] = [];

  // Overall performance recommendations
  if (analysis.overallRating === 'excellent') {
    recommendations.push('Excellent work! Consider tackling more advanced topics.');
  } else if (analysis.overallRating === 'needs_improvement') {
    recommendations.push('Focus on reviewing fundamental concepts before attempting more difficult material.');
  } else if (analysis.overallRating === 'average') {
    recommendations.push('You\'re making progress. Consistent practice will help improve your scores.');
  }

  // Speed recommendations
  if (analysis.speedRating === 'slow') {
    recommendations.push('Try to improve your response time while maintaining accuracy.');
  } else if (analysis.speedRating === 'fast' && analysis.accuracyRating === 'low') {
    recommendations.push('Slow down and focus on accuracy rather than speed.');
  }

  // Topic-specific recommendations
  if (weakTopics.length > 0) {
    recommendations.push(`Focus additional study time on: ${weakTopics.join(', ')}`);
  }

  if (strongTopics.length > 0) {
    recommendations.push(`You demonstrate strong understanding of: ${strongTopics.join(', ')}`);
  }

  // Consistency recommendations
  if (analysis.consistencyRating === 'struggling') {
    recommendations.push('Your performance varies significantly across topics. Consider reviewing foundational concepts.');
  }

  return recommendations.length > 0 ? recommendations : ['Continue practicing to improve your performance.'];
}

/**
 * Generate quiz summary text
 */
export function generateQuizSummary(report: QuizReport): string {
  const { accuracy, passed, performanceAnalysis, timeSpent } = report;
  const avgTime = Math.round(timeSpent / report.maxScore);

  let summary = `You scored ${accuracy.toFixed(1)}% `;
  summary += passed ? 'and passed the quiz!' : 'and did not pass the quiz.';

  summary += ` Your performance was ${performanceAnalysis.overallRating}`;
  summary += ` with an average of ${avgTime} seconds per question.`;

  if (performanceAnalysis.strengths.length > 0) {
    summary += ` Strong areas: ${performanceAnalysis.strengths.join(', ')}.`;
  }

  if (performanceAnalysis.weakTopics.length > 0) {
    summary += ` Areas for improvement: ${performanceAnalysis.weakTopics.join(', ')}.`;
  }

  return summary;
}

// ============================================================================
// QUIZ HISTORY & STATISTICS
// ============================================================================

/**
 * Calculate quiz history statistics
 */
export function calculateQuizHistory(results: QuizResult[]): QuizHistory {
  const totalQuizzes = results.length;
  const totalQuestions = results.reduce((sum, r) => sum + r.totalQuestions, 0);
  const correctAnswers = results.reduce((sum, r) => sum + r.score, 0);
  const averageScore = totalQuizzes > 0 ? correctAnswers / totalQuizzes : 0;
  const bestScore = totalQuizzes > 0 ? Math.max(...results.map(r => r.accuracy)) : 0;

  // Get unique topics
  const topicsSet = new Set(results.map(r => r.topic));
  const topicsStudied = Array.from(topicsSet);

  // Calculate current streak (consecutive completed quizzes)
  let currentStreak = 0;
  const sortedResults = [...results].sort((a, b) =>
    new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime()
  );

  for (const result of sortedResults) {
    if (result.passed) {
      currentStreak++;
    } else {
      break;
    }
  }

  return {
    totalQuizzes,
    totalQuestions,
    correctAnswers,
    averageScore,
    bestScore,
    recentResults: results.slice(0, 10), // Last 10 results
    topicsStudied,
    currentStreak,
  };
}

/**
 * Get performance trend
 */
export function getPerformanceTrend(results: QuizResult[]): {
  trend: 'improving' | 'stable' | 'declining';
  change: number;
  period: string;
} {
  if (results.length < 2) {
    return { trend: 'stable', change: 0, period: 'insufficient data' };
  }

  const sortedResults = [...results].sort((a, b) =>
    new Date(a.completedAt).getTime() - new Date(b.completedAt).getTime()
  );

  const firstHalf = sortedResults.slice(0, Math.floor(sortedResults.length / 2));
  const secondHalf = sortedResults.slice(Math.floor(sortedResults.length / 2));

  const firstAvg = firstHalf.reduce((sum, r) => sum + r.accuracy, 0) / firstHalf.length;
  const secondAvg = secondHalf.reduce((sum, r) => sum + r.accuracy, 0) / secondHalf.length;

  const change = secondAvg - firstAvg;
  const daysSinceStart = Math.floor(
    (Date.now() - new Date(sortedResults[0].completedAt).getTime()) / (1000 * 60 * 60 * 24)
  );

  let trend: 'improving' | 'stable' | 'declining';
  if (change > 5) trend = 'improving';
  else if (change < -5) trend = 'declining';
  else trend = 'stable';

  return {
    trend,
    change: Math.abs(change),
    period: `over ${daysSinceStart} days`,
  };
}

// ============================================================================
// UTILITY EXPORTS
// ============================================================================

/**
 * Get all quiz flow utilities in a single object
 */
export const quizFlowUtils = {
  // Type determination
  determineQuizType,
  getQuizTypeConfig,

  // Pass score calculation
  calculatePassScore,
  isPassingScore,
  getPassingPercentage,

  // Validation
  validateQuizQuestions,
  validateQuizMetadata,

  // Results formatting
  formatQuizResult,
  calculateGrade,
  formatTime,
  formatQuizProgress,

  // Duration estimation
  estimateQuizDuration,
  calculateAverageTimePerQuestion,
  isTimeLimitWarning,

  // Retry logic
  canRetryQuiz,
  getRetryConfig,
  calculateRetryDelay,
  shouldDelayRetry,
  getRemainingRetries,

  // Report generation
  generateQuizReport,
  generateQuestionBreakdown,
  analyzePerformance,
  identifyStrongTopics,
  identifyWeakTopics,
  generateRecommendations,
  generateQuizSummary,

  // History & statistics
  calculateQuizHistory,
  getPerformanceTrend,
};

export default quizFlowUtils;