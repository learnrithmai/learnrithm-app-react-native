/**
 * Security Configuration
 *
 * Centralized security configuration and policies for the quiz system.
 */

export interface SecurityPolicy {
  maxInputLength: number;
  allowedCharacters: RegExp;
  forbiddenPatterns: RegExp[];
  maxRetries: number;
  timeoutMs: number;
}

export interface RateLimitConfig {
  maxRequests: number;
  windowMs: number;
  blockDurationMs: number;
}

export interface EncryptionConfig {
  algorithm: string;
  keySize: number;
  ivSize: number;
  iterations: number;
}

export interface CheatDetectionConfig {
  maxTabSwitches: number;
  maxCopyAttempts: number;
  minAnswerTime: number;
  maxAnswerTime: number;
  suspiciousPatternThreshold: number;
}

/**
 * Security Configuration Class
 */
export class SecurityConfig {
  private static instance: SecurityConfig;

  private configs: {
    inputValidation: SecurityPolicy;
    rateLimiting: Record<string, RateLimitConfig>;
    encryption: EncryptionConfig;
    cheatDetection: CheatDetectionConfig;
  };

  private constructor() {
    this.configs = {
      inputValidation: {
        maxInputLength: 10000,
        allowedCharacters: /^[\w\s\.\,\-\@\(\)\[\]\{\}\/\\\+\=\?\!\#\$\%\^\&\*\~\`\'\"\;\<\>\u0080-\uFFFF]+$/,
        forbiddenPatterns: [
          /<\s*script[^>]*>.*?<\s*\/\s*script>/gi,
          /javascript:/gi,
          /on\w+\s*=/gi,
        ],
        maxRetries: 3,
        timeoutMs: 30000,
      },
      rateLimiting: {
        quizSubmission: {
          maxRequests: 10,
          windowMs: 60000, // 1 minute
          blockDurationMs: 300000, // 5 minutes
        },
        quizGeneration: {
          maxRequests: 5,
          windowMs: 3600000, // 1 hour
          blockDurationMs: 1800000, // 30 minutes
        },
        apiRequest: {
          maxRequests: 100,
          windowMs: 60000, // 1 minute
          blockDurationMs: 60000, // 1 minute
        },
        authAttempt: {
          maxRequests: 5,
          windowMs: 900000, // 15 minutes
          blockDurationMs: 900000, // 15 minutes
        },
      },
      encryption: {
        algorithm: 'AES-256-GCM',
        keySize: 32,
        ivSize: 16,
        iterations: 100000,
      },
      cheatDetection: {
        maxTabSwitches: 5,
        maxCopyAttempts: 3,
        minAnswerTime: 1000, // 1 second minimum
        maxAnswerTime: 300000, // 5 minutes maximum
        suspiciousPatternThreshold: 0.8,
      },
    };
  }

  public static getInstance(): SecurityConfig {
    if (!SecurityConfig.instance) {
      SecurityConfig.instance = new SecurityConfig();
    }
    return SecurityConfig.instance;
  }

  /**
   * Get input validation policy
   */
  public getInputValidationPolicy(): SecurityPolicy {
    return { ...this.configs.inputValidation };
  }

  /**
   * Get rate limiting config for a specific endpoint
   */
  public getRateLimitConfig(endpoint: string): RateLimitConfig | undefined {
    return this.configs.rateLimiting[endpoint];
  }

  /**
   * Get encryption config
   */
  public getEncryptionConfig(): EncryptionConfig {
    return { ...this.configs.encryption };
  }

  /**
   * Get cheat detection config
   */
  public getCheatDetectionConfig(): CheatDetectionConfig {
    return { ...this.configs.cheatDetection };
  }

  /**
   * Update rate limit config
   */
  public updateRateLimitConfig(endpoint: string, config: Partial<RateLimitConfig>): void {
    const current = this.configs.rateLimiting[endpoint] || {
      maxRequests: 100,
      windowMs: 60000,
      blockDurationMs: 60000,
    };
    this.configs.rateLimiting[endpoint] = { ...current, ...config };
  }

  /**
   * Reset rate limit config to defaults
   */
  public resetRateLimitConfig(endpoint: string): void {
    delete this.configs.rateLimiting[endpoint];
  }

  /**
   * Get all rate limit configs
   */
  public getAllRateLimitConfigs(): Record<string, RateLimitConfig> {
    return { ...this.configs.rateLimiting };
  }

  /**
   * Validate input against policy
   */
  public validateAgainstPolicy(input: string, policy?: SecurityPolicy): {
    isValid: boolean;
    errors: string[];
  } {
    const activePolicy = policy || this.configs.inputValidation;
    const errors: string[] = [];

    // Check length
    if (input.length > activePolicy.maxInputLength) {
      errors.push(`Input exceeds maximum length of ${activePolicy.maxInputLength}`);
    }

    // Check allowed characters
    if (!activePolicy.allowedCharacters.test(input)) {
      errors.push('Input contains invalid characters');
    }

    // Check forbidden patterns
    for (const pattern of activePolicy.forbiddenPatterns) {
      if (pattern.test(input)) {
        errors.push('Input contains forbidden patterns');
        break;
      }
    }

    return {
      isValid: errors.length === 0,
      errors,
    };
  }

  /**
   * Get security headers for API requests
   */
  public getSecurityHeaders(): Record<string, string> {
    return {
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'X-XSS-Protection': '1; mode=block',
      'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
      'Content-Security-Policy': "default-src 'self'",
      'Referrer-Policy': 'strict-origin-when-cross-origin',
    };
  }

  /**
   * Check if security is enabled (for testing/dev environments)
   */
  public isSecurityEnabled(): boolean {
    return process.env.NODE_ENV !== 'test' && process.env.NODE_ENV !== 'development';
  }
}

// Export singleton instance
export const securityConfig = SecurityConfig.getInstance();

// Export convenience functions
export const getInputValidationPolicy = () => securityConfig.getInputValidationPolicy();

export const getRateLimitConfig = (endpoint: string) => securityConfig.getRateLimitConfig(endpoint);

export const getEncryptionConfig = () => securityConfig.getEncryptionConfig();

export const getCheatDetectionConfig = () => securityConfig.getCheatDetectionConfig();

export default SecurityConfig;
