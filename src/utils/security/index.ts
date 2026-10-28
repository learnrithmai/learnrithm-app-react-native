/**
 * Security Utilities Index
 *
 * Main entry point for all security utilities.
 * Exports all security modules for easy importing.
 *
 * ⚠️ DEPRECATED / INACTIVE — NOT WIRED INTO THE APP (2026-10-27).
 *
 * Nothing outside this directory imports it (verified by a repo-wide import
 * sweep): no screen, hook, service or route consumes these utilities, so none
 * of the protections described in SECURITY_AUDIT_REPORT.md are active in the
 * shipped app. The module's encryption core (dataEncryption.ts) also depends
 * on WebCrypto (`crypto.subtle`), which is NOT available in Hermes — the
 * JavaScript engine this app ships on — so even a future consumer could not
 * use the encryption path on device without an RN-compatible crypto library.
 *
 * Treat every file here as reference/unwired code until it is either wired in
 * (after replacing the WebCrypto dependency) or removed. Do not cite
 * SECURITY_AUDIT_REPORT.md as evidence of shipped protections.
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
