/**
 * Input Validation Utility
 *
 * Comprehensive real-time input validation for all quiz-related forms:
 * - Topic validation
 * - Question count validation
 * - Quiz code validation
 * - Real-time validation feedback
 * - Error messages
 */

export interface ValidationResult {
  isValid: boolean;
  error: string | null;
  warning?: string;
}

export interface ValidationRule {
  required?: boolean;
  minLength?: number;
  maxLength?: number;
  min?: number;
  max?: number;
  pattern?: RegExp;
  customValidator?: (value: any) => boolean;
  errorMessage?: string;
}

/**
 * Input Validator Class
 */
export class InputValidator {
  /**
   * Validate text input (topic, subject, etc.)
   */
  static validateTextInput(value: string, rules: ValidationRule): ValidationResult {
    const trimmedValue = value.trim();

    // Check required
    if (rules.required && trimmedValue.length === 0) {
      return {
        isValid: false,
        error: rules.errorMessage || 'This field is required',
      };
    }

    // Check minimum length
    if (rules.minLength && trimmedValue.length < rules.minLength) {
      return {
        isValid: false,
        error: rules.errorMessage || `Minimum ${rules.minLength} characters required`,
      };
    }

    // Check maximum length
    if (rules.maxLength && trimmedValue.length > rules.maxLength) {
      return {
        isValid: false,
        error: rules.errorMessage || `Maximum ${rules.maxLength} characters allowed`,
      };
    }

    // Check pattern
    if (rules.pattern && !rules.pattern.test(trimmedValue)) {
      return {
        isValid: false,
        error: rules.errorMessage || 'Invalid format',
      };
    }

    // Check custom validator
    if (rules.customValidator && !rules.customValidator(trimmedValue)) {
      return {
        isValid: false,
        error: rules.errorMessage || 'Invalid input',
      };
    }

    return {
      isValid: true,
      error: null,
    };
  }

  /**
   * Validate number input
   */
  static validateNumberInput(value: string, rules: ValidationRule): ValidationResult {
    const numValue = parseInt(value) || 0;

    // Check required
    if (rules.required && (!value || value.trim().length === 0)) {
      return {
        isValid: false,
        error: rules.errorMessage || 'This field is required',
      };
    }

    // Check if valid number
    if (value && isNaN(numValue)) {
      return {
        isValid: false,
        error: 'Must be a valid number',
      };
    }

    // Check minimum value
    if (rules.min !== undefined && numValue < rules.min) {
      return {
        isValid: false,
        error: rules.errorMessage || `Minimum value is ${rules.min}`,
      };
    }

    // Check maximum value
    if (rules.max !== undefined && numValue > rules.max) {
      return {
        isValid: false,
        error: rules.errorMessage || `Maximum value is ${rules.max}`,
      };
    }

    // Check custom validator
    if (rules.customValidator && !rules.customValidator(numValue)) {
      return {
        isValid: false,
        error: rules.errorMessage || 'Invalid value',
      };
    }

    return {
      isValid: true,
      error: null,
    };
  }

  /**
   * Validate quiz code (6-character alphanumeric code) with enhanced messages
   */
  static validateQuizCode(code: string): ValidationResult {
    const trimmedCode = code.trim().toUpperCase();

    // Check required
    if (!trimmedCode) {
      return {
        isValid: false,
        error: 'Please enter a quiz code to join a quiz.',
      };
    }

    // Check length (must be exactly 6 characters)
    if (trimmedCode.length !== 6) {
      const suggestion = trimmedCode.length < 6
        ? 'The code appears too short. Please check your invitation link or ask your teacher for the correct 6-character code.'
        : 'The code appears too long. Please check your invitation link or ask your teacher for the correct 6-character code.';

      return {
        isValid: false,
        error: 'Quiz codes must be exactly 6 characters long.',
        warning: suggestion,
      };
    }

    // Check pattern (alphanumeric only)
    const codePattern = /^[A-Z0-9]+$/;
    if (!codePattern.test(trimmedCode)) {
      return {
        isValid: false,
        error: 'Quiz codes can only contain letters and numbers (no special characters).',
      };
    }

    return {
      isValid: true,
      error: null,
    };
  }

  /**
   * Validate quiz topic with enhanced messages
   */
  static validateQuizTopic(topic: string): ValidationResult {
    const trimmedTopic = topic.trim();

    // Check required
    if (!trimmedTopic) {
      return {
        isValid: false,
        error: 'Please enter a topic for your quiz.',
      };
    }

    // Check minimum length
    if (trimmedTopic.length < 2) {
      return {
        isValid: false,
        error: 'Topic is too short. Please enter at least 2 characters.',
      };
    }

    // Check maximum length
    if (trimmedTopic.length > 200) {
      return {
        isValid: false,
        error: 'Topic is too long. Please keep it under 200 characters.',
      };
    }

    // Check for valid characters (letters, numbers, spaces, and basic punctuation)
    const validPattern = /^[a-zA-Z0-9\s\-_.,!?()'"&:;]+$/;
    if (!validPattern.test(trimmedTopic)) {
      return {
        isValid: false,
        error: 'Topic contains special characters that aren\'t allowed. Please use only letters, numbers, and basic punctuation.',
      };
    }

    return {
      isValid: true,
      error: null,
    };
  }

  /**
   * Validate question count with enhanced messages
   */
  static validateQuestionCount(count: string): ValidationResult {
    const trimmedCount = count.trim();

    // Check required
    if (!trimmedCount) {
      return {
        isValid: false,
        error: 'Please enter the number of questions you want.',
      };
    }

    const numCount = parseInt(count);

    // Check if valid number
    if (isNaN(numCount)) {
      return {
        isValid: false,
        error: 'Please enter a valid number for the question count.',
      };
    }

    // Check minimum value
    if (numCount < 1) {
      return {
        isValid: false,
        error: 'You need at least 1 question for a quiz.',
      };
    }

    // Check maximum value
    if (numCount > 100) {
      return {
        isValid: false,
        error: 'For the best experience, quizzes can have up to 100 questions. Consider splitting this into multiple smaller quizzes.',
      };
    }

    // Add specific warning if count is very high
    if (numCount > 50) {
      return {
        isValid: true,
        error: null,
        warning: 'Large quizzes (50+ questions) may take longer to generate and complete. Consider 10-20 questions for the best experience.',
      };
    }

    return {
      isValid: true,
      error: null,
    };
  }

  /**
   * Validate exam year selection
   */
  static validateExamYear(year: string | null): ValidationResult {
    if (!year) {
      return {
        isValid: false,
        error: 'Please select a year',
      };
    }

    const yearNum = parseInt(year);
    const currentYear = new Date().getFullYear();
    const minYear = currentYear - 10;
    const maxYear = currentYear + 1;

    if (yearNum < minYear || yearNum > maxYear) {
      return {
        isValid: false,
        error: `Year must be between ${minYear} and ${maxYear}`,
      };
    }

    return {
      isValid: true,
      error: null,
    };
  }

  /**
   * Validate exam type selection
   */
  static validateExamType(examId: string | null): ValidationResult {
    const validExams = ['sat', 'act', 'gre', 'gmat', 'lsat', 'mcat', 'toefl', 'ielts'];

    if (!examId) {
      return {
        isValid: false,
        error: 'Please select an exam type',
      };
    }

    if (!validExams.includes(examId.toLowerCase())) {
      return {
        isValid: false,
        error: 'Invalid exam type selected',
      };
    }

    return {
      isValid: true,
      error: null,
    };
  }

  /**
   * Sanitize user input to prevent XSS and injection attacks
   */
  static sanitizeInput(input: string): string {
    // NOTE: no .trim() here — this runs on EVERY keystroke, and trimming
    // mid-typing strips the trailing space, making "how to cook" impossible
    // to type (it collapsed to "Howtocook"). Blur/submit paths trim via
    // formatTopic/validators instead.
    return input
      .replace(/[<>]/g, '') // Remove potential HTML tags
      .replace(/['"]/g, '') // Remove quotes
      .substring(0, 200); // Limit length
  }

  /**
   * Format quiz code for display (uppercase, trimmed)
   */
  static formatQuizCode(code: string): string {
    return code.trim().toUpperCase();
  }

  /**
   * Format topic text (proper capitalization)
   */
  static formatTopic(topic: string): string {
    return topic
      .trim()
      .split(' ')
      .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
      .join(' ');
  }
}

/**
 * Validation hooks for React components
 */
export interface ValidationState {
  isValid: boolean;
  error: string | null;
  warning?: string;
  isDirty: boolean;
}

/**
 * Create a validation hook state
 */
export const createValidationState = (): ValidationState => ({
  isValid: false,
  error: null,
  warning: undefined,
  isDirty: false,
});

/**
 * Update validation state
 */
export const updateValidationState = (
  state: ValidationState,
  validation: ValidationResult,
  isDirty: boolean = true
): ValidationState => ({
  isValid: validation.isValid,
  error: validation.error,
  warning: validation.warning,
  isDirty,
});

// Export convenience functions
export const validateTopic = (topic: string) => InputValidator.validateQuizTopic(topic);
export const validateQuestionCount = (count: string) => InputValidator.validateQuestionCount(count);
export const validateQuizCode = (code: string) => InputValidator.validateQuizCode(code);
export const validateExamYear = (year: string | null) => InputValidator.validateExamYear(year);
export const validateExamType = (examId: string | null) => InputValidator.validateExamType(examId);
export const sanitizeInput = (input: string) => InputValidator.sanitizeInput(input);
export const formatQuizCode = (code: string) => InputValidator.formatQuizCode(code);
export const formatTopic = (topic: string) => InputValidator.formatTopic(topic);

export default InputValidator;
