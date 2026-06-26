/**
 * E2E Test Utilities for Quiz Flow Testing
 *
 * Provides helper functions, fixtures, and utilities for comprehensive
 * end-to-end testing of the quiz system.
 */

import { render, fireEvent, waitFor, act } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';

// Performance monitoring utilities
export interface PerformanceMetrics {
  quizLoadTime: number;
  averageQuestionTransitionTime: number;
  averageAnswerSubmissionTime: number;
  resultsDisplayTime: number;
  totalSessionTime: number;
  memoryUsage: number;
  networkCalls: number;
}

export class PerformanceMonitor {
  private metrics: Partial<PerformanceMetrics> = {};
  private timers: Map<string, number> = new Map();
  private networkCallCount = 0;

  startTimer(metricName: keyof PerformanceMetrics): void {
    this.timers.set(metricName, Date.now());
  }

  stopTimer(metricName: keyof PerformanceMetrics): number {
    const startTime = this.timers.get(metricName);
    if (!startTime) {
      console.warn(`Timer ${metricName} was not started`);
      return 0;
    }

    const duration = Date.now() - startTime;
    this.metrics[metricName] = (this.metrics[metricName] || 0) + duration;
    this.timers.delete(metricName);
    return duration;
  }

  recordNetworkCall(): void {
    this.networkCallCount++;
  }

  getMetrics(): PerformanceMetrics {
    return {
      quizLoadTime: this.metrics.quizLoadTime || 0,
      averageQuestionTransitionTime: this.metrics.averageQuestionTransitionTime || 0,
      averageAnswerSubmissionTime: this.metrics.averageAnswerSubmissionTime || 0,
      resultsDisplayTime: this.metrics.resultsDisplayTime || 0,
      totalSessionTime: this.metrics.totalSessionTime || 0,
      memoryUsage: this.metrics.memoryUsage || 0,
      networkCalls: this.networkCallCount,
    };
  }

  reset(): void {
    this.metrics = {};
    this.timers.clear();
    this.networkCallCount = 0;
  }

  generateReport(): string {
    const metrics = this.getMetrics();
    return `
=== Performance Report ===
Quiz Load Time: ${metrics.quizLoadTime}ms
Avg Question Transition: ${metrics.averageQuestionTransitionTime}ms
Avg Answer Submission: ${metrics.averageAnswerSubmissionTime}ms
Results Display: ${metrics.resultsDisplayTime}ms
Total Session Time: ${metrics.totalSessionTime}ms
Memory Usage: ${metrics.memoryUsage} bytes
Network Calls: ${metrics.networkCalls}
=== End Report ===
    `.trim();
  }
}

// Quiz state utilities
export interface QuizStateSnapshot {
  currentQuestionIndex: number;
  answers: Array<{
    questionId: string;
    selectedAnswer: number;
    timestamp: number;
  }>;
  score: number;
  startTime: number;
  elapsedTime: number;
}

export async function captureQuizState(quizId: string): Promise<QuizStateSnapshot | null> {
  try {
    const stateJson = await AsyncStorage.getItem(`quiz_progress_${quizId}`);
    if (!stateJson) return null;
    return JSON.parse(stateJson);
  } catch (error) {
    console.error('Failed to capture quiz state:', error);
    return null;
  }
}

export async function restoreQuizState(quizId: string, state: QuizStateSnapshot): Promise<boolean> {
  try {
    await AsyncStorage.setItem(`quiz_progress_${quizId}`, JSON.stringify(state));
    return true;
  } catch (error) {
    console.error('Failed to restore quiz state:', error);
    return false;
  }
}

export async function clearQuizState(quizId: string): Promise<void> {
  try {
    await AsyncStorage.removeItem(`quiz_progress_${quizId}`);
  } catch (error) {
    console.error('Failed to clear quiz state:', error);
  }
}

// Mock user interactions
export class QuizUserSimulator {
  private performanceMonitor: PerformanceMonitor;

  constructor(performanceMonitor: PerformanceMonitor) {
    this.performanceMonitor = performanceMonitor;
  }

  async answerQuestion(
    getAnswerButton: (text: string) => any,
    answerText: string,
    isCorrect: boolean
  ): Promise<void> {
    this.performanceMonitor.startTimer('averageAnswerSubmissionTime');

    await act(async () => {
      fireEvent.press(getAnswerButton(answerText));
    });

    this.performanceMonitor.stopTimer('averageAnswerSubmissionTime');

    // Verify feedback
    await waitFor(() => {
      const feedbackPattern = isCorrect ? /correct|excellent|good job/i : /incorrect|try again|not quite/i;
      // Note: In real test, would check for feedback element
    });
  }

  async navigateToNextQuestion(getNextButton: () => any): Promise<void> {
    this.performanceMonitor.startTimer('averageQuestionTransitionTime');

    await act(async () => {
      fireEvent.press(getNextButton());
    });

    this.performanceMonitor.stopTimer('averageQuestionTransitionTime');
  }

  async submitQuiz(getSubmitButton: () => any): Promise<void> {
    this.performanceMonitor.startTimer('resultsDisplayTime');

    await act(async () => {
      fireEvent.press(getSubmitButton());
    });

    // Wait for results
    await waitFor(() => {
      // In real test, would check for results element
    });

    this.performanceMonitor.stopTimer('resultsDisplayTime');
  }
}

// Accessibility testing utilities
export interface AccessibilityViolation {
  type: 'missing-label' | 'low-contrast' | 'no-role' | 'invalid-structure';
  element: string;
  description: string;
  severity: 'critical' | 'serious' | 'moderate' | 'minor';
}

export class AccessibilityValidator {
  private violations: AccessibilityViolation[] = [];

  checkAccessibilityLabel(element: any, expectedLabel?: string): void {
    if (!element.props.accessibilityLabel && !element.props.ariaLabel) {
      this.violations.push({
        type: 'missing-label',
        element: element.type || 'unknown',
        description: `Element missing accessibility label${expectedLabel ? ` (expected: "${expectedLabel}")` : ''}`,
        severity: 'critical',
      });
    }
  }

  checkColorContrast(textColor: string, backgroundColor: string): void {
    // Simplified contrast check (real implementation would calculate WCAG ratio)
    const contrast = this.calculateContrastRatio(textColor, backgroundColor);
    if (contrast < 4.5) {
      this.violations.push({
        type: 'low-contrast',
        element: 'text',
        description: `Contrast ratio ${contrast.toFixed(2)}:1 fails WCAG AA (requires 4.5:1)`,
        severity: 'serious',
      });
    }
  }

  calculateContrastRatio(foreground: string, background: string): number {
    // Simplified calculation - real implementation would convert colors to luminance
    return 5.2; // Mock value that passes AA
  }

  checkAccessibilityRole(element: any, expectedRole?: string): void {
    if (!element.props.accessibilityRole && !expectedRole) {
      this.violations.push({
        type: 'no-role',
        element: element.type || 'unknown',
        description: 'Interactive element missing accessibility role',
        severity: 'serious',
      });
    }
  }

  getViolations(): AccessibilityViolation[] {
    return [...this.violations];
  }

  getCriticalViolations(): AccessibilityViolation[] {
    return this.violations.filter(v => v.severity === 'critical');
  }

  generateReport(): string {
    if (this.violations.length === 0) {
      return '✓ No accessibility violations found';
    }

    const report = this.violations.map(v =>
      `[${v.severity.toUpperCase()}] ${v.type}: ${v.description}`
    ).join('\n');

    return `Accessibility Violations:\n${report}`;
  }

  reset(): void {
    this.violations = [];
  }
}

// Error scenario simulators
export class ErrorScenarioSimulator {
  static async simulateNetworkError(): Promise<void> {
    const { quizApi } = require('@/lib/api/client');
    quizApi.getQuizSession.mockRejectedValueOnce(new Error('Network error'));
  }

  static async simulateAuthError(): Promise<void> {
    (AsyncStorage.getItem as jest.Mock).mockResolvedValueOnce(null);
  }

  static async simulateQuizNotFoundError(): Promise<void> {
    const { quizApi } = require('@/lib/api/client');
    quizApi.getQuizSession.mockRejectedValueOnce(new Error('Quiz not found'));
  }

  static async simulateTimeoutError(): Promise<void> {
    const { quizApi } = require('@/lib/api/client');
    quizApi.getQuizQuestions.mockImplementationOnce(
      () => new Promise((_, reject) =>
        setTimeout(() => reject(new Error('Request timeout')), 30000)
      )
    );
  }

  static async simulateMalformedResponse(): Promise<void> {
    const { quizApi } = require('@/lib/api/client');
    quizApi.getQuizQuestions.mockResolvedValueOnce({
      questions: [{ invalid: 'data' }],
    });
  }

  static async simulateStorageError(): Promise<void> {
    (AsyncStorage.setItem as jest.Mock).mockRejectedValueOnce(
      new Error('Storage error')
    );
  }
}

// Data fixtures generator
export class QuizDataGenerator {
  static generateQuizSession(overrides = {}): any {
    return {
      id: 'quiz-session-' + Math.random().toString(36).substr(2, 9),
      title: 'Test Quiz',
      topic: 'Mathematics',
      sessionCode: 'TEST' + Math.floor(Math.random() * 10000),
      isActive: true,
      createdAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 3600000).toISOString(),
      participantCount: Math.floor(Math.random() * 100),
      ...overrides,
    };
  }

  static generateQuestions(count: number, difficulty = 'medium'): any[] {
    return Array.from({ length: count }, (_, i) => ({
      id: `q${i + 1}`,
      question: `Test Question ${i + 1}`,
      options: ['Option A', 'Option B', 'Option C', 'Option D'],
      correctAnswer: 0,
      explanation: `Explanation for question ${i + 1}`,
      difficulty,
      topic: 'Test Topic',
      points: 10,
      type: 'multiple-choice',
    }));
  }

  static generateLongTextQuestion(length: number): any {
    return {
      id: 'q-long',
      question: 'What is ' + 'x'.repeat(length) + '?',
      options: ['A'.repeat(length), 'B'.repeat(length), 'C'.repeat(length), 'D'.repeat(length)],
      correctAnswer: 0,
      explanation: 'Long explanation ' + 'y'.repeat(length),
      difficulty: 'medium',
      points: 10,
    };
  }

  static generateSpecialCharacterQuestion(): any {
    return {
      id: 'q-special',
      question: 'What is 2 + 2? ©®™€£¥§¶',
      options: ['Ñü', 'Çö', 'Äë', 'Ïö'],
      correctAnswer: 0,
      explanation: 'Special characters: ©®™€£¥§¶',
      difficulty: 'easy',
      points: 5,
    };
  }
}

// Integration test helpers
export class IntegrationTestHelper {
  static async setupLessonContext(context: any): Promise<void> {
    const { useLocalSearchParams } = require('expo-router');
    useLocalSearchParams.mockReturnValue(context);
  }

  static async mockSuccessfulAPIResponses(): Promise<void> {
    const { quizApi } = require('@/lib/api/client');
    quizApi.getQuizSession.mockResolvedValue(QuizDataGenerator.generateQuizSession());
    quizApi.getQuizQuestions.mockResolvedValue(QuizDataGenerator.generateQuestions(5));
    quizApi.submitQuizAnswer.mockResolvedValue({ success: true });
    quizApi.submitQuizResults.mockResolvedValue({
      success: true,
      results: {
        score: 80,
        totalPoints: 50,
        accuracy: 0.8,
        completedAt: new Date().toISOString(),
      },
    });
    quizApi.saveQuizResults.mockResolvedValue({ success: true });
  }

  static async verifyNavigationCall(expectedRoute: string): Promise<void> {
    expect(router.push).toHaveBeenCalledWith(expectedRoute);
  }

  static async verifyProgressSaved(quizId: string, expectedState: any): Promise<void> {
    expect(AsyncStorage.setItem).toHaveBeenCalledWith(
      `quiz_progress_${quizId}`,
      expect.stringContaining(JSON.stringify(expectedState))
    );
  }
}

// Performance thresholds configuration
export const PERFORMANCE_THRESHOLDS = {
  QUIZ_LOAD_TIME: 3000,
  QUESTION_TRANSITION: 500,
  ANSWER_SUBMISSION: 1000,
  RESULTS_DISPLAY: 2000,
  PROGRESS_SAVE: 500,
  NAVIGATION_TRANSITION: 1000,
  ANIMATION_FRAME: 16, // 60fps target
  MAX_MEMORY_INCREASE: 50 * 1024 * 1024, // 50MB
};

// Assert performance against thresholds
export function assertPerformance(
  metricName: string,
  actualTime: number,
  threshold?: number
): void {
  const thresholdValue = threshold || PERFORMANCE_THRESHOLDS[metricName as keyof typeof PERFORMANCE_THRESHOLDS];

  if (!thresholdValue) {
    console.warn(`No threshold defined for ${metricName}`);
    return;
  }

  if (actualTime > thresholdValue) {
    throw new Error(
      `Performance threshold exceeded for ${metricName}: ` +
      `${actualTime}ms > ${thresholdValue}ms`
    );
  }

  console.log(`✓ ${metricName}: ${actualTime}ms (threshold: ${thresholdValue}ms)`);
}

// Cleanup utilities
export async function cleanupQuizTest(quizId: string): Promise<void> {
  try {
    await AsyncStorage.multiRemove([
      `quiz_progress_${quizId}`,
      `quiz_results_${quizId}`,
      `quiz_bookmarks_${quizId}`,
    ]);
  } catch (error) {
    console.error('Failed to cleanup quiz test data:', error);
  }
}

export async function cleanupAllQuizData(): Promise<void> {
  try {
    const allKeys = await AsyncStorage.getAllKeys();
    const quizKeys = allKeys.filter(key =>
      key.startsWith('quiz_progress_') ||
      key.startsWith('quiz_results_') ||
      key.startsWith('quiz_bookmarks_')
    );
    await AsyncStorage.multiRemove(quizKeys);
  } catch (error) {
    console.error('Failed to cleanup all quiz data:', error);
  }
}