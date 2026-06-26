/**
 * Quiz Auto-Save Manager
 *
 * Utility module for enhanced auto-save functionality in quiz screens.
 * Provides app state monitoring, background saving, and intelligent
 * save triggers for comprehensive progress persistence.
 */

import { AppState, AppStateStatus } from 'react-native';
import { QuizState } from '@/services/quizProgressStorage';

// ============================================================================
// TYPES
// ============================================================================

export interface AutoSaveConfig {
  enabled: boolean;
  intervalMs: number;
  saveOnBackground: boolean;
  saveOnMemoryWarning: boolean;
  minTimeBetweenSaves: number;
  throttleRapidChanges: boolean;
}

export interface AutoSaveManager {
  startAutoSave: (saveCallback: () => void) => void;
  stopAutoSave: () => void;
  triggerImmediateSave: () => void;
  isAutoSaving: boolean;
  getLastSaveTime: () => number;
  getSaveStatistics: () => SaveStatistics;
}

export interface SaveStatistics {
  totalSaves: number;
  autoSaves: number;
  manualSaves: number;
  backgroundSaves: number;
  failedSaves: number;
  averageSaveTime: number;
  lastSaveTime: number;
}

// ============================================================================
// CONFIGURATION
// ============================================================================

const DEFAULT_CONFIG: AutoSaveConfig = {
  enabled: true,
  intervalMs: 30000, // 30 seconds
  saveOnBackground: true,
  saveOnMemoryWarning: true,
  minTimeBetweenSaves: 5000, // 5 seconds
  throttleRapidChanges: true,
};

// ============================================================================
// CLASS IMPLEMENTATION
// ============================================================================

class QuizAutoSaveManagerClass implements AutoSaveManager {
  private config: AutoSaveConfig;
  private saveCallback: (() => void) | null = null;
  private autoSaveTimer: NodeJS.Timeout | null = null;
  private appStateSubscription: any;
  private currentAppState: AppStateStatus = 'active';
  private isSaving = false;
  private lastSaveTime = 0;
  private pendingSave = false;
  private rapidChangeBuffer: NodeJS.Timeout | null = null;

  // Statistics
  private statistics: SaveStatistics = {
    totalSaves: 0,
    autoSaves: 0,
    manualSaves: 0,
    backgroundSaves: 0,
    failedSaves: 0,
    averageSaveTime: 0,
    lastSaveTime: 0,
  };
  private saveTimes: number[] = [];

  constructor(config: Partial<AutoSaveConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  // ==========================================================================
  // PUBLIC METHODS
  // ==========================================================================

  /**
   * Start auto-save with the provided save callback
   */
  startAutoSave(saveCallback: () => void): void {
    if (!this.config.enabled) {
      console.log('[QuizAutoSave] Auto-save is disabled');
      return;
    }

    this.saveCallback = saveCallback;
    this.setupAppStateListener();
    this.startAutoSaveTimer();
  }

  /**
   * Stop auto-save and clean up resources
   */
  stopAutoSave(): void {
    if (this.autoSaveTimer) {
      clearInterval(this.autoSaveTimer);
      this.autoSaveTimer = null;
    }

    if (this.appStateSubscription) {
      this.appStateSubscription.remove();
      this.appStateSubscription = null;
    }

    if (this.rapidChangeBuffer) {
      clearTimeout(this.rapidChangeBuffer);
      this.rapidChangeBuffer = null;
    }

    this.saveCallback = null;
  }

  /**
   * Trigger an immediate save (used for critical actions)
   */
  async triggerImmediateSave(): Promise<void> {
    if (!this.saveCallback || this.isSaving) {
      return;
    }

    // Check minimum time between saves
    const timeSinceLastSave = Date.now() - this.lastSaveTime;
    if (timeSinceLastSave < this.config.minTimeBetweenSaves) {
      // Buffer the save if throttling is enabled
      if (this.config.throttleRapidChanges && !this.pendingSave) {
        this.pendingSave = true;
        this.rapidChangeBuffer = setTimeout(async () => {
          await this.performSave('manual');
          this.pendingSave = false;
        }, this.config.minTimeBetweenSaves - timeSinceLastSave);
      }
      return;
    }

    await this.performSave('manual');
  }

  /**
   * Check if auto-save is currently in progress
   */
  get isAutoSaving(): boolean {
    return this.isSaving;
  }

  /**
   * Get the timestamp of the last successful save
   */
  getLastSaveTime(): number {
    return this.lastSaveTime;
  }

  /**
   * Get save statistics
   */
  getSaveStatistics(): SaveStatistics {
    return { ...this.statistics };
  }

  // ==========================================================================
  // PRIVATE METHODS
  // ==========================================================================

  /**
   * Set up app state change listener
   */
  private setupAppStateListener(): void {
    this.appStateSubscription = AppState.addEventListener('change', this.handleAppStateChange);
  }

  /**
   * Start the automatic save timer
   */
  private startAutoSaveTimer(): void {
    if (this.autoSaveTimer) {
      clearInterval(this.autoSaveTimer);
    }

    this.autoSaveTimer = setInterval(() => {
      if (this.currentAppState === 'active') {
        this.performSave('auto');
      }
    }, this.config.intervalMs);
  }

  /**
   * Handle app state changes
   */
  private handleAppStateChange = async (nextAppState: AppStateStatus): Promise<void> => {
    const previousAppState = this.currentAppState;
    this.currentAppState = nextAppState;

    if (previousAppState === 'active' && nextAppState.match(/inactive|background/)) {
      // App is going to background - save immediately if configured
      if (this.config.saveOnBackground) {
        await this.performSave('background');
      }
    } else if (previousAppState.match(/inactive|background/) && nextAppState === 'active') {
      // App is coming back to foreground
      console.log('[QuizAutoSave] App returned to foreground');
    }
  };

  /**
   * Perform the actual save operation
   */
  private async performSave(saveType: 'auto' | 'manual' | 'background'): Promise<void> {
    if (!this.saveCallback || this.isSaving) {
      return;
    }

    this.isSaving = true;
    const startTime = Date.now();

    try {
      await this.saveCallback();

      // Update statistics
      const saveDuration = Date.now() - startTime;
      this.saveTimes = [...this.saveTimes.slice(-9), saveDuration]; // Keep last 10
      this.statistics.totalSaves++;
      this.statistics.lastSaveTime = Date.now();
      this.statistics.averageSaveTime = this.saveTimes.reduce((a, b) => a + b, 0) / this.saveTimes.length;
      this.lastSaveTime = Date.now();

      // Track save types
      switch (saveType) {
        case 'auto':
          this.statistics.autoSaves++;
          console.log('[QuizAutoSave] Auto-save completed');
          break;
        case 'manual':
          this.statistics.manualSaves++;
          console.log('[QuizAutoSave] Manual save completed');
          break;
        case 'background':
          this.statistics.backgroundSaves++;
          console.log('[QuizAutoSave] Background save completed');
          break;
      }
    } catch (error) {
      this.statistics.failedSaves++;
      console.error('[QuizAutoSave] Save failed:', error);
    } finally {
      this.isSaving = false;
    }
  }
}

// ============================================================================
// EXPORTS
// ============================================================================

/**
 * Create a new auto-save manager instance
 */
export function createQuizAutoSaveManager(config?: Partial<AutoSaveConfig>): AutoSaveManager {
  return new QuizAutoSaveManagerClass(config);
}

/**
 * Hook for easy integration with React components
 */
export function useQuizAutoSave(
  saveCallback: () => void,
  config?: Partial<AutoSaveConfig>
): AutoSaveManager {
  const manager = React.useRef<QuizAutoSaveManagerClass>();

  if (!manager.current) {
    manager.current = new QuizAutoSaveManagerClass(config);
  }

  React.useEffect(() => {
    manager.current!.startAutoSave(saveCallback);

    return () => {
      manager.current!.stopAutoSave();
    };
  }, [saveCallback]);

  return manager.current!;
}

// Import React for the hook
import React from 'react';

export default QuizAutoSaveManagerClass;