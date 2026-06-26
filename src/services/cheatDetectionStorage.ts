/**
 * Cheat Detection Storage Service
 *
 * Manages persistence of cheat detection state across quiz sessions
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import type {
  CheatDetectionState,
  CheatEvent,
  CheatWarning,
  CheatPenalty,
  QuizCheatReport
} from '@/types/cheatDetection';

const STORAGE_PREFIX = 'cheat_detection_';

class CheatDetectionStorageService {
  /**
   * Initialize new cheat detection state for a quiz
   */
  static async initialize(quizId: string): Promise<CheatDetectionState> {
    // Check if state already exists
    const existingState = await this.getState(quizId);
    if (existingState) {
      return existingState;
    }

    const newState: CheatDetectionState = {
      isActive: true,
      quizId,
      startTime: Date.now(),
      events: [],
      warnings: [],
      penalties: [],
      currentWarningCount: 0,
      isCancelled: false
    };

    await this.saveState(quizId, newState);
    return newState;
  }

  /**
   * Get current cheat detection state
   */
  static async getState(quizId: string): Promise<CheatDetectionState | null> {
    try {
      const data = await AsyncStorage.getItem(`${STORAGE_PREFIX}${quizId}`);
      return data ? JSON.parse(data) : null;
    } catch (error) {
      console.error('Error getting cheat detection state:', error);
      return null;
    }
  }

  /**
   * Save cheat detection state
   */
  static async saveState(quizId: string, state: CheatDetectionState): Promise<void> {
    try {
      await AsyncStorage.setItem(`${STORAGE_PREFIX}${quizId}`, JSON.stringify(state));
    } catch (error) {
      console.error('Error saving cheat detection state:', error);
    }
  }

  /**
   * Update specific fields in state
   */
  static async updateState(
    quizId: string,
    updates: Partial<CheatDetectionState>
  ): Promise<void> {
    const state = await this.getState(quizId);
    if (!state) return;

    const updatedState = { ...state, ...updates };
    await this.saveState(quizId, updatedState);
  }

  /**
   * Add cheat event to state
   */
  static async addEvent(quizId: string, event: CheatEvent): Promise<void> {
    const state = await this.getState(quizId);
    if (!state || state.isCancelled) return;

    state.events.push(event);
    await this.saveState(quizId, state);
  }

  /**
   * Add warning to state
   */
  static async addWarning(quizId: string, warning: CheatWarning): Promise<void> {
    const state = await this.getState(quizId);
    if (!state || state.isCancelled) return;

    state.warnings.push(warning);
    state.currentWarningCount = state.warnings.filter(w => !w.dismissed).length;
    await this.saveState(quizId, state);
  }

  /**
   * Dismiss a warning
   */
  static async dismissWarning(quizId: string, warningId: string): Promise<void> {
    const state = await this.getState(quizId);
    if (!state) return;

    const warning = state.warnings.find(w => w.id === warningId);
    if (warning) {
      warning.dismissed = true;
      state.currentWarningCount = state.warnings.filter(w => !w.dismissed).length;
      await this.saveState(quizId, state);
    }
  }

  /**
   * Add penalty to state
   */
  static async addPenalty(quizId: string, penalty: CheatPenalty): Promise<void> {
    const state = await this.getState(quizId);
    if (!state) return;

    state.penalties.push(penalty);
    await this.saveState(quizId, state);
  }

  /**
   * Cancel quiz due to excessive cheating
   */
  static async cancelQuiz(quizId: string, reason: string): Promise<void> {
    const state = await this.getState(quizId);
    if (!state) return;

    state.isCancelled = true;
    state.cancellationReason = reason;
    state.isActive = false;

    await this.saveState(quizId, state);
  }

  /**
   * Deactivate cheat detection (quiz completed normally)
   */
  static async deactivate(quizId: string): Promise<void> {
    const state = await this.getState(quizId);
    if (!state) return;

    state.isActive = false;
    await this.saveState(quizId, state);
  }

  /**
   * Get event count by type
   */
  static async getEventCount(quizId: string, eventType: string): Promise<number> {
    const state = await this.getState(quizId);
    if (!state) return 0;

    return state.events.filter(e => e.type === eventType).length;
  }

  /**
   * Get all events grouped by type
   */
  static async getEventsByType(quizId: string): Promise<Record<string, number>> {
    const state = await this.getState(quizId);
    if (!state) return {};

    const eventsByType: Record<string, number> = {};
    state.events.forEach(event => {
      eventsByType[event.type] = (eventsByType[event.type] || 0) + 1;
    });

    return eventsByType;
  }

  /**
   * Calculate integrity score (0-100)
   */
  static async calculateIntegrityScore(
    quizId: string,
    totalQuestions: number
  ): Promise<number> {
    const state = await this.getState(quizId);
    if (!state) return 100;

    let score = 100;

    // Deduct points for each violation type
    const tabSwitches = state.events.filter(e => e.type === 'TAB_SWITCH').length;
    const screenshots = state.events.filter(e => e.type === 'SCREENSHOT').length;
    const timeViolations = state.events.filter(e => e.type === 'TIME_PATTERN').length;
    const rapidSelections = state.events.filter(e => e.type === 'RAPID_SELECTION').length;

    score -= tabSwitches * 10;
    score -= screenshots * 15;
    score -= timeViolations * 5;
    score -= rapidSelections * 8;

    // Additional penalty if events exceed question count
    if (state.events.length > totalQuestions) {
      score -= (state.events.length - totalQuestions) * 3;
    }

    return Math.max(0, Math.min(100, score));
  }

  /**
   * Generate cheat report
   */
  static async generateReport(quizId: string): Promise<QuizCheatReport | null> {
    const state = await this.getState(quizId);
    if (!state) return null;

    const eventsByType = await this.getEventsByType(quizId);
    const integrityScore = await this.calculateIntegrityScore(quizId, 10); // Default question count

    const recommendations: string[] = [];
    if (eventsByType.TAB_SWITCH > 3) {
      recommendations.push('User left quiz multiple times - may need stricter proctoring');
    }
    if (eventsByType.SCREENSHOT > 2) {
      recommendations.push('Multiple screenshots detected - consider disabling screenshots');
    }
    if (eventsByType.TIME_PATTERN > 5) {
      recommendations.push('Abnormal timing patterns - may indicate external assistance');
    }

    if (recommendations.length === 0) {
      recommendations.push('No suspicious activity detected');
    }

    return {
      quizId: state.quizId,
      startTime: state.startTime,
      endTime: Date.now(),
      totalEvents: state.events.length,
      eventsByType: eventsByType as any,
      warnings: state.warnings,
      penalties: state.penalties,
      isCancelled: state.isCancelled,
      cancellationReason: state.cancellationReason,
      integrityScore,
      recommendations
    };
  }

  /**
   * Clear specific quiz state
   */
  static async clearQuiz(quizId: string): Promise<void> {
    try {
      await AsyncStorage.removeItem(`${STORAGE_PREFIX}${quizId}`);
    } catch (error) {
      console.error('Error clearing quiz state:', error);
    }
  }

  /**
   * Clear all cheat detection states
   */
  static async clearAll(): Promise<void> {
    try {
      const keys = await AsyncStorage.getAllKeys();
      const cheatDetectionKeys = keys.filter(key =>
        key.startsWith(STORAGE_PREFIX)
      );

      if (cheatDetectionKeys.length > 0) {
        await AsyncStorage.multiRemove(cheatDetectionKeys);
      }
    } catch (error) {
      console.error('Error clearing all cheat detection states:', error);
    }
  }
}

export default CheatDetectionStorageService;
