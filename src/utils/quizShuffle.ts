/**
 * Quiz Shuffle Utility
 *
 * Provides deterministic, seeded randomization for quiz questions and options:
 * - Seeded random number generation for consistency
 * - Question shuffling with configurable seed
 * - Option shuffling within questions
 * - Maintains question integrity (correct answer mapping)
 * - Reversible shuffling (deshuffle) for answer validation
 * - Integration with quiz session management
 *
 * Use Cases:
 * 1. Randomize quiz questions for each attempt
 * 2. Shuffle answer options to prevent pattern recognition
 * 3. Maintain consistent shuffle for same session (re-renders)
 * 4. Provide different shuffle for retry attempts
 */

import { QuizQuestion } from '@/constants/quizData';

// ============================================================================
// TYPES
// ============================================================================

export type RandomGenerator = () => number;

export interface ShuffledQuestion {
  id: string | number;
  quizId: string;
  type: string;
  question: string;
  options: string[];
  originalCorrectAnswer: number;
  shuffledCorrectAnswer: number;
  explanation: string;
  explanationVideo?: string;
  difficulty: string;
  topic?: string;
  points: number;
  deshuffleMap: number[];
}

export type DeshuffleMapping = number[];

export interface ShuffleResult {
  questions: ShuffledQuestion[];
  seed: number;
  timestamp: number;
}

export interface QuizShuffleConfig {
  seed?: number;
  shuffleQuestions?: boolean;
  shuffleOptions?: boolean;
  preserveQuestionOrder?: boolean;
}

// ============================================================================
// SEEDED RANDOM NUMBER GENERATION
// ============================================================================

/**
 * Creates a seeded random number generator
 * Uses a simple but effective LCG (Linear Congruential Generator) algorithm
 *
 * @param seed - The seed value for random number generation
 * @returns A function that generates random numbers between 0 and 1
 *
 * @example
 * const random = generateSeededRandom(12345);
 * const value1 = random(); // Always same value for seed 12345
 * const value2 = random(); // Next value in sequence
 */
export function generateSeededRandom(seed: number): RandomGenerator {
  // Use constants from Numerical Recipes
  const a = 1664525;
  const c = 1013904223;
  const m = Math.pow(2, 32);

  let currentState = seed;

  return () => {
    currentState = (a * currentState + c) % m;
    return currentState / m;
  };
}

/**
 * Generate a seed value from quiz metadata
 * Ensures consistent shuffle for same quiz session
 *
 * @param quizId - The unique quiz identifier
 * @param userId - The unique user identifier
 * @param timestamp - The quiz attempt timestamp
 * @returns A numeric seed value
 */
export function generateQuizSeed(
  quizId: string,
  userId: string,
  timestamp: number
): number {
  // Create a simple hash from the inputs
  const hash = (str: string) => {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32bit integer
    }
    return Math.abs(hash);
  };

  const quizHash = hash(quizId);
  const userHash = hash(userId);
  const timeHash = hash(timestamp.toString());

  // Combine hashes with prime numbers for better distribution
  const seed = (quizHash * 31 + userHash * 17 + timeHash * 13) % 1000000;
  return Math.abs(seed);
}

// ============================================================================
// ARRAY SHUFFLING
// ============================================================================

/**
 * Shuffles an array of indices using Fisher-Yates algorithm with seeded random
 *
 * @param length - The length of the array to shuffle
 * @param seed - The seed for random number generation
 * @returns An array of shuffled indices
 *
 * @example
 * const shuffledIndices = shuffleArray(5, 12345);
 * // Returns something like [3, 1, 4, 0, 2]
 * // Same input always returns same output
 */
export function shuffleArray(length: number, seed: number): number[] {
  if (length <= 1) {
    return Array.from({ length }, (_, i) => i);
  }

  const random = generateSeededRandom(seed);
  const indices = Array.from({ length }, (_, i) => i);

  // Fisher-Yates shuffle
  for (let i = indices.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [indices[i], indices[j]] = [indices[j], indices[i]];
  }

  return indices;
}

// ============================================================================
// QUESTION SHUFFLING
// ============================================================================

/**
 * Shuffles an array of quiz questions using a seeded shuffle
 * Preserves all question properties and structure
 *
 * @param questions - Array of quiz questions to shuffle
 * @param seed - The seed for random number generation
 * @returns A new array with shuffled questions
 *
 * @example
 * const shuffled = shuffleQuestions(questions, 12345);
 * // Questions are in random order, but consistently for same seed
 */
export function shuffleQuestions(questions: QuizQuestion[], seed: number): QuizQuestion[] {
  if (questions.length <= 1) {
    return [...questions];
  }

  const shuffledIndices = shuffleArray(questions.length, seed);
  return shuffledIndices.map(index => questions[index]);
}

// ============================================================================
// OPTION SHUFFLING
// ============================================================================

/**
 * Shuffles the options within a single question
 * Maintains mapping between original and shuffled positions
 *
 * @param question - The quiz question to shuffle options for
 * @param seed - The seed for random number generation
 * @returns A shuffled question with mapping information
 *
 * @example
 * const shuffled = shuffleQuestionOptions(question, 12345);
 * // shuffled.options - Array of shuffled option strings
 * // shuffled.shuffledCorrectAnswer - Index of correct answer in shuffled array
 * // shuffled.deshuffleMap - Mapping to convert shuffled index back to original
 */
export function shuffleQuestionOptions(
  question: QuizQuestion,
  seed: number
): ShuffledQuestion {
  const optionsCount = question.options.length;

  if (optionsCount <= 1) {
    return {
      ...question,
      options: [...question.options],
      originalCorrectAnswer: question.correctAnswer,
      shuffledCorrectAnswer: question.correctAnswer,
      deshuffleMap: Array.from({ length: optionsCount }, (_, i) => i),
    };
  }

  const shuffledIndices = shuffleArray(optionsCount, seed);
  const shuffledOptions = shuffledIndices.map(index => question.options[index]);

  // Find where the correct answer ended up
  const originalCorrectIndex = question.correctAnswer;
  const shuffledCorrectIndex = shuffledIndices.indexOf(originalCorrectIndex);

  // Create deshuffle mapping (shuffled index -> original index)
  // shuffledIndices already contains the mapping we need!
  // shuffledIndices[shuffledIdx] = originalIdx (the original index at that shuffled position)
  const deshuffleMap = [...shuffledIndices];

  return {
    id: question.id,
    quizId: question.quizId,
    type: question.type,
    question: question.question,
    options: shuffledOptions,
    originalCorrectAnswer: question.correctAnswer,
    shuffledCorrectAnswer: shuffledCorrectIndex,
    explanation: question.explanation,
    explanationVideo: question.explanationVideo,
    difficulty: question.difficulty,
    topic: question.topic,
    points: question.points,
    deshuffleMap,
  };
}

/**
 * Deshuffles a user's answer back to the original question's option index
 * Used when validating user answers against the original question
 *
 * @param shuffledAnswerIndex - The answer index in the shuffled options
 * @param deshuffleMap - The mapping from shuffleQuestionOptions
 * @returns The answer index in the original options array
 *
 * @example
 * const originalAnswer = deshuffleOptions(userAnswer, deshuffleMap);
 * // Compare with question.correctAnswer
 */
export function deshuffleOptions(
  shuffledAnswerIndex: number,
  deshuffleMap: DeshuffleMapping
): number {
  if (
    shuffledAnswerIndex < 0 ||
    shuffledAnswerIndex >= deshuffleMap.length ||
    !Number.isInteger(shuffledAnswerIndex)
  ) {
    return shuffledAnswerIndex; // Return invalid answers as-is
  }

  return deshuffleMap[shuffledAnswerIndex];
}

// ============================================================================
// COMPLETE QUIZ SHUFFLING
// ============================================================================

/**
 * Shuffles both questions and their options
 * Provides a complete shuffle configuration for a quiz session
 *
 * @param questions - Array of quiz questions
 * @param config - Shuffle configuration options
 * @returns Complete shuffle result with questions and metadata
 *
 * @example
 * const result = shuffleQuizQuestions(questions, {
 *   seed: 12345,
 *   shuffleQuestions: true,
 *   shuffleOptions: true,
 * });
 */
export function shuffleQuizQuestions(
  questions: QuizQuestion[],
  config: QuizShuffleConfig = {}
): ShuffleResult {
  const {
    seed = Date.now(),
    shuffleQuestions: shuffleQ = true,
    shuffleOptions: shuffleO = true,
  } = config;

  let processedQuestions = [...questions];

  // Shuffle question order if requested
  if (shuffleQ) {
    processedQuestions = shuffleQuestions(processedQuestions, seed);
  }

  // Shuffle options within each question if requested
  let shuffledQuestions: ShuffledQuestion[] = [];
  if (shuffleO) {
    shuffledQuestions = processedQuestions.map((question, index) =>
      shuffleQuestionOptions(question, seed + index + 1)
    );
  } else {
    // Convert to ShuffledQuestion format without shuffling options
    shuffledQuestions = processedQuestions.map(question => ({
      ...question,
      options: [...question.options],
      originalCorrectAnswer: question.correctAnswer,
      shuffledCorrectAnswer: question.correctAnswer,
      deshuffleMap: Array.from({ length: question.options.length }, (_, i) => i),
    }));
  }

  return {
    questions: shuffledQuestions,
    seed,
    timestamp: Date.now(),
  };
}

/**
 * Deshuffles a user's complete quiz answers
 * Converts all shuffled answer indices back to original indices
 *
 * @param userAnswers - Record of question ID to shuffled answer index
 * @param shuffledQuestions - The shuffled question data
 * @returns Record of question ID to original answer index
 *
 * @example
 * const originalAnswers = deshuffleQuizAnswers(userAnswers, shuffledQuestions);
 * // Can now compare with original question.correctAnswer values
 */
export function deshuffleQuizAnswers(
  userAnswers: Record<string, number>,
  shuffledQuestions: ShuffledQuestion[]
): Record<string, number> {
  const originalAnswers: Record<string, number> = {};

  shuffledQuestions.forEach(question => {
    const questionId = String(question.id);
    const userAnswer = userAnswers[questionId];

    if (userAnswer !== undefined && userAnswer !== null) {
      originalAnswers[questionId] = deshuffleOptions(userAnswer, question.deshuffleMap);
    }
  });

  return originalAnswers;
}

// ============================================================================
// UTILITY FUNCTIONS
// ============================================================================

/**
 * Validates if a shuffled answer is correct
 * Handles both shuffled and unshuffled questions
 *
 * @param questionId - The ID of the question
 * @param userAnswer - The user's selected answer index
 * @param shuffledQuestions - Array of shuffled question data
 * @returns Whether the answer is correct
 */
export function isShuffledAnswerCorrect(
  questionId: string,
  userAnswer: number,
  shuffledQuestions: ShuffledQuestion[]
): boolean {
  const question = shuffledQuestions.find(q => String(q.id) === questionId);

  if (!question) {
    return false;
  }

  return userAnswer === question.shuffledCorrectAnswer;
}

/**
 * Gets the original correct answer for a shuffled question
 *
 * @param questionId - The ID of the question
 * @param shuffledQuestions - Array of shuffled question data
 * @returns The original correct answer index
 */
export function getOriginalCorrectAnswer(
  questionId: string,
  shuffledQuestions: ShuffledQuestion[]
): number | null {
  const question = shuffledQuestions.find(q => String(q.id) === questionId);
  return question ? question.originalCorrectAnswer : null;
}

/**
 * Calculates the seed for a quiz retry attempt
 * Provides a different shuffle while maintaining consistency
 *
 * @param originalSeed - The original quiz seed
 * @param retryCount - The retry attempt number (1-based)
 * @returns A new seed for the retry attempt
 */
export function calculateRetrySeed(originalSeed: number, retryCount: number): number {
  // Add retry count and multiply by a prime number for variety
  return (originalSeed + retryCount * 7919) % 1000000;
}

/**
 * Enhanced Fisher-Yates shuffle with improved randomness
 * Uses Knuth's algorithm with bias prevention
 *
 * @param array - Array to shuffle
 * @param seed - Optional seed for reproducible shuffling
 * @returns Shuffled array
 */
export function enhancedFisherYatesShuffle<T>(array: T[], seed?: number): T[] {
  const shuffled = [...array];
  let randomFn: () => number;

  if (seed !== undefined) {
    randomFn = generateSeededRandom(seed);
  } else {
    randomFn = Math.random;
  }

  // Fisher-Yates shuffle with bias prevention
  for (let i = shuffled.length - 1; i > 0; i--) {
    // Use random() which returns [0,1), multiply by (i+1), floor to get [0,i]
    const j = Math.floor(randomFn() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }

  return shuffled;
}

/**
 * Validate shuffle quality
 * Tests distribution uniformity and randomness quality
 *
 * @param shuffledArray - The shuffled array
 * @param iterations - Number of test iterations
 * @returns Validation result with quality metrics
 */
export function validateShuffleQuality<T>(
  shuffleFn: (arr: T[]) => T[],
  originalArray: T[],
  iterations: number = 1000
): {
  isUniform: boolean;
  entropy: number;
  distribution: Record<string, number>;
  quality: 'excellent' | 'good' | 'fair' | 'poor';
} {
  const positionCounts: Record<string, Record<number, number>> = {};

  // Initialize position tracking
  originalArray.forEach((_, index) => {
    positionCounts[String(index)] = {};
  });

  // Run multiple shuffle iterations
  for (let i = 0; i < iterations; i++) {
    const shuffled = shuffleFn(originalArray);
    shuffled.forEach((item, position) => {
      const itemIndex = originalArray.indexOf(item);
      const key = String(itemIndex);
      if (!positionCounts[key][position]) {
        positionCounts[key][position] = 0;
      }
      positionCounts[key][position]++;
    });
  }

  // Calculate distribution metrics
  let totalDeviation = 0;
  const expectedCount = iterations / originalArray.length;

  Object.values(positionCounts).forEach(positionMap => {
    Object.values(positionMap).forEach(count => {
      totalDeviation += Math.abs(count - expectedCount);
    });
  });

  const avgDeviation = totalDeviation / (originalArray.length * originalArray.length);
  const normalizedDeviation = avgDeviation / expectedCount;

  // Calculate entropy (measure of randomness)
  let entropy = 0;
  const totalPositions = originalArray.length;

  Object.values(positionCounts).forEach(positionMap => {
    Object.values(positionMap).forEach(count => {
      const probability = count / iterations;
      entropy -= probability * Math.log2(probability);
    });
  });

  const maxEntropy = Math.log2(totalPositions);
  const normalizedEntropy = entropy / maxEntropy;

  // Determine quality
  let quality: 'excellent' | 'good' | 'fair' | 'poor';
  let isUniform: boolean;

  if (normalizedDeviation < 0.05 && normalizedEntropy > 0.95) {
    quality = 'excellent';
    isUniform = true;
  } else if (normalizedDeviation < 0.10 && normalizedEntropy > 0.90) {
    quality = 'good';
    isUniform = true;
  } else if (normalizedDeviation < 0.20 && normalizedEntropy > 0.80) {
    quality = 'fair';
    isUniform = false;
  } else {
    quality = 'poor';
    isUniform = false;
  }

  return {
    isUniform,
    entropy: normalizedEntropy,
    distribution: Object.fromEntries(
      Object.entries(positionCounts).map(([key, posMap]) => [
        key,
        Object.values(posMap).reduce((sum, count) => sum + count, 0) / iterations
      ])
    ),
    quality,
  };
}

/**
 * Track original question order for answer mapping
 *
 * @param questions - Original question array
 * @param shuffledQuestions - Shuffled question array
 * @returns Mapping of shuffled index to original index
 */
export function trackOriginalOrder<T extends { id: string | number }>(
  questions: T[],
  shuffledQuestions: T[]
): number[] {
  const orderMapping: number[] = [];

  shuffledQuestions.forEach(shuffledQ => {
    const originalIndex = questions.findIndex(q => q.id === shuffledQ.id);
    if (originalIndex !== -1) {
      orderMapping.push(originalIndex);
    } else {
      orderMapping.push(-1); // Question not found in original
    }
  });

  return orderMapping;
}

/**
 * Advanced shuffle configuration with enhanced options
 */
export interface AdvancedShuffleConfig {
  seed?: number;
  shuffleQuestions?: boolean;
  shuffleOptions?: boolean;
  preserveQuestionOrder?: boolean;
  groupByDifficulty?: boolean;
  groupByTopic?: boolean;
  maintainSpread?: boolean;
  ensureDistribution?: boolean;
}

/**
 * Advanced shuffle with grouping and distribution control
 *
 * @param questions - Questions to shuffle
 * @param config - Advanced shuffle configuration
 * @returns Shuffle result with enhanced metadata
 */
export function advancedShuffleQuizQuestions(
  questions: QuizQuestion[],
  config: AdvancedShuffleConfig = {}
): ShuffleResult & {
  originalOrderMapping: number[];
  shuffleQuality: ReturnType<typeof validateShuffleQuality>;
  groupingInfo?: {
    difficultyGroups: Record<string, number[]>;
    topicGroups: Record<string, number[]>;
  };
} {
  const {
    seed = Date.now(),
    shuffleQuestions: shuffleQ = true,
    shuffleOptions: shuffleO = true,
    groupByDifficulty = false,
    groupByTopic = false,
    maintainSpread = false,
    ensureDistribution = false,
  } = config;

  let processedQuestions = [...questions];
  let groupingInfo: any = undefined;

  // Apply grouping if requested
  if (groupByDifficulty || groupByTopic) {
    const groups: Record<string, QuizQuestion[]> = {};

    if (groupByDifficulty) {
      questions.forEach(q => {
        const key = q.difficulty || 'unknown';
        if (!groups[key]) groups[key] = [];
        groups[key].push(q);
      });
    }

    if (groupByTopic) {
      questions.forEach(q => {
        const key = q.topic || 'general';
        if (!groups[key]) groups[key] = [];
        groups[key].push(q);
      });
    }

    // Shuffle within groups
    Object.keys(groups).forEach(key => {
      groups[key] = enhancedFisherYatesShuffle(groups[key], seed + key.length);
    });

    // Reassemble with distribution if requested
    if (maintainSpread || ensureDistribution) {
      const groupKeys = Object.keys(groups);
      const distributed: QuizQuestion[] = [];
      const maxGroupSize = Math.max(...Object.values(groups).map(g => g.length));

      for (let i = 0; i < maxGroupSize; i++) {
        groupKeys.forEach(key => {
          if (groups[key][i]) {
            distributed.push(groups[key][i]);
          }
        });
      }

      processedQuestions = distributed;
    } else {
      processedQuestions = Object.values(groups).flat();
    }

    groupingInfo = {
      difficultyGroups: groupByDifficulty ?
        Object.fromEntries(
          Object.entries(groups).map(([key, group]) =>
            [key, group.map(q => questions.findIndex(orig => orig.id === q.id))]
          )
        ) : {},
      topicGroups: groupByTopic ?
        Object.fromEntries(
          Object.entries(groups).map(([key, group]) =>
            [key, group.map(q => questions.findIndex(orig => orig.id === q.id))]
          )
        ) : {},
    };
  }

  // Apply global shuffle if not using grouping
  if (shuffleQ && !groupByDifficulty && !groupByTopic) {
    processedQuestions = enhancedFisherYatesShuffle(processedQuestions, seed);
  }

  // Shuffle options within each question
  let shuffledQuestions: ShuffledQuestion[] = [];
  if (shuffleO) {
    shuffledQuestions = processedQuestions.map((question, index) =>
      shuffleQuestionOptions(question, seed + index + 1)
    );
  } else {
    shuffledQuestions = processedQuestions.map(question => ({
      ...question,
      options: [...question.options],
      originalCorrectAnswer: question.correctAnswer,
      shuffledCorrectAnswer: question.correctAnswer,
      deshuffleMap: Array.from({ length: question.options.length }, (_, i) => i),
    }));
  }

  // Track original order - convert ShuffledQuestion to compatible format
  const originalOrderMapping = trackOriginalOrder(
    questions,
    shuffledQuestions.map(q => ({
      id: q.id,
      quizId: q.quizId,
      type: q.type,
      question: q.question,
      options: q.options,
      correctAnswer: q.shuffledCorrectAnswer,
      explanation: q.explanation,
      explanationVideo: q.explanationVideo,
      difficulty: q.difficulty,
      topic: q.topic,
      points: q.points,
    }))
  );

  // Validate shuffle quality
  const shuffleQuality = validateShuffleQuality(
    (arr) => enhancedFisherYatesShuffle(arr, seed),
    questions
  );

  return {
    questions: shuffledQuestions,
    seed,
    timestamp: Date.now(),
    originalOrderMapping,
    shuffleQuality,
    groupingInfo,
  };
}

/**
 * Export all shuffle utilities as a single object
 */
export const quizShuffleUtils = {
  // Random generation
  generateSeededRandom,
  generateQuizSeed,

  // Array shuffling
  shuffleArray,
  enhancedFisherYatesShuffle,

  // Question shuffling
  shuffleQuestions,
  shuffleQuestionOptions,
  deshuffleOptions,

  // Complete quiz shuffling
  shuffleQuizQuestions,
  advancedShuffleQuizQuestions,
  deshuffleQuizAnswers,

  // Validation helpers
  isShuffledAnswerCorrect,
  getOriginalCorrectAnswer,
  validateShuffleQuality,
  trackOriginalOrder,

  // Retry handling
  calculateRetrySeed,
};

export default quizShuffleUtils;
