/**
 * Quiz Cheat Detection Utilities
 *
 * Core utilities for detecting various forms of cheating:
 * - Tab switching detection
 * - Screenshot detection
 * - Time-based pattern analysis
 * - Rapid selection detection
 * - Answer pattern analysis
 */

import type {
  CheatEvent,
  TimeAnalysis,
  BehaviorPattern,
  AnswerPatternEvent,
  TabSwitchEvent,
  ScreenshotAttempt,
  RapidSelectionEvent,
  TimeSuspicionPattern,
  ScreenRecordingEvent
} from '@/types/cheatDetection';

/**
 * Detect tab switching event
 */
export function detectTabSwitch(params: {
  timestamp: number;
  duration: number;
  questionIndex?: number;
}): TabSwitchEvent {
  return {
    type: 'TAB_SWITCH',
    timestamp: params.timestamp,
    duration: params.duration,
    questionIndex: params.questionIndex
  };
}

/**
 * Detect screenshot attempt
 */
export function detectScreenshot(params: {
  timestamp: number;
  questionIndex?: number;
}): ScreenshotAttempt {
  return {
    type: 'SCREENSHOT',
    timestamp: params.timestamp,
    questionIndex: params.questionIndex
  };
}

/**
 * Detect screen recording attempt
 */
export function detectScreenRecording(params: {
  timestamp: number;
  questionIndex?: number;
  duration: number;
}): ScreenRecordingEvent {
  return {
    type: 'SCREEN_RECORDING',
    timestamp: params.timestamp,
    questionIndex: params.questionIndex,
    duration: params.duration
  };
}

/**
 * Analyze time pattern for suspicious behavior
 */
export function analyzeTimePattern(params: {
  questionIndex: number;
  timeSpent: number;
  averageTime: number;
  minTimePerQuestion?: number;
  maxTimeDeviation?: number;
}): TimeAnalysis {
  const {
    questionIndex,
    timeSpent,
    averageTime,
    minTimePerQuestion = 2000,
    maxTimeDeviation = 2.5
  } = params;

  let isSuspicious = false;
  let reason: string | undefined;
  let deviation = 0;

  // Calculate standard deviation
  const stdDev = Math.abs(timeSpent - averageTime) / averageTime;

  // Check for too fast responses
  if (timeSpent < minTimePerQuestion) {
    isSuspicious = true;
    reason = 'Response time is too fast (possible memorization or external help)';
    deviation = stdDev;
  }
  // Check for too slow responses
  else if (stdDev > maxTimeDeviation && timeSpent > averageTime * 3) {
    isSuspicious = true;
    reason = 'Response time is unusually slow (possible external research)';
    deviation = stdDev;
  }
  // Check for statistical outliers
  else if (stdDev > maxTimeDeviation) {
    isSuspicious = true;
    reason = 'Response time is a statistical outlier';
    deviation = stdDev;
  }

  return {
    questionIndex,
    timeSpent,
    averageTime,
    isSuspicious,
    reason,
    deviation
  };
}

/**
 * Detect rapid selections within a time window
 */
export function detectRapidSelection(params: {
  selections: Array<{ timestamp: number; questionIndex: number }>;
  threshold?: number;
  timeWindow?: number;
}): RapidSelectionEvent | null {
  const {
    selections,
    threshold = 3,
    timeWindow = 1000
  } = params;

  if (selections.length < threshold) {
    return null;
  }

  // Check if selections happen within time window
  const windowStart = selections[0].timestamp;
  const windowEnd = windowStart + timeWindow;

  const selectionsInWindow = selections.filter(
    s => s.timestamp >= windowStart && s.timestamp <= windowEnd
  );

  if (selectionsInWindow.length >= threshold) {
    return {
      type: 'RAPID_SELECTION',
      timestamp: selectionsInWindow[0].timestamp,
      questionIndex: selectionsInWindow[0].questionIndex,
      selectionsCount: selectionsInWindow.length,
      timeWindow
    };
  }

  return null;
}

/**
 * Analyze answer patterns for suspicious behavior
 */
export function analyzeAnswerPattern(params: {
  answers: string[];
  startIndex: number;
}): AnswerPatternEvent | null {
  const { answers, startIndex } = params;

  if (answers.length < 3) {
    return null;
  }

  // Check for all same answers
  const allSame = answers.every(a => a === answers[0]);
  if (allSame && answers.length >= 4) {
    return {
      type: 'ANSWER_PATTERN',
      timestamp: Date.now(),
      pattern: 'ALL_SAME',
      startIndex,
      endIndex: startIndex + answers.length - 1
    };
  }

  // Check for alternating pattern (ABAB or ABCABC)
  let isAlternating = true;
  const patternLength = 2;
  for (let i = 0; i < answers.length - patternLength; i++) {
    if (answers[i] !== answers[i + patternLength]) {
      isAlternating = false;
      break;
    }
  }

  if (isAlternating && answers.length >= 4) {
    return {
      type: 'ANSWER_PATTERN',
      timestamp: Date.now(),
      pattern: 'ALTERNATING',
      startIndex,
      endIndex: startIndex + answers.length - 1
    };
  }

  // Check for sequential pattern (ABCD)
  const sequentialOptions = ['A', 'B', 'C', 'D'];
  let isSequential = true;
  for (let i = 0; i < answers.length; i++) {
    const expectedIndex = i % sequentialOptions.length;
    if (answers[i] !== sequentialOptions[expectedIndex]) {
      isSequential = false;
      break;
    }
  }

  if (isSequential && answers.length >= 4) {
    return {
      type: 'ANSWER_PATTERN',
      timestamp: Date.now(),
      pattern: 'SEQUENTIAL',
      startIndex,
      endIndex: startIndex + answers.length - 1
    };
  }

  return null;
}

/**
 * Calculate integrity score based on violations
 */
export function calculateIntegrityScore(params: {
  totalEvents: number;
  totalQuestions: number;
  tabSwitches: number;
  screenshots: number;
  timeViolations: number;
}): number {
  const {
    totalEvents,
    totalQuestions,
    tabSwitches,
    screenshots,
    timeViolations
  } = params;

  let score = 100;

  // Deduct points for tab switches
  score -= tabSwitches * 10;

  // Deduct points for screenshots
  score -= screenshots * 15;

  // Deduct points for time violations
  score -= timeViolations * 5;

  // Additional penalty if events exceed question count
  if (totalEvents > totalQuestions) {
    score -= (totalEvents - totalQuestions) * 3;
  }

  return Math.max(0, Math.min(100, score));
}

/**
 * Generate behavior pattern from time analyses
 */
export function generateBehaviorPattern(params: {
  timeAnalyses?: TimeAnalysis[];
  answerPattern?: string;
  consistencyScore?: number;
  totalTime?: number;
  questionCount?: number;
}): BehaviorPattern | null {
  const {
    timeAnalyses,
    answerPattern,
    consistencyScore = 0,
    totalTime = 0,
    questionCount = 0
  } = params;

  if (timeAnalyses && timeAnalyses.length > 0) {
    const suspiciousCount = timeAnalyses.filter(t => t.isSuspicious).length;

    if (suspiciousCount === timeAnalyses.length) {
      const avgTime = totalTime / questionCount;
      const avgSuspiciousTime = timeAnalyses.reduce((sum, t) => sum + t.timeSpent, 0) / timeAnalyses.length;

      if (avgSuspiciousTime < avgTime * 0.3) {
        return {
          type: 'TOO_FAST',
          confidence: 0.9,
          affectedQuestions: timeAnalyses.map(t => t.questionIndex),
          description: 'Consistently answering questions too fast'
        };
      }

      if (avgSuspiciousTime > avgTime * 3) {
        return {
          type: 'TOO_SLOW',
          confidence: 0.85,
          affectedQuestions: timeAnalyses.map(t => t.questionIndex),
          description: 'Consistently taking too long to answer'
        };
      }

      return {
        type: 'INCONSISTENT',
        confidence: suspiciousCount / timeAnalyses.length,
        affectedQuestions: timeAnalyses.map(t => t.questionIndex),
        description: 'Inconsistent response times detected'
      };
    }
  }

  if (answerPattern && consistencyScore > 0.85) {
    let description = 'Suspicious answer pattern detected';

    if (answerPattern === 'ALL_SAME') {
      description = 'Selecting the same answer for multiple questions';
    } else if (answerPattern === 'ALTERNATING') {
      description = 'Using alternating answer pattern';
    } else if (answerPattern === 'SEQUENTIAL') {
      description = 'Using sequential answer pattern';
    }

    return {
      type: 'SUSPICIOUS_PATTERN',
      confidence: consistencyScore,
      affectedQuestions: [],
      description
    };
  }

  return null;
}

/**
 * Determine warning severity based on violations
 */
export function determineWarningSeverity(params: {
  tabSwitches: number;
  screenshots: number;
  screenRecordings: number;
  timeViolations: number;
  rapidSelections: number;
  maxTabSwitches: number;
  maxScreenshots: number;
  maxScreenRecordings: number;
}): 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL' {
  const {
    tabSwitches,
    screenshots,
    screenRecordings,
    timeViolations,
    rapidSelections,
    maxTabSwitches,
    maxScreenshots,
    maxScreenRecordings
  } = params;

  const totalViolations = tabSwitches + screenshots + screenRecordings + timeViolations + rapidSelections;

  // Critical violations (screen recording is more severe)
  if (tabSwitches > maxTabSwitches + 3 || screenshots > maxScreenshots + 2 || screenRecordings > maxScreenRecordings) {
    return 'CRITICAL';
  }

  // High violations
  if (tabSwitches > maxTabSwitches + 1 || screenshots > maxScreenshots || screenRecordings > maxScreenRecordings - 1 || totalViolations > 5) {
    return 'HIGH';
  }

  // Medium violations
  if (tabSwitches === maxTabSwitches || screenshots === maxScreenshots || screenRecordings === maxScreenRecordings - 1 || totalViolations > 2) {
    return 'MEDIUM';
  }

  return 'LOW';
}

/**
 * Generate warning message based on violation type
 */
export function generateWarningMessage(params: {
  cheatType: string;
  severity: string;
  count: number;
}): string {
  const { cheatType, severity, count } = params;

  const messages: Record<string, string> = {
    TAB_SWITCH: `Leaving the quiz tab (${count} time${count > 1 ? 's' : ''})`,
    SCREENSHOT: `Taking screenshots (${count} time${count > 1 ? 's' : ''})`,
    SCREEN_RECORDING: `Screen recording detected (${count} time${count > 1 ? 's' : ''})`,
    TIME_PATTERN: 'Abnormal response times detected',
    RAPID_SELECTION: 'Rapid answer selection detected',
    ANSWER_PATTERN: 'Suspicious answer pattern detected'
  };

  const baseMessage = messages[cheatType] || 'Suspicious activity detected';

  if (severity === 'CRITICAL') {
    return `${baseMessage}. This violates quiz integrity rules and may result in quiz cancellation.`;
  }

  if (severity === 'HIGH') {
    return `${baseMessage}. Continued violations will result in penalties.`;
  }

  if (severity === 'MEDIUM') {
    return `${baseMessage}. Please maintain quiz integrity.`;
  }

  return `${baseMessage}.`;
}
