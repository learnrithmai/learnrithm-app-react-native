/**
 * Quiz Practice Mode Utilities
 *
 * Utility functions for practice mode including:
 * - Practice session creation and management
 * - Mistake analysis and learning insights
 * - Practice feedback generation
 * - Learning analytics
 */

import {
  PracticeSession,
  PracticeQuestion,
  PracticeAnswer,
  PracticeMistake,
  PracticeMetrics,
  PracticeResult,
  PracticeFeedback,
  PracticeModeConfig,
  DEFAULT_PRACTICE_CONFIG,
} from '@/types/quizPractice';
import { QuizQuestion } from '@/constants/quizData';

// ============================================================================
// PRACTICE SESSION CREATION
// ============================================================================

/**
 * Creates a new practice session from quiz questions
 */
export function createPracticeSession(config: {
  quizId: string;
  quizTitle: string;
  topic: string;
  questions: QuizQuestion[];
  practiceConfig?: Partial<PracticeModeConfig>;
  metadata?: any;
}): PracticeSession {
  const { quizId, quizTitle, topic, questions, practiceConfig, metadata } = config;

  const practiceQuestions: PracticeQuestion[] = questions.map((q) => ({
    id: q.id,
    question: q.question,
    options: q.options,
    correctAnswer: q.correctAnswer,
    explanation: q.explanation,
    explanationVideo: q.explanationVideo,
    difficulty: q.difficulty as 'easy' | 'medium' | 'hard',
    topic: q.topic,
    attempts: 0,
    mastered: false,
  }));

  const sessionConfig: PracticeModeConfig = {
    ...DEFAULT_PRACTICE_CONFIG,
    ...practiceConfig,
  };

  return {
    id: `practice-${Date.now()}`,
    quizId,
    quizTitle,
    topic,
    questions: practiceQuestions,
    currentIndex: 0,
    startTime: Date.now(),
    config: sessionConfig,
    answers: [],
    mistakes: [],
    status: 'active',
    metrics: {
      totalQuestions: practiceQuestions.length,
      correctAnswers: 0,
      masteredQuestions: 0,
      needsPractice: 0,
      totalTimeSpent: 0,
      averageTimePerQuestion: 0,
      totalAttempts: 0,
      averageAttemptsPerQuestion: 0,
      topicsMastered: [],
      topicsNeedingImprovement: [],
      improvementScore: 0,
    },
    metadata,
  };
}

/**
 * Converts practice session to result format
 */
export function createPracticeResult(session: PracticeSession): PracticeResult {
  // Map session status to result status
  const statusMap: Record<string, 'completed' | 'incomplete' | 'abandoned'> = {
    'active': 'incomplete',
    'completed': 'completed',
    'abandoned': 'abandoned',
  };

  return {
    sessionId: session.id,
    quizId: session.quizId,
    quizTitle: session.quizTitle,
    topic: session.topic,
    completedAt: new Date().toISOString(),
    config: session.config,
    metrics: session.metrics,
    masteredQuestions: session.questions.filter((q) => q.mastered),
    needsReview: session.mistakes.filter((m) => !m.eventuallyCorrect),
    status: statusMap[session.status] || 'incomplete',
    metadata: session.metadata,
  };
}

// ============================================================================
// MISTAKE ANALYSIS
// ============================================================================

/**
 * Analyzes mistakes and provides learning insights
 */
export function analyzeMistakes(mistakes: PracticeMistake[]): {
  totalMistakes: number;
  correctedMistakes: number;
  persistentMistakes: number;
  topicsNeedingPractice: string[];
  difficultyAnalysis: {
    easy: number;
    medium: number;
    hard: number;
  };
  suggestedTopics: string[];
} {
  const totalMistakes = mistakes.length;
  const correctedMistakes = mistakes.filter((m) => m.eventuallyCorrect).length;
  const persistentMistakes = totalMistakes - correctedMistakes;

  const topicsNeedingPractice = mistakes
    .filter((m) => !m.eventuallyCorrect)
    .map((m) => m.topic)
    .filter((topic): topic is string => !!topic)
    .filter((value, index, self) => self.indexOf(value) === index);

  const difficultyAnalysis = mistakes.reduce(
    (acc, mistake) => {
      acc[mistake.difficulty]++;
      return acc;
    },
    { easy: 0, medium: 0, hard: 0 }
  );

  // Suggest topics based on mistake frequency
  const topicFrequency = mistakes.reduce((acc, mistake) => {
    if (mistake.topic) {
      acc[mistake.topic] = (acc[mistake.topic] || 0) + 1;
    }
    return acc;
  }, {} as Record<string, number>);

  const suggestedTopics = Object.entries(topicFrequency)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 3)
    .map(([topic]) => topic);

  return {
    totalMistakes,
    correctedMistakes,
    persistentMistakes,
    topicsNeedingPractice,
    difficultyAnalysis,
    suggestedTopics,
  };
}

/**
 * Generates personalized learning suggestions based on mistakes
 */
export function generateLearningSuggestions(mistakes: PracticeMistake[]): string[] {
  const suggestions: string[] = [];
  const analysis = analyzeMistakes(mistakes);

  if (analysis.totalMistakes === 0) {
    suggestions.push('Excellent! No mistakes to review.');
    return suggestions;
  }

  // Difficulty-based suggestions
  if (analysis.difficultyAnalysis.hard > 0) {
    suggestions.push(
      `Focus on hard questions - you had ${analysis.difficultyAnalysis.hard} mistakes in this category.`
    );
  }

  if (analysis.difficultyAnalysis.medium > 2) {
    suggestions.push(
      'Practice more medium-difficulty questions to build consistency.'
    );
  }

  // Topic-based suggestions
  if (analysis.topicsNeedingPractice.length > 0) {
    suggestions.push(
      `Review these topics: ${analysis.topicsNeedingPractice.join(', ')}`
    );
  }

  // Encouragement based on improvement
  if (analysis.correctedMistakes > 0) {
    suggestions.push(
      `Great job correcting ${analysis.correctedMistakes} mistake${
        analysis.correctedMistakes > 1 ? 's' : ''
      }! Learning from mistakes is key to improvement.`
    );
  }

  // General learning tips
  if (analysis.persistentMistakes > 2) {
    suggestions.push(
      'Consider reviewing the fundamentals for topics with multiple mistakes.'
    );
  }

  return suggestions;
}

// ============================================================================
// PRACTICE FEEDBACK GENERATION
// ============================================================================

/**
 * Generates feedback for a practice answer
 */
export function generatePracticeFeedback(config: {
  question: PracticeQuestion;
  userAnswer: number;
  isCorrect: boolean;
  showEncouragement?: boolean;
}): PracticeFeedback {
  const { question, userAnswer, isCorrect, showEncouragement = true } = config;

  const suggestions: string[] = [];

  if (!isCorrect) {
    // Add suggestions based on mistake
    if (question.difficulty === 'hard') {
      suggestions.push(
        'This is a challenging question. Take your time to understand the concepts.'
      );
    } else if (question.difficulty === 'medium') {
      suggestions.push(
        'Review the topic fundamentals to strengthen your understanding.'
      );
    } else {
      suggestions.push('Double-check your understanding of the basics.');
    }

    if (question.topic) {
      suggestions.push(`Consider reviewing ${question.topic} for more practice.`);
    }
  } else {
    // Positive reinforcement
    if (question.difficulty === 'hard') {
      suggestions.push('Well done! This was a challenging question.');
    } else {
      suggestions.push('Good! Keep up the great work.');
    }
  }

  const encouragementMessages = [
    'You\'re doing great! Every question helps you learn.',
    'Keep going! Practice makes perfect.',
    'Excellent effort! Learning is a journey.',
    'You\'re making progress! Stay focused.',
  ];

  const encouragementMessage = showEncouragement
    ? encouragementMessages[Math.floor(Math.random() * encouragementMessages.length)]
    : undefined;

  return {
    questionId: question.id,
    isCorrect,
    userAnswer,
    correctAnswer: question.correctAnswer,
    explanation: question.explanation,
    explanationVideo: question.explanationVideo,
    suggestions,
    relatedTopics: question.topic ? [question.topic] : [],
    showEncouragement: showEncouragement && !isCorrect,
    encouragementMessage,
  };
}

/**
 * Generates encouragement messages for practice mode
 */
export function generateEncouragement(context: {
  streak: number;
  improvementScore: number;
  mistakesCorrected: number;
}): string | null {
  const { streak, improvementScore, mistakesCorrected } = context;

  if (streak >= 5) {
    return `Amazing! You're on a ${streak}-question streak! Keep it up!`;
  }

  if (improvementScore >= 80) {
    return 'Fantastic progress! Your understanding is really improving!';
  }

  if (mistakesCorrected >= 3) {
    return `Great job! You've corrected ${mistakesCorrected} mistakes through practice!`;
  }

  if (streak >= 3) {
    return `Nice work! ${streak} correct in a row!`;
  }

  return null;
}

// ============================================================================
// LEARNING ANALYTICS
// ============================================================================

/**
 * Calculates learning velocity (questions practiced per hour)
 */
export function calculateLearningVelocity(sessions: PracticeSession[]): number {
  if (sessions.length === 0) return 0;

  const totalTime = sessions.reduce((sum, session) => {
    const sessionTime = session.endTime
      ? session.endTime - session.startTime
      : Date.now() - session.startTime;
    return sum + sessionTime;
  }, 0);

  const totalQuestions = sessions.reduce(
    (sum, session) => sum + session.answers.length,
    0
  );

  const hours = totalTime / (1000 * 60 * 60);

  return hours > 0 ? Math.round(totalQuestions / hours) : 0;
}

/**
 * Calculates practice consistency score
 */
export function calculateConsistencyScore(sessions: PracticeSession[]): number {
  if (sessions.length === 0) return 0;

  // Score based on recent practice frequency and completion rate
  const now = Date.now();
  const recentSessions = sessions.filter(
    (s) => now - s.startTime < 7 * 24 * 60 * 60 * 1000 // Last 7 days
  );

  const completionRate =
    recentSessions.length > 0
      ? recentSessions.filter((s) => s.status === 'completed').length /
        recentSessions.length
      : 0;

  const frequencyScore = Math.min(recentSessions.length / 7, 1); // Max 1 session per day

  return Math.round((completionRate * 0.6 + frequencyScore * 0.4) * 100);
}

/**
 * Generates comprehensive practice analytics
 */
export function generatePracticeAnalytics(sessions: PracticeSession[]): {
  totalSessions: number;
  totalQuestionsPracticed: number;
  totalMistakes: number;
  mistakesCorrected: number;
  currentStreak: number;
  strongestTopics: string[];
  weakestTopics: string[];
  learningVelocity: number;
  consistencyScore: number;
} {
  const totalSessions = sessions.length;
  const totalQuestionsPracticed = sessions.reduce(
    (sum, s) => sum + s.answers.length,
    0
  );

  const allMistakes = sessions.flatMap((s) => s.mistakes);
  const totalMistakes = allMistakes.length;
  const mistakesCorrected = allMistakes.filter((m) => m.eventuallyCorrect).length;

  // Calculate current streak (consecutive correct answers)
  let currentStreak = 0;
  const recentAnswers = sessions[sessions.length - 1]?.answers || [];
  for (let i = recentAnswers.length - 1; i >= 0; i--) {
    if (recentAnswers[i].isCorrect) {
      currentStreak++;
    } else {
      break;
    }
  }

  // Topic analysis
  const topicPerformance = sessions.reduce((acc, session) => {
    session.questions.forEach((q) => {
      if (q.topic) {
        if (!acc[q.topic]) {
          acc[q.topic] = { correct: 0, total: 0 };
        }
        acc[q.topic].total++;
        if (q.mastered) {
          acc[q.topic].correct++;
        }
      }
    });
    return acc;
  }, {} as Record<string, { correct: number; total: number }>);

  const topicScores = Object.entries(topicPerformance).map(
    ([topic, { correct, total }]) => ({
      topic,
      score: total > 0 ? (correct / total) * 100 : 0,
    })
  );

  const strongestTopics = topicScores
    .filter((t) => t.score >= 80)
    .map((t) => t.topic)
    .slice(0, 3);

  const weakestTopics = topicScores
    .filter((t) => t.score < 60 && t.score > 0)
    .map((t) => t.topic)
    .slice(0, 3);

  const learningVelocity = calculateLearningVelocity(sessions);
  const consistencyScore = calculateConsistencyScore(sessions);

  return {
    totalSessions,
    totalQuestionsPracticed,
    totalMistakes,
    mistakesCorrected,
    currentStreak,
    strongestTopics,
    weakestTopics,
    learningVelocity,
    consistencyScore,
  };
}

// ============================================================================
// PRACTICE OPTIMIZATION
// ============================================================================

/**
 * Suggests optimal practice configuration based on performance
 */
export function suggestPracticeConfig(performance: {
  accuracy: number;
  averageTime: number;
  mistakesCount: number;
}): Partial<PracticeModeConfig> {
  const suggestions: Partial<PracticeModeConfig> = {};

  // If accuracy is low, enable hints
  if (performance.accuracy < 60) {
    suggestions.showHints = true;
    suggestions.immediateFeedback = true;
  }

  // If taking too long, suggest untimed mode
  if (performance.averageTime > 60) {
    suggestions.untimed = true;
  }

  // If many mistakes, track them carefully
  if (performance.mistakesCount > 5) {
    suggestions.trackMistakes = true;
    suggestions.allowReview = true;
  }

  return suggestions;
}

/**
 * Prioritizes questions for practice based on performance
 */
export function prioritizeQuestionsForPractice(questions: PracticeQuestion[]): {
  priority: 'high' | 'medium' | 'low';
  reason: string;
}[] {
  return questions.map((q) => {
    if (q.attempts >= 3 && !q.mastered) {
      return {
        priority: 'high',
        reason: 'Multiple attempts without mastery',
      };
    }

    if (q.difficulty === 'hard' && !q.mastered) {
      return {
        priority: 'high',
        reason: 'Hard difficulty not yet mastered',
      };
    }

    if (q.attempts === 1 && !q.mastered) {
      return {
        priority: 'medium',
        reason: 'One attempt, room for improvement',
      };
    }

    if (q.mastered && q.attempts <= 2) {
      return {
        priority: 'low',
        reason: 'Already mastered efficiently',
      };
    }

    return {
      priority: 'medium',
      reason: 'General practice recommended',
    };
  });
}

// ============================================================================
// PRACTICE SESSION VALIDATION
// ============================================================================

/**
 * Validates if a practice session can be started
 */
export function validatePracticeSession(config: {
  questions: QuizQuestion[];
  practiceConfig?: Partial<PracticeModeConfig>;
}): { valid: boolean; error?: string } {
  if (!config.questions || config.questions.length === 0) {
    return { valid: false, error: 'No questions provided for practice' };
  }

  if (config.questions.length < 3) {
    return { valid: false, error: 'Need at least 3 questions for practice mode' };
  }

  if (config.practiceConfig?.maxAttemptsPerQuestion === 0) {
    // Unlimited attempts is fine
  } else if (
    config.practiceConfig?.maxAttemptsPerQuestion &&
    config.practiceConfig.maxAttemptsPerQuestion < 1
  ) {
    return { valid: false, error: 'Max attempts must be at least 1' };
  }

  return { valid: true };
}

/**
 * Checks if a practice session is complete
 */
export function isPracticeSessionComplete(session: PracticeSession): boolean {
  const allQuestionsAnswered = session.answers.length === session.questions.length;
  const allQuestionsMastered = session.questions.every((q) => q.mastered);

  if (session.config.trackMistakes) {
    const allMistakesCorrected = session.mistakes.every((m) => m.eventuallyCorrect);
    return allQuestionsAnswered && allMistakesCorrected;
  }

  return allQuestionsAnswered || allQuestionsMastered;
}
