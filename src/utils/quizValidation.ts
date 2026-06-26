/**
 * Quiz Data Validation Utility
 *
 * Validates quiz data integrity and structure:
 * - Required fields validation
 * - Data type checking
 * - Business logic validation
 * - API response validation
 * - User-friendly error messages
 * - Actionable guidance for fixing errors
 */

import { QuizQuestion, QuizMetadata, QuizSubmitResult } from '@/lib/api/client';
import { QuizError, quizErrorHandler, QuizErrorType } from './quizErrorHandler';

// Validation result interface
export interface ValidationResult {
  isValid: boolean;
  errors: ValidationError[];
  warnings: ValidationWarning[];
}

export interface ValidationError {
  field: string;
  message: string;
  userMessage: string;
  suggestion: string;
  severity: 'critical' | 'high' | 'medium' | 'low';
}

export interface ValidationWarning {
  field: string;
  message: string;
  userMessage: string;
  suggestion: string;
}

/**
 * Quiz data validator
 */
export class QuizValidator {
  private static instance: QuizValidator;

  private constructor() {}

  public static getInstance(): QuizValidator {
    if (!QuizValidator.instance) {
      QuizValidator.instance = new QuizValidator();
    }
    return QuizValidator.instance;
  }

  /**
   * Validate quiz metadata with enhanced error messages
   */
  validateQuizMetadata(metadata: any): ValidationResult {
    const result: ValidationResult = {
      isValid: true,
      errors: [],
      warnings: [],
    };

    // Check if metadata exists
    if (!metadata) {
      result.errors.push({
        field: 'metadata',
        message: 'Quiz metadata is missing',
        userMessage: 'We couldn\'t find the quiz information. This might be due to a connection issue.',
        suggestion: 'Please try refreshing the page or check your internet connection.',
        severity: 'critical',
      });
      result.isValid = false;
      return result;
    }

    // Validate required string fields with enhanced messages
    const fieldValidations: Record<string, {
      required: boolean;
      userMessage: string;
      suggestion: string;
    }> = {
      title: {
        required: true,
        userMessage: 'The quiz needs a title.',
        suggestion: 'Please provide a descriptive title for your quiz.',
      },
      topic: {
        required: true,
        userMessage: 'The quiz needs a topic.',
        suggestion: 'Please specify what subject this quiz covers.',
      },
      difficulty: {
        required: true,
        userMessage: 'The quiz needs a difficulty level.',
        suggestion: 'Choose between easy, medium, hard, or expert difficulty.',
      },
    };

    Object.entries(fieldValidations).forEach(([field, validation]) => {
      if (!metadata[field] || typeof metadata[field] !== 'string' || metadata[field].trim() === '') {
        result.errors.push({
          field,
          message: `Required field '${field}' is missing or invalid`,
          userMessage: validation.userMessage,
          suggestion: validation.suggestion,
          severity: 'critical',
        });
        result.isValid = false;
      }
    });

    // Validate numberOfQuestions with enhanced messages
    if (!metadata.numberOfQuestions || typeof metadata.numberOfQuestions !== 'number') {
      result.errors.push({
        field: 'numberOfQuestions',
        message: 'numberOfQuestions is missing or invalid',
        userMessage: 'We need to know how many questions to include.',
        suggestion: 'Please specify the number of questions (1-100).',
        severity: 'critical',
      });
      result.isValid = false;
    } else if (metadata.numberOfQuestions < 1 || metadata.numberOfQuestions > 100) {
      result.warnings.push({
        field: 'numberOfQuestions',
        message: 'numberOfQuestions should be between 1 and 100',
        userMessage: `You've set ${metadata.numberOfQuestions} questions, which might not be ideal.`,
        suggestion: 'Consider using 10-20 questions for the best experience.',
      });
    }

    // Validate timeLimit if present
    if (metadata.timeLimit !== undefined && metadata.timeLimit !== null) {
      if (typeof metadata.timeLimit !== 'number' || metadata.timeLimit < 0) {
        result.errors.push({
          field: 'timeLimit',
          message: 'timeLimit must be a positive number',
          userMessage: 'The time limit needs to be a valid number.',
          suggestion: 'Set the time limit in minutes (e.g., 30 for 30 minutes).',
          severity: 'high',
        });
        result.isValid = false;
      } else if (metadata.timeLimit < 60) {
        result.warnings.push({
          field: 'timeLimit',
          message: 'timeLimit seems very short',
          userMessage: `${metadata.timeLimit} seconds might not be enough time.`,
          suggestion: 'Consider allowing at least 2-3 minutes per question.',
        });
      } else if (metadata.timeLimit > 7200) {
        result.warnings.push({
          field: 'timeLimit',
          message: 'timeLimit seems very long',
          userMessage: `${Math.floor(metadata.timeLimit / 60)} minutes is quite long for a quiz.`,
          suggestion: 'Consider breaking this into multiple shorter quizzes.',
        });
      }
    }

    // Validate boolean fields
    const booleanFields = ['allowMultipleAttempts', 'showAnswersAfter', 'isActive'];
    booleanFields.forEach(field => {
      if (metadata[field] !== undefined && typeof metadata[field] !== 'boolean') {
        result.errors.push({
          field,
          message: `Field '${field}' must be a boolean`,
          userMessage: `The ${field} setting needs to be turned on or off.`,
          suggestion: `Please select either "Yes" or "No" for ${field}.`,
          severity: 'high',
        });
        result.isValid = false;
      }
    });

    // Validate difficulty level
    const validDifficulties = ['easy', 'medium', 'hard', 'expert'];
    if (metadata.difficulty && !validDifficulties.includes(metadata.difficulty.toLowerCase())) {
      result.warnings.push({
        field: 'difficulty',
        message: `Invalid difficulty level: ${metadata.difficulty}`,
        userMessage: `"${metadata.difficulty}" isn't a standard difficulty level.`,
        suggestion: 'Consider using easy, medium, hard, or expert instead.',
      });
    }

    return result;
  }

  /**
   * Validate quiz question with enhanced error messages
   */
  validateQuizQuestion(question: any): ValidationResult {
    const result: ValidationResult = {
      isValid: true,
      errors: [],
      warnings: [],
    };

    // Check if question exists
    if (!question) {
      result.errors.push({
        field: 'question',
        message: 'Question data is missing',
        userMessage: 'We couldn\'t find this question.',
        suggestion: 'There might be an issue with the quiz data. Please try refreshing.',
        severity: 'critical',
      });
      result.isValid = false;
      return result;
    }

    // Validate ID
    if (!question.id && question.id !== 0) {
      result.errors.push({
        field: 'id',
        message: 'Question ID is missing',
        userMessage: 'This question doesn\'t have a proper identifier.',
        suggestion: 'This is likely a data issue. Please contact support if it persists.',
        severity: 'high',
      });
      result.isValid = false;
    }

    // Validate question text
    if (!question.question || typeof question.question !== 'string' || question.question.trim() === '') {
      result.errors.push({
        field: 'question',
        message: 'Question text is missing or empty',
        userMessage: 'This question has no text.',
        suggestion: 'Questions need actual content. Please check the question data.',
        severity: 'critical',
      });
      result.isValid = false;
    } else if (question.question.length < 10) {
      result.warnings.push({
        field: 'question',
        message: 'Question text seems too short',
        userMessage: 'This question is very short.',
        suggestion: 'Consider adding more context to make the question clearer.',
      });
    } else if (question.question.length > 500) {
      result.warnings.push({
        field: 'question',
        message: 'Question text is very long',
        userMessage: 'This question is quite long.',
        suggestion: 'Consider splitting it into multiple questions for better readability.',
      });
    }

    // Validate options
    if (!question.options || !Array.isArray(question.options)) {
      result.errors.push({
        field: 'options',
        message: 'Question options are missing or invalid',
        userMessage: 'This question has no answer choices.',
        suggestion: 'Multiple choice questions need at least 2 answer options.',
        severity: 'critical',
      });
      result.isValid = false;
    } else if (question.options.length < 2) {
      result.errors.push({
        field: 'options',
        message: 'Question must have at least 2 options',
        userMessage: 'This question needs more answer choices.',
        suggestion: 'Add at least one more option to make it a proper multiple choice question.',
        severity: 'critical',
      });
      result.isValid = false;
    } else if (question.options.length > 6) {
      result.warnings.push({
        field: 'options',
        message: 'Question has more than 6 options',
        userMessage: 'This question has many answer choices.',
        suggestion: 'Having more than 6 options can be overwhelming. Consider reducing them.',
      });
    } else {
      // Validate each option
      question.options.forEach((option: any, index: number) => {
        if (!option || typeof option !== 'string' || option.trim() === '') {
          result.errors.push({
            field: `options[${index}]`,
            message: `Option ${index + 1} is missing or empty`,
            userMessage: `Answer choice ${index + 1} is empty.`,
            suggestion: 'Please provide text for all answer options.',
            severity: 'critical',
          });
          result.isValid = false;
        }
      });
    }

    // Validate correctAnswer
    if (question.correctAnswer === undefined || question.correctAnswer === null) {
      result.errors.push({
        field: 'correctAnswer',
        message: 'Correct answer is missing',
        userMessage: 'This question doesn\'t have a correct answer specified.',
        suggestion: 'Please indicate which answer choice is correct.',
        severity: 'critical',
      });
      result.isValid = false;
    } else if (typeof question.correctAnswer !== 'string' && typeof question.correctAnswer !== 'number') {
      result.errors.push({
        field: 'correctAnswer',
        message: 'Correct answer must be a string or number',
        userMessage: 'The correct answer format is invalid.',
        suggestion: 'The correct answer should be the text or number of the right choice.',
        severity: 'critical',
      });
      result.isValid = false;
    } else {
      // Check if correctAnswer is within valid range
      if (typeof question.correctAnswer === 'number') {
        if (question.correctAnswer < 0 || question.correctAnswer >= (question.options?.length || 0)) {
          result.errors.push({
            field: 'correctAnswer',
            message: 'Correct answer index is out of range',
            userMessage: 'The correct answer number doesn\'t match any option.',
            suggestion: 'Make sure the correct answer number corresponds to a valid option.',
            severity: 'critical',
          });
          result.isValid = false;
        }
      } else if (typeof question.correctAnswer === 'string' && question.options) {
        if (!question.options.includes(question.correctAnswer)) {
          result.errors.push({
            field: 'correctAnswer',
            message: 'Correct answer is not in options array',
            userMessage: 'The correct answer text doesn\'t match any option.',
            suggestion: 'Make sure the correct answer text exactly matches one of the options.',
            severity: 'critical',
          });
          result.isValid = false;
        }
      }
    }

    // Validate explanation (optional)
    if (question.explanation !== undefined && question.explanation !== null) {
      if (typeof question.explanation !== 'string') {
        result.errors.push({
          field: 'explanation',
          message: 'Explanation must be a string',
          userMessage: 'The explanation format is invalid.',
          suggestion: 'The explanation should be text that explains the correct answer.',
          severity: 'high',
        });
        result.isValid = false;
      } else if (question.explanation.length > 1000) {
        result.warnings.push({
          field: 'explanation',
          message: 'Explanation is very long',
          userMessage: 'This explanation is quite detailed.',
          suggestion: 'Consider keeping explanations concise for better readability.',
        });
      }
    }

    // Validate points if present
    if (question.points !== undefined && question.points !== null) {
      if (typeof question.points !== 'number' || question.points < 0) {
        result.errors.push({
          field: 'points',
          message: 'Points must be a positive number',
          userMessage: 'The point value is invalid.',
          suggestion: 'Points should be a positive number (or 0 for unweighted questions).',
          severity: 'medium',
        });
        result.isValid = false;
      } else if (question.points > 100) {
        result.warnings.push({
          field: 'points',
          message: 'Points value seems very high',
          userMessage: 'This question is worth a lot of points.',
          suggestion: 'Consider if this point value is appropriate compared to other questions.',
        });
      }
    }

    return result;
  }

  /**
   * Validate quiz questions array with enhanced error messages
   */
  validateQuizQuestions(questions: any[]): ValidationResult {
    const result: ValidationResult = {
      isValid: true,
      errors: [],
      warnings: [],
    };

    // Check if questions array exists and is valid
    if (!questions || !Array.isArray(questions)) {
      result.errors.push({
        field: 'questions',
        message: 'Questions must be an array',
        userMessage: 'We couldn\'t find any questions for this quiz.',
        suggestion: 'Please ensure the quiz data includes a valid questions array. Try refreshing or contact support if this persists.',
        severity: 'critical',
      });
      result.isValid = false;
      return result;
    }

    if (questions.length === 0) {
      result.errors.push({
        field: 'questions',
        message: 'Questions array is empty',
        userMessage: 'This quiz doesn\'t have any questions yet.',
        suggestion: 'The quiz might still be loading. Try refreshing the page or contact the quiz creator.',
        severity: 'critical',
      });
      result.isValid = false;
      return result;
    }

    // Validate each question
    questions.forEach((question, index) => {
      const questionResult = this.validateQuizQuestion(question);
      if (!questionResult.isValid) {
        result.errors.push(...questionResult.errors.map(error => ({
          ...error,
          field: `questions[${index}].${error.field}`,
          message: `Question ${index + 1}: ${error.message}`,
          userMessage: `Question ${index + 1}: ${error.userMessage}`,
        })));
        result.isValid = false;
      }
      if (questionResult.warnings.length > 0) {
        result.warnings.push(...questionResult.warnings.map(warning => ({
          ...warning,
          field: `questions[${index}].${warning.field}`,
          message: `Question ${index + 1}: ${warning.message}`,
          userMessage: `Question ${index + 1}: ${warning.userMessage}`,
        })));
      }
    });

    return result;
  }

  /**
   * Validate API response structure
   */
  validateApiResponse(response: any, expectedFields: string[]): ValidationResult {
    const result: ValidationResult = {
      isValid: true,
      errors: [],
      warnings: [],
    };

    // Check if response exists
    if (!response) {
      result.errors.push('API response is missing');
      result.isValid = false;
      return result;
    }

    // Check success flag
    if (response.success === undefined || typeof response.success !== 'boolean') {
      result.warnings.push('API response missing success flag');
    }

    // Validate expected fields
    expectedFields.forEach(field => {
      if (!(field in response)) {
        result.errors.push(`Expected field '${field}' is missing from API response`);
        result.isValid = false;
      }
    });

    return result;
  }

  /**
   * Validate session code format
   */
  validateSessionCode(sessionCode: string): ValidationResult {
    const result: ValidationResult = {
      isValid: true,
      errors: [],
      warnings: [],
    };

    if (!sessionCode || typeof sessionCode !== 'string') {
      result.errors.push('Session code is missing or invalid');
      result.isValid = false;
      return result;
    }

    // Trim whitespace
    const trimmedCode = sessionCode.trim();

    if (trimmedCode.length === 0) {
      result.errors.push('Session code is empty');
      result.isValid = false;
    } else if (trimmedCode.length < 4) {
      result.warnings.push('Session code seems too short');
    } else if (trimmedCode.length > 20) {
      result.warnings.push('Session code seems too long');
    }

    return result;
  }

  /**
   * Validate quiz submission data
   */
  validateQuizSubmission(submission: any): ValidationResult {
    const result: ValidationResult = {
      isValid: true,
      errors: [],
      warnings: [],
    };

    // Check if submission exists
    if (!submission) {
      result.errors.push('Submission data is missing');
      result.isValid = false;
      return result;
    }

    // Validate completedQuestions array
    if (!submission.completedQuestions || !Array.isArray(submission.completedQuestions)) {
      result.errors.push('completedQuestions must be an array');
      result.isValid = false;
    } else if (submission.completedQuestions.length === 0) {
      result.warnings.push('No questions were completed');
    } else {
      // Validate each completed question
      submission.completedQuestions.forEach((q: any, index: number) => {
        if (!q.id) {
          result.errors.push(`Completed question ${index + 1}: Missing ID`);
          result.isValid = false;
        }
        if (q.userAnswer === undefined || q.userAnswer === null) {
          result.errors.push(`Completed question ${index + 1}: Missing userAnswer`);
          result.isValid = false;
        }
      });
    }

    // Validate timeSpent if present
    if (submission.timeSpent !== undefined && submission.timeSpent !== null) {
      if (typeof submission.timeSpent !== 'number' || submission.timeSpent < 0) {
        result.errors.push('timeSpent must be a positive number');
        result.isValid = false;
      }
    }

    return result;
  }

  /**
   * Validate and throw error if invalid with enhanced messages
   */
  validateOrThrow(validation: ValidationResult, errorContext: string): void {
    if (!validation.isValid) {
      // Get the first critical error if available
      const criticalError = validation.errors.find(e => e.severity === 'critical');
      const primaryError = validation.errors[0];

      const errorMessages = validation.errors.map(e => e.userMessage).join('; ');
      const suggestions = validation.errors.map(e => e.suggestion).join(' ');

      const error = quizErrorHandler.handleInvalidQuizData(
        errorContext,
        [errorMessages, suggestions].filter(Boolean)
      );
      throw error;
    }
  }

  /**
   * Get user-friendly validation summary
   */
  getUserFriendlySummary(validation: ValidationResult): {
    title: string;
    message: string;
    suggestions: string[];
    canProceed: boolean;
  } {
    const criticalErrors = validation.errors.filter(e => e.severity === 'critical');
    const highErrors = validation.errors.filter(e => e.severity === 'high');
    const suggestions = [
      ...validation.errors.map(e => e.suggestion),
      ...validation.warnings.map(w => w.suggestion),
    ].filter(Boolean);

    if (criticalErrors.length > 0) {
      return {
        title: 'Critical Issues Found',
        message: criticalErrors.map(e => e.userMessage).join('\n'),
        suggestions,
        canProceed: false,
      };
    }

    if (highErrors.length > 0) {
      return {
        title: 'Issues Need Attention',
        message: highErrors.map(e => e.userMessage).join('\n'),
        suggestions,
        canProceed: false,
      };
    }

    if (validation.warnings.length > 0) {
      return {
        title: 'Recommendations',
        message: validation.warnings.map(w => w.userMessage).join('\n'),
        suggestions,
        canProceed: true,
      };
    }

    return {
      title: 'Validation Passed',
      message: 'Everything looks good!',
      suggestions,
      canProceed: true,
    };
  }

  /**
   * Comprehensive quiz data validation
   */
  validateQuizData(data: {
    metadata?: any;
    questions?: any[];
    sessionCode?: string;
  }): ValidationResult {
    const result: ValidationResult = {
      isValid: true,
      errors: [],
      warnings: [],
    };

    // Validate metadata if present
    if (data.metadata) {
      const metadataResult = this.validateQuizMetadata(data.metadata);
      if (!metadataResult.isValid) {
        result.errors.push(...metadataResult.errors);
        result.isValid = false;
      }
      result.warnings.push(...metadataResult.warnings);
    }

    // Validate questions if present
    if (data.questions) {
      const questionsResult = this.validateQuizQuestions(data.questions);
      if (!questionsResult.isValid) {
        result.errors.push(...questionsResult.errors);
        result.isValid = false;
      }
      result.warnings.push(...questionsResult.warnings);
    }

    // Validate session code if present
    if (data.sessionCode) {
      const codeResult = this.validateSessionCode(data.sessionCode);
      if (!codeResult.isValid) {
        result.errors.push(...codeResult.errors);
        result.isValid = false;
      }
      result.warnings.push(...codeResult.warnings);
    }

    return result;
  }
}

// Export singleton instance
export const quizValidator = QuizValidator.getInstance();

// Export convenience functions
export const validateQuizMetadata = (metadata: any) => quizValidator.validateQuizMetadata(metadata);
export const validateQuizQuestion = (question: any) => quizValidator.validateQuizQuestion(question);
export const validateQuizQuestions = (questions: any[]) => quizValidator.validateQuizQuestions(questions);
export const validateApiResponse = (response: any, expectedFields: string[]) =>
  quizValidator.validateApiResponse(response, expectedFields);
export const validateSessionCode = (sessionCode: string) => quizValidator.validateSessionCode(sessionCode);
export const validateQuizSubmission = (submission: any) => quizValidator.validateQuizSubmission(submission);
export const validateQuizData = (data: any) => quizValidator.validateQuizData(data);

// Export for testing
export default QuizValidator;