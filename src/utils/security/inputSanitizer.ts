/**
 * Input Sanitizer
 *
 * Comprehensive input sanitization utilities to prevent:
 * - XSS attacks
 * - SQL injection attempts
 * - Code injection
 * - Path traversal
 * - LDAP injection
 * - NoSQL injection
 */

import { SecurityConfig } from './securityConfig';

export interface SanitizationResult {
  sanitized: string;
  isClean: boolean;
  threats: string[];
  originalLength: number;
  sanitizedLength: number;
}

/**
 * Input Sanitizer Class
 */
export class InputSanitizer {
  private static instance: InputSanitizer;
  private config: SecurityConfig;

  private constructor() {
    this.config = SecurityConfig.getInstance();
  }

  public static getInstance(): InputSanitizer {
    if (!InputSanitizer.instance) {
      InputSanitizer.instance = new InputSanitizer();
    }
    return InputSanitizer.instance;
  }

  /**
   * Sanitize string input comprehensively
   */
  public sanitize(input: string, context: 'quiz' | 'user' | 'session' | 'general' = 'general'): SanitizationResult {
    const threats: string[] = [];
    let sanitized = input;
    const originalLength = sanitized.length;

    if (!input) {
      return {
        sanitized: '',
        isClean: true,
        threats: [],
        originalLength: 0,
        sanitizedLength: 0,
      };
    }

    // Check for null bytes
    if (sanitized.includes('\0')) {
      threats.push('null_byte_injection');
      sanitized = sanitized.replace(/\0/g, '');
    }

    // Remove control characters (except newlines, tabs, carriage returns)
    const controlChars = /[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g;
    if (controlChars.test(sanitized)) {
      threats.push('control_characters');
      sanitized = sanitized.replace(controlChars, '');
    }

    // Check for SQL injection patterns
    const sqlPatterns = [
      /(\b(ALTER|CREATE|DELETE|DROP|EXEC(UTE){0,1}|INSERT( +INTO){0,1}|MERGE|SELECT|UPDATE|UNION( +ALL){0,1})\b)/gi,
      /(;(\s+)?(DROP|DELETE|EXEC(UTE){0,1}|INSERT|SELECT|UPDATE)\b)/gi,
      /(--)|(#)|(\/\*)|(\*\/)/g,
      /(\bOR\b|\bAND\b\s+[\d\w]+\s*[=<>])/gi,
    ];

    for (const pattern of sqlPatterns) {
      if (pattern.test(sanitized)) {
        threats.push('sql_injection_pattern');
        break;
      }
    }

    // Check for XSS patterns
    const xssPatterns = [
      /<\s*(script|iframe|object|embed|form|input|textarea|link|meta|style)[^>]*>/gi,
      /javascript:/gi,
      /on\w+\s*=\s*["'][^"']*["']/gi,
      /<\s*!\[CDATA\[/gi,
      /&quot;|&lt;|&gt;|&amp;|#\d+;/gi,
    ];

    for (const pattern of xssPatterns) {
      if (pattern.test(sanitized)) {
        threats.push('xss_pattern');
        break;
      }
    }

    // Check for path traversal
    const pathTraversalPatterns = [
      /\.\.\//,
      /\.\.\\/,
      /%2e%2e%2f/i,
      /%2e%2e%5c/i,
      /\.\.\./,
      /~\//,
      /\//,
    ];

    for (const pattern of pathTraversalPatterns) {
      if (pattern.test(sanitized)) {
        threats.push('path_traversal');
        break;
      }
    }

    // Check for NoSQL injection
    const noSqlPatterns = [
      /\$where/i,
      /\$ne/i,
      /\$in/i,
      /\$gt/i,
      /\$lt/i,
      /\$or/i,
      /\{.*\$.*\}/,
    ];

    for (const pattern of noSqlPatterns) {
      if (pattern.test(sanitized)) {
        threats.push('nosql_injection_pattern');
        break;
      }
    }

    // Check for LDAP injection
    const ldapPatterns = [
      /\(\)/,
      /\(\|\)/,
      /\(&\)/,
      /\*/,
      /\(/,
      /\)/,
    ];

    for (const pattern of ldapPatterns) {
      if (pattern.test(sanitized)) {
        threats.push('ldap_injection_pattern');
        break;
      }
    }

    // Apply HTML entity encoding
    sanitized = this.htmlEntityEncode(sanitized);

    // Apply context-specific sanitization
    sanitized = this.contextSpecificSanitization(sanitized, context);

    // Trim whitespace
    sanitized = sanitized.trim();

    // Enforce length limits based on context
    sanitized = this.enforceMaxLength(sanitized, context);

    return {
      sanitized,
      isClean: threats.length === 0,
      threats,
      originalLength,
      sanitizedLength: sanitized.length,
    };
  }

  /**
   * Sanitize email input
   */
  public sanitizeEmail(email: string): { email: string; isValid: boolean; threats: string[] } {
    const threats: string[] = [];
    let sanitized = email.toLowerCase().trim();

    // Check for email injection attempts
    const injectionPatterns = [
      /\r\n|\n|\r/,
      /bcc:/i,
      /cc:/i,
      /to:/i,
      /content-type:/i,
      /mime-version:/i,
      /multipart\/mixed/i,
      /\0/,
    ];

    for (const pattern of injectionPatterns) {
      if (pattern.test(sanitized)) {
        threats.push('email_injection');
        break;
      }
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const isValid = emailRegex.test(sanitized);

    return {
      email: sanitized,
      isValid: isValid && threats.length === 0,
      threats,
    };
  }

  /**
   * Sanitize numeric input
   */
  public sanitizeNumber(input: string, options: {
    min?: number;
    max?: number;
    allowDecimal?: boolean;
    allowNegative?: boolean;
  } = {}): { number: number | null; isValid: boolean; threats: string[] } {
    const threats: string[] = [];
    let sanitized = input.trim();

    // Remove any non-numeric characters except decimal point and minus
    const numericPattern = options.allowDecimal
      ? /[^0-9.\-]/g
      : /[^0-9\-]/g;

    const original = sanitized;
    sanitized = sanitized.replace(numericPattern, '');

    if (sanitized !== original) {
      threats.push('non_numeric_characters');
    }

    // Check for multiple decimal points
    if (options.allowDecimal && (sanitized.match(/\./g) || []).length > 1) {
      threats.push('multiple_decimal_points');
      return { number: null, isValid: false, threats };
    }

    // Check for misplaced minus sign
    if (sanitized.indexOf('-') > 0) {
      threats.push('misplaced_minus_sign');
      return { number: null, isValid: false, threats };
    }

    // Check for negative numbers if not allowed
    if (!options.allowNegative && sanitized.startsWith('-')) {
      threats.push('negative_not_allowed');
      return { number: null, isValid: false, threats };
    }

    const number = parseFloat(sanitized);

    if (isNaN(number)) {
      return { number: null, isValid: false, threats: ['not_a_number'] };
    }

    // Check range
    if (options.min !== undefined && number < options.min) {
      threats.push('below_minimum');
      return { number: null, isValid: false, threats };
    }

    if (options.max !== undefined && number > options.max) {
      threats.push('above_maximum');
      return { number: null, isValid: false, threats };
    }

    return {
      number,
      isValid: true,
      threats,
    };
  }

  /**
   * Sanitize quiz session code
   */
  public sanitizeSessionCode(code: string): { code: string; isValid: boolean; threats: string[] } {
    const result = this.sanitize(code, 'session');
    const threats = [...result.threats];

    // Validate session code format (typically 6-12 alphanumeric characters)
    const sessionCodeRegex = /^[A-Z0-9]{6,12}$/i;
    const isValid = sessionCodeRegex.test(result.sanitized) && result.isClean;

    if (!isValid && result.isClean) {
      threats.push('invalid_session_code_format');
    }

    return {
      code: result.sanitized.toUpperCase(),
      isValid,
      threats,
    };
  }

  /**
   * Sanitize quiz answer
   */
  public sanitizeQuizAnswer(answer: string | number): {
    answer: string | number;
    isValid: boolean;
    threats: string[];
  } {
    if (typeof answer === 'number') {
      return {
        answer,
        isValid: Number.isInteger(answer) && answer >= 0,
        threats: [],
      };
    }

    const result = this.sanitize(answer, 'quiz');
    return {
      answer: result.sanitized,
      isValid: result.isClean && result.sanitized.length > 0,
      threats: result.threats,
    };
  }

  /**
   * Sanitize multiple choice options
   */
  public sanitizeMultipleChoiceOptions(options: string[]): {
    options: string[];
    isValid: boolean;
    threats: string[];
  } {
    const allThreats: string[] = [];
    const sanitizedOptions: string[] = [];

    if (!Array.isArray(options) || options.length < 2 || options.length > 10) {
      return {
        options: [],
        isValid: false,
        threats: ['invalid_options_array'],
      };
    }

    for (let i = 0; i < options.length; i++) {
      const result = this.sanitize(options[i], 'quiz');
      allThreats.push(...result.threats);
      sanitizedOptions.push(result.sanitized);
    }

    return {
      options: sanitizedOptions,
      isValid: allThreats.length === 0 && sanitizedOptions.length >= 2,
      threats: allThreats,
    };
  }

  /**
   * HTML entity encoding
   */
  private htmlEntityEncode(input: string): string {
    const htmlEntities: Record<string, string> = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#x27;',
      '/': '&#x2F;',
    };

    return input.replace(/[&<>"'/]/g, (char) => htmlEntities[char]);
  }

  /**
   * Context-specific sanitization
   */
  private contextSpecificSanitization(input: string, context: string): string {
    switch (context) {
      case 'quiz':
        // Allow basic formatting but remove scripts
        return input
          .replace(/<\s*script[^>]*>.*?<\s*\/\s*script>/gi, '')
          .replace(/<\s*iframe[^>]*>.*?<\s*\/\s*iframe>/gi, '');

      case 'user':
        // Remove special characters that might be problematic in usernames
        return input.replace(/[<>:"/\\|?*]/g, '');

      case 'session':
        // Only alphanumeric for session codes
        return input.replace(/[^a-zA-Z0-9]/g, '');

      case 'general':
      default:
        // General text sanitization
        return input;
    }
  }

  /**
   * Enforce maximum length based on context
   */
  private enforceMaxLength(input: string, context: string): string {
    const maxLengths: Record<string, number> = {
      quiz: 10000, // 10KB for quiz content
      user: 100, // 100 chars for usernames
      session: 20, // 20 chars for session codes
      general: 1000, // 1KB for general text
    };

    const maxLen = maxLengths[context] || maxLengths.general;
    return input.substring(0, maxLen);
  }

  /**
   * Sanitize object recursively
   */
  public sanitizeObject(obj: Record<string, any>, context: string = 'general'): Record<string, any> {
    const sanitized: Record<string, any> = {};

    for (const [key, value] of Object.entries(obj)) {
      // Sanitize the key
      const sanitizedKey = this.sanitize(key, context).sanitized;

      if (typeof value === 'string') {
        sanitized[sanitizedKey] = this.sanitize(value, context).sanitized;
      } else if (typeof value === 'number' || typeof value === 'boolean') {
        sanitized[sanitizedKey] = value;
      } else if (Array.isArray(value)) {
        sanitized[sanitizedKey] = value.map(item =>
          typeof item === 'string'
            ? this.sanitize(item, context).sanitized
            : typeof item === 'object'
            ? this.sanitizeObject(item, context)
            : item
        );
      } else if (typeof value === 'object' && value !== null) {
        sanitized[sanitizedKey] = this.sanitizeObject(value, context);
      } else {
        sanitized[sanitizedKey] = value;
      }
    }

    return sanitized;
  }

  /**
   * Check if input contains only allowed characters
   */
  public isAllowedCharacters(input: string, allowedChars: RegExp): boolean {
    return allowedChars.test(input);
  }

  /**
   * Validate JSON structure
   */
  public validateJSON(json: string): { isValid: boolean; parsed: any; error?: string } {
    try {
      const parsed = JSON.parse(json);
      return { isValid: true, parsed };
    } catch (error) {
      return {
        isValid: false,
        parsed: null,
        error: error instanceof Error ? error.message : 'Invalid JSON',
      };
    }
  }

  /**
   * Sanitize URL parameter
   */
  public sanitizeURLParam(param: string): {
    param: string;
    isValid: boolean;
    threats: string[];
  } {
    const threats: string[] = [];
    let sanitized = param.trim();

    // Check for URL injection attempts
    const urlPatterns = [
      /javascript:/i,
      /data:/i,
      /vbscript:/i,
      /file:/i,
      /ftp:/i,
      /\.\.\/|\.\.\\/,
    ];

    for (const pattern of urlPatterns) {
      if (pattern.test(sanitized)) {
        threats.push('url_injection');
        break;
      }
    }

    // URL encode special characters
    sanitized = encodeURIComponent(sanitized);

    return {
      param: sanitized,
      isValid: threats.length === 0,
      threats,
    };
  }
}

// Export singleton instance
export const inputSanitizer = InputSanitizer.getInstance();

// Export convenience functions
export const sanitize = (input: string, context?: 'quiz' | 'user' | 'session' | 'general') =>
  inputSanitizer.sanitize(input, context);

export const sanitizeEmail = (email: string) => inputSanitizer.sanitizeEmail(email);

export const sanitizeNumber = (input: string, options?: {
  min?: number;
  max?: number;
  allowDecimal?: boolean;
  allowNegative?: boolean;
}) => inputSanitizer.sanitizeNumber(input, options);

export const sanitizeSessionCode = (code: string) => inputSanitizer.sanitizeSessionCode(code);

export const sanitizeQuizAnswer = (answer: string | number) => inputSanitizer.sanitizeQuizAnswer(answer);

export const sanitizeMultipleChoiceOptions = (options: string[]) =>
  inputSanitizer.sanitizeMultipleChoiceOptions(options);

export const sanitizeObject = (obj: Record<string, any>, context?: string) =>
  inputSanitizer.sanitizeObject(obj, context);

export default InputSanitizer;
