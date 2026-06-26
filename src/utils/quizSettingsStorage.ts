/**
 * Quiz Settings Storage
 *
 * Manages AsyncStorage persistence for quiz shuffle preferences:
 * - Save/load shuffle settings
 * - Type-safe defaults
 * - Error handling
 * - Integration with quiz flow
 */

import AsyncStorage from '@react-native-async-storage/async-storage';

const STORAGE_KEY = 'quiz_shuffle_settings';

export interface QuizShuffleSettings {
  shuffleQuestions: boolean;
  shuffleOptions: boolean;
  shuffleMode?: 'basic' | 'advanced';
  groupByDifficulty?: boolean;
  groupByTopic?: boolean;
  maintainSpread?: boolean;
  ensureDistribution?: boolean;
}

const DEFAULT_SETTINGS: QuizShuffleSettings = {
  shuffleQuestions: true,
  shuffleOptions: true,
  shuffleMode: 'basic',
  groupByDifficulty: false,
  groupByTopic: false,
  maintainSpread: false,
  ensureDistribution: false,
};

/**
 * Validates and ensures proper structure of settings
 */
function validateSettings(settings: any): QuizShuffleSettings {
  if (!settings || typeof settings !== 'object') {
    return DEFAULT_SETTINGS;
  }

  return {
    shuffleQuestions:
      typeof settings.shuffleQuestions === 'boolean' ? settings.shuffleQuestions : true,
    shuffleOptions:
      typeof settings.shuffleOptions === 'boolean' ? settings.shuffleOptions : true,
    shuffleMode: settings.shuffleMode === 'advanced' ? 'advanced' : 'basic',
    groupByDifficulty:
      typeof settings.groupByDifficulty === 'boolean' ? settings.groupByDifficulty : false,
    groupByTopic:
      typeof settings.groupByTopic === 'boolean' ? settings.groupByTopic : false,
    maintainSpread:
      typeof settings.maintainSpread === 'boolean' ? settings.maintainSpread : false,
    ensureDistribution:
      typeof settings.ensureDistribution === 'boolean' ? settings.ensureDistribution : false,
  };
}

/**
 * Save quiz shuffle preference to AsyncStorage
 */
export async function saveQuizShufflePreference(
  settings: QuizShuffleSettings
): Promise<void> {
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch (error) {
    console.error('Failed to save quiz shuffle preference:', error);
    throw error;
  }
}

/**
 * Load quiz shuffle preference from AsyncStorage
 * Returns defaults if nothing is saved or data is invalid
 */
export async function getQuizShufflePreference(): Promise<QuizShuffleSettings> {
  try {
    const data = await AsyncStorage.getItem(STORAGE_KEY);

    if (!data) {
      return DEFAULT_SETTINGS;
    }

    const parsed = JSON.parse(data);
    return validateSettings(parsed);
  } catch (error) {
    console.error('Failed to load quiz shuffle preference:', error);
    return DEFAULT_SETTINGS;
  }
}

/**
 * Reset quiz shuffle preferences to defaults
 */
export async function resetQuizShufflePreference(): Promise<void> {
  try {
    await AsyncStorage.removeItem(STORAGE_KEY);
  } catch (error) {
    console.error('Failed to reset quiz shuffle preference:', error);
    throw error;
  }
}
