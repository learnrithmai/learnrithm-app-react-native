/**
 * Streak Storage Service
 *
 * AsyncStorage-based service for persisting streak data, freeze inventory,
 * and related state.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  QuizStreakState,
  FreezeInventory,
  StreakConfig,
  StreakAnalytics,
  StreakSession,
  StreakHistoryEntry,
  INITIAL_STREAK_STATE,
  INITIAL_FREEZE_INVENTORY,
  DEFAULT_STREAK_CONFIG,
} from '@/types/quizStreak';

// ============================================================================
// STORAGE KEYS
// ============================================================================

const STORAGE_KEYS = {
  STREAK_STATE: 'quiz_streak_state',
  FREEZE_INVENTORY: 'quiz_freeze_inventory',
  STREAK_CONFIG: 'quiz_streak_config',
  STREAK_ANALYTICS: 'quiz_streak_analytics',
  STREAK_SESSIONS: 'quiz_streak_sessions',
  STREAK_HISTORY: 'quiz_streak_history',
  DAILY_STREAK_COUNT: 'quiz_daily_streak_count',
  LAST_ACTIVE_DATE: 'quiz_last_active_date',
} as const;

// ============================================================================
// STREAK STATE STORAGE
// ============================================================================

/**
 * Save streak state to AsyncStorage
 */
export async function saveStreakState(state: QuizStreakState): Promise<void> {
  try {
    await AsyncStorage.setItem(STORAGE_KEYS.STREAK_STATE, JSON.stringify(state));
  } catch (error) {
    console.error('[StreakStorage] Failed to save streak state:', error);
    throw error;
  }
}

/**
 * Load streak state from AsyncStorage
 */
export async function loadStreakState(): Promise<QuizStreakState> {
  try {
    const stored = await AsyncStorage.getItem(STORAGE_KEYS.STREAK_STATE);
    if (stored) {
      return JSON.parse(stored) as QuizStreakState;
    }
    return INITIAL_STREAK_STATE;
  } catch (error) {
    console.error('[StreakStorage] Failed to load streak state:', error);
    return INITIAL_STREAK_STATE;
  }
}

/**
 * Clear streak state from AsyncStorage
 */
export async function clearStreakState(): Promise<void> {
  try {
    await AsyncStorage.removeItem(STORAGE_KEYS.STREAK_STATE);
  } catch (error) {
    console.error('[StreakStorage] Failed to clear streak state:', error);
    throw error;
  }
}

// ============================================================================
// FREEZE INVENTORY STORAGE
// ============================================================================

/**
 * Save freeze inventory to AsyncStorage
 */
export async function saveFreezeInventory(inventory: FreezeInventory): Promise<void> {
  try {
    await AsyncStorage.setItem(STORAGE_KEYS.FREEZE_INVENTORY, JSON.stringify(inventory));
  } catch (error) {
    console.error('[StreakStorage] Failed to save freeze inventory:', error);
    throw error;
  }
}

/**
 * Load freeze inventory from AsyncStorage
 */
export async function loadFreezeInventory(): Promise<FreezeInventory> {
  try {
    const stored = await AsyncStorage.getItem(STORAGE_KEYS.FREEZE_INVENTORY);
    if (stored) {
      return JSON.parse(stored) as FreezeInventory;
    }
    return INITIAL_FREEZE_INVENTORY;
  } catch (error) {
    console.error('[StreakStorage] Failed to load freeze inventory:', error);
    return INITIAL_FREEZE_INVENTORY;
  }
}

/**
 * Clear freeze inventory from AsyncStorage
 */
export async function clearFreezeInventory(): Promise<void> {
  try {
    await AsyncStorage.removeItem(STORAGE_KEYS.FREEZE_INVENTORY);
  } catch (error) {
    console.error('[StreakStorage] Failed to clear freeze inventory:', error);
    throw error;
  }
}

// ============================================================================
// STREAK CONFIG STORAGE
// ============================================================================

/**
 * Save streak configuration to AsyncStorage
 */
export async function saveStreakConfig(config: StreakConfig): Promise<void> {
  try {
    await AsyncStorage.setItem(STORAGE_KEYS.STREAK_CONFIG, JSON.stringify(config));
  } catch (error) {
    console.error('[StreakStorage] Failed to save streak config:', error);
    throw error;
  }
}

/**
 * Load streak configuration from AsyncStorage
 */
export async function loadStreakConfig(): Promise<StreakConfig> {
  try {
    const stored = await AsyncStorage.getItem(STORAGE_KEYS.STREAK_CONFIG);
    if (stored) {
      return JSON.parse(stored) as StreakConfig;
    }
    return DEFAULT_STREAK_CONFIG;
  } catch (error) {
    console.error('[StreakStorage] Failed to load streak config:', error);
    return DEFAULT_STREAK_CONFIG;
  }
}

/**
 * Clear streak configuration from AsyncStorage
 */
export async function clearStreakConfig(): Promise<void> {
  try {
    await AsyncStorage.removeItem(STORAGE_KEYS.STREAK_CONFIG);
  } catch (error) {
    console.error('[StreakStorage] Failed to clear streak config:', error);
    throw error;
  }
}

// ============================================================================
// STREAK ANALYTICS STORAGE
// ============================================================================

/**
 * Save streak analytics to AsyncStorage
 */
export async function saveStreakAnalytics(analytics: StreakAnalytics): Promise<void> {
  try {
    await AsyncStorage.setItem(STORAGE_KEYS.STREAK_ANALYTICS, JSON.stringify(analytics));
  } catch (error) {
    console.error('[StreakStorage] Failed to save streak analytics:', error);
    throw error;
  }
}

/**
 * Load streak analytics from AsyncStorage
 */
export async function loadStreakAnalytics(): Promise<StreakAnalytics> {
  try {
    const stored = await AsyncStorage.getItem(STORAGE_KEYS.STREAK_ANALYTICS);
    if (stored) {
      return JSON.parse(stored) as StreakAnalytics;
    }
    return {
      totalStreaksStarted: 0,
      totalStreaksCompleted: 0,
      averageStreakLength: 0,
      longestStreak: 0,
      currentDayStreak: 0,
      currentWeekStreak: 0,
      currentMonthStreak: 0,
      totalBonusPointsEarned: 0,
      totalFreezesUsed: 0,
      mostCommonBreakPoint: 0,
      streakCompletionRate: 0,
    };
  } catch (error) {
    console.error('[StreakStorage] Failed to load streak analytics:', error);
    return {
      totalStreaksStarted: 0,
      totalStreaksCompleted: 0,
      averageStreakLength: 0,
      longestStreak: 0,
      currentDayStreak: 0,
      currentWeekStreak: 0,
      currentMonthStreak: 0,
      totalBonusPointsEarned: 0,
      totalFreezesUsed: 0,
      mostCommonBreakPoint: 0,
      streakCompletionRate: 0,
    };
  }
}

/**
 * Clear streak analytics from AsyncStorage
 */
export async function clearStreakAnalytics(): Promise<void> {
  try {
    await AsyncStorage.removeItem(STORAGE_KEYS.STREAK_ANALYTICS);
  } catch (error) {
    console.error('[StreakStorage] Failed to clear streak analytics:', error);
    throw error;
  }
}

// ============================================================================
// STREAK SESSIONS STORAGE
// ============================================================================

/**
 * Save streak sessions to AsyncStorage
 */
export async function saveStreakSessions(sessions: StreakSession[]): Promise<void> {
  try {
    await AsyncStorage.setItem(STORAGE_KEYS.STREAK_SESSIONS, JSON.stringify(sessions));
  } catch (error) {
    console.error('[StreakStorage] Failed to save streak sessions:', error);
    throw error;
  }
}

/**
 * Load streak sessions from AsyncStorage
 */
export async function loadStreakSessions(): Promise<StreakSession[]> {
  try {
    const stored = await AsyncStorage.getItem(STORAGE_KEYS.STREAK_SESSIONS);
    if (stored) {
      return JSON.parse(stored) as StreakSession[];
    }
    return [];
  } catch (error) {
    console.error('[StreakStorage] Failed to load streak sessions:', error);
    return [];
  }
}

/**
 * Add a new streak session
 */
export async function addStreakSession(session: StreakSession): Promise<void> {
  try {
    const sessions = await loadStreakSessions();
    sessions.push(session);
    await saveStreakSessions(sessions);
  } catch (error) {
    console.error('[StreakStorage] Failed to add streak session:', error);
    throw error;
  }
}

/**
 * Clear streak sessions from AsyncStorage
 */
export async function clearStreakSessions(): Promise<void> {
  try {
    await AsyncStorage.removeItem(STORAGE_KEYS.STREAK_SESSIONS);
  } catch (error) {
    console.error('[StreakStorage] Failed to clear streak sessions:', error);
    throw error;
  }
}

// ============================================================================
// STREAK HISTORY STORAGE
// ============================================================================

/**
 * Save streak history to AsyncStorage
 */
export async function saveStreakHistory(history: StreakHistoryEntry[]): Promise<void> {
  try {
    await AsyncStorage.setItem(STORAGE_KEYS.STREAK_HISTORY, JSON.stringify(history));
  } catch (error) {
    console.error('[StreakStorage] Failed to save streak history:', error);
    throw error;
  }
}

/**
 * Load streak history from AsyncStorage
 */
export async function loadStreakHistory(): Promise<StreakHistoryEntry[]> {
  try {
    const stored = await AsyncStorage.getItem(STORAGE_KEYS.STREAK_HISTORY);
    if (stored) {
      return JSON.parse(stored) as StreakHistoryEntry[];
    }
    return [];
  } catch (error) {
    console.error('[StreakStorage] Failed to load streak history:', error);
    return [];
  }
}

/**
 * Add a new streak history entry
 */
export async function addStreakHistoryEntry(entry: StreakHistoryEntry): Promise<void> {
  try {
    const history = await loadStreakHistory();
    history.push(entry);
    await saveStreakHistory(history);
  } catch (error) {
    console.error('[StreakStorage] Failed to add streak history entry:', error);
    throw error;
  }
}

/**
 * Clear streak history from AsyncStorage
 */
export async function clearStreakHistory(): Promise<void> {
  try {
    await AsyncStorage.removeItem(STORAGE_KEYS.STREAK_HISTORY);
  } catch (error) {
    console.error('[StreakStorage] Failed to clear streak history:', error);
    throw error;
  }
}

// ============================================================================
// DAILY STREAK STORAGE
// ============================================================================

/**
 * Save daily streak count
 */
export async function saveDailyStreakCount(count: number): Promise<void> {
  try {
    await AsyncStorage.setItem(STORAGE_KEYS.DAILY_STREAK_COUNT, JSON.stringify(count));
  } catch (error) {
    console.error('[StreakStorage] Failed to save daily streak count:', error);
    throw error;
  }
}

/**
 * Load daily streak count
 */
export async function loadDailyStreakCount(): Promise<number> {
  try {
    const stored = await AsyncStorage.getItem(STORAGE_KEYS.DAILY_STREAK_COUNT);
    if (stored) {
      return JSON.parse(stored) as number;
    }
    return 0;
  } catch (error) {
    console.error('[StreakStorage] Failed to load daily streak count:', error);
    return 0;
  }
}

/**
 * Clear daily streak count
 */
export async function clearDailyStreakCount(): Promise<void> {
  try {
    await AsyncStorage.removeItem(STORAGE_KEYS.DAILY_STREAK_COUNT);
  } catch (error) {
    console.error('[StreakStorage] Failed to clear daily streak count:', error);
    throw error;
  }
}

// ============================================================================
// LAST ACTIVE DATE STORAGE
// ============================================================================

/**
 * Save last active date
 */
export async function saveLastActiveDate(date: Date): Promise<void> {
  try {
    await AsyncStorage.setItem(STORAGE_KEYS.LAST_ACTIVE_DATE, date.toISOString());
  } catch (error) {
    console.error('[StreakStorage] Failed to save last active date:', error);
    throw error;
  }
}

/**
 * Load last active date
 */
export async function loadLastActiveDate(): Promise<Date | null> {
  try {
    const stored = await AsyncStorage.getItem(STORAGE_KEYS.LAST_ACTIVE_DATE);
    if (stored) {
      return new Date(stored);
    }
    return null;
  } catch (error) {
    console.error('[StreakStorage] Failed to load last active date:', error);
    return null;
  }
}

/**
 * Clear last active date
 */
export async function clearLastActiveDate(): Promise<void> {
  try {
    await AsyncStorage.removeItem(STORAGE_KEYS.LAST_ACTIVE_DATE);
  } catch (error) {
    console.error('[StreakStorage] Failed to clear last active date:', error);
    throw error;
  }
}

// ============================================================================
// BATCH OPERATIONS
// ============================================================================

/**
 * Load all streak-related data
 */
export async function loadAllStreakData() {
  try {
    const [state, inventory, config, analytics, sessions, history, dailyCount, lastActive] = await Promise.all([
      loadStreakState(),
      loadFreezeInventory(),
      loadStreakConfig(),
      loadStreakAnalytics(),
      loadStreakSessions(),
      loadStreakHistory(),
      loadDailyStreakCount(),
      loadLastActiveDate(),
    ]);

    return {
      state,
      inventory,
      config,
      analytics,
      sessions,
      history,
      dailyCount,
      lastActive,
    };
  } catch (error) {
    console.error('[StreakStorage] Failed to load all streak data:', error);
    throw error;
  }
}

/**
 * Clear all streak-related data
 */
export async function clearAllStreakData(): Promise<void> {
  try {
    await Promise.all([
      clearStreakState(),
      clearFreezeInventory(),
      clearStreakConfig(),
      clearStreakAnalytics(),
      clearStreakSessions(),
      clearStreakHistory(),
      clearDailyStreakCount(),
      clearLastActiveDate(),
    ]);
  } catch (error) {
    console.error('[StreakStorage] Failed to clear all streak data:', error);
    throw error;
  }
}

/**
 * Save all streak-related data
 */
export async function saveAllStreakData(data: {
  state?: QuizStreakState;
  inventory?: FreezeInventory;
  config?: StreakConfig;
  analytics?: StreakAnalytics;
  sessions?: StreakSession[];
  history?: StreakHistoryEntry[];
  dailyCount?: number;
  lastActive?: Date;
}): Promise<void> {
  try {
    const promises = [];

    if (data.state) promises.push(saveStreakState(data.state));
    if (data.inventory) promises.push(saveFreezeInventory(data.inventory));
    if (data.config) promises.push(saveStreakConfig(data.config));
    if (data.analytics) promises.push(saveStreakAnalytics(data.analytics));
    if (data.sessions) promises.push(saveStreakSessions(data.sessions));
    if (data.history) promises.push(saveStreakHistory(data.history));
    if (data.dailyCount !== undefined) promises.push(saveDailyStreakCount(data.dailyCount));
    if (data.lastActive) promises.push(saveLastActiveDate(data.lastActive));

    await Promise.all(promises);
  } catch (error) {
    console.error('[StreakStorage] Failed to save all streak data:', error);
    throw error;
  }
}

// ============================================================================
// UTILITY EXPORTS
// ============================================================================

export const streakStorage = {
  // State
  saveStreakState,
  loadStreakState,
  clearStreakState,

  // Inventory
  saveFreezeInventory,
  loadFreezeInventory,
  clearFreezeInventory,

  // Config
  saveStreakConfig,
  loadStreakConfig,
  clearStreakConfig,

  // Analytics
  saveStreakAnalytics,
  loadStreakAnalytics,
  clearStreakAnalytics,

  // Sessions
  saveStreakSessions,
  loadStreakSessions,
  addStreakSession,
  clearStreakSessions,

  // History
  saveStreakHistory,
  loadStreakHistory,
  addStreakHistoryEntry,
  clearStreakHistory,

  // Daily
  saveDailyStreakCount,
  loadDailyStreakCount,
  clearDailyStreakCount,

  // Last Active
  saveLastActiveDate,
  loadLastActiveDate,
  clearLastActiveDate,

  // Batch
  loadAllStreakData,
  clearAllStreakData,
  saveAllStreakData,
};
