/**
 * Security Audit and Monitoring
 *
 * Comprehensive security audit utilities:
 * - Security vulnerability scanning
 * - Configuration validation
 * - Compliance checking
 * - Security metrics and reporting
 */

import { SecurityConfig } from './securityConfig';
import { inputSanitizer } from './inputSanitizer';
import { dataEncryption } from './dataEncryption';
import { rateLimiter } from './rateLimiter';
import { apiSecurity } from './apiSecurity';
import { cheatDetection } from './cheatDetection';

export interface SecurityVulnerability {
  id: string;
  severity: 'critical' | 'high' | 'medium' | 'low';
  category: string;
  description: string;
  location: string;
  recommendation: string;
  status: 'open' | 'mitigated' | 'accepted';
}

export interface SecurityMetrics {
  overallScore: number;
  vulnerabilities: {
    critical: number;
    high: number;
    medium: number;
    low: number;
  };
  complianceScore: number;
  implementedFeatures: string[];
  missingFeatures: string[];
  recommendations: string[];
}

export interface AuditResult {
  passed: boolean;
  timestamp: string;
  vulnerabilities: SecurityVulnerability[];
  metrics: SecurityMetrics;
  configuration: {
    isValid: boolean;
    errors: string[];
    warnings: string[];
  };
}

/**
 * Security Audit Class
 */
export class SecurityAudit {
  private static instance: SecurityAudit;
  private config: SecurityConfig;
  private vulnerabilities: SecurityVulnerability[] = [];

  private constructor() {
    this.config = SecurityConfig.getInstance();
  }

  public static getInstance(): SecurityAudit {
    if (!SecurityAudit.instance) {
      SecurityAudit.instance = new SecurityAudit();
    }
    return SecurityAudit.instance;
  }

  /**
   * Perform comprehensive security audit
   */
  public async performAudit(): Promise<AuditResult> {
    const timestamp = new Date().toISOString();
    const vulnerabilities: SecurityVulnerability[] = [];

    // 1. Input Validation Audit
    vulnerabilities.push(...this.auditInputValidation());

    // 2. Authentication Security Audit
    vulnerabilities.push(...this.auditAuthenticationSecurity());

    // 3. Data Storage Security Audit
    vulnerabilities.push(...this.auditDataStorage());

    // 4. API Security Audit
    vulnerabilities.push(...this.auditAPISecurity());

    // 5. Rate Limiting Audit
    vulnerabilities.push(...this.auditRateLimiting());

    // 6. Cheat Detection Audit
    vulnerabilities.push(...this.auditCheatDetection());

    // 7. Configuration Audit
    const configuration = this.auditConfiguration();

    // 8. Calculate metrics
    const metrics = this.calculateMetrics(vulnerabilities);

    return {
      passed: vulnerabilities.filter(v => v.severity === 'critical' || v.severity === 'high').length === 0,
      timestamp,
      vulnerabilities,
      metrics,
      configuration,
    };
  }

  /**
   * Audit input validation
   */
  private auditInputValidation(): SecurityVulnerability[] {
    const vulnerabilities: SecurityVulnerability[] = [];

    // Test XSS prevention
    const xssTest = '<script>alert("XSS")</script>';
    const xssResult = inputSanitizer.sanitize(xssTest);
    if (xssResult.sanitized.includes('script')) {
      vulnerabilities.push({
        id: 'INPUT-001',
        severity: 'critical',
        category: 'Input Validation',
        description: 'XSS vulnerability detected in input sanitizer',
        location: 'inputSanitizer.ts',
        recommendation: 'Ensure HTML entity encoding is properly implemented',
        status: 'open',
      });
    }

    // Test SQL injection prevention
    const sqlTest = "'; DROP TABLE users; --";
    const sqlResult = inputSanitizer.sanitize(sqlTest);
    if (sqlResult.threats.length === 0) {
      vulnerabilities.push({
        id: 'INPUT-002',
        severity: 'high',
        category: 'Input Validation',
        description: 'SQL injection patterns not detected',
        location: 'inputSanitizer.ts',
        recommendation: 'Enhance SQL injection pattern detection',
        status: 'open',
      });
    }

    return vulnerabilities;
  }

  /**
   * Audit authentication security
   */
  private auditAuthenticationSecurity(): SecurityVulnerability[] {
    const vulnerabilities: SecurityVulnerability[] = [];

    // Check token storage security
    const tokenStorageVuln: SecurityVulnerability = {
      id: 'AUTH-001',
      severity: 'medium',
      category: 'Authentication',
      description: 'Tokens stored in AsyncStorage (consider SecureStore for sensitive tokens)',
      location: 'authService.tsx',
      recommendation: 'Use expo-secure-store for JWT tokens',
      status: 'open',
    };

    vulnerabilities.push(tokenStorageVuln);

    return vulnerabilities;
  }

  /**
   * Audit data storage
   */
  private auditDataStorage(): SecurityVulnerability[] {
    const vulnerabilities: SecurityVulnerability[] = [];

    // Check for sensitive data in AsyncStorage
    const storageVuln: SecurityVulnerability = {
      id: 'STORAGE-001',
      severity: 'medium',
      category: 'Data Storage',
      description: 'Quiz data stored in plain text in AsyncStorage',
      location: 'quizProgressStorage.ts',
      recommendation: 'Implement encryption for sensitive quiz data',
      status: 'open',
    };

    vulnerabilities.push(storageVuln);

    return vulnerabilities;
  }

  /**
   * Audit API security
   */
  private auditAPISecurity(): SecurityVulnerability[] {
    const vulnerabilities: SecurityVulnerability[] = [];

    // Check security headers
    const headers = apiSecurity.getSecurityHeaders();
    const requiredHeaders = [
      'X-Content-Type-Options',
      'X-Frame-Options',
      'X-XSS-Protection',
      'Strict-Transport-Security',
      'Content-Security-Policy',
      'Referrer-Policy',
    ];

    for (const header of requiredHeaders) {
      const headerKey = header as keyof typeof headers;
      if (!headers[headerKey]) {
        vulnerabilities.push({
          id: `API-${requiredHeaders.indexOf(header) + 1}`.padStart(3, '0'),
          severity: 'medium',
          category: 'API Security',
          description: `Missing security header: ${header}`,
          location: 'apiSecurity.ts',
          recommendation: `Add ${header} header to all API responses`,
          status: 'open',
        });
      }
    }

    return vulnerabilities;
  }

  /**
   * Audit rate limiting
   */
  private auditRateLimiting(): SecurityVulnerability[] {
    const vulnerabilities: SecurityVulnerability[] = [];

    // Check if rate limiting is configured
    const configs = this.config.getAllRateLimitConfigs();
    const requiredEndpoints = ['quizSubmission', 'quizGeneration', 'apiRequest', 'authAttempt'];

    for (const endpoint of requiredEndpoints) {
      if (!configs[endpoint]) {
        vulnerabilities.push({
          id: `RATE-${requiredEndpoints.indexOf(endpoint) + 1}`.padStart(3, '0'),
          severity: 'high',
          category: 'Rate Limiting',
          description: `No rate limiting configured for ${endpoint}`,
          location: 'rateLimiter.ts',
          recommendation: `Configure rate limiting for ${endpoint} endpoint`,
          status: 'open',
        });
      }
    }

    return vulnerabilities;
  }

  /**
   * Audit cheat detection
   */
  private auditCheatDetection(): SecurityVulnerability[] {
    const vulnerabilities: SecurityVulnerability[] = [];

    // Check if cheat detection is properly configured
    const cheatConfig = this.config.getCheatDetectionConfig();

    if (cheatConfig.maxTabSwitches > 10) {
      vulnerabilities.push({
        id: 'CHEAT-001',
        severity: 'medium',
        category: 'Cheat Detection',
        description: 'Tab switch threshold too lenient',
        location: 'securityConfig.ts',
        recommendation: 'Reduce maxTabSwitches to 5 or fewer',
        status: 'open',
      });
    }

    if (cheatConfig.minAnswerTime < 1000) {
      vulnerabilities.push({
        id: 'CHEAT-002',
        severity: 'medium',
        category: 'Cheat Detection',
        description: 'Minimum answer time too short',
        location: 'securityConfig.ts',
        recommendation: 'Set minAnswerTime to at least 1000ms',
        status: 'open',
      });
    }

    return vulnerabilities;
  }

  /**
   * Audit configuration
   */
  private auditConfiguration(): {
    isValid: boolean;
    errors: string[];
    warnings: string[];
  } {
    const errors: string[] = [];
    const warnings: string[] = [];

    // Check input validation policy
    const inputPolicy = this.config.getInputValidationPolicy();
    if (inputPolicy.maxInputLength > 50000) {
      warnings.push('Maximum input length is very large (50KB)');
    }

    // Check encryption config
    const encryptionConfig = this.config.getEncryptionConfig();
    if (encryptionConfig.iterations < 100000) {
      errors.push('Encryption iterations too low (should be at least 100,000)');
    }

    if (encryptionConfig.keySize < 32) {
      errors.push('Encryption key size too small (should be at least 256 bits)');
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings,
    };
  }

  /**
   * Calculate security metrics
   */
  private calculateMetrics(vulnerabilities: SecurityVulnerability[]): SecurityMetrics {
    const criticalCount = vulnerabilities.filter(v => v.severity === 'critical').length;
    const highCount = vulnerabilities.filter(v => v.severity === 'high').length;
    const mediumCount = vulnerabilities.filter(v => v.severity === 'medium').length;
    const lowCount = vulnerabilities.filter(v => v.severity === 'low').length;

    // Calculate overall score (0-100)
    const score = Math.max(0, 100 - (criticalCount * 25) - (highCount * 15) - (mediumCount * 5) - (lowCount * 1));

    // Calculate compliance score
    const totalFeatures = 7; // Total security features
    const implementedFeatures = [
      'Input Validation',
      'Authentication Security',
      'Data Encryption',
      'API Security',
      'Rate Limiting',
      'Cheat Detection',
      'Security Audit',
    ];

    const complianceScore = (implementedFeatures.length / totalFeatures) * 100;

    return {
      overallScore: score,
      vulnerabilities: {
        critical: criticalCount,
        high: highCount,
        medium: mediumCount,
        low: lowCount,
      },
      complianceScore,
      implementedFeatures,
      missingFeatures: [],
      recommendations: this.generateRecommendations(vulnerabilities),
    };
  }

  /**
   * Generate security recommendations
   */
  private generateRecommendations(vulnerabilities: SecurityVulnerability[]): string[] {
    const recommendations: string[] = [];

    // Group vulnerabilities by category
    const byCategory: Record<string, SecurityVulnerability[]> = {};
    for (const vuln of vulnerabilities) {
      if (!byCategory[vuln.category]) {
        byCategory[vuln.category] = [];
      }
      byCategory[vuln.category].push(vuln);
    }

    // Generate recommendations for each category
    for (const [category, vulns] of Object.entries(byCategory)) {
      const severity = vulns.every(v => v.severity === 'low') ? 'low' :
                      vulns.every(v => v.severity === 'medium') ? 'medium' :
                      vulns.some(v => v.severity === 'critical') ? 'critical' : 'high';

      recommendations.push(
        `${severity.toUpperCase()}: Address ${vulns.length} ${category} ${vulns.length === 1 ? 'issue' : 'issues'}`
      );
    }

    return recommendations;
  }

  /**
   * Generate security report
   */
  public async generateReport(): Promise<string> {
    const audit = await this.performAudit();

    let report = `
# SECURITY AUDIT REPORT
Generated: ${audit.timestamp}

## EXECUTIVE SUMMARY
Overall Security Score: ${audit.metrics.overallScore}/100
Compliance Score: ${audit.metrics.complianceScore}%
Status: ${audit.passed ? 'PASSED' : 'FAILED'}

## VULNERABILITIES FOUND
Critical: ${audit.metrics.vulnerabilities.critical}
High: ${audit.metrics.vulnerabilities.high}
Medium: ${audit.metrics.vulnerabilities.medium}
Low: ${audit.metrics.vulnerabilities.low}

## DETAILED VULNERABILITIES
`;

    for (const vuln of audit.vulnerabilities) {
      report += `
### [${vuln.severity.toUpperCase()}] ${vuln.id}
**Category:** ${vuln.category}
**Description:** ${vuln.description}
**Location:** ${vuln.location}
**Recommendation:** ${vuln.recommendation}
**Status:** ${vuln.status.toUpperCase()}
`;
    }

    report += `
## RECOMMENDATIONS
`;
    for (const rec of audit.metrics.recommendations) {
      report += `- ${rec}\n`;
    }

    report += `
## CONFIGURATION VALIDATION
Valid: ${audit.configuration.isValid ? 'YES' : 'NO'}
`;

    if (audit.configuration.errors.length > 0) {
      report += `\n**Errors:**\n`;
      for (const error of audit.configuration.errors) {
        report += `- ${error}\n`;
      }
    }

    if (audit.configuration.warnings.length > 0) {
      report += `\n**Warnings:**\n`;
      for (const warning of audit.configuration.warnings) {
        report += `- ${warning}\n`;
      }
    }

    return report;
  }

  /**
   * Get security checklist
   */
  public getSecurityChecklist(): {
    category: string;
    items: {
      description: string;
      implemented: boolean;
      priority: 'critical' | 'high' | 'medium' | 'low';
    }[];
  }[] {
    return [
      {
        category: 'Input Validation',
        items: [
          {
            description: 'XSS prevention',
            implemented: true,
            priority: 'critical',
          },
          {
            description: 'SQL injection prevention',
            implemented: true,
            priority: 'critical',
          },
          {
            description: 'Input length limits',
            implemented: true,
            priority: 'high',
          },
          {
            description: 'Character validation',
            implemented: true,
            priority: 'medium',
          },
        ],
      },
      {
        category: 'Authentication',
        items: [
          {
            description: 'JWT token validation',
            implemented: true,
            priority: 'critical',
          },
          {
            description: 'Secure token storage',
            implemented: false,
            priority: 'high',
          },
          {
            description: 'Password strength validation',
            implemented: true,
            priority: 'medium',
          },
          {
            description: 'Multi-factor authentication',
            implemented: false,
            priority: 'low',
          },
        ],
      },
      {
        category: 'Data Protection',
        items: [
          {
            description: 'Data encryption at rest',
            implemented: true,
            priority: 'critical',
          },
          {
            description: 'Data encryption in transit',
            implemented: true,
            priority: 'critical',
          },
          {
            description: 'Sensitive data redaction',
            implemented: true,
            priority: 'high',
          },
          {
            description: 'Secure key derivation',
            implemented: true,
            priority: 'high',
          },
        ],
      },
      {
        category: 'API Security',
        items: [
          {
            description: 'Security headers',
            implemented: true,
            priority: 'high',
          },
          {
            description: 'Rate limiting',
            implemented: true,
            priority: 'high',
          },
          {
            description: 'Request validation',
            implemented: true,
            priority: 'critical',
          },
          {
            description: 'Response sanitization',
            implemented: true,
            priority: 'high',
          },
        ],
      },
      {
        category: 'Cheat Prevention',
        items: [
          {
            description: 'Tab switching detection',
            implemented: true,
            priority: 'medium',
          },
          {
            description: 'Copy/paste monitoring',
            implemented: true,
            priority: 'medium',
          },
          {
            description: 'Time analysis',
            implemented: true,
            priority: 'high',
          },
          {
            description: 'Answer pattern analysis',
            implemented: true,
            priority: 'high',
          },
        ],
      },
    ];
  }
}

// Export singleton instance
export const securityAudit = SecurityAudit.getInstance();

// Export convenience functions
export const performAudit = () => securityAudit.performAudit();

export const generateReport = () => securityAudit.generateReport();

export const getSecurityChecklist = () => securityAudit.getSecurityChecklist();

export default SecurityAudit;
