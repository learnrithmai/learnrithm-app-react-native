/**
 * Simple Theory Storage Service
 *
 * Stores raw theory content locally for AI quiz generation.
 * No processing, no optimization - just simple storage and retrieval.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';

// Storage keys
const THEORY_KEY_PREFIX = 'theory-';
const METADATA_KEY_PREFIX = 'theory-metadata-';

// Types
interface TheoryMetadata {
  courseId: string;
  topicIds: string[];
  storedAt: string;
}

interface StorageStats {
  totalCourses: number;
  totalTopics: number;
}

/**
 * Store theory content for a specific topic
 */
export async function storeTheory(courseId: string, topicId: string, theory: string): Promise<void> {
  try {
    const key = `${THEORY_KEY_PREFIX}${courseId}-${topicId}`;
    await AsyncStorage.setItem(key, theory);
    console.log('[TheoryStorage] Stored theory for topic:', topicId, '- length:', theory.length);
  } catch (error) {
    console.error('[TheoryStorage] Failed to store theory:', error);
    throw error;
  }
}

/**
 * Store multiple theories at once (batch operation)
 */
export async function storeTheories(courseId: string, topics: Array<{ id: string; theory: string }>): Promise<void> {
  try {
    const metadata: TheoryMetadata = {
      courseId,
      topicIds: [],
      storedAt: new Date().toISOString()
    };

    for (const topic of topics) {
      if (topic.theory && topic.theory.length > 0) {
        await storeTheory(courseId, topic.id, topic.theory);
        metadata.topicIds.push(topic.id);
      }
    }

    // Store metadata
    const metadataKey = `${METADATA_KEY_PREFIX}${courseId}`;
    await AsyncStorage.setItem(metadataKey, JSON.stringify(metadata));
    console.log('[TheoryStorage] Stored', metadata.topicIds.length, 'theories for course:', courseId);
  } catch (error) {
    console.error('[TheoryStorage] Failed to store theories:', error);
    throw error;
  }
}

/**
 * Get theory content for a specific topic
 */
export async function getTheory(courseId: string, topicId: string): Promise<string | null> {
  try {
    const key = `${THEORY_KEY_PREFIX}${courseId}-${topicId}`;
    const theory = await AsyncStorage.getItem(key);
    return theory;
  } catch (error) {
    console.error('[TheoryStorage] Failed to get theory:', error);
    return null;
  }
}

/**
 * Check if theory exists for a topic
 */
export async function hasTheory(courseId: string, topicId: string): Promise<boolean> {
  try {
    const key = `${THEORY_KEY_PREFIX}${courseId}-${topicId}`;
    const theory = await AsyncStorage.getItem(key);
    return theory !== null;
  } catch (error) {
    console.error('[TheoryStorage] Failed to check theory:', error);
    return false;
  }
}

/**
 * Get all theories for a course
 */
export async function getCourseTheories(courseId: string): Promise<Record<string, string>> {
  try {
    const metadataKey = `${METADATA_KEY_PREFIX}${courseId}`;
    const metadataStr = await AsyncStorage.getItem(metadataKey);

    if (!metadataStr) {
      return {};
    }

    const metadata: TheoryMetadata = JSON.parse(metadataStr);
    const theories: Record<string, string> = {};

    for (const topicId of metadata.topicIds) {
      const theory = await getTheory(courseId, topicId);
      if (theory) {
        theories[topicId] = theory;
      }
    }

    return theories;
  } catch (error) {
    console.error('[TheoryStorage] Failed to get course theories:', error);
    return {};
  }
}

/**
 * Clear all theories for a specific course
 */
export async function clearCourse(courseId: string): Promise<void> {
  try {
    // Get metadata to know which theories to delete
    const metadataKey = `${METADATA_KEY_PREFIX}${courseId}`;
    const metadataStr = await AsyncStorage.getItem(metadataKey);

    if (metadataStr) {
      const metadata: TheoryMetadata = JSON.parse(metadataStr);

      // Delete each theory
      for (const topicId of metadata.topicIds) {
        const key = `${THEORY_KEY_PREFIX}${courseId}-${topicId}`;
        await AsyncStorage.removeItem(key);
      }

      // Delete metadata
      await AsyncStorage.removeItem(metadataKey);
      console.log('[TheoryStorage] Cleared', metadata.topicIds.length, 'theories for course:', courseId);
    }
  } catch (error) {
    console.error('[TheoryStorage] Failed to clear course theories:', error);
  }
}

/**
 * Clear all stored theories (for cleanup)
 */
export async function clearAll(): Promise<void> {
  try {
    const allKeys = await AsyncStorage.getAllKeys();
    const theoryKeys = allKeys.filter(key =>
      key.startsWith(THEORY_KEY_PREFIX) || key.startsWith(METADATA_KEY_PREFIX)
    );

    for (const key of theoryKeys) {
      await AsyncStorage.removeItem(key);
    }

    console.log('[TheoryStorage] Cleared all theories:', theoryKeys.length);
  } catch (error) {
    console.error('[TheoryStorage] Failed to clear all theories:', error);
  }
}

/**
 * Get storage statistics
 */
export async function getStorageStats(): Promise<StorageStats> {
  try {
    const allKeys = await AsyncStorage.getAllKeys();
    const courseMetadataKeys = allKeys.filter(key => key.startsWith(METADATA_KEY_PREFIX));

    let totalTopics = 0;
    for (const metadataKey of courseMetadataKeys) {
      const metadataStr = await AsyncStorage.getItem(metadataKey);
      if (metadataStr) {
        const metadata: TheoryMetadata = JSON.parse(metadataStr);
        totalTopics += metadata.topicIds.length;
      }
    }

    return {
      totalCourses: courseMetadataKeys.length,
      totalTopics
    };
  } catch (error) {
    console.error('[TheoryStorage] Failed to get storage stats:', error);
    return { totalCourses: 0, totalTopics: 0 };
  }
}

// Export as a simple object for convenience
export const TheoryStorageService = {
  storeTheory,
  storeTheories,
  getTheory,
  hasTheory,
  getCourseTheories,
  clearCourse,
  clearAll,
  getStorageStats
};

export default TheoryStorageService;