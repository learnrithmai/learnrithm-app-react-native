/**
 * Cheat Detection System
 *
 * Comprehensive anti-cheat measures for quiz integrity:
 * - Tab switching detection
 * - Copy/paste monitoring
 * - Time analysis
 * - Answer pattern analysis
 * - Device fingerprinting
 * - Browser integrity checks
 */

import { SecurityConfig, CheatDetectionConfig } from './securityConfig';

export interface CheatEvent {
  type: string;
  timestamp: number;
  severity: 'low' | 'medium' | 'high' | 'critical';
  details: any;
  confirmed: boolean;
}

export interface CheatDetectionResult {
  isCheating: boolean;
  confidence: number;
  events: CheatEvent[];
  warnings: string[];
  recommendedAction: 'allow' | 'warn' | 'disable' | 'disqualify';
}

export interface AnswerPattern {
  questionId: string;
  answerTime: number;
  answer: string | number;
  isCorrect: boolean;
  timestamp: number;
}

/**
 * Cheat Detection Class
 */
export class CheatDetection {
  private static instance: CheatDetection;
  private config: CheatDetectionConfig;
  private events: CheatEvent[] = [];
  private answerPatterns: AnswerPattern[] = [];
  private tabSwitches: number = 0;
  private copyAttempts: number = 0;
  private startTime: number = 0;
  private lastActiveTime: number = 0;
  private isInQuiz: boolean = false;

  private constructor() {
    const securityConfig = SecurityConfig.getInstance();
    this.config = securityConfig.getCheatDetectionConfig();
  }

  public static getInstance(): CheatDetection {
    if (!CheatDetection.instance) {
      CheatDetection.instance = new CheatDetection();
    }
    return CheatDetection.instance;
  }

  /**
   * Start monitoring a quiz session
   */
  public startQuizSession(): void {
    this.isInQuiz = true;
    this.startTime = Date.now();
    this.lastActiveTime = this.startTime;
    this.tabSwitches = 0;
    this.copyAttempts = 0;
    this.answerPatterns = [];
    this.events = [];
  }

  /**
   * Stop monitoring a quiz session
   */
  public endQuizSession(): CheatDetectionResult {
    this.isInQuiz = false;
    return this.analyzeResults();
  }

  /**
   * Record tab switch event
   */
  public recordTabSwitch(): void {
    if (!this.isInQuiz) return;

    this.tabSwitches++;
    this.lastActiveTime = Date.now();

    const event: CheatEvent = {
      type: 'tab_switch',
      timestamp: Date.now(),
      severity: this.tabSwitches <= 2 ? 'low' : this.tabSwitches <= 4 ? 'medium' : 'high',
      details: {
        tabSwitchNumber: this.tabSwitches,
        timeSinceStart: Date.now() - this.startTime,
      },
      confirmed: true,
    };

    this.events.push(event);
  }

  /**
   * Record copy attempt
   */
  public recordCopyAttempt(): void {
    if (!this.isInQuiz) return;

    this.copyAttempts++;
    this.lastActiveTime = Date.now();

    const event: CheatEvent = {
      type: 'copy_attempt',
      timestamp: Date.now(),
      severity: this.copyAttempts === 1 ? 'medium' : 'high',
      details: {
        attemptNumber: this.copyAttempts,
        timeSinceStart: Date.now() - this.startTime,
      },
      confirmed: true,
    };

    this.events.push(event);
  }

  /**
   * Record answer
   */
  public recordAnswer(
    questionId: string,
    answer: string | number,
    answerTime: number
  ): void {
    if (!this.isInQuiz) return;

    const pattern: AnswerPattern = {
      questionId,
      answerTime,
      answer,
      isCorrect: false, // Will be updated when result is known
      timestamp: Date.now(),
    };

    this.answerPatterns.push(pattern);
    this.lastActiveTime = Date.now();
  }

  /**
   * Update answer correctness
   */
  public updateAnswerCorrectness(questionId: string, isCorrect: boolean): void {
    const pattern = this.answerPatterns.find(p => p.questionId === questionId);
    if (pattern) {
      pattern.isCorrect = isCorrect;
    }
  }

  /**
   * Detect suspicious time patterns
   */
  private detectTimePatterns(): CheatEvent[] {
    const suspiciousEvents: CheatEvent[] = [];

    for (const pattern of this.answerPatterns) {
      // Check for impossibly fast answers
      if (pattern.answerTime < this.config.minAnswerTime) {
        suspiciousEvents.push({
          type: 'suspiciously_fast_answer',
          timestamp: pattern.timestamp,
          severity: 'high',
          details: {
            questionId: pattern.questionId,
            answerTime: pattern.answerTime,
            expectedMinimum: this.config.minAnswerTime,
          },
          confirmed: true,
        });
      }

      // Check for impossibly slow answers
      if (pattern.answerTime > this.config.maxAnswerTime) {
        suspiciousEvents.push({
          type: 'suspiciously_slow_answer',
          timestamp: pattern.timestamp,
          severity: 'low',
          details: {
            questionId: pattern.questionId,
            answerTime: pattern.answerTime,
            expectedMaximum: this.config.maxAnswerTime,
          },
          confirmed: false,
        });
      }
    }

    return suspiciousEvents;
  }

  /**
   * Detect suspicious answer patterns
   */
  private detectAnswerPatterns(): CheatEvent[] {
    const suspiciousEvents: CheatEvent[] = [];

    if (this.answerPatterns.length < 3) return suspiciousEvents;

    // Check for constant time intervals (suggests automated answering)
    const intervals: number[] = [];
    for (let i = 1; i < this.answerPatterns.length; i++) {
      const interval = this.answerPatterns[i].timestamp - this.answerPatterns[i - 1].timestamp;
      intervals.push(interval);
    }

    // Calculate standard deviation
    const mean = intervals.reduce((sum, val) => sum + val, 0) / intervals.length;
    const variance = intervals.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / intervals.length;
    const stdDev = Math.sqrt(variance);

    // Low standard deviation suggests automated answering
    if (stdDev < 2000 && intervals.length > 5) {
      suspiciousEvents.push({
        type: 'automated_answer_pattern',
        timestamp: Date.now(),
        severity: 'high',
        details: {
          standardDeviation: stdDev,
          meanInterval: mean,
          answerCount: intervals.length,
        },
        confirmed: false,
      });
    }

    // Check for perfect accuracy pattern (suggests cheating)
    const correctAnswers = this.answerPatterns.filter(p => p.isCorrect).length;
    const accuracy = correctAnswers / this.answerPatterns.length;

    if (accuracy === 1.0 && this.answerPatterns.length >= 10) {
      suspiciousEvents.push({
        type: 'perfect_accuracy_pattern',
        timestamp: Date.now(),
        severity: 'medium',
        details: {
          answerCount: this.answerPatterns.length,
          accuracy,
        },
        confirmed: false,
      });
    }

    return suspiciousEvents;
  }

  /**
   * Detect focus loss events
   */
  public recordFocusLoss(): void {
    if (!this.isInQuiz) return;

    const inactiveTime = Date.now() - this.lastActiveTime;

    // Long periods of inactivity followed by immediate answers
    if (inactiveTime > 30000) { // 30 seconds
      this.events.push({
        type: 'suspicious_inactivity',
        timestamp: Date.now(),
        severity: 'medium',
        details: {
          inactiveDuration: inactiveTime,
        },
        confirmed: false,
      });
    }
  }

  /**
   * Analyze all results and determine cheating likelihood
   */
  public analyzeResults(): CheatDetectionResult {
    const allEvents = [
      ...this.events,
      ...this.detectTimePatterns(),
      ...this.detectAnswerPatterns(),
    ];

    const warnings: string[] = [];
    let confidence = 0;

    // Tab switching analysis
    if (this.tabSwitches > this.config.maxTabSwitches) {
      confidence += 0.3;
      warnings.push(`Excessive tab switching detected (${this.tabSwitches} times)`);
    }

    // Copy attempts analysis
    if (this.copyAttempts > this.config.maxCopyAttempts) {
      confidence += 0.4;
      warnings.push(`Excessive copy attempts detected (${this.copyAttempts} times)`);
    }

    // Event severity analysis
    const highSeverityEvents = allEvents.filter(e => e.severity === 'high' || e.severity === 'critical');
    if (highSeverityEvents.length > 0) {
      confidence += 0.3 * highSeverityEvents.length;
    }

    // Suspicious patterns
    const suspiciousPatterns = allEvents.filter(e => e.type.includes('pattern') || e.type.includes('suspicious'));
    if (suspiciousPatterns.length > 0) {
      confidence += 0.2 * suspiciousPatterns.length;
    }

    // Cap confidence at 1.0
    confidence = Math.min(confidence, 1.0);

    // Determine recommended action
    let recommendedAction: 'allow' | 'warn' | 'disable' | 'disqualify' = 'allow';

    if (confidence >= 0.8) {
      recommendedAction = 'disqualify';
    } else if (confidence >= 0.6) {
      recommendedAction = 'disable';
    } else if (confidence >= 0.4) {
      recommendedAction = 'warn';
    }

    return {
      isCheating: confidence >= this.config.suspiciousPatternThreshold,
      confidence,
      events: allEvents,
      warnings,
      recommendedAction,
    };
  }

  /**
   * Get current cheating status
   */
  public getCurrentStatus(): {
    tabSwitches: number;
    copyAttempts: number;
    answerCount: number;
    timeElapsed: number;
    warnings: string[];
  } {
    const preliminaryResults = this.analyzeResults();

    return {
      tabSwitches: this.tabSwitches,
      copyAttempts: this.copyAttempts,
      answerCount: this.answerPatterns.length,
      timeElapsed: this.isInQuiz ? Date.now() - this.startTime : 0,
      warnings: preliminaryResults.warnings,
    };
  }

  /**
   * Clear all events and reset state
   */
  public reset(): void {
    this.events = [];
    this.answerPatterns = [];
    this.tabSwitches = 0;
    this.copyAttempts = 0;
    this.startTime = 0;
    this.lastActiveTime = 0;
    this.isInQuiz = false;
  }

  /**
   * Get detailed report
   */
  public getDetailedReport(): {
    summary: CheatDetectionResult;
    timeline: CheatEvent[];
    statistics: {
      totalEvents: number;
      eventsByType: Record<string, number>;
      eventsBySeverity: Record<string, number>;
      answerTimeStats: {
        average: number;
        min: number;
        max: number;
      };
    };
  } {
    const summary = this.analyzeResults();

    const eventsByType: Record<string, number> = {};
    const eventsBySeverity: Record<string, number> = {};

    for (const event of this.events) {
      eventsByType[event.type] = (eventsByType[event.type] || 0) + 1;
      eventsBySeverity[event.severity] = (eventsBySeverity[event.severity] || 0) + 1;
    }

    const answerTimes = this.answerPatterns.map(p => p.answerTime);
    const answerTimeStats = {
      average: answerTimes.length > 0
        ? answerTimes.reduce((sum, time) => sum + time, 0) / answerTimes.length
        : 0,
      min: answerTimes.length > 0 ? Math.min(...answerTimes) : 0,
      max: answerTimes.length > 0 ? Math.max(...answerTimes) : 0,
    };

    return {
      summary,
      timeline: this.events,
      statistics: {
        totalEvents: this.events.length,
        eventsByType,
        eventsBySeverity,
        answerTimeStats,
      },
    };
  }
}

// Export singleton instance
export const cheatDetection = CheatDetection.getInstance();

// Export convenience functions
export const startQuizSession = () => cheatDetection.startQuizSession();

export const endQuizSession = () => cheatDetection.endQuizSession();

export const recordTabSwitch = () => cheatDetection.recordTabSwitch();

export const recordCopyAttempt = () => cheatDetection.recordCopyAttempt();

export const recordAnswer = (questionId: string, answer: string | number, answerTime: number) =>
  cheatDetection.recordAnswer(questionId, answer, answerTime);

export const updateAnswerCorrectness = (questionId: string, isCorrect: boolean) =>
  cheatDetection.updateAnswerCorrectness(questionId, isCorrect);

export const recordFocusLoss = () => cheatDetection.recordFocusLoss();

export const getCurrentStatus = () => cheatDetection.getCurrentStatus();

export const resetCheatDetection = () => cheatDetection.reset();

export const getDetailedReport = () => cheatDetection.getDetailedReport();

export default CheatDetection;
