/**
 * Quiz Analytics Storage Utility
 *
 * Handles persistence of quiz analytics data using AsyncStorage.
 * Provides functions to save, retrieve, and manage quiz performance analytics.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  QuizPerformanceAnalytics,
  QuizResultForAnalytics,
  TimeRange,
} from '@/types/analytics.types';
import { generateQuizAnalytics } from './analyticsCalculator';

// ============================================================================
// CONSTANTS
// ============================================================================

const STORAGE_KEY_PREFIX = 'quiz_analytics_';
const STORAGE_KEY_SUFFIX_FORMAT = 'YYYY-MM'; // For monthly storage

// ============================================================================
// STORAGE FUNCTIONS
// ============================================================================

/**
 * Save quiz analytics to AsyncStorage
 */
export async function saveQuizAnalytics(
  userId: string,
  analytics: QuizPerformanceAnalytics
): Promise<void> {
  try {
    const storageKey = getStorageKey(userId, analytics.generatedAt);
    await AsyncStorage.setItem(storageKey, JSON.stringify(analytics));
  } catch (error) {
    console.error('Failed to save quiz analytics:', error);
    throw error;
  }
}

/**
 * Get quiz analytics from AsyncStorage
 */
export async function getQuizAnalytics(
  userId: string,
  date?: string
): Promise<QuizPerformanceAnalytics | null> {
  try {
    const storageKey = date
      ? getStorageKey(userId, date)
      : `${STORAGE_KEY_PREFIX}${userId}_latest`;

    const data = await AsyncStorage.getItem(storageKey);

    if (!data) {
      return null;
    }

    return JSON.parse(data) as QuizPerformanceAnalytics;
  } catch (error) {
    console.error('Failed to get quiz analytics:', error);
    throw error;
  }
}

/**
 * Clear quiz analytics from AsyncStorage
 */
export async function clearQuizAnalytics(userId: string, date?: string): Promise<void> {
  try {
    const storageKey = date
      ? getStorageKey(userId, date)
      : `${STORAGE_KEY_PREFIX}${userId}_latest`;

    await AsyncStorage.removeItem(storageKey);
  } catch (error) {
    console.error('Failed to clear quiz analytics:', error);
    throw error;
  }
}

/**
 * Get all quiz analytics for a user
 */
export async function getAllQuizAnalytics(
  userId: string
): Promise<QuizPerformanceAnalytics[]> {
  try {
    const allKeys = await AsyncStorage.getAllKeys();
    const userKeys = allKeys.filter((key) => key.startsWith(`${STORAGE_KEY_PREFIX}${userId}_`));

    if (userKeys.length === 0) {
      return [];
    }

    const keyValuePairs = await AsyncStorage.multiGet(userKeys);
    const analyticsArray: QuizPerformanceAnalytics[] = [];

    for (const [, value] of keyValuePairs) {
      if (value) {
        try {
          const analytics = JSON.parse(value) as QuizPerformanceAnalytics;
          analyticsArray.push(analytics);
        } catch (parseError) {
          console.warn('Failed to parse analytics data:', parseError);
        }
      }
    }

    // Sort by generatedAt date (most recent first)
    return analyticsArray.sort(
      (a, b) =>
        new Date(b.generatedAt).getTime() - new Date(a.generatedAt).getTime()
    );
  } catch (error) {
    console.error('Failed to get all quiz analytics:', error);
    throw error;
  }
}

/**
 * Get quiz analytics within a specific time range
 */
export async function getQuizAnalyticsByTimeRange(
  userId: string,
  timeRange: TimeRange
): Promise<QuizPerformanceAnalytics[]> {
  try {
    const allAnalytics = await getAllQuizAnalytics(userId);

    const startDate = new Date(timeRange.start);
    const endDate = new Date(timeRange.end);

    return allAnalytics.filter((analytics) => {
      const analyticsDate = new Date(analytics.generatedAt);
      return analyticsDate >= startDate && analyticsDate <= endDate;
    });
  } catch (error) {
    console.error('Failed to get quiz analytics by time range:', error);
    throw error;
  }
}

/**
 * Update analytics with new quiz results
 * Combines existing analytics with new quiz data
 */
export async function updateQuizAnalytics(
  userId: string,
  quizResults: QuizResultForAnalytics[],
  timeRange?: TimeRange
): Promise<QuizPerformanceAnalytics> {
  try {
    // Get existing analytics
    const existingAnalytics = await getQuizAnalytics(userId);

    // Combine existing results with new results
    let allResults = quizResults;

    if (existingAnalytics) {
      // Extract existing quiz results from the analytics
      // Note: This is a simplified approach - in production, you'd want to store
      // the raw quiz results separately and regenerate analytics from them
      allResults = [...quizResults];
    }

    // Use provided timeRange or default to last 30 days
    const defaultTimeRange: TimeRange = timeRange || {
      start: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
      end: new Date().toISOString(),
      type: 'month',
    };

    // Generate new analytics
    const newAnalytics = generateQuizAnalytics(userId, allResults, defaultTimeRange);

    // Save to storage
    await saveQuizAnalytics(userId, newAnalytics);

    // Also save as latest
    await AsyncStorage.setItem(
      `${STORAGE_KEY_PREFIX}${userId}_latest`,
      JSON.stringify(newAnalytics)
    );

    return newAnalytics;
  } catch (error) {
    console.error('Failed to update quiz analytics:', error);
    throw error;
  }
}

/**
 * Delete old analytics data (cleanup function)
 * Removes analytics older than specified months
 */
export async function cleanupOldAnalytics(
  userId: string,
  monthsToKeep: number = 12
): Promise<void> {
  try {
    const allKeys = await AsyncStorage.getAllKeys();
    const userKeys = allKeys.filter((key) => key.startsWith(`${STORAGE_KEY_PREFIX}${userId}_`));

    const cutoffDate = new Date();
    cutoffDate.setMonth(cutoffDate.getMonth() - monthsToKeep);

    for (const key of userKeys) {
      // Extract date from key (format: quiz_analytics_userId_YYYY-MM)
      const match = key.match(/(\d{4}-\d{2})$/);
      if (match) {
        const keyDate = new Date(match[1]);
        if (keyDate < cutoffDate) {
          await AsyncStorage.removeItem(key);
        }
      }
    }
  } catch (error) {
    console.error('Failed to cleanup old analytics:', error);
    throw error;
  }
}

/**
 * Get analytics storage size (for debugging)
 */
export async function getAnalyticsStorageSize(userId: string): Promise<number> {
  try {
    const allKeys = await AsyncStorage.getAllKeys();
    const userKeys = allKeys.filter((key) => key.startsWith(`${STORAGE_KEY_PREFIX}${userId}_`));

    let totalSize = 0;

    for (const key of userKeys) {
      const data = await AsyncStorage.getItem(key);
      if (data) {
        totalSize += data.length;
      }
    }

    return totalSize;
  } catch (error) {
    console.error('Failed to get analytics storage size:', error);
    throw error;
  }
}

/**
 * Clear all analytics data for a user
 */
export async function clearAllAnalytics(userId: string): Promise<void> {
  try {
    const allKeys = await AsyncStorage.getAllKeys();
    const userKeys = allKeys.filter((key) => key.startsWith(`${STORAGE_KEY_PREFIX}${userId}_`));

    if (userKeys.length > 0) {
      await AsyncStorage.multiRemove(userKeys);
    }
  } catch (error) {
    console.error('Failed to clear all analytics:', error);
    throw error;
  }
}

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

/**
 * Generate storage key based on userId and date
 * Format: quiz_analytics_{userId}_{YYYY-MM}
 */
function getStorageKey(userId: string, date: string): string {
  const dateObj = new Date(date);
  const year = dateObj.getFullYear();
  const month = String(dateObj.getMonth() + 1).padStart(2, '0');

  return `${STORAGE_KEY_PREFIX}${userId}_${year}-${month}`;
}

/**
 * Extract userId from storage key
 */
export function extractUserIdFromKey(key: string): string | null {
  const match = key.match(new RegExp(`^${STORAGE_KEY_PREFIX}(.+?)_\\d{4}-\\d{2}$`));
  return match ? match[1] : null;
}

/**
 * Validate analytics data structure
 */
export function validateAnalyticsData(data: any): data is QuizPerformanceAnalytics {
  return (
    data &&
    typeof data.userId === 'string' &&
    typeof data.generatedAt === 'string' &&
    data.summary &&
    typeof data.summary.totalQuizzesTaken === 'number' &&
    data.accuracyTrends &&
    data.topicAnalysis &&
    Array.isArray(data.topicAnalysis) &&
    data.performanceCharts &&
    Array.isArray(data.recommendations)
  );
}

/**
 * Export analytics data for backup/sharing
 */
export async function exportAnalyticsData(userId: string): Promise<string> {
  try {
    const allAnalytics = await getAllQuizAnalytics(userId);

    return JSON.stringify({
      userId,
      exportDate: new Date().toISOString(),
      analytics: allAnalytics,
    });
  } catch (error) {
    console.error('Failed to export analytics data:', error);
    throw error;
  }
}

/**
 * Import analytics data from backup
 */
export async function importAnalyticsData(
  jsonData: string,
  overwrite: boolean = false
): Promise<void> {
  try {
    const data = JSON.parse(jsonData);

    if (!data.userId || !data.analytics) {
      throw new Error('Invalid analytics data format');
    }

    for (const analytics of data.analytics) {
      if (!validateAnalyticsData(analytics)) {
        console.warn('Skipping invalid analytics entry');
        continue;
      }

      const existingData = await getQuizAnalytics(data.userId, analytics.generatedAt);

      if (!existingData || overwrite) {
        await saveQuizAnalytics(data.userId, analytics);
      }
    }
  } catch (error) {
    console.error('Failed to import analytics data:', error);
    throw error;
  }
}
