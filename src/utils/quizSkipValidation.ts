/**
 * Quiz Skip Validation Utility
 *
 * Validates quiz skip functionality including:
 * - Skip permission checking
 * - Quiz requirement validation
 * - Skip warning generation
 * - Skip confirmation validation
 * - Context-based skip decisions
 */

import { QuizError, quizErrorHandler, QuizErrorType } from './quizErrorHandler';

// ============================================================================
// INTERFACES
// ============================================================================

export interface SkipPermissionResult {
  canSkip: boolean;
  errors: string[];
  warnings: string[];
  requirements?: {
    minimumAnswers?: number;
    maximumScore?: number;
    minimumRemainingQuestions?: number;
  };
}

export interface SkipValidationContext {
  currentScore: number;
  answeredQuestions: number;
  totalQuestions: number;
  timeRemaining?: number;
  attempts?: number;
  topicProgress?: number;
}

export interface QuizRequirements {
  session: {
    quizId: string;
    currentIndex: number;
    answers: Array<{
      questionId: string | number;
      selectedAnswer: string | number;
      isCorrect: boolean;
    }>;
    startTime: number;
    timeLimit?: number;
    isActive: boolean;
    isCompleted: boolean;
  };
  metadata: {
    title: string;
    topic: string;
    difficulty: string;
    numberOfQuestions: number;
    allowSkip?: boolean;
    requireAllCorrect?: boolean;
    passingScore?: number;
    allowMultipleAttempts?: boolean;
    showAnswersAfter?: boolean;
    isActive?: boolean;
  };
  topicProgress?: {
    topicId: string;
    completedLessons: number;
    totalLessons: number;
    requiredQuizScore?: number;
    masteryLevel?: string;
  };
}

export interface RequirementsCheckResult {
  meetsRequirements: boolean;
  errors: string[];
  warnings: string[];
}

export interface SkipConfirmationData {
  confirmed: boolean;
  understandImpact: boolean;
  currentScore: number;
  questionsSkipped: number;
  context?: {
    reason?: 'time_pressure' | 'difficulty' | 'other';
    timeRemaining?: number;
    notes?: string;
  };
}

export interface SkipConfirmationResult {
  isValid: boolean;
  errors: string[];
  warnings: string[];
  context?: any;
}

// ============================================================================
// VALIDATOR CLASS
// ============================================================================

export class QuizSkipValidator {
  private static instance: QuizSkipValidator;

  // Configuration constants
  private readonly MIN_ANSWERS_TO_SKIP = 3;
  private readonly MAX_SCORE_TO_SKIP = 69; // Below passing (70%)
  private readonly MIN_REMAINING_QUESTIONS = 2;
  private readonly LOW_TIME_WARNING_THRESHOLD = 60000; // 1 minute
  private readonly MIN_TOPIC_COMPLETION_TO_SKIP = 0.4; // 40% of lessons

  private constructor() {}

  public static getInstance(): QuizSkipValidator {
    if (!QuizSkipValidator.instance) {
      QuizSkipValidator.instance = new QuizSkipValidator();
    }
    return QuizSkipValidator.instance;
  }

  /**
   * Validate if user has permission to skip quiz
   */
  validateSkipPermission(
    metadata: any,
    context: SkipValidationContext
  ): SkipPermissionResult {
    const result: SkipPermissionResult = {
      canSkip: true,
      errors: [],
      warnings: [],
      requirements: {
        minimumAnswers: this.MIN_ANSWERS_TO_SKIP,
        maximumScore: this.MAX_SCORE_TO_SKIP,
        minimumRemainingQuestions: this.MIN_REMAINING_QUESTIONS,
      },
    };

    // Validate metadata
    if (!metadata) {
      result.canSkip = false;
      result.errors.push('Quiz metadata is required');
      return result;
    }

    // Check if quiz allows skipping
    if (metadata.allowSkip === false) {
      result.canSkip = false;
      result.errors.push('This quiz does not allow skipping');
      return result;
    }

    // Validate context
    if (!context) {
      result.canSkip = false;
      result.errors.push('Skip validation context is required');
      return result;
    }

    // Check minimum answered questions
    if (context.answeredQuestions < this.MIN_ANSWERS_TO_SKIP) {
      result.canSkip = false;
      result.errors.push(
        `You must answer at least ${this.MIN_ANSWERS_TO_SKIP} questions before skipping`
      );
    }

    // Check if score is too high (user is passing)
    if (context.currentScore > this.MAX_SCORE_TO_SKIP) {
      result.canSkip = false;
      result.errors.push(
        `You cannot skip when your score is above the passing threshold (${metadata.passingScore || 70}%)`
      );
    }

    // Check if enough questions remaining
    const remainingQuestions = context.totalQuestions - context.answeredQuestions;
    if (remainingQuestions < this.MIN_REMAINING_QUESTIONS) {
      result.canSkip = false;
      result.errors.push(
        `Not enough questions remaining to justify skipping (at least ${this.MIN_REMAINING_QUESTIONS} required)`
      );
    }

    // Validate context values
    if (context.answeredQuestions < 0) {
      result.canSkip = false;
      result.errors.push('Invalid answered questions count');
    }

    if (context.totalQuestions <= 0) {
      result.canSkip = false;
      result.errors.push('Invalid total questions count');
    }

    if (context.answeredQuestions > context.totalQuestions) {
      result.canSkip = false;
      result.errors.push('Answered questions cannot exceed total questions');
    }

    if (context.currentScore < 0 || context.currentScore > 100) {
      result.canSkip = false;
      result.errors.push('Invalid score percentage');
    }

    // Generate warnings
    if (context.timeRemaining !== undefined && context.timeRemaining <= this.LOW_TIME_WARNING_THRESHOLD) {
      result.warnings.push('Warning: Low time remaining');
    }

    if (context.currentScore >= 60) {
      result.warnings.push('You are close to passing - consider answering more questions');
    }

    if (context.answeredQuestions === this.MIN_ANSWERS_TO_SKIP) {
      result.warnings.push('Minimum questions answered - skipping may impact final score');
    }

    return result;
  }

  /**
   * Check if quiz requirements are met for skipping
   */
  checkQuizRequirements(requirements: QuizRequirements): RequirementsCheckResult {
    const result: RequirementsCheckResult = {
      meetsRequirements: true,
      errors: [],
      warnings: [],
    };

    // Validate session
    if (!requirements.session) {
      result.meetsRequirements = false;
      result.errors.push('Quiz session is required');
      return result;
    }

    const { session, metadata, topicProgress } = requirements;

    // Check if quiz is active
    if (!session.isActive) {
      result.meetsRequirements = false;
      result.errors.push('Quiz is not active');
    }

    // Check if quiz is already completed
    if (session.isCompleted) {
      result.meetsRequirements = false;
      result.errors.push('Quiz is already completed');
    }

    // Check if metadata is active
    if (metadata && metadata.isActive === false) {
      result.meetsRequirements = false;
      result.errors.push('Quiz metadata is invalid');
    }

    // Check time limit
    if (session.timeLimit && session.startTime) {
      const elapsedTime = Date.now() - session.startTime;
      if (elapsedTime > session.timeLimit) {
        result.meetsRequirements = false;
        result.errors.push('Time limit exceeded');
      }
    }

    // Check topic progress
    if (topicProgress) {
      const completionRatio = topicProgress.completedLessons / topicProgress.totalLessons;

      if (completionRatio < this.MIN_TOPIC_COMPLETION_TO_SKIP) {
        result.meetsRequirements = false;
        result.errors.push(
          `Topic prerequisites not met (complete at least ${Math.round(this.MIN_TOPIC_COMPLETION_TO_SKIP * 100)}% of lessons)`
        );
      }

      // Check mastery level requirements
      if (metadata.difficulty === 'advanced' && topicProgress.masteryLevel === 'beginner') {
        result.meetsRequirements = false;
        result.errors.push('Insufficient mastery level for advanced quiz');
      }
    }

    return result;
  }

  /**
   * Validate skip confirmation data
   */
  validateSkipConfirmation(data: SkipConfirmationData): SkipConfirmationResult {
    const result: SkipConfirmationResult = {
      isValid: true,
      errors: [],
      warnings: [],
    };

    // Check confirmation
    if (!data.confirmed) {
      result.isValid = false;
      result.errors.push('Skip not confirmed by user');
    }

    // Check understanding
    if (!data.understandImpact) {
      result.isValid = false;
      result.errors.push('User does not understand skip impact');
    }

    // Validate data
    if (data.currentScore < 0 || data.currentScore > 100) {
      result.isValid = false;
      result.errors.push('Invalid current score');
    }

    if (data.questionsSkipped < 0) {
      result.isValid = false;
      result.errors.push('Invalid questions skipped count');
    }

    // Generate warnings
    if (data.currentScore < 40 && data.questionsSkipped > 3) {
      result.warnings.push('Skipping will significantly impact final score');
    }

    if (data.currentScore >= 60 && data.questionsSkipped > 0) {
      result.warnings.push('Skipping with a good score may not be necessary');
    }

    // Store context if provided
    if (data.context) {
      result.context = data.context;
    }

    return result;
  }

  /**
   * Generate skip warning message based on context
   */
  generateSkipWarning(context: SkipValidationContext): string[] {
    const warnings: string[] = [];

    const remainingQuestions = context.totalQuestions - context.answeredQuestions;
    const potentialScoreImpact = Math.round((remainingQuestions / context.totalQuestions) * 100);

    warnings.push(`Skipping will leave ${remainingQuestions} questions unanswered`);
    warnings.push(`Your final score may drop by up to ${potentialScoreImpact}%`);

    if (context.timeRemaining && context.timeRemaining <= this.LOW_TIME_WARNING_THRESHOLD) {
      warnings.push('Time is running low - skip if necessary');
    }

    if (context.currentScore >= 60) {
      warnings.push('You are close to passing - answering more questions could help');
    }

    return warnings;
  }

  /**
   * Calculate final score if user skips now
   */
  calculateProjectedScore(
    currentScore: number,
    answeredQuestions: number,
    totalQuestions: number,
    assumeRemainingWrong: boolean = true
  ): number {
    const remainingQuestions = totalQuestions - answeredQuestions;

    if (remainingQuestions <= 0) {
      return currentScore;
    }

    if (assumeRemainingWrong) {
      // Calculate score assuming all remaining questions are wrong
      const correctAnswers = Math.round((currentScore / 100) * answeredQuestions);
      const projectedCorrect = correctAnswers; // No more correct answers
      const projectedScore = Math.round((projectedCorrect / totalQuestions) * 100);
      return projectedScore;
    }

    // Optimistic: assume same accuracy rate continues
    const accuracy = currentScore / 100;
    const currentCorrectAnswers = Math.round((currentScore / 100) * answeredQuestions);
    const projectedCorrect = currentCorrectAnswers + Math.round(remainingQuestions * accuracy);
    const projectedScore = Math.round((projectedCorrect / totalQuestions) * 100);

    return Math.min(projectedScore, 100);
  }
}

// ============================================================================
// SINGLETON INSTANCE
// ============================================================================

export const quizSkipValidator = QuizSkipValidator.getInstance();

// ============================================================================
// CONVENIENCE FUNCTIONS
// ============================================================================

/**
 * Validate skip permission
 */
export const validateSkipPermission = (
  metadata: any,
  context: SkipValidationContext
): SkipPermissionResult => {
  return quizSkipValidator.validateSkipPermission(metadata, context);
};

/**
 * Check quiz requirements
 */
export const checkQuizRequirements = (requirements: QuizRequirements): RequirementsCheckResult => {
  return quizSkipValidator.checkQuizRequirements(requirements);
};

/**
 * Validate skip confirmation
 */
export const validateSkipConfirmation = (data: SkipConfirmationData): SkipConfirmationResult => {
  return quizSkipValidator.validateSkipConfirmation(data);
};

/**
 * Generate skip warnings
 */
export const generateSkipWarning = (context: SkipValidationContext): string[] => {
  return quizSkipValidator.generateSkipWarning(context);
};

/**
 * Calculate projected score
 */
export const calculateProjectedScore = (
  currentScore: number,
  answeredQuestions: number,
  totalQuestions: number,
  assumeRemainingWrong?: boolean
): number => {
  return quizSkipValidator.calculateProjectedScore(
    currentScore,
    answeredQuestions,
    totalQuestions,
    assumeRemainingWrong
  );
};

// ============================================================================
// EXPORTS
// ============================================================================

export default QuizSkipValidator;
