/**
 * API Response Validator
 *
 * Comprehensive schema validation for API responses to prevent
 * injection attacks and ensure data integrity.
 */

import { inputSanitizer } from './inputSanitizer';
import { SecurityConfig } from './securityConfig';

// Schema definitions
export interface SchemaField {
  type: 'string' | 'number' | 'boolean' | 'array' | 'object' | 'enum';
  required: boolean;
  minLength?: number;
  maxLength?: number;
  min?: number;
  max?: number;
  allowedValues?: any[];
  schema?: Record<string, SchemaField>;
  itemSchema?: SchemaField;
  sanitize?: boolean;
}

export interface ResponseSchema {
  name: string;
  fields: Record<string, SchemaField>;
  strictMode?: boolean; // Reject extra fields not in schema
}

export interface ValidationResult {
  isValid: boolean;
  errors: string[];
  sanitized?: any;
  warnings: string[];
}

/**
 * API Response Validator Class
 */
export class APIResponseValidator {
  private static instance: APIResponseValidator;
  private config: SecurityConfig;
  private schemas: Map<string, ResponseSchema> = new Map();

  private constructor() {
    this.config = SecurityConfig.getInstance();
    this.registerDefaultSchemas();
  }

  public static getInstance(): APIResponseValidator {
    if (!APIResponseValidator.instance) {
      APIResponseValidator.instance = new APIResponseValidator();
    }
    return APIResponseValidator.instance;
  }

  /**
   * Register default schemas for common API responses
   */
  private registerDefaultSchemas(): void {
    // Quiz Question Schema
    this.registerSchema({
      name: 'quizQuestion',
      strictMode: true,
      fields: {
        id: { type: 'string', required: true, minLength: 1, maxLength: 100 },
        question: { type: 'string', required: true, minLength: 1, maxLength: 10000, sanitize: true },
        options: {
          type: 'array',
          required: true,
          min: 2,
          max: 10,
          itemSchema: { type: 'string', maxLength: 1000, sanitize: true }
        },
        correctAnswer: { type: 'enum', required: true, allowedValues: ['A', 'B', 'C', 'D', 'E', 'F', 0, 1, 2, 3, 4, 5] },
        explanation: { type: 'string', required: false, maxLength: 5000, sanitize: true },
        explanationVideo: { type: 'string', required: false, maxLength: 500 },
        difficulty: { type: 'enum', required: false, allowedValues: ['easy', 'medium', 'hard'] },
        topic: { type: 'string', required: false, maxLength: 100 },
        points: { type: 'number', required: false, min: 0, max: 1000 },
        type: { type: 'string', required: false, maxLength: 50 }
      }
    });

    // Quiz Session Schema
    this.registerSchema({
      name: 'quizSession',
      strictMode: true,
      fields: {
        id: { type: 'string', required: true, maxLength: 100 },
        title: { type: 'string', required: true, minLength: 1, maxLength: 200, sanitize: true },
        topic: { type: 'string', required: true, minLength: 1, maxLength: 100, sanitize: true },
        sessionCode: { type: 'string', required: true, minLength: 6, maxLength: 12 },
        isActive: { type: 'boolean', required: true },
        createdAt: { type: 'string', required: true, maxLength: 50 },
        expiresAt: { type: 'string', required: false, maxLength: 50 },
        participantCount: { type: 'number', required: true, min: 0 }
      }
    });

    // Quiz Result Schema
    this.registerSchema({
      name: 'quizResult',
      strictMode: true,
      fields: {
        id: { type: 'string', required: true, maxLength: 100 },
        score: { type: 'number', required: true, min: 0 },
        total: { type: 'number', required: true, min: 0 },
        accuracy: { type: 'number', required: true, min: 0, max: 100 },
        timeSpent: { type: 'number', required: false, min: 0 }
      }
    });

    // Leaderboard Entry Schema
    this.registerSchema({
      name: 'leaderboardEntry',
      strictMode: true,
      fields: {
        name: { type: 'string', required: false, maxLength: 100, sanitize: true },
        email: { type: 'string', required: true, maxLength: 100 },
        score: { type: 'number', required: true, min: 0 },
        total: { type: 'number', required: true, min: 0 },
        accuracy: { type: 'number', required: true, min: 0, max: 100 },
        timeSpent: { type: 'number', required: false, min: 0 },
        completedAt: { type: 'string', required: true, maxLength: 50 },
        rank: { type: 'number', required: true, min: 1 }
      }
    });

    // User Schema
    this.registerSchema({
      name: 'user',
      strictMode: true,
      fields: {
        id: { type: 'string', required: true, maxLength: 100 },
        email: { type: 'string', required: true, maxLength: 100 },
        name: { type: 'string', required: false, maxLength: 100, sanitize: true },
        isPro: { type: 'boolean', required: false }
      }
    });

    // Error Response Schema
    this.registerSchema({
      name: 'error',
      strictMode: false,
      fields: {
        error: { type: 'string', required: true, maxLength: 500, sanitize: true },
        message: { type: 'string', required: false, maxLength: 1000, sanitize: true },
        code: { type: 'string', required: false, maxLength: 50 }
      }
    });
  }

  /**
   * Register a custom schema
   */
  public registerSchema(schema: ResponseSchema): void {
    this.schemas.set(schema.name, schema);
  }

  /**
   * Validate data against a schema
   */
  public validate(data: any, schemaName: string): ValidationResult {
    const schema = this.schemas.get(schemaName);
    if (!schema) {
      return {
        isValid: false,
        errors: [`Schema '${schemaName}' not found`],
        warnings: []
      };
    }

    const errors: string[] = [];
    const warnings: string[] = [];
    const sanitized: any = {};

    // Check if data is null or undefined
    if (data === null || data === undefined) {
      return {
        isValid: false,
        errors: ['Data is null or undefined'],
        warnings: []
      };
    }

    // Validate each field
    for (const [fieldName, fieldSchema] of Object.entries(schema.fields)) {
      const value = data[fieldName];
      const fieldErrors = this.validateField(value, fieldName, fieldSchema, data);

      if (fieldErrors.length > 0) {
        errors.push(...fieldErrors);
      } else {
        sanitized[fieldName] = fieldSchema.sanitize && typeof value === 'string'
          ? inputSanitizer.sanitize(value, 'general').sanitized
          : value;
      }
    }

    // Check for required fields
    for (const [fieldName, fieldSchema] of Object.entries(schema.fields)) {
      if (fieldSchema.required && !(fieldName in data)) {
        errors.push(`Required field '${fieldName}' is missing`);
      }
    }

    // Check for extra fields in strict mode
    if (schema.strictMode) {
      const extraFields = Object.keys(data).filter(key => !(key in schema.fields));
      if (extraFields.length > 0) {
        warnings.push(`Extra fields detected and removed: ${extraFields.join(', ')}`);
      }
    }

    return {
      isValid: errors.length === 0,
      errors,
      sanitized: Object.keys(sanitized).length > 0 ? sanitized : data,
      warnings
    };
  }

  /**
   * Validate a single field
   */
  private validateField(
    value: any,
    fieldName: string,
    schema: SchemaField,
    parentObject: any
  ): string[] {
    const errors: string[] = [];

    // Check if required and missing
    if (schema.required && (value === undefined || value === null)) {
      errors.push(`Field '${fieldName}' is required but missing`);
      return errors;
    }

    // Skip validation if not required and missing
    if (!schema.required && (value === undefined || value === null)) {
      return errors;
    }

    // Type validation
    switch (schema.type) {
      case 'string':
        if (typeof value !== 'string') {
          errors.push(`Field '${fieldName}' must be a string`);
        } else {
          if (schema.minLength && value.length < schema.minLength) {
            errors.push(`Field '${fieldName}' must be at least ${schema.minLength} characters`);
          }
          if (schema.maxLength && value.length > schema.maxLength) {
            errors.push(`Field '${fieldName}' must be at most ${schema.maxLength} characters`);
          }
        }
        break;

      case 'number':
        if (typeof value !== 'number') {
          errors.push(`Field '${fieldName}' must be a number`);
        } else {
          if (schema.min !== undefined && value < schema.min) {
            errors.push(`Field '${fieldName}' must be at least ${schema.min}`);
          }
          if (schema.max !== undefined && value > schema.max) {
            errors.push(`Field '${fieldName}' must be at most ${schema.max}`);
          }
        }
        break;

      case 'boolean':
        if (typeof value !== 'boolean') {
          errors.push(`Field '${fieldName}' must be a boolean`);
        }
        break;

      case 'array':
        if (!Array.isArray(value)) {
          errors.push(`Field '${fieldName}' must be an array`);
        } else {
          if (schema.min !== undefined && value.length < schema.min) {
            errors.push(`Field '${fieldName}' must have at least ${schema.min} items`);
          }
          if (schema.max !== undefined && value.length > schema.max) {
            errors.push(`Field '${fieldName}' must have at most ${schema.max} items`);
          }
          if (schema.itemSchema) {
            value.forEach((item, index) => {
              const itemErrors = this.validateField(
                item,
                `${fieldName}[${index}]`,
                schema.itemSchema!,
                parentObject
              );
              errors.push(...itemErrors);
            });
          }
        }
        break;

      case 'object':
        if (typeof value !== 'object' || Array.isArray(value)) {
          errors.push(`Field '${fieldName}' must be an object`);
        } else if (schema.schema) {
          for (const [subFieldName, subFieldSchema] of Object.entries(schema.schema)) {
            const subErrors = this.validateField(
              value[subFieldName],
              `${fieldName}.${subFieldName}`,
              subFieldSchema,
              value
            );
            errors.push(...subErrors);
          }
        }
        break;

      case 'enum':
        if (schema.allowedValues && !schema.allowedValues.includes(value)) {
          errors.push(`Field '${fieldName}' must be one of: ${schema.allowedValues.join(', ')}`);
        }
        break;
    }

    return errors;
  }

  /**
   * Validate quiz question
   */
  public validateQuizQuestion(data: any): ValidationResult {
    return this.validate(data, 'quizQuestion');
  }

  /**
   * Validate quiz session
   */
  public validateQuizSession(data: any): ValidationResult {
    return this.validate(data, 'quizSession');
  }

  /**
   * Validate quiz result
   */
  public validateQuizResult(data: any): ValidationResult {
    return this.validate(data, 'quizResult');
  }

  /**
   * Validate leaderboard entry
   */
  public validateLeaderboardEntry(data: any): ValidationResult {
    return this.validate(data, 'leaderboardEntry');
  }

  /**
   * Validate user data
   */
  public validateUser(data: any): ValidationResult {
    return this.validate(data, 'user');
  }

  /**
   * Validate error response
   */
  public validateErrorResponse(data: any): ValidationResult {
    return this.validate(data, 'error');
  }

  /**
   * Validate array of items
   */
  public validateArray(data: any[], schemaName: string): ValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];
    const sanitized: any[] = [];

    if (!Array.isArray(data)) {
      return {
        isValid: false,
        errors: ['Data is not an array'],
        warnings: []
      };
    }

    for (let i = 0; i < data.length; i++) {
      const result = this.validate(data[i], schemaName);
      if (!result.isValid) {
        errors.push(`Item ${i}: ${result.errors.join(', ')}`);
      } else {
        sanitized.push(result.sanitized || data[i]);
      }
      if (result.warnings.length > 0) {
        warnings.push(`Item ${i}: ${result.warnings.join(', ')}`);
      }
    }

    return {
      isValid: errors.length === 0,
      errors,
      sanitized,
      warnings
    };
  }
}

// Export singleton instance
export const apiResponseValidator = APIResponseValidator.getInstance();

// Export convenience functions
export const validateQuizQuestion = (data: any) => apiResponseValidator.validateQuizQuestion(data);

export const validateQuizSession = (data: any) => apiResponseValidator.validateQuizSession(data);

export const validateQuizResult = (data: any) => apiResponseValidator.validateQuizResult(data);

export const validateLeaderboardEntry = (data: any) => apiResponseValidator.validateLeaderboardEntry(data);

export const validateUser = (data: any) => apiResponseValidator.validateUser(data);

export const validateErrorResponse = (data: any) => apiResponseValidator.validateErrorResponse(data);

export const validateArray = (data: any[], schemaName: string) =>
  apiResponseValidator.validateArray(data, schemaName);

export default APIResponseValidator;