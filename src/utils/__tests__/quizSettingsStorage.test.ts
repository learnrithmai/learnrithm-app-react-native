/**
 * Quiz Settings Storage Tests
 *
 * Tests the AsyncStorage integration for quiz shuffle preferences:
 * - Saving shuffle preferences
 * - Loading shuffle preferences
 * - Default values when not set
 * - Type safety and validation
 * - Error handling
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  saveQuizShufflePreference,
  getQuizShufflePreference,
  type QuizShuffleSettings
} from '../quizSettingsStorage';

// Mock AsyncStorage
jest.mock('@react-native-async-storage/async-storage', () => ({
  setItem: jest.fn(),
  getItem: jest.fn(),
  removeItem: jest.fn(),
  multiRemove: jest.fn(),
  getAllKeys: jest.fn(),
  multiGet: jest.fn(),
  multiSet: jest.fn(),
}));

describe('quizSettingsStorage', () => {
  const STORAGE_KEY = 'quiz_shuffle_settings';

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('saveQuizShufflePreference', () => {
    test('should save shuffle preference to AsyncStorage', async () => {
      const settings: QuizShuffleSettings = {
        shuffleQuestions: true,
        shuffleOptions: true,
      };

      await saveQuizShufflePreference(settings);

      expect(AsyncStorage.setItem).toHaveBeenCalledWith(
        STORAGE_KEY,
        JSON.stringify(settings)
      );
    });

    test('should save partial settings', async () => {
      const settings: QuizShuffleSettings = {
        shuffleQuestions: false,
        shuffleOptions: true,
      };

      await saveQuizShufflePreference(settings);

      expect(AsyncStorage.setItem).toHaveBeenCalledWith(
        STORAGE_KEY,
        JSON.stringify(settings)
      );
    });

    test('should handle AsyncStorage errors gracefully', async () => {
      const settings: QuizShuffleSettings = {
        shuffleQuestions: true,
        shuffleOptions: true,
      };

      (AsyncStorage.setItem as jest.Mock).mockRejectedValue(new Error('Storage error'));

      await expect(saveQuizShufflePreference(settings)).rejects.toThrow();
    });
  });

  describe('getQuizShufflePreference', () => {
    test('should return saved settings', async () => {
      const settings: QuizShuffleSettings = {
        shuffleQuestions: true,
        shuffleOptions: false,
      };

      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(JSON.stringify(settings));

      const result = await getQuizShufflePreference();

      expect(result).toEqual(settings);
      expect(AsyncStorage.getItem).toHaveBeenCalledWith(STORAGE_KEY);
    });

    test('should return default settings when nothing is saved', async () => {
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(null);

      const result = await getQuizShufflePreference();

      expect(result).toEqual({
        shuffleQuestions: true,
        shuffleOptions: true,
      });
    });

    test('should return default settings when stored data is invalid', async () => {
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue('invalid json');

      const result = await getQuizShufflePreference();

      expect(result).toEqual({
        shuffleQuestions: true,
        shuffleOptions: true,
      });
    });

    test('should return default settings when stored data is malformed', async () => {
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(
        JSON.stringify({ invalidField: true })
      );

      const result = await getQuizShufflePreference();

      expect(result).toEqual({
        shuffleQuestions: true,
        shuffleOptions: true,
      });
    });

    test('should handle AsyncStorage errors gracefully', async () => {
      (AsyncStorage.getItem as jest.Mock).mockRejectedValue(new Error('Storage error'));

      await expect(getQuizShufflePreference()).rejects.toThrow();
    });
  });

  describe('Integration Tests', () => {
    test('should persist and retrieve settings correctly', async () => {
      const originalSettings: QuizShuffleSettings = {
        shuffleQuestions: false,
        shuffleOptions: false,
      };

      // Save settings
      await saveQuizShufflePreference(originalSettings);

      // Retrieve settings
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(
        JSON.stringify(originalSettings)
      );
      const retrievedSettings = await getQuizShufflePreference();

      expect(retrievedSettings).toEqual(originalSettings);
    });

    test('should handle settings update correctly', async () => {
      const firstSettings: QuizShuffleSettings = {
        shuffleQuestions: true,
        shuffleOptions: true,
      };

      const updatedSettings: QuizShuffleSettings = {
        shuffleQuestions: false,
        shuffleOptions: true,
      };

      // Save first settings
      await saveQuizShufflePreference(firstSettings);

      // Update settings
      await saveQuizShufflePreference(updatedSettings);

      // Verify final call was with updated settings
      expect(AsyncStorage.setItem).toHaveBeenLastCalledWith(
        STORAGE_KEY,
        JSON.stringify(updatedSettings)
      );
    });
  });

  describe('Type Safety', () => {
    test('should enforce boolean values for shuffle settings', async () => {
      const settings: QuizShuffleSettings = {
        shuffleQuestions: true,
        shuffleOptions: false,
      };

      await saveQuizShufflePreference(settings);

      const savedData = (AsyncStorage.setItem as jest.Mock).mock.calls[0][1];
      const parsed = JSON.parse(savedData);

      expect(typeof parsed.shuffleQuestions).toBe('boolean');
      expect(typeof parsed.shuffleOptions).toBe('boolean');
    });

    test('should handle missing fields with defaults', async () => {
      const partialSettings = {
        shuffleQuestions: true,
        // shuffleOptions is missing
      };

      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(
        JSON.stringify(partialSettings)
      );

      const result = await getQuizShufflePreference();

      expect(result.shuffleQuestions).toBe(true);
      expect(result.shuffleOptions).toBe(true); // Default value
    });
  });

  describe('Edge Cases', () => {
    test('should handle empty string storage', async () => {
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue('');

      const result = await getQuizShufflePreference();

      expect(result).toEqual({
        shuffleQuestions: true,
        shuffleOptions: true,
      });
    });

    test('should handle array storage', async () => {
      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(JSON.stringify([]));

      const result = await getQuizShufflePreference();

      expect(result).toEqual({
        shuffleQuestions: true,
        shuffleOptions: true,
      });
    });

    test('should handle null values in stored object', async () => {
      const settingsWithNulls = {
        shuffleQuestions: null,
        shuffleOptions: true,
      };

      (AsyncStorage.getItem as jest.Mock).mockResolvedValue(
        JSON.stringify(settingsWithNulls)
      );

      const result = await getQuizShufflePreference();

      expect(result).toEqual({
        shuffleQuestions: true,
        shuffleOptions: true,
      });
    });
  });
});
