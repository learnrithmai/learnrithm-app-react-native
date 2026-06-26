/**
 * API Security Middleware
 *
 * Comprehensive API security utilities:
 * - Request validation
 * - Response sanitization
 * - JWT token validation
 * - Request signing
 * - API key management
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { inputSanitizer } from './inputSanitizer';
import { dataEncryption } from './dataEncryption';
import { rateLimiter } from './rateLimiter';
import { SecurityConfig } from './securityConfig';

export interface SecurityHeaders {
  'X-Content-Type-Options': 'nosniff';
  'X-Frame-Options': 'DENY';
  'X-XSS-Protection': '1; mode=block';
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains';
  'Content-Security-Policy': string;
  'Referrer-Policy': 'strict-origin-when-cross-origin';
  'X-Request-ID': string;
}

export interface ValidatedRequest {
  isValid: boolean;
  sanitizedData: any;
  errors: string[];
  warnings: string[];
}

export interface TokenValidationResult {
  isValid: boolean;
  expired: boolean;
  userId?: string;
  error?: string;
}

/**
 * API Security Class
 */
export class APISecurity {
  private static instance: APISecurity;
  private config: SecurityConfig;
  private readonly TOKEN_KEY = 'auth_access_token';
  private readonly REFRESH_TOKEN_KEY = 'auth_refresh_token';
  private readonly API_VERSION = 'v2';

  private constructor() {
    this.config = SecurityConfig.getInstance();
  }

  public static getInstance(): APISecurity {
    if (!APISecurity.instance) {
      APISecurity.instance = new APISecurity();
    }
    return APISecurity.instance;
  }

  /**
   * Validate incoming request
   */
  public async validateRequest(
    endpoint: string,
    data: any,
    method: 'GET' | 'POST' | 'PUT' | 'DELETE' = 'POST'
  ): Promise<ValidatedRequest> {
    const errors: string[] = [];
    const warnings: string[] = [];
    let sanitizedData = data;

    // Check rate limit
    const rateLimitResult = await rateLimiter.checkLimit(endpoint);
    if (!rateLimitResult.allowed) {
      errors.push(rateLimitResult.error || 'Rate limit exceeded');
      return {
        isValid: false,
        sanitizedData: null,
        errors,
        warnings,
      };
    }

    // Sanitize input data
    if (method === 'POST' || method === 'PUT') {
      if (typeof data === 'string') {
        const sanitization = inputSanitizer.sanitize(data);
        if (!sanitization.isClean) {
          warnings.push(...sanitization.threats);
        }
        sanitizedData = sanitization.sanitized;
      } else if (typeof data === 'object' && data !== null) {
        sanitizedData = inputSanitizer.sanitizeObject(data, 'general');
      }
    }

    // Validate data structure
    const structureErrors = this.validateDataStructure(endpoint, sanitizedData);
    if (structureErrors.length > 0) {
      errors.push(...structureErrors);
    }

    // Check for suspicious patterns
    const suspiciousPatterns = this.checkSuspiciousPatterns(sanitizedData);
    if (suspiciousPatterns.length > 0) {
      warnings.push(...suspiciousPatterns);
    }

    return {
      isValid: errors.length === 0,
      sanitizedData,
      errors,
      warnings,
    };
  }

  /**
   * Validate data structure for specific endpoint
   */
  private validateDataStructure(endpoint: string, data: any): string[] {
    const errors: string[] = [];

    switch (endpoint) {
      case '/quiz/sessions':
        if (!data.title || typeof data.title !== 'string') {
          errors.push('Quiz title is required and must be a string');
        }
        if (!data.topic || typeof data.topic !== 'string') {
          errors.push('Quiz topic is required and must be a string');
        }
        if (!data.numberOfQuestions || typeof data.numberOfQuestions !== 'number') {
          errors.push('Number of questions is required and must be a number');
        }
        if (!Array.isArray(data.questions)) {
          errors.push('Questions must be an array');
        }
        break;

      case '/quiz/session/{sessionCode}/submit':
        if (!Array.isArray(data.completedQuestions)) {
          errors.push('completedQuestions must be an array');
        }
        break;

      case '/auth/login':
        if (!data.email || typeof data.email !== 'string') {
          errors.push('Email is required and must be a string');
        }
        if (!data.password || typeof data.password !== 'string') {
          errors.push('Password is required and must be a string');
        }
        break;

      default:
        // No specific validation for this endpoint
        break;
    }

    return errors;
  }

  /**
   * Check for suspicious patterns in data
   */
  private checkSuspiciousPatterns(data: any): string[] {
    const patterns: string[] = [];

    if (typeof data === 'object' && data !== null) {
      // Check for extremely large payloads
      const dataSize = JSON.stringify(data).length;
      if (dataSize > 10000000) { // 10MB
        patterns.push('Payload size suspiciously large');
      }

      // Check for many nested levels
      const depth = this.getObjectDepth(data);
      if (depth > 20) {
        patterns.push('Object nesting depth suspicious');
      }

      // Check for many keys
      const keyCount = Object.keys(data).length;
      if (keyCount > 1000) {
        patterns.push('Object key count suspicious');
      }
    }

    return patterns;
  }

  /**
   * Get object depth
   */
  private getObjectDepth(obj: any, currentDepth: number = 0): number {
    if (typeof obj !== 'object' || obj === null) {
      return currentDepth;
    }

    let maxDepth = currentDepth;
    for (const value of Object.values(obj)) {
      const depth = this.getObjectDepth(value, currentDepth + 1);
      if (depth > maxDepth) {
        maxDepth = depth;
      }
    }

    return maxDepth;
  }

  /**
   * Sanitize API response
   */
  public sanitizeResponse(response: any): any {
    if (!response) return response;

    // Remove sensitive information
    const sanitized = { ...response };

    // Remove common sensitive fields
    const sensitiveFields = [
      'password',
      'token',
      'secret',
      'apiKey',
      'accessToken',
      'refreshToken',
      'privateKey',
      'creditCard',
      'ssn',
      'socialSecurity',
    ];

    for (const field of sensitiveFields) {
      if (sanitized[field]) {
        sanitized[field] = '[REDACTED]';
      }
    }

    // Recursively sanitize nested objects
    for (const [key, value] of Object.entries(sanitized)) {
      if (typeof value === 'object' && value !== null) {
        sanitized[key] = this.sanitizeResponse(value);
      }
    }

    return sanitized;
  }

  /**
   * Validate JWT token
   */
  public async validateToken(token: string): Promise<TokenValidationResult> {
    try {
      if (!token) {
        return {
          isValid: false,
          expired: false,
          error: 'Token is missing',
        };
      }

      // Check token format (JWT should have 3 parts)
      const parts = token.split('.');
      if (parts.length !== 3) {
        return {
          isValid: false,
          expired: false,
          error: 'Invalid token format',
        };
      }

      // Decode payload (no verification, just structure check)
      const payload = parts[1];
      const decodedPayload = JSON.parse(atob(payload));

      // Check expiration
      if (decodedPayload.exp) {
        const now = Math.floor(Date.now() / 1000);
        if (decodedPayload.exp < now) {
          return {
            isValid: false,
            expired: true,
            error: 'Token has expired',
          };
        }
      }

      // Extract user ID if available
      const userId = decodedPayload.userId || decodedPayload.sub || decodedPayload.user?.id;

      return {
        isValid: true,
        expired: false,
        userId,
      };
    } catch (error) {
      return {
        isValid: false,
        expired: false,
        error: 'Failed to validate token',
      };
    }
  }

  /**
   * Get stored token
   */
  public async getStoredToken(): Promise<string | null> {
    try {
      const token = await AsyncStorage.getItem(this.TOKEN_KEY);
      return token;
    } catch (error) {
      console.error('Failed to get stored token:', error);
      return null;
    }
  }

  /**
   * Validate stored token
   */
  public async validateStoredToken(): Promise<TokenValidationResult> {
    const token = await this.getStoredToken();

    if (!token) {
      return {
        isValid: false,
        expired: false,
        error: 'No token stored',
      };
    }

    return this.validateToken(token);
  }

  /**
   * Generate request ID
   */
  public generateRequestId(): string {
    return `req_${Date.now()}_${Math.random().toString(36).substring(2, 11)}`;
  }

  /**
   * Get security headers
   */
  public getSecurityHeaders(): SecurityHeaders {
    return {
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'X-XSS-Protection': '1; mode=block',
      'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
      'Content-Security-Policy': "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'",
      'Referrer-Policy': 'strict-origin-when-cross-origin',
      'X-Request-ID': this.generateRequestId(),
    };
  }

  /**
   * Sign request data
   */
  public async signRequest(data: any, secret: string): Promise<string> {
    const dataString = JSON.stringify(data);
    const hash = await dataEncryption.hash(dataString + secret);
    return hash;
  }

  /**
   * Verify request signature
   */
  public async verifySignature(
    data: any,
    signature: string,
    secret: string
  ): Promise<boolean> {
    const computedSignature = await this.signRequest(data, secret);
    return computedSignature === signature;
  }

  /**
   * Generate API key
   */
  public async generateApiKey(): Promise<string> {
    const prefix = 'lr_'; // Learnrithm prefix
    const randomPart = dataEncryption.generateSecureRandom(32);
    const timestamp = Date.now().toString(36);
    return `${prefix}${timestamp}_${randomPart}`;
  }

  /**
   * Validate API key format
   */
  public validateApiKey(apiKey: string): boolean {
    const apiKeyRegex = /^lr_[a-z0-9]+_[A-Za-z0-9+/=]+$/;
    return apiKeyRegex.test(apiKey);
  }

  /**
   * Sanitize error message before sending to client
   */
  public sanitizeErrorMessage(error: any): string {
    if (!error) return 'An unknown error occurred';

    // Don't expose internal implementation details
    const dangerousPatterns = [
      /sequelize/i,
      /mongoose/i,
      /mongodb/i,
      /postgresql/i,
      /mysql/i,
      /redis/i,
      /internal server error/i,
      /stack trace/i,
      /at .*\(/i,
    ];

    let message = error.message || error.toString();

    for (const pattern of dangerousPatterns) {
      if (pattern.test(message)) {
        return 'An error occurred. Please try again later.';
      }
    }

    // Limit message length
    if (message.length > 200) {
      message = message.substring(0, 200) + '...';
    }

    return message;
  }

  /**
   * Check for security violations
   */
  public async checkSecurityViolations(data: any): Promise<string[]> {
    const violations: string[] = [];

    // Check for SQL injection patterns
    const sqlPatterns = [
      /(\b(ALTER|CREATE|DELETE|DROP|EXEC(UTE){0,1}|INSERT( +INTO){0,1}|MERGE|SELECT|UPDATE|UNION( +ALL){0,1})\b)/gi,
      /(;(\s+)?(DROP|DELETE|EXEC(UTE){0,1}|INSERT|SELECT|UPDATE)\b)/gi,
    ];

    const dataString = JSON.stringify(data);
    for (const pattern of sqlPatterns) {
      if (pattern.test(dataString)) {
        violations.push('SQL injection pattern detected');
        break;
      }
    }

    // Check for XSS patterns
    const xssPatterns = [
      /<\s*script[^>]*>.*?<\s*\/\s*script>/gi,
      /javascript:/gi,
      /on\w+\s*=\s*["'][^"']*["']/gi,
    ];

    for (const pattern of xssPatterns) {
      if (pattern.test(dataString)) {
        violations.push('XSS pattern detected');
        break;
      }
    }

    return violations;
  }

  /**
   * Log security event
   */
  public async logSecurityEvent(event: {
    type: string;
    severity: 'low' | 'medium' | 'high' | 'critical';
    details: any;
  }): Promise<void> {
    const logEntry = {
      ...event,
      timestamp: new Date().toISOString(),
      apiVersion: this.API_VERSION,
    };

    console.warn('[SECURITY EVENT]', logEntry);

    // In production, send to security monitoring service
    if (process.env.NODE_ENV === 'production') {
      // TODO: Send to Sentry or security monitoring service
    }
  }
}

// Export singleton instance
export const apiSecurity = APISecurity.getInstance();

// Export convenience functions
export const validateRequest = (endpoint: string, data: any, method?: 'GET' | 'POST' | 'PUT' | 'DELETE') =>
  apiSecurity.validateRequest(endpoint, data, method);

export const sanitizeResponse = (response: any) => apiSecurity.sanitizeResponse(response);

export const validateToken = (token: string) => apiSecurity.validateToken(token);

export const validateStoredToken = () => apiSecurity.validateStoredToken();

export const getSecurityHeaders = () => apiSecurity.getSecurityHeaders();

export const signRequest = (data: any, secret: string) => apiSecurity.signRequest(data, secret);

export const verifySignature = (data: any, signature: string, secret: string) =>
  apiSecurity.verifySignature(data, signature, secret);

export const generateApiKey = () => apiSecurity.generateApiKey();

export const validateApiKey = (apiKey: string) => apiSecurity.validateApiKey(apiKey);

export const sanitizeErrorMessage = (error: any) => apiSecurity.sanitizeErrorMessage(error);

export const checkSecurityViolations = (data: any) => apiSecurity.checkSecurityViolations(data);

export const logSecurityEvent = (event: {
  type: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  details: any;
}) => apiSecurity.logSecurityEvent(event);

export default APISecurity;
