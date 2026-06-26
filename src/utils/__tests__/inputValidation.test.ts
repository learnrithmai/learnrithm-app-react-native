/**
 * Input Validation Tests
 *
 * Test suite for input validation utilities
 */

import {
  InputValidator,
  validateTopic,
  validateQuestionCount,
  validateQuizCode,
  sanitizeInput,
  formatQuizCode,
  formatTopic,
  ValidationState,
  createValidationState,
  updateValidationState,
} from '../inputValidation';

describe('InputValidator', () => {
  describe('validateQuizTopic', () => {
    it('should validate a valid topic', () => {
      const result = InputValidator.validateQuizTopic('Mathematics');
      expect(result.isValid).toBe(true);
      expect(result.error).toBeNull();
    });

    it('should reject empty topic', () => {
      const result = InputValidator.validateQuizTopic('');
      expect(result.isValid).toBe(false);
      expect(result.error).toBe('This field is required');
    });

    it('should reject topic with only spaces', () => {
      const result = InputValidator.validateQuizTopic('   ');
      expect(result.isValid).toBe(false);
      expect(result.error).toBe('This field is required');
    });

    it('should reject topic that is too short', () => {
      const result = InputValidator.validateQuizTopic('A');
      expect(result.isValid).toBe(false);
      expect(result.error).toContain('Minimum 2 characters required');
    });

    it('should reject topic with invalid characters', () => {
      const result = InputValidator.validateQuizTopic('Math<script>');
      expect(result.isValid).toBe(false);
      expect(result.error).toContain('invalid characters');
    });
  });

  describe('validateQuestionCount', () => {
    it('should validate a valid question count', () => {
      const result = InputValidator.validateQuestionCount('10');
      expect(result.isValid).toBe(true);
      expect(result.error).toBeNull();
    });

    it('should validate minimum boundary', () => {
      const result = InputValidator.validateQuestionCount('1');
      expect(result.isValid).toBe(true);
      expect(result.error).toBeNull();
    });

    it('should validate maximum boundary', () => {
      const result = InputValidator.validateQuestionCount('100');
      expect(result.isValid).toBe(true);
      expect(result.error).toBeNull();
    });

    it('should reject empty count', () => {
      const result = InputValidator.validateQuestionCount('');
      expect(result.isValid).toBe(false);
      expect(result.error).toBe('This field is required');
    });

    it('should reject count below minimum', () => {
      const result = InputValidator.validateQuestionCount('0');
      expect(result.isValid).toBe(false);
      expect(result.error).toContain('Minimum value is 1');
    });

    it('should reject count above maximum', () => {
      const result = InputValidator.validateQuestionCount('101');
      expect(result.isValid).toBe(false);
      expect(result.error).toContain('Maximum value is 100');
    });

    it('should warn for large question counts', () => {
      const result = InputValidator.validateQuestionCount('75');
      expect(result.isValid).toBe(true);
      expect(result.warning).toContain('Large question counts');
    });
  });

  describe('validateQuizCode', () => {
    it('should validate a 6-character alphanumeric code', () => {
      const result = InputValidator.validateQuizCode('ABC123');
      expect(result.isValid).toBe(true);
      expect(result.error).toBeNull();
    });

    it('should validate lowercase code (gets uppercased)', () => {
      const result = InputValidator.validateQuizCode('abc123');
      expect(result.isValid).toBe(true);
      expect(result.error).toBeNull();
    });

    it('should reject empty code', () => {
      const result = InputValidator.validateQuizCode('');
      expect(result.isValid).toBe(false);
      expect(result.error).toBe('Quiz code is required');
    });

    it('should reject code that is too short', () => {
      const result = InputValidator.validateQuizCode('AB12');
      expect(result.isValid).toBe(false);
      expect(result.error).toContain('exactly 6 characters');
    });

    it('should reject code that is too long', () => {
      const result = InputValidator.validateQuizCode('ABCDEF123');
      expect(result.isValid).toBe(false);
      expect(result.error).toContain('exactly 6 characters');
    });

    it('should reject code with special characters', () => {
      const result = InputValidator.validateQuizCode('AB@123');
      expect(result.isValid).toBe(false);
      expect(result.error).toContain('letters and numbers');
    });
  });

  describe('sanitizeInput', () => {
    it('should trim whitespace', () => {
      const result = InputValidator.sanitizeInput('  Mathematics  ');
      expect(result).toBe('Mathematics');
    });

    it('should remove HTML tags', () => {
      const result = InputValidator.sanitizeInput('Math<script>ematics');
      expect(result).toBe('Mathematics');
    });

    it('should remove quotes', () => {
      const result = InputValidator.sanitizeInput('Math"emat\'ics');
      expect(result).toBe('Mathematics');
    });

    it('should limit length to 200 characters', () => {
      const longInput = 'A'.repeat(300);
      const result = InputValidator.sanitizeInput(longInput);
      expect(result.length).toBe(200);
    });
  });

  describe('formatQuizCode', () => {
    it('should uppercase and trim quiz code', () => {
      const result = InputValidator.formatQuizCode('  abc123  ');
      expect(result).toBe('ABC123');
    });
  });

  describe('formatTopic', () => {
    it('should capitalize first letter of each word', () => {
      const result = InputValidator.formatTopic('mathematics algebra');
      expect(result).toBe('Mathematics Algebra');
    });

    it('should trim whitespace', () => {
      const result = InputValidator.formatTopic('  mathematics  ');
      expect(result).toBe('Mathematics');
    });
  });
});

describe('Convenience functions', () => {
  it('validateTopic should work correctly', () => {
    expect(validateTopic('Math').isValid).toBe(true);
    expect(validateTopic('').isValid).toBe(false);
  });

  it('validateQuestionCount should work correctly', () => {
    expect(validateQuestionCount('10').isValid).toBe(true);
    expect(validateQuestionCount('0').isValid).toBe(false);
  });

  it('validateQuizCode should work correctly', () => {
    expect(validateQuizCode('ABC123').isValid).toBe(true);
    expect(validateQuizCode('AB').isValid).toBe(false);
  });

  it('sanitizeInput should work correctly', () => {
    expect(sanitizeInput('  Math  ')).toBe('Math');
  });

  it('formatQuizCode should work correctly', () => {
    expect(formatQuizCode('abc')).toBe('ABC');
  });

  it('formatTopic should work correctly', () => {
    expect(formatTopic('math')).toBe('Math');
  });
});

describe('Validation state management', () => {
  it('createValidationState should create initial state', () => {
    const state = createValidationState();
    expect(state.isValid).toBe(false);
    expect(state.error).toBeNull();
    expect(state.isDirty).toBe(false);
  });

  it('updateValidationState should update state correctly', () => {
    const initialState = createValidationState();
    const validation = { isValid: true, error: null };
    const updatedState = updateValidationState(initialState, validation, true);

    expect(updatedState.isValid).toBe(true);
    expect(updatedState.error).toBeNull();
    expect(updatedState.isDirty).toBe(true);
  });

  it('updateValidationState should preserve errors', () => {
    const initialState = createValidationState();
    const validation = { isValid: false, error: 'Invalid input' };
    const updatedState = updateValidationState(initialState, validation, true);

    expect(updatedState.isValid).toBe(false);
    expect(updatedState.error).toBe('Invalid input');
    expect(updatedState.isDirty).toBe(true);
  });
});
