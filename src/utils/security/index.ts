/**
 * Security Utilities Index
 *
 * Main entry point for all security utilities.
 * Exports all security modules for easy importing.
 */

// Core security classes
export { InputSanitizer, inputSanitizer } from './inputSanitizer';
export { SecurityConfig, securityConfig } from './securityConfig';
export { DataEncryption, dataEncryption } from './dataEncryption';
export { RateLimiter, rateLimiter } from './rateLimiter';
export { APISecurity, apiSecurity } from './apiSecurity';
export { CheatDetection, cheatDetection } from './cheatDetection';
export { SecurityAudit, securityAudit } from './securityAudit';

// Type exports
export type { SanitizationResult } from './inputSanitizer';
export type { SecurityPolicy, RateLimitConfig, EncryptionConfig, CheatDetectionConfig } from './securityConfig';
export type { EncryptedData, EncryptionResult } from './dataEncryption';
export type { RateLimitState, RateLimitResult } from './rateLimiter';
export type { SecurityHeaders, ValidatedRequest, TokenValidationResult } from './apiSecurity';
export type { CheatEvent, CheatDetectionResult, AnswerPattern } from './cheatDetection';
export type { SecurityVulnerability, SecurityMetrics, AuditResult } from './securityAudit';

// Convenience function exports
export {
  sanitize,
  sanitizeEmail,
  sanitizeNumber,
  sanitizeSessionCode,
  sanitizeQuizAnswer,
  sanitizeMultipleChoiceOptions,
  sanitizeObject,
  getInputValidationPolicy,
  getRateLimitConfig,
  getEncryptionConfig,
  getCheatDetectionConfig,
  encrypt,
  decrypt,
  encryptQuizAnswers,
  decryptQuizAnswers,
  encryptQuizProgress,
  decryptQuizProgress,
  hash,
  verifyIntegrity,
  generateSecureSessionCode,
  checkLimit,
  checkLimitWithIdentifier,
  resetLimit,
  getStatus,
  clearAllLimits,
  cleanupExpiredStates,
  getAllStatuses,
  getStatistics,
  validateRequest,
  sanitizeResponse,
  validateToken,
  validateStoredToken,
  getSecurityHeaders,
  signRequest,
  verifySignature,
  generateApiKey,
  validateApiKey,
  sanitizeErrorMessage,
  checkSecurityViolations,
  logSecurityEvent,
  startQuizSession,
  endQuizSession,
  recordTabSwitch,
  recordCopyAttempt,
  recordAnswer,
  updateAnswerCorrectness,
  recordFocusLoss,
  getCurrentStatus,
  resetCheatDetection,
  getDetailedReport,
  performAudit,
  generateReport,
  getSecurityChecklist,
} from './inputSanitizer';
