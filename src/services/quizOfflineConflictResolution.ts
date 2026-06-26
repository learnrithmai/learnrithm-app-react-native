/**
 * QuizOfflineConflictResolution
 *
 * System for resolving conflicts between offline and online quiz data:
 * - Detect conflicts between offline and online data
 * - Implement resolution strategies (local-wins, remote-wins, latest-wins)
 * - Create manual conflict resolution UI
 * - Handle partial data conflicts
 * - Log conflict resolution for debugging
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Sentry from '@sentry/react-native';
import { quizOfflineStorage, type QuizOfflineData, type ConflictResolution } from './quizOfflineStorage';

// ============================================================================
// TYPES AND INTERFACES
// ============================================================================

export interface Conflict {
  id: string;
  type: 'answer' | 'progress' | 'quiz_data' | 'metadata';
  quizId: string;
  questionId?: string;
  localData: any;
  remoteData: any;
  timestamp: number;
  severity: 'low' | 'medium' | 'high';
  resolved: boolean;
  resolution?: ConflictResolution;
  resolutionTimestamp?: number;
  autoResolved: boolean;
  metadata?: {
    localModified: number;
    remoteModified: number;
    conflictReason: string;
    userContext?: string;
  };
}

export interface ConflictDetectionResult {
  hasConflicts: boolean;
  conflicts: Conflict[];
  summary: {
    total: number;
    byType: Record<string, number>;
    bySeverity: Record<string, number>;
    resolved: number;
    pending: number;
  };
}

export interface ResolutionStrategy {
  type: ConflictResolution;
  description: string;
  applicableTypes: string[];
  autoApply: boolean;
  priority: number;
}

export interface ResolutionLog {
  conflictId: string;
  timestamp: number;
  strategy: ConflictResolution;
  resolvedBy: 'auto' | 'manual' | 'system';
  duration: number;
  success: boolean;
  error?: string;
  metadata?: any;
}

// ============================================================================
// CONFLICT RESOLUTION CONFIGURATION
// ============================================================================

const CONFLICT_CONFIG = {
  MAX_LOG_ENTRIES: 1000,
  LOG_RETENTION_DAYS: 30,
  AUTO_RESOLUTION_TIMEOUT: 5000,
  MANUAL_RESOLUTION_TIMEOUT: 300000, // 5 minutes
  CONFLICT_HISTORY_LIMIT: 100,
};

const STORAGE_KEYS = {
  CONFLICTS: 'quiz_conflicts',
  RESOLUTION_LOGS: 'quiz_resolution_logs',
  STRATEGIES: 'quiz_resolution_strategies',
  CONFLICT_HISTORY: 'quiz_conflict_history',
};

// ============================================================================
// DEFAULT RESOLUTION STRATEGIES
// ============================================================================

const DEFAULT_STRATEGIES: ResolutionStrategy[] = [
  {
    type: 'local',
    description: 'Keep local data (offline changes take priority)',
    applicableTypes: ['answer', 'progress', 'quiz_data', 'metadata'],
    autoApply: true,
    priority: 1,
  },
  {
    type: 'remote',
    description: 'Keep remote data (server changes take priority)',
    applicableTypes: ['answer', 'progress', 'quiz_data', 'metadata'],
    autoApply: true,
    priority: 2,
  },
  {
    type: 'latest',
    description: 'Keep the most recently modified data',
    applicableTypes: ['answer', 'progress', 'quiz_data', 'metadata'],
    autoApply: true,
    priority: 3,
  },
  {
    type: 'manual',
    description: 'Merge both datasets, requiring manual review',
    applicableTypes: ['answer', 'progress', 'quiz_data', 'metadata'],
    autoApply: false,
    priority: 4,
  },
];

// ============================================================================
// QUIZ OFFLINE CONFLICT RESOLUTION CLASS
// ============================================================================

export class QuizOfflineConflictResolution {
  private static instance: QuizOfflineConflictResolution;
  private conflicts: Map<string, Conflict> = new Map();
  private resolutionLogs: ResolutionLog[] = [];
  private strategies: Map<string, ResolutionStrategy> = new Map();
  private conflictHistory: Conflict[] = [];

  private constructor() {
    // Initialize with default strategies
    DEFAULT_STRATEGIES.forEach(strategy => {
      this.strategies.set(strategy.type, strategy);
    });

    this.initialize();
  }

  // ============================================================================
  // SINGLETON ACCESS
  // ============================================================================

  public static getInstance(): QuizOfflineConflictResolution {
    if (!QuizOfflineConflictResolution.instance) {
      QuizOfflineConflictResolution.instance = new QuizOfflineConflictResolution();
    }
    return QuizOfflineConflictResolution.instance;
  }

  // ============================================================================
  // INITIALIZATION
  // ============================================================================

  private async initialize(): Promise<void> {
    try {
      // Load conflicts
      await this.loadConflicts();

      // Load resolution logs
      await this.loadResolutionLogs();

      // Load custom strategies
      await this.loadStrategies();

      // Load conflict history
      await this.loadConflictHistory();

      console.log('[QuizOfflineConflictResolution] Initialized successfully');
    } catch (error) {
      console.error('[QuizOfflineConflictResolution] Initialization error:', error);
      Sentry.captureException(error, {
        tags: {
          service: 'quiz_conflict_resolution',
          operation: 'initialize',
        },
      });
    }
  }

  private async loadConflicts(): Promise<void> {
    try {
      const data = await AsyncStorage.getItem(STORAGE_KEYS.CONFLICTS);
      if (data) {
        const conflicts = JSON.parse(data) as Conflict[];
        this.conflicts = new Map();
        conflicts.forEach(c => this.conflicts.set(c.id, c));
        console.log(`[QuizOfflineConflictResolution] Loaded ${conflicts.length} conflicts`);
      }
    } catch (error) {
      console.error('[QuizOfflineConflictResolution] Error loading conflicts:', error);
    }
  }

  private async loadResolutionLogs(): Promise<void> {
    try {
      const data = await AsyncStorage.getItem(STORAGE_KEYS.RESOLUTION_LOGS);
      if (data) {
        this.resolutionLogs = JSON.parse(data);
        // Keep only recent logs
        this.resolutionLogs = this.resolutionLogs
          .sort((a, b) => b.timestamp - a.timestamp)
          .slice(0, CONFLICT_CONFIG.MAX_LOG_ENTRIES);
      }
    } catch (error) {
      console.error('[QuizOfflineConflictResolution] Error loading resolution logs:', error);
    }
  }

  private async loadStrategies(): Promise<void> {
    try {
      const data = await AsyncStorage.getItem(STORAGE_KEYS.STRATEGIES);
      if (data) {
        const strategies = JSON.parse(data) as ResolutionStrategy[];
        strategies.forEach(strategy => {
          this.strategies.set(strategy.type, strategy);
        });
      }
    } catch (error) {
      console.error('[QuizOfflineConflictResolution] Error loading strategies:', error);
    }
  }

  private async loadConflictHistory(): Promise<void> {
    try {
      const data = await AsyncStorage.getItem(STORAGE_KEYS.CONFLICT_HISTORY);
      if (data) {
        this.conflictHistory = JSON.parse(data);
        // Keep only recent history
        this.conflictHistory = this.conflictHistory
          .sort((a, b) => b.timestamp - a.timestamp)
          .slice(0, CONFLICT_CONFIG.CONFLICT_HISTORY_LIMIT);
      }
    } catch (error) {
      console.error('[QuizOfflineConflictResolution] Error loading conflict history:', error);
    }
  }

  // ============================================================================
  // CONFLICT DETECTION
  // ============================================================================

  /**
   * Detect conflicts between local and remote data
   */
  public async detectConflicts(
    localData: QuizOfflineData[],
    remoteData: QuizOfflineData[]
  ): Promise<ConflictDetectionResult> {
    const conflicts: Conflict[] = [];

    try {
      // Create maps for easier lookup
      const localMap = new Map();
      localData.forEach(item => localMap.set(item.quizId, item));
      const remoteMap = new Map();
      remoteData.forEach(item => remoteMap.set(item.quizId, item));

      // Check for conflicts in quiz data
      localMap.forEach(async (localItem, quizId) => {
        const remoteItem = remoteMap.get(quizId);

        if (remoteItem) {
          // Both exist, check for conflicts
          const quizConflicts = await this.detectQuizDataConflicts(localItem, remoteItem);
          conflicts.push(...quizConflicts);
        }
      });

      // Store conflicts
      conflicts.forEach(conflict => {
        this.conflicts.set(conflict.id, conflict);
      });

      await this.saveConflicts();

      // Calculate summary
      const summary = this.calculateConflictSummary(conflicts);

      const result: ConflictDetectionResult = {
        hasConflicts: conflicts.length > 0,
        conflicts,
        summary,
      };

      console.log(`[QuizOfflineConflictResolution] Detected ${conflicts.length} conflicts`);
      return result;

    } catch (error) {
      console.error('[QuizOfflineConflictResolution] Error detecting conflicts:', error);
      Sentry.captureException(error, {
        tags: {
          service: 'quiz_conflict_resolution',
          operation: 'detect_conflicts',
        },
      });

      return {
        hasConflicts: false,
        conflicts: [],
        summary: {
          total: 0,
          byType: {},
          bySeverity: {},
          resolved: 0,
          pending: 0,
        },
      };
    }
  }

  /**
   * Detect conflicts in quiz data
   */
  private async detectQuizDataConflicts(
    localItem: QuizOfflineData,
    remoteItem: QuizOfflineData
  ): Promise<Conflict[]> {
    const conflicts: Conflict[] = [];

    // Check for answer conflicts
    const answerConflicts = this.detectAnswerConflicts(localItem, remoteItem);
    conflicts.push(...answerConflicts);

    // Check for progress conflicts
    const progressConflicts = this.detectProgressConflicts(localItem, remoteItem);
    conflicts.push(...progressConflicts);

    // Check for metadata conflicts
    const metadataConflicts = this.detectMetadataConflicts(localItem, remoteItem);
    conflicts.push(...metadataConflicts);

    return conflicts;
  }

  /**
   * Detect answer conflicts
   */
  private detectAnswerConflicts(
    localItem: QuizOfflineData,
    remoteItem: QuizOfflineData
  ): Conflict[] {
    const conflicts: Conflict[] = [];

    const localAnswers = localItem.userAnswers || {};
    const remoteAnswers = remoteItem.userAnswers || {};

    // Get all question IDs
    const allQuestionIds = new Set<string>();
    Object.keys(localAnswers).forEach(key => allQuestionIds.add(key));
    Object.keys(remoteAnswers).forEach(key => allQuestionIds.add(key));

    // Check for conflicting answers
    allQuestionIds.forEach(questionId => {
      const localAnswer = localAnswers[questionId];
      const remoteAnswer = remoteAnswers[questionId];

      if (localAnswer && remoteAnswer && localAnswer !== remoteAnswer) {
        // Conflict detected
        conflicts.push({
          id: `conflict_${localItem.quizId}_${questionId}_answer`,
          type: 'answer',
          quizId: localItem.quizId,
          questionId,
          localData: { answer: localAnswer },
          remoteData: { answer: remoteAnswer },
          timestamp: Date.now(),
          severity: 'high',
          resolved: false,
          autoResolved: false,
          metadata: {
            localModified: localItem.timestamp,
            remoteModified: remoteItem.timestamp,
            conflictReason: 'Different answers for same question',
          },
        });
      }
    });

    return conflicts;
  }

  /**
   * Detect progress conflicts
   */
  private detectProgressConflicts(
    localItem: QuizOfflineData,
    remoteItem: QuizOfflineData
  ): Conflict[] {
    const conflicts: Conflict[] = [];

    // Check for conflicting completion status
    const localCompleted = localItem.metadata?.completedAt ? true : false;
    const remoteCompleted = remoteItem.metadata?.completedAt ? true : false;

    if (localCompleted !== remoteCompleted) {
      conflicts.push({
        id: `conflict_${localItem.quizId}_progress_completion`,
        type: 'progress',
        quizId: localItem.quizId,
        localData: { completed: localCompleted, completedAt: localItem.metadata?.completedAt },
        remoteData: { completed: remoteCompleted, completedAt: remoteItem.metadata?.completedAt },
        timestamp: Date.now(),
        severity: 'medium',
        resolved: false,
        autoResolved: false,
        metadata: {
          localModified: localItem.timestamp,
          remoteModified: remoteItem.timestamp,
          conflictReason: 'Different completion status',
        },
      });
    }

    // Check for conflicting scores
    if (localItem.metadata?.score !== remoteItem.metadata?.score) {
      conflicts.push({
        id: `conflict_${localItem.quizId}_progress_score`,
        type: 'progress',
        quizId: localItem.quizId,
        localData: { score: localItem.metadata?.score },
        remoteData: { score: remoteItem.metadata?.score },
        timestamp: Date.now(),
        severity: 'low',
        resolved: false,
        autoResolved: false,
        metadata: {
          localModified: localItem.timestamp,
          remoteModified: remoteItem.timestamp,
          conflictReason: 'Different scores',
        },
      });
    }

    return conflicts;
  }

  /**
   * Detect metadata conflicts
   */
  private detectMetadataConflicts(
    localItem: QuizOfflineData,
    remoteItem: QuizOfflineData
  ): Conflict[] {
    const conflicts: Conflict[] = [];

    // Check for conflicting titles
    if (localItem.metadata?.title !== remoteItem.metadata?.title) {
      conflicts.push({
        id: `conflict_${localItem.quizId}_metadata_title`,
        type: 'metadata',
        quizId: localItem.quizId,
        localData: { title: localItem.metadata?.title },
        remoteData: { title: remoteItem.metadata?.title },
        timestamp: Date.now(),
        severity: 'low',
        resolved: false,
        autoResolved: false,
        metadata: {
          localModified: localItem.timestamp,
          remoteModified: remoteItem.timestamp,
          conflictReason: 'Different titles',
        },
      });
    }

    // Check for conflicting difficulties
    if (localItem.metadata?.difficulty !== remoteItem.metadata?.difficulty) {
      conflicts.push({
        id: `conflict_${localItem.quizId}_metadata_difficulty`,
        type: 'metadata',
        quizId: localItem.quizId,
        localData: { difficulty: localItem.metadata?.difficulty },
        remoteData: { difficulty: remoteItem.metadata?.difficulty },
        timestamp: Date.now(),
        severity: 'low',
        resolved: false,
        autoResolved: false,
        metadata: {
          localModified: localItem.timestamp,
          remoteModified: remoteItem.timestamp,
          conflictReason: 'Different difficulties',
        },
      });
    }

    return conflicts;
  }

  // ============================================================================
  // CONFLICT RESOLUTION
  // ============================================================================

  /**
   * Resolve a specific conflict
   */
  public async resolveConflict(
    conflictId: string,
    strategy: ConflictResolution,
    autoResolved: boolean = false
  ): Promise<boolean> {
    try {
      const conflict = this.conflicts.get(conflictId);
      if (!conflict) {
        console.warn(`[QuizOfflineConflictResolution] Conflict ${conflictId} not found`);
        return false;
      }

      const startTime = Date.now();

      // Apply resolution strategy
      const resolvedData = await this.applyResolutionStrategy(conflict, strategy);

      // Update local storage
      if (resolvedData) {
        await quizOfflineStorage.saveQuizData(resolvedData);
      }

      // Mark conflict as resolved
      conflict.resolved = true;
      conflict.resolution = strategy;
      conflict.resolutionTimestamp = Date.now();
      conflict.autoResolved = autoResolved;

      this.conflicts.set(conflictId, conflict);
      await this.saveConflicts();

      // Add to history
      this.conflictHistory.push({ ...conflict });
      await this.saveConflictHistory();

      // Log resolution
      const log: ResolutionLog = {
        conflictId,
        timestamp: Date.now(),
        strategy,
        resolvedBy: autoResolved ? 'auto' : 'manual',
        duration: Date.now() - startTime,
        success: true,
      };

      this.resolutionLogs.push(log);
      await this.saveResolutionLogs();

      console.log(`[QuizOfflineConflictResolution] Resolved conflict ${conflictId} with strategy: ${strategy}`);
      return true;

    } catch (error) {
      console.error(`[QuizOfflineConflictResolution] Error resolving conflict ${conflictId}:`, error);

      // Log failed resolution
      const log: ResolutionLog = {
        conflictId,
        timestamp: Date.now(),
        strategy,
        resolvedBy: autoResolved ? 'auto' : 'manual',
        duration: 0,
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      };

      this.resolutionLogs.push(log);
      await this.saveResolutionLogs();

      Sentry.captureException(error, {
        tags: {
          service: 'quiz_conflict_resolution',
          operation: 'resolve_conflict',
          conflictId,
        },
      });

      return false;
    }
  }

  /**
   * Apply resolution strategy
   */
  private async applyResolutionStrategy(
    conflict: Conflict,
    strategy: ConflictResolution
  ): Promise<QuizOfflineData | null> {
    // This would integrate with the quizOfflineStorage service
    // For now, return a placeholder
    return await quizOfflineStorage.resolveConflict(
      conflict.localData,
      conflict.remoteData,
      strategy
    );
  }

  /**
   * Auto-resolve conflicts
   */
  public async autoResolveConflicts(maxConflicts: number = 10): Promise<number> {
    let resolvedCount = 0;

    const pendingConflicts = Array.from(this.conflicts.values())
      .filter(c => !c.resolved)
      .sort((a, b) => {
        // Prioritize by severity
        const severityOrder = { high: 0, medium: 1, low: 2 };
        return severityOrder[a.severity] - severityOrder[b.severity];
      });

    for (const conflict of pendingConflicts.slice(0, maxConflicts)) {
      // Get strategy for this conflict type
      const strategy = this.getDefaultStrategy(conflict.type);

      if (strategy && strategy.autoApply) {
        const success = await this.resolveConflict(conflict.id, strategy.type, true);
        if (success) {
          resolvedCount++;
        }
      }
    }

    console.log(`[QuizOfflineConflictResolution] Auto-resolved ${resolvedCount} conflicts`);
    return resolvedCount;
  }

  /**
   * Get default resolution strategy for a conflict type
   */
  private getDefaultStrategy(conflictType: string): ResolutionStrategy | undefined {
    // Default to 'latest' strategy for most conflicts
    return this.strategies.get('latest');
  }

  // ============================================================================
  // CONFLICT MANAGEMENT
  // ============================================================================

  /**
   * Get all conflicts
   */
  public getConflicts(): Conflict[] {
    return Array.from(this.conflicts.values());
  }

  /**
   * Get pending conflicts
   */
  public getPendingConflicts(): Conflict[] {
    return Array.from(this.conflicts.values()).filter(c => !c.resolved);
  }

  /**
   * Get conflict by ID
   */
  public getConflict(conflictId: string): Conflict | undefined {
    return this.conflicts.get(conflictId);
  }

  /**
   * Clear resolved conflicts
   */
  public async clearResolvedConflicts(): Promise<number> {
    let clearedCount = 0;

    for (const [id, conflict] of this.conflicts.entries()) {
      if (conflict.resolved) {
        this.conflicts.delete(id);
        clearedCount++;
      }
    }

    await this.saveConflicts();

    console.log(`[QuizOfflineConflictResolution] Cleared ${clearedCount} resolved conflicts`);
    return clearedCount;
  }

  /**
   * Clear all conflicts
   */
  public async clearAllConflicts(): Promise<void> {
    this.conflicts.clear();
    await this.saveConflicts();
    console.log('[QuizOfflineConflictResolution] Cleared all conflicts');
  }

  // ============================================================================
  // STRATEGY MANAGEMENT
  // ============================================================================

  /**
   * Add custom resolution strategy
   */
  public async addStrategy(strategy: ResolutionStrategy): Promise<void> {
    this.strategies.set(strategy.type, strategy);
    await this.saveStrategies();
    console.log(`[QuizOfflineConflictResolution] Added strategy: ${strategy.type}`);
  }

  /**
   * Get all strategies
   */
  public getStrategies(): ResolutionStrategy[] {
    return Array.from(this.strategies.values());
  }

  /**
   * Get strategy by type
   */
  public getStrategy(type: ConflictResolution): ResolutionStrategy | undefined {
    return this.strategies.get(type);
  }

  // ============================================================================
  // LOGGING AND HISTORY
  // ============================================================================

  /**
   * Get resolution logs
   */
  public getResolutionLogs(): ResolutionLog[] {
    return [...this.resolutionLogs];
  }

  /**
   * Get conflict history
   */
  public getConflictHistory(): Conflict[] {
    return [...this.conflictHistory];
  }

  /**
   * Calculate conflict summary
   */
  private calculateConflictSummary(conflicts: Conflict[]): {
    total: number;
    byType: Record<string, number>;
    bySeverity: Record<string, number>;
    resolved: number;
    pending: number;
  } {
    const summary = {
      total: conflicts.length,
      byType: {} as Record<string, number>,
      bySeverity: {} as Record<string, number>,
      resolved: 0,
      pending: 0,
    };

    for (const conflict of conflicts) {
      // Count by type
      summary.byType[conflict.type] = (summary.byType[conflict.type] || 0) + 1;

      // Count by severity
      summary.bySeverity[conflict.severity] = (summary.bySeverity[conflict.severity] || 0) + 1;

      // Count resolved vs pending
      if (conflict.resolved) {
        summary.resolved++;
      } else {
        summary.pending++;
      }
    }

    return summary;
  }

  // ============================================================================
  // PERSISTENCE
  // ============================================================================

  private async saveConflicts(): Promise<void> {
    try {
      const conflictValues: Conflict[] = [];
      this.conflicts.forEach(value => conflictValues.push(value));
      await AsyncStorage.setItem(STORAGE_KEYS.CONFLICTS, JSON.stringify(conflictValues));
    } catch (error) {
      console.error('[QuizOfflineConflictResolution] Error saving conflicts:', error);
    }
  }

  private async saveResolutionLogs(): Promise<void> {
    try {
      // Keep only recent logs
      this.resolutionLogs = this.resolutionLogs
        .sort((a, b) => b.timestamp - a.timestamp)
        .slice(0, CONFLICT_CONFIG.MAX_LOG_ENTRIES);

      await AsyncStorage.setItem(STORAGE_KEYS.RESOLUTION_LOGS, JSON.stringify(this.resolutionLogs));
    } catch (error) {
      console.error('[QuizOfflineConflictResolution] Error saving resolution logs:', error);
    }
  }

  private async saveStrategies(): Promise<void> {
    try {
      const strategies = Array.from(this.strategies.values());
      await AsyncStorage.setItem(STORAGE_KEYS.STRATEGIES, JSON.stringify(strategies));
    } catch (error) {
      console.error('[QuizOfflineConflictResolution] Error saving strategies:', error);
    }
  }

  private async saveConflictHistory(): Promise<void> {
    try {
      // Keep only recent history
      this.conflictHistory = this.conflictHistory
        .sort((a, b) => b.timestamp - a.timestamp)
        .slice(0, CONFLICT_CONFIG.CONFLICT_HISTORY_LIMIT);

      await AsyncStorage.setItem(STORAGE_KEYS.CONFLICT_HISTORY, JSON.stringify(this.conflictHistory));
    } catch (error) {
      console.error('[QuizOfflineConflictResolution] Error saving conflict history:', error);
    }
  }

  // ============================================================================
  // UTILITY METHODS
  // ============================================================================

  /**
   * Get conflict statistics
   */
  public getStatistics(): {
    totalConflicts: number;
    pendingConflicts: number;
    resolvedConflicts: number;
    autoResolvedConflicts: number;
    manuallyResolvedConflicts: number;
    resolutionSuccessRate: number;
  } {
    const conflicts = Array.from(this.conflicts.values());

    const autoResolved = conflicts.filter(c => c.resolved && c.autoResolved).length;
    const manuallyResolved = conflicts.filter(c => c.resolved && !c.autoResolved).length;

    const totalResolutions = this.resolutionLogs.length;
    const successfulResolutions = this.resolutionLogs.filter(l => l.success).length;
    const successRate = totalResolutions > 0 ? (successfulResolutions / totalResolutions) * 100 : 0;

    return {
      totalConflicts: conflicts.length,
      pendingConflicts: conflicts.filter(c => !c.resolved).length,
      resolvedConflicts: conflicts.filter(c => c.resolved).length,
      autoResolvedConflicts: autoResolved,
      manuallyResolvedConflicts: manuallyResolved,
      resolutionSuccessRate: successRate,
    };
  }

  /**
   * Cleanup old data
   */
  public async cleanupOldData(): Promise<void> {
    try {
      // Clear old logs
      const cutoffTime = Date.now() - (CONFLICT_CONFIG.LOG_RETENTION_DAYS * 24 * 60 * 60 * 1000);

      this.resolutionLogs = this.resolutionLogs.filter(log => log.timestamp > cutoffTime);
      await this.saveResolutionLogs();

      // Clear resolved conflicts
      await this.clearResolvedConflicts();

      console.log('[QuizOfflineConflictResolution] Cleaned up old data');
    } catch (error) {
      console.error('[QuizOfflineConflictResolution] Error cleaning up old data:', error);
    }
  }
}

// ============================================================================
// SINGLETON EXPORT
// ============================================================================

export const quizOfflineConflictResolution = QuizOfflineConflictResolution.getInstance();

export default QuizOfflineConflictResolution;
