/**
 * Quiz Cheat Detection Service
 *
 * Main service for detecting and managing quiz cheating
 * Coordinates all detection methods and manages warnings/penalties
 *
 * ⚠️ DEPRECATED / INACTIVE — NOT WIRED INTO ANY QUIZ SCREEN (2026-10-27).
 *
 * This service and its chain (types/cheatDetection → utils/cheatDetection →
 * cheatDetectionStorage → this service → hooks/useQuizCheatDetection →
 * components/QuizCheatDetection + CheatWarningModal) have no importers outside
 * the chain itself — no route, screen or layout mounts them, so cheat detection
 * described in CHEAT_DETECTION_IMPLEMENTATION_GUIDE.md / CHEAT_DETECTION_SUMMARY.md
 * does NOT run in the shipped app. (CHEAT_DETECTION_IMPLEMENTATION_GUIDE.md is an
 * integration manual, not evidence of an integration.)
 *
 * Related but separate: the ~4.5k-LOC src/utils/security module is likewise
 * unwired, and its dataEncryption core needs WebCrypto (`crypto.subtle`),
 * which Hermes does not provide.
 *
 * Either wire the chain into the quiz screens or delete it; until then treat
 * it as dead reference code.
 */

import { AppState, AppStateStatus } from 'react-native';
import type {
  CheatDetectionConfig,
  CheatDetectionState,
  CheatEvent,
  CheatWarning,
  CheatPenalty,
  TabSwitchEvent,
  ScreenshotAttempt
} from '@/types/cheatDetection';
import CheatDetectionStorageService from './cheatDetectionStorage';
import {
  detectTabSwitch,
  detectScreenshot,
  analyzeTimePattern,
  detectRapidSelection,
  analyzeAnswerPattern,
  determineWarningSeverity,
  generateWarningMessage
} from '@/utils/cheatDetection';

interface CheatDetectionOptions {
  onWarning?: (warning: CheatWarning) => void;
  onPenalty?: (penalty: CheatPenalty) => void;
  onCancelled?: (reason: string) => void;
}

class CheatDetectionService {
  private config: CheatDetectionConfig;
  private quizId: string | null = null;
  private isRunning = false;
  private appState: AppStateStatus = 'active';
  private tabSwitchStartTime: number | null = null;
  private questionStartTime: number | null = null;
  private answerTimestamps: Array<{ timestamp: number; questionIndex: number }> = [];
  private questionTimes: Array<{ questionIndex: number; timeSpent: number }> = [];
  private userAnswers: Array<{ questionIndex: number; answer: string }> = [];
  private options: CheatDetectionOptions = {};

  constructor(config?: Partial<CheatDetectionConfig>) {
    this.config = {
      enabled: true,
      maxTabSwitches: 3,
      maxScreenshots: 2,
      minTimePerQuestion: 2000,
      maxTimeDeviation: 2.5,
      rapidSelectionThreshold: 3,
      warnAfterWarnings: 2,
      enableAutoCancel: true,
      pointDeductionPerViolation: 5,
      ...config
    };
  }

  /**
   * Initialize cheat detection for a quiz
   */
  async initialize(
    quizId: string,
    options?: CheatDetectionOptions
  ): Promise<CheatDetectionState> {
    if (!this.config.enabled) {
      throw new Error('Cheat detection is disabled');
    }

    this.quizId = quizId;
    this.options = options || {};
    this.isRunning = true;

    // Initialize storage state
    const state = await CheatDetectionStorageService.initialize(quizId);

    // Set up app state listener
    this.setupAppStateListener();

    // Reset tracking variables
    this.tabSwitchStartTime = null;
    this.questionStartTime = Date.now();
    this.answerTimestamps = [];
    this.questionTimes = [];
    this.userAnswers = [];

    return state;
  }

  /**
   * Start timing for current question
   */
  startQuestion(questionIndex: number): void {
    if (!this.isRunning || !this.quizId) return;

    this.questionStartTime = Date.now();
  }

  /**
   * Record answer and perform time analysis
   */
  async recordAnswer(questionIndex: number, answer: string): Promise<void> {
    if (!this.isRunning || !this.quizId || !this.questionStartTime) return;

    const timeSpent = Date.now() - this.questionStartTime;

    // Store answer for pattern analysis
    this.userAnswers.push({ questionIndex, answer });

    // Store time for analysis
    this.questionTimes.push({ questionIndex, timeSpent });

    // Calculate average time
    const avgTime = this.questionTimes.reduce((sum, t) => sum + t.timeSpent, 0) / this.questionTimes.length;

    // Analyze time pattern
    const timeAnalysis = analyzeTimePattern({
      questionIndex,
      timeSpent,
      averageTime: avgTime,
      minTimePerQuestion: this.config.minTimePerQuestion,
      maxTimeDeviation: this.config.maxTimeDeviation
    });

    if (timeAnalysis.isSuspicious) {
      await this.handleTimeViolation(questionIndex, timeAnalysis);
    }

    // Record answer timestamp for rapid selection detection
    this.answerTimestamps.push({
      timestamp: Date.now(),
      questionIndex
    });

    // Check for rapid selections
    await this.checkRapidSelections();

    // Check for answer patterns
    await this.checkAnswerPatterns();

    // Start timing for next question
    this.questionStartTime = Date.now();
  }

  /**
   * Record tab switch event
   */
  async recordTabSwitch(): Promise<void> {
    if (!this.isRunning || !this.quizId) return;

    const duration = this.tabSwitchStartTime
      ? Date.now() - this.tabSwitchStartTime
      : 0;

    const event: TabSwitchEvent = detectTabSwitch({
      timestamp: Date.now(),
      duration,
      questionIndex: this.questionTimes.length
    });

    await CheatDetectionStorageService.addEvent(this.quizId, event);

    // Check if we need to warn or penalize
    await this.evaluateViolations();
  }

  /**
   * Record screenshot attempt
   */
  async recordScreenshot(): Promise<void> {
    if (!this.isRunning || !this.quizId) return;

    const event: ScreenshotAttempt = detectScreenshot({
      timestamp: Date.now(),
      questionIndex: this.questionTimes.length
    });

    await CheatDetectionStorageService.addEvent(this.quizId, event);

    // Check if we need to warn or penalize
    await this.evaluateViolations();
  }

  /**
   * Get current state
   */
  async getState(): Promise<CheatDetectionState | null> {
    if (!this.quizId) return null;
    return CheatDetectionStorageService.getState(this.quizId);
  }

  /**
   * Get integrity score
   */
  async getIntegrityScore(totalQuestions: number): Promise<number> {
    if (!this.quizId) return 100;
    return CheatDetectionStorageService.calculateIntegrityScore(this.quizId, totalQuestions);
  }

  /**
   * Get cheat report
   */
  async getReport(): Promise<any> {
    if (!this.quizId) return null;
    return CheatDetectionStorageService.generateReport(this.quizId);
  }

  /**
   * Stop cheat detection
   */
  async stop(): Promise<void> {
    if (!this.quizId) return;

    this.isRunning = false;

    // Remove app state listener
    AppState.removeEventListener('change', this.handleAppStateChange);

    // Deactivate but don't clear (for reporting)
    await CheatDetectionStorageService.deactivate(this.quizId);

    this.quizId = null;
  }

  /**
   * Cancel quiz due to cheating
   */
  async cancelQuiz(reason: string): Promise<void> {
    if (!this.quizId) return;

    await CheatDetectionStorageService.cancelQuiz(this.quizId, reason);

    if (this.options.onCancelled) {
      this.options.onCancelled(reason);
    }

    await this.stop();
  }

  /**
   * Set up app state listener for tab switch detection
   */
  private setupAppStateListener(): void {
    AppState.addEventListener('change', this.handleAppStateChange);
  }

  /**
   * Handle app state changes
   */
  private handleAppStateChange = (nextAppState: AppStateStatus): void => {
    if (this.appState.match(/inactive|background/) && nextAppState === 'active') {
      // User returned to app
      if (this.tabSwitchStartTime) {
        this.recordTabSwitch();
        this.tabSwitchStartTime = null;
      }
    } else if (nextAppState.match(/inactive|background/)) {
      // User left app
      this.tabSwitchStartTime = Date.now();
    }

    this.appState = nextAppState;
  };

  /**
   * Handle time violation
   */
  private async handleTimeViolation(
    questionIndex: number,
    timeAnalysis: any
  ): Promise<void> {
    if (!this.quizId) return;

    const event: CheatEvent = {
      type: 'TIME_PATTERN',
      timestamp: Date.now(),
      questionIndex,
      timePerQuestion: timeAnalysis.timeSpent,
      averageTime: timeAnalysis.averageTime,
      deviation: timeAnalysis.deviation || 0
    };

    await CheatDetectionStorageService.addEvent(this.quizId, event);
  }

  /**
   * Check for rapid selections
   */
  private async checkRapidSelections(): Promise<void> {
    if (!this.quizId) return;

    const rapidSelection = detectRapidSelection({
      selections: this.answerTimestamps,
      threshold: this.config.rapidSelectionThreshold,
      timeWindow: 1000
    });

    if (rapidSelection) {
      await CheatDetectionStorageService.addEvent(this.quizId, rapidSelection);
    }
  }

  /**
   * Check for answer patterns
   */
  private async checkAnswerPatterns(): Promise<void> {
    if (!this.quizId || this.userAnswers.length < 4) return;

    const recentAnswers = this.userAnswers.slice(-6).map(a => a.answer);
    const pattern = analyzeAnswerPattern({
      answers: recentAnswers,
      startIndex: this.userAnswers.length - recentAnswers.length
    });

    if (pattern) {
      await CheatDetectionStorageService.addEvent(this.quizId, pattern);
    }
  }

  /**
   * Evaluate all violations and determine if warning/penalty needed
   */
  private async evaluateViolations(): Promise<void> {
    if (!this.quizId) return;

    const state = await CheatDetectionStorageService.getState(this.quizId);
    if (!state) return;

    const tabSwitches = state.events.filter(e => e.type === 'TAB_SWITCH').length;
    const screenshots = state.events.filter(e => e.type === 'SCREENSHOT').length;
    const timeViolations = state.events.filter(e => e.type === 'TIME_PATTERN').length;
    const rapidSelections = state.events.filter(e => e.type === 'RAPID_SELECTION').length;

    const severity = determineWarningSeverity({
      tabSwitches,
      screenshots,
      timeViolations,
      rapidSelections,
      maxTabSwitches: this.config.maxTabSwitches,
      maxScreenshots: this.config.maxScreenshots
    });

    // Determine which type of violation triggered this
    let cheatType = 'TIME_PATTERN';
    if (tabSwitches > this.config.maxTabSwitches) {
      cheatType = 'TAB_SWITCH';
    } else if (screenshots > this.config.maxScreenshots) {
      cheatType = 'SCREENSHOT';
    } else if (rapidSelections > 0) {
      cheatType = 'RAPID_SELECTION';
    }

    // Create warning
    const warning: CheatWarning = {
      id: `warn-${Date.now()}`,
      cheatType: cheatType as any,
      timestamp: Date.now(),
      severity,
      message: generateWarningMessage({
        cheatType,
        severity,
        count: Math.max(tabSwitches, screenshots)
      }),
      questionIndex: this.questionTimes.length
    };

    await CheatDetectionStorageService.addWarning(this.quizId, warning);

    if (this.options.onWarning) {
      this.options.onWarning(warning);
    }

    // Apply penalty if needed
    if (state.currentWarningCount >= this.config.warnAfterWarnings) {
      await this.applyPenalty(severity);
    }

    // Cancel quiz if critical
    if (severity === 'CRITICAL' && this.config.enableAutoCancel) {
      await this.cancelQuiz('Excessive cheating detected');
    }
  }

  /**
   * Apply penalty based on severity
   */
  private async applyPenalty(severity: string): Promise<void> {
    if (!this.quizId) return;

    let penalty: CheatPenalty;

    if (severity === 'CRITICAL') {
      penalty = {
        type: 'QUIZ_CANCELLATION',
        message: 'Quiz cancelled due to repeated violations'
      };
    } else if (severity === 'HIGH') {
      penalty = {
        type: 'POINT_DEDUCTION',
        points: this.config.pointDeductionPerViolation * 2,
        message: `-${this.config.pointDeductionPerViolation * 2} points for repeated violations`
      };
    } else {
      penalty = {
        type: 'WARNING',
        message: 'Warning issued for suspicious behavior'
      };
    }

    await CheatDetectionStorageService.addPenalty(this.quizId, penalty);

    if (this.options.onPenalty) {
      this.options.onPenalty(penalty);
    }
  }

  /**
   * Update configuration
   */
  updateConfig(config: Partial<CheatDetectionConfig>): void {
    this.config = { ...this.config, ...config };
  }

  /**
   * Get current configuration
   */
  getConfig(): CheatDetectionConfig {
    return { ...this.config };
  }
}

export default CheatDetectionService;
