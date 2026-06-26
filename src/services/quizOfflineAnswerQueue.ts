/**
 * QuizOfflineAnswerQueue
 *
 * Queue system for storing quiz answers taken offline:
 * - Queue individual answers in local storage
 * - Support batch answer submission
 * - Handle answer timestamps and ordering
 * - Implement queue persistence and recovery
 * - Create queue management utilities
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { v4 as uuidv4 } from 'uuid';
import * as Sentry from '@sentry/react-native';
import NetInfo from '@react-native-community/netinfo';

// ============================================================================
// TYPES AND INTERFACES
// ============================================================================

export interface QueuedAnswer {
  id: string;
  quizId: string;
  questionId: string | number;
  selectedAnswer: string | number;
  timestamp: number;
  isCorrect?: boolean;
  timeSpent?: number;
  attempts: number;
  maxAttempts: number;
  priority: 'high' | 'medium' | 'low';
  metadata?: {
    quizTitle?: string;
    topic?: string;
    difficulty?: string;
    sessionCode?: string;
  };
}

export interface AnswerBatch {
  quizId: string;
  answers: QueuedAnswer[];
  timestamp: number;
  totalCount: number;
}

export interface QueueStatistics {
  totalAnswers: number;
  pendingAnswers: number;
  failedAnswers: number;
  submittedAnswers: number;
  answersByQuiz: Record<string, number>;
  oldestAnswer: number | null;
  newestAnswer: number | null;
}

export interface SubmissionResult {
  success: boolean;
  submittedCount: number;
  failedCount: number;
  errors: Array<{
    answerId: string;
    error: string;
  }>;
}

// ============================================================================
// QUEUE CONFIGURATION
// ============================================================================

const QUEUE_CONFIG = {
  MAX_QUEUE_SIZE: 1000,
  MAX_AGE_MS: 30 * 24 * 60 * 60 * 1000, // 30 days
  DEFAULT_MAX_ATTEMPTS: 3,
  BATCH_SIZE: 50,
  RETRY_DELAYS: [2000, 5000, 15000, 30000], // Progressive delays
  CLEANUP_INTERVAL_MS: 24 * 60 * 60 * 1000, // 24 hours
};

const STORAGE_KEYS = {
  ANSWER_QUEUE: 'quiz_answer_queue',
  QUEUE_METADATA: 'quiz_answer_queue_metadata',
  SUBMISSION_HISTORY: 'quiz_answer_submission_history',
  QUEUE_STATS: 'quiz_answer_queue_stats',
};

// ============================================================================
// QUIZ OFFLINE ANSWER QUEUE CLASS
// ============================================================================

export class QuizOfflineAnswerQueue {
  private static instance: QuizOfflineAnswerQueue;
  private answerQueue: Map<string, QueuedAnswer> = new Map();
  private submissionHistory: Map<string, SubmissionResult> = new Map();
  private queueStats: QueueStatistics = {
    totalAnswers: 0,
    pendingAnswers: 0,
    failedAnswers: 0,
    submittedAnswers: 0,
    answersByQuiz: {},
    oldestAnswer: null,
    newestAnswer: null,
  };
  private isProcessing: boolean = false;
  private autoSyncEnabled: boolean = true;

  private constructor() {
    this.initialize();
  }

  // ============================================================================
  // SINGLETON ACCESS
  // ============================================================================

  public static getInstance(): QuizOfflineAnswerQueue {
    if (!QuizOfflineAnswerQueue.instance) {
      QuizOfflineAnswerQueue.instance = new QuizOfflineAnswerQueue();
    }
    return QuizOfflineAnswerQueue.instance;
  }

  // ============================================================================
  // INITIALIZATION
  // ============================================================================

  private async initialize(): Promise<void> {
    try {
      // Load queue from storage
      await this.loadQueue();

      // Load submission history
      await this.loadSubmissionHistory();

      // Load stats
      await this.loadStats();

      // Setup network listener for auto-sync
      this.setupNetworkListener();

      // Start cleanup interval
      this.startCleanupInterval();

      console.log('[QuizOfflineAnswerQueue] Initialized successfully');
    } catch (error) {
      console.error('[QuizOfflineAnswerQueue] Initialization error:', error);
      Sentry.captureException(error, {
        tags: {
          service: 'quiz_answer_queue',
          operation: 'initialize',
        },
      });
    }
  }

  private async loadQueue(): Promise<void> {
    try {
      const data = await AsyncStorage.getItem(STORAGE_KEYS.ANSWER_QUEUE);
      if (data) {
        const queue = JSON.parse(data) as QueuedAnswer[];
        this.answerQueue = new Map();
        queue.forEach(answer => this.answerQueue.set(answer.id, answer));

        // Update stats
        this.updateQueueStats();
        console.log(`[QuizOfflineAnswerQueue] Loaded ${queue.length} answers from storage`);
      }
    } catch (error) {
      console.error('[QuizOfflineAnswerQueue] Error loading queue:', error);
    }
  }

  private async loadSubmissionHistory(): Promise<void> {
    try {
      const data = await AsyncStorage.getItem(STORAGE_KEYS.SUBMISSION_HISTORY);
      if (data) {
        const history = JSON.parse(data) as Record<string, SubmissionResult>;
        this.submissionHistory = new Map();
        Object.entries(history).forEach(([key, value]) => this.submissionHistory.set(key, value));
      }
    } catch (error) {
      console.error('[QuizOfflineAnswerQueue] Error loading submission history:', error);
    }
  }

  private async loadStats(): Promise<void> {
    try {
      const data = await AsyncStorage.getItem(STORAGE_KEYS.QUEUE_STATS);
      if (data) {
        this.queueStats = JSON.parse(data);
      }
    } catch (error) {
      console.error('[QuizOfflineAnswerQueue] Error loading stats:', error);
    }
  }

  private setupNetworkListener(): void {
    NetInfo.addEventListener((state) => {
      if (state.isConnected && this.autoSyncEnabled) {
        console.log('[QuizOfflineAnswerQueue] Network restored, triggering sync');
        this.processQueue();
      }
    });
  }

  private startCleanupInterval(): void {
    setInterval(() => {
      this.cleanupOldAnswers();
    }, QUEUE_CONFIG.CLEANUP_INTERVAL_MS);
  }

  // ============================================================================
  // QUEUE MANAGEMENT
  // ============================================================================

  /**
   * Add answer to queue
   */
  public async enqueueAnswer(answer: Omit<QueuedAnswer, 'id' | 'attempts' | 'timestamp'>): Promise<string> {
    try {
      // Check queue size limit
      if (this.answerQueue.size >= QUEUE_CONFIG.MAX_QUEUE_SIZE) {
        // Remove oldest low-priority answer
        this.removeOldestLowPriority();
      }

      // Create queued answer
      const queuedAnswer: QueuedAnswer = {
        ...answer,
        id: uuidv4(),
        timestamp: Date.now(),
        attempts: 0,
        maxAttempts: answer.maxAttempts || QUEUE_CONFIG.DEFAULT_MAX_ATTEMPTS,
        priority: answer.priority || 'medium',
      };

      // Add to queue
      this.answerQueue.set(queuedAnswer.id, queuedAnswer);

      // Update stats
      this.queueStats.totalAnswers++;
      this.queueStats.pendingAnswers++;
      this.queueStats.answersByQuiz[answer.quizId] = (this.queueStats.answersByQuiz[answer.quizId] || 0) + 1;

      if (!this.queueStats.oldestAnswer || queuedAnswer.timestamp < this.queueStats.oldestAnswer) {
        this.queueStats.oldestAnswer = queuedAnswer.timestamp;
      }

      if (!this.queueStats.newestAnswer || queuedAnswer.timestamp > this.queueStats.newestAnswer) {
        this.queueStats.newestAnswer = queuedAnswer.timestamp;
      }

      // Persist queue
      await this.saveQueue();
      await this.saveStats();

      console.log(`[QuizOfflineAnswerQueue] Enqueued answer ${queuedAnswer.id} for quiz ${answer.quizId}`);

      // Try to submit immediately if online
      const netInfo = await NetInfo.fetch();
      if (netInfo.isConnected && this.autoSyncEnabled) {
        this.processQueue();
      }

      return queuedAnswer.id;
    } catch (error) {
      console.error('[QuizOfflineAnswerQueue] Error enqueuing answer:', error);
      Sentry.captureException(error, {
        tags: {
          service: 'quiz_answer_queue',
          operation: 'enqueue_answer',
          quizId: answer.quizId,
        },
      });
      throw error;
    }
  }

  /**
   * Remove answer from queue
   */
  public async dequeueAnswer(answerId: string): Promise<boolean> {
    const answer = this.answerQueue.get(answerId);
    if (!answer) {
      return false;
    }

    this.answerQueue.delete(answerId);

    // Update stats
    this.queueStats.pendingAnswers--;
    this.queueStats.answersByQuiz[answer.quizId]--;

    await this.saveQueue();
    await this.saveStats();

    console.log(`[QuizOfflineAnswerQueue] Dequeued answer ${answerId}`);
    return true;
  }

  /**
   * Get answers for a specific quiz
   */
  public getQuizAnswers(quizId: string): QueuedAnswer[] {
    const answers = Array.from(this.answerQueue.values()).filter(
      answer => answer.quizId === quizId
    );

    // Sort by timestamp
    answers.sort((a, b) => a.timestamp - b.timestamp);

    return answers;
  }

  /**
   * Get all pending answers
   */
  public getPendingAnswers(): QueuedAnswer[] {
    const answers = Array.from(this.answerQueue.values());
    answers.sort((a, b) => a.timestamp - b.timestamp);
    return answers;
  }

  /**
   * Clear all answers for a quiz
   */
  public async clearQuizAnswers(quizId: string): Promise<number> {
    const quizAnswers = this.getQuizAnswers(quizId);
    const count = quizAnswers.length;

    for (const answer of quizAnswers) {
      this.answerQueue.delete(answer.id);
    }

    // Update stats
    this.queueStats.totalAnswers -= count;
    this.queueStats.pendingAnswers -= count;
    delete this.queueStats.answersByQuiz[quizId];

    await this.saveQueue();
    await this.saveStats();

    console.log(`[QuizOfflineAnswerQueue] Cleared ${count} answers for quiz ${quizId}`);
    return count;
  }

  /**
   * Clear entire queue
   */
  public async clearQueue(): Promise<void> {
    this.answerQueue.clear();
    this.queueStats = {
      totalAnswers: 0,
      pendingAnswers: 0,
      failedAnswers: 0,
      submittedAnswers: 0,
      answersByQuiz: {},
      oldestAnswer: null,
      newestAnswer: null,
    };

    await this.saveQueue();
    await this.saveStats();

    console.log('[QuizOfflineAnswerQueue] Cleared entire queue');
  }

  // ============================================================================
  // QUEUE PROCESSING
  // ============================================================================

  /**
   * Process queue and submit answers
   */
  public async processQueue(): Promise<SubmissionResult> {
    if (this.isProcessing) {
      console.log('[QuizOfflineAnswerQueue] Already processing queue');
      return {
        success: false,
        submittedCount: 0,
        failedCount: 0,
        errors: [],
      };
    }

    // Check network connectivity
    const netInfo = await NetInfo.fetch();
    if (!netInfo.isConnected) {
      console.log('[QuizOfflineAnswerQueue] No network connection, skipping queue processing');
      return {
        success: false,
        submittedCount: 0,
        failedCount: 0,
        errors: [],
      };
    }

    this.isProcessing = true;

    const result: SubmissionResult = {
      success: true,
      submittedCount: 0,
      failedCount: 0,
      errors: [],
    };

    try {
      const pendingAnswers = this.getPendingAnswers();

      if (pendingAnswers.length === 0) {
        console.log('[QuizOfflineAnswerQueue] No pending answers to process');
        return result;
      }

      console.log(`[QuizOfflineAnswerQueue] Processing ${pendingAnswers.length} pending answers`);

      // Process in batches
      for (let i = 0; i < pendingAnswers.length; i += QUEUE_CONFIG.BATCH_SIZE) {
        const batch = pendingAnswers.slice(i, i + QUEUE_CONFIG.BATCH_SIZE);

        // Group by quiz
        const groupedAnswers = this.groupAnswersByQuiz(batch);

        // Submit each group
        for (const [quizId, answers] of Object.entries(groupedAnswers)) {
          const batchResult = await this.submitAnswerBatch(quizId, answers);

          result.submittedCount += batchResult.submittedCount;
          result.failedCount += batchResult.failedCount;
          result.errors.push(...batchResult.errors);
        }

        // Small delay between batches
        await this.delay(100);
      }

      // Save submission history
      const historyId = uuidv4();
      this.submissionHistory.set(historyId, result);
      await this.saveSubmissionHistory();

      console.log(`[QuizOfflineAnswerQueue] Queue processing complete:`, result);

    } catch (error) {
      console.error('[QuizOfflineAnswerQueue] Error processing queue:', error);
      result.success = false;
      Sentry.captureException(error, {
        tags: {
          service: 'quiz_answer_queue',
          operation: 'process_queue',
        },
      });
    } finally {
      this.isProcessing = false;
    }

    return result;
  }

  /**
   * Submit batch of answers for a quiz
   */
  private async submitAnswerBatch(quizId: string, answers: QueuedAnswer[]): Promise<SubmissionResult> {
    const result: SubmissionResult = {
      success: true,
      submittedCount: 0,
      failedCount: 0,
      errors: [],
    };

    try {
      // Here you would call your API to submit answers
      // For now, this is a placeholder implementation
      const response = await this.submitAnswersToAPI(quizId, answers);

      if (response.success) {
        // Remove successfully submitted answers from queue
        for (const answer of answers) {
          await this.dequeueAnswer(answer.id);
          result.submittedCount++;
        }
      } else {
        // Handle failures
        result.failedCount = answers.length;
        result.errors = answers.map(answer => ({
          answerId: answer.id,
          error: 'Submission failed',
        }));

        // Update retry counts
        for (const answer of answers) {
          answer.attempts++;
          if (answer.attempts >= answer.maxAttempts) {
            // Max attempts reached, remove from queue
            await this.dequeueAnswer(answer.id);
            this.queueStats.failedAnswers++;
          }
        }
      }
    } catch (error) {
      console.error(`[QuizOfflineAnswerQueue] Error submitting batch for quiz ${quizId}:`, error);

      result.success = false;
      result.failedCount = answers.length;
      result.errors = answers.map(answer => ({
        answerId: answer.id,
        error: error instanceof Error ? error.message : 'Unknown error',
      }));

      // Update retry counts
      for (const answer of answers) {
        answer.attempts++;
        if (answer.attempts < answer.maxAttempts) {
          // Schedule retry
          const delayIndex = Math.min(answer.attempts - 1, QUEUE_CONFIG.RETRY_DELAYS.length - 1);
          const delay = QUEUE_CONFIG.RETRY_DELAYS[delayIndex];

          setTimeout(() => {
            this.processQueue();
          }, delay);
        } else {
          // Max attempts reached
          await this.dequeueAnswer(answer.id);
          this.queueStats.failedAnswers++;
        }
      }
    }

    return result;
  }

  /**
   * Submit answers to API (placeholder)
   */
  private async submitAnswersToAPI(quizId: string, answers: QueuedAnswer[]): Promise<any> {
    // This is a placeholder - implement your actual API call here
    // For example:
    // const response = await fetch(`/api/quizzes/${quizId}/answers`, {
    //   method: 'POST',
    //   headers: { 'Content-Type': 'application/json' },
    //   body: JSON.stringify({ answers }),
    // });
    // return response.json();

    console.log(`[QuizOfflineAnswerQueue] Submitting ${answers.length} answers for quiz ${quizId}`);
    return { success: true };
  }

  /**
   * Group answers by quiz
   */
  private groupAnswersByQuiz(answers: QueuedAnswer[]): Record<string, QueuedAnswer[]> {
    const grouped: Record<string, QueuedAnswer[]> = {};

    for (const answer of answers) {
      if (!grouped[answer.quizId]) {
        grouped[answer.quizId] = [];
      }
      grouped[answer.quizId].push(answer);
    }

    return grouped;
  }

  // ============================================================================
  // QUEUE UTILITIES
  // ============================================================================

  /**
   * Remove oldest low-priority answer
   */
  private removeOldestLowPriority(): void {
    let oldestId: string | null = null;
    let oldestTimestamp = Date.now();

    for (const [id, answer] of this.answerQueue.entries()) {
      if (answer.priority === 'low' && answer.timestamp < oldestTimestamp) {
        oldestId = id;
        oldestTimestamp = answer.timestamp;
      }
    }

    if (oldestId) {
      this.answerQueue.delete(oldestId);
      console.log(`[QuizOfflineAnswerQueue] Removed oldest low-priority answer: ${oldestId}`);
    }
  }

  /**
   * Clean up old answers
   */
  private async cleanupOldAnswers(): Promise<number> {
    const now = Date.now();
    const toDelete: string[] = [];

    for (const [id, answer] of this.answerQueue.entries()) {
      if (now - answer.timestamp > QUEUE_CONFIG.MAX_AGE_MS) {
        toDelete.push(id);
      }
    }

    for (const id of toDelete) {
      await this.dequeueAnswer(id);
    }

    if (toDelete.length > 0) {
      console.log(`[QuizOfflineAnswerQueue] Cleaned up ${toDelete.length} old answers`);
    }

    return toDelete.length;
  }

  /**
   * Update queue statistics
   */
  private updateQueueStats(): void {
    const answers = Array.from(this.answerQueue.values());

    this.queueStats.totalAnswers = answers.length;
    this.queueStats.pendingAnswers = answers.filter(a => a.attempts === 0).length;

    const answersByQuiz: Record<string, number> = {};
    let oldestTimestamp: number | null = null;
    let newestTimestamp: number | null = null;

    for (const answer of answers) {
      answersByQuiz[answer.quizId] = (answersByQuiz[answer.quizId] || 0) + 1;

      if (!oldestTimestamp || answer.timestamp < oldestTimestamp) {
        oldestTimestamp = answer.timestamp;
      }

      if (!newestTimestamp || answer.timestamp > newestTimestamp) {
        newestTimestamp = answer.timestamp;
      }
    }

    this.queueStats.answersByQuiz = answersByQuiz;
    this.queueStats.oldestAnswer = oldestTimestamp;
    this.queueStats.newestAnswer = newestTimestamp;
  }

  // ============================================================================
  // PERSISTENCE
  // ============================================================================

  private async saveQueue(): Promise<void> {
    try {
      const queueValues: QueuedAnswer[] = [];
      this.answerQueue.forEach(value => queueValues.push(value));
      await AsyncStorage.setItem(STORAGE_KEYS.ANSWER_QUEUE, JSON.stringify(queueValues));
    } catch (error) {
      console.error('[QuizOfflineAnswerQueue] Error saving queue:', error);
    }
  }

  private async saveSubmissionHistory(): Promise<void> {
    try {
      const historyObj: Record<string, SubmissionResult> = {};
      this.submissionHistory.forEach((value, key) => {
        historyObj[key] = value;
      });
      await AsyncStorage.setItem(STORAGE_KEYS.SUBMISSION_HISTORY, JSON.stringify(historyObj));
    } catch (error) {
      console.error('[QuizOfflineAnswerQueue] Error saving submission history:', error);
    }
  }

  private async saveStats(): Promise<void> {
    try {
      await AsyncStorage.setItem(STORAGE_KEYS.QUEUE_STATS, JSON.stringify(this.queueStats));
    } catch (error) {
      console.error('[QuizOfflineAnswerQueue] Error saving stats:', error);
    }
  }

  // ============================================================================
  // PUBLIC API
  // ============================================================================

  /**
   * Get queue statistics
   */
  public getStatistics(): QueueStatistics {
    return { ...this.queueStats };
  }

  /**
   * Enable or disable auto-sync
   */
  public setAutoSync(enabled: boolean): void {
    this.autoSyncEnabled = enabled;
    console.log(`[QuizOfflineAnswerQueue] Auto-sync ${enabled ? 'enabled' : 'disabled'}`);
  }

  /**
   * Check if queue is empty
   */
  public isEmpty(): boolean {
    return this.answerQueue.size === 0;
  }

  /**
   * Get queue size
   */
  public getQueueSize(): number {
    return this.answerQueue.size;
  }

  /**
   * Force process queue (manual sync)
   */
  public async forceSync(): Promise<SubmissionResult> {
    console.log('[QuizOfflineAnswerQueue] Force sync triggered');
    return this.processQueue();
  }

  /**
   * Delay helper
   */
  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

// ============================================================================
// SINGLETON EXPORT
// ============================================================================

export const quizOfflineAnswerQueue = QuizOfflineAnswerQueue.getInstance();

export default QuizOfflineAnswerQueue;
