/**
 * Quiz Cheat Detection Types
 *
 * Defines interfaces for detecting and handling various forms of cheating:
 * - Tab switching (leaving the app)
 * - Screenshot attempts
 * - Time-based suspicious patterns
 * - Multiple rapid selections
 * - Answer consistency patterns
 */

export type CheatType = 'TAB_SWITCH' | 'SCREENSHOT' | 'TIME_PATTERN' | 'RAPID_SELECTION' | 'ANSWER_PATTERN' | 'SCREEN_RECORDING';

export interface TabSwitchEvent {
  type: 'TAB_SWITCH';
  timestamp: number;
  duration: number; // How long user was away
  questionIndex?: number;
}

export interface ScreenshotAttempt {
  type: 'SCREENSHOT';
  timestamp: number;
  questionIndex?: number;
}

export interface ScreenRecordingEvent {
  type: 'SCREEN_RECORDING';
  timestamp: number;
  questionIndex?: number;
  duration: number; // How long the recording lasted
}

export interface TimeSuspicionPattern {
  type: 'TIME_PATTERN';
  timestamp: number;
  questionIndex: number;
  timePerQuestion: number;
  averageTime: number;
  deviation: number; // Standard deviations from mean
}

export interface RapidSelectionEvent {
  type: 'RAPID_SELECTION';
  timestamp: number;
  questionIndex: number;
  selectionsCount: number;
  timeWindow: number; // milliseconds
}

export interface AnswerPatternEvent {
  type: 'ANSWER_PATTERN';
  timestamp: number;
  pattern: 'ALL_SAME' | 'ALTERNATING' | 'SEQUENTIAL' | 'RANDOM';
  startIndex: number;
  endIndex: number;
}

export type CheatEvent = TabSwitchEvent | ScreenshotAttempt | TimeSuspicionPattern | RapidSelectionEvent | AnswerPatternEvent | ScreenRecordingEvent;

export interface CheatWarning {
  id: string;
  cheatType: CheatType;
  timestamp: number;
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  message: string;
  dismissed?: boolean;
  questionIndex?: number;
}

export interface CheatPenalty {
  type: 'WARNING' | 'POINT_DEDUCTION' | 'QUIZ_CANCELLATION' | 'TIME_PENALTY';
  points?: number;
  timePenalty?: number;
  message: string;
}

export interface CheatDetectionConfig {
  enabled: boolean;
  maxTabSwitches: number;
  maxScreenshots: number;
  maxScreenRecordings: number;
  minTimePerQuestion: number; // milliseconds
  maxTimeDeviation: number; // standard deviations
  rapidSelectionThreshold: number; // selections per second
  warnAfterWarnings: number; // warnings before penalty
  enableAutoCancel: boolean;
  pointDeductionPerViolation: number;
  maxRecordingDuration: number; // milliseconds
}

export interface CheatDetectionState {
  isActive: boolean;
  quizId: string;
  startTime: number;
  events: CheatEvent[];
  warnings: CheatWarning[];
  penalties: CheatPenalty[];
  currentWarningCount: number;
  isCancelled: boolean;
  cancellationReason?: string;
}

export interface QuizCheatReport {
  quizId: string;
  startTime: number;
  endTime: number;
  totalEvents: number;
  eventsByType: Record<string, number>;
  warnings: CheatWarning[];
  penalties: CheatPenalty[];
  isCancelled: boolean;
  cancellationReason?: string;
  integrityScore: number; // 0-100
  recommendations: string[];
}

export interface TimeAnalysis {
  questionIndex: number;
  timeSpent: number;
  averageTime: number;
  isSuspicious: boolean;
  reason?: string;
}

export interface BehaviorPattern {
  type: 'TOO_FAST' | 'TOO_SLOW' | 'INCONSISTENT' | 'SUSPICIOUS_PATTERN';
  confidence: number; // 0-1
  affectedQuestions: number[];
  description: string;
}
