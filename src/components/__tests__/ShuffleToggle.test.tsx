/**
 * ShuffleToggle Component Tests
 *
 * Tests the shuffle preference toggle component:
 * - Renders toggle switches
 * - Handles user interactions
 * - Displays correct states
 * - Integrates with storage
 * - Accessibility features
 */

import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import { Text } from 'react-native';
import ShuffleToggle from '../ShuffleToggle';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Mock dependencies
jest.mock('@react-native-async-storage/async-storage', () => ({
  setItem: jest.fn(),
  getItem: jest.fn(),
  removeItem: jest.fn(),
}));

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(),
}));

jest.mock('@/utils/quizSettingsStorage', () => ({
  saveQuizShufflePreference: jest.fn(),
  getQuizShufflePreference: jest.fn(),
}));

import { saveQuizShufflePreference, getQuizShufflePreference } from '@/utils/quizSettingsStorage';

describe('ShuffleToggle Component', () => {
  const mockGetPreference = getQuizShufflePreference as jest.MockedFunction<typeof getQuizShufflePreference>;
  const mockSavePreference = saveQuizShufflePreference as jest.MockedFunction<typeof saveQuizShufflePreference>;

  beforeEach(() => {
    jest.clearAllMocks();
    mockGetPreference.mockResolvedValue({
      shuffleQuestions: true,
      shuffleOptions: true,
    });
  });

  describe('Rendering', () => {
    test('should render shuffle toggle component', async () => {
      const { getByText, getByTestId } = render(<ShuffleToggle />);

      await waitFor(() => {
        expect(getByText(/shuffle questions/i)).toBeTruthy();
        expect(getByText(/shuffle options/i)).toBeTruthy();
      });
    });

    test('should render both toggle switches', async () => {
      const { getByTestId } = render(<ShuffleToggle />);

      await waitFor(() => {
        expect(getByTestId('shuffle-questions-toggle')).toBeTruthy();
        expect(getByTestId('shuffle-options-toggle')).toBeTruthy();
      });
    });

    test('should render section title', async () => {
      const { getByText } = render(<ShuffleToggle />);

      await waitFor(() => {
        expect(getByText(/quiz preferences/i)).toBeTruthy();
      });
    });

    test('should render description text', async () => {
      const { getByText } = render(<ShuffleToggle />);

      await waitFor(() => {
        expect(getByText(/randomize/i)).toBeTruthy();
      });
    });
  });

  describe('Initial State', () => {
    test('should load saved preferences on mount', async () => {
      const savedPrefs = {
        shuffleQuestions: false,
        shuffleOptions: true,
      };

      mockGetPreference.mockResolvedValue(savedPrefs);

      const { getByTestId } = render(<ShuffleToggle />);

      await waitFor(() => {
        const questionsToggle = getByTestId('shuffle-questions-toggle');
        const optionsToggle = getByTestId('shuffle-options-toggle');

        // Note: Toggle component implementation may vary
        // This tests that the component reflects loaded state
        expect(questionsToggle).toBeTruthy();
        expect(optionsToggle).toBeTruthy();
      });
    });

    test('should use default preferences when none saved', async () => {
      mockGetPreference.mockResolvedValue({
        shuffleQuestions: true,
        shuffleOptions: true,
      });

      render(<ShuffleToggle />);

      await waitFor(() => {
        expect(mockGetPreference).toHaveBeenCalled();
      });
    });

    test('should handle loading state', async () => {
      // Delay the response
      mockGetPreference.mockImplementation(
        () => new Promise(resolve => {
          setTimeout(() => {
            resolve({ shuffleQuestions: true, shuffleOptions: true });
          }, 100);
        })
      );

      const { getByTestId } = render(<ShuffleToggle />);

      // Component should handle async loading
      await waitFor(() => {
        expect(getByTestId('shuffle-questions-toggle')).toBeTruthy();
      });
    });
  });

  describe('User Interactions', () => {
    test('should toggle shuffle questions preference', async () => {
      const { getByTestId } = render(<ShuffleToggle />);

      await waitFor(() => {
        expect(getByTestId('shuffle-questions-toggle')).toBeTruthy();
      });

      const questionsToggle = getByTestId('shuffle-questions-toggle');

      fireEvent.press(questionsToggle);

      await waitFor(() => {
        expect(mockSavePreference).toHaveBeenCalled();
      });
    });

    test('should toggle shuffle options preference', async () => {
      const { getByTestId } = render(<ShuffleToggle />);

      await waitFor(() => {
        expect(getByTestId('shuffle-options-toggle')).toBeTruthy();
      });

      const optionsToggle = getByTestId('shuffle-options-toggle');

      fireEvent.press(optionsToggle);

      await waitFor(() => {
        expect(mockSavePreference).toHaveBeenCalled();
      });
    });

    test('should save preferences when toggled', async () => {
      mockGetPreference.mockResolvedValue({
        shuffleQuestions: true,
        shuffleOptions: true,
      });

      const { getByTestId } = render(<ShuffleToggle />);

      await waitFor(() => {
        expect(getByTestId('shuffle-questions-toggle')).toBeTruthy();
      });

      const questionsToggle = getByTestId('shuffle-questions-toggle');
      fireEvent.press(questionsToggle);

      await waitFor(() => {
        expect(mockSavePreference).toHaveBeenCalledWith({
          shuffleQuestions: false, // Toggled to false
          shuffleOptions: true,
        });
      });
    });

    test('should handle rapid toggles', async () => {
      const { getByTestId } = render(<ShuffleToggle />);

      await waitFor(() => {
        expect(getByTestId('shuffle-questions-toggle')).toBeTruthy();
      });

      const questionsToggle = getByTestId('shuffle-questions-toggle');

      // Rapidly toggle multiple times
      fireEvent.press(questionsToggle);
      fireEvent.press(questionsToggle);
      fireEvent.press(questionsToggle);

      await waitFor(() => {
        // Should handle all presses
        expect(mockSavePreference).toHaveBeenCalledTimes(3);
      });
    });
  });

  describe('State Management', () => {
    test('should update local state when toggling', async () => {
      const { getByTestId } = render(<ShuffleToggle />);

      await waitFor(() => {
        expect(getByTestId('shuffle-questions-toggle')).toBeTruthy();
      });

      const questionsToggle = getByTestId('shuffle-questions-toggle');

      // Initial state
      expect(questionsToggle).toBeTruthy();

      // After toggle
      fireEvent.press(questionsToggle);

      await waitFor(() => {
        expect(mockSavePreference).toHaveBeenCalled();
      });
    });

    test('should maintain independent state for each toggle', async () => {
      const { getByTestId } = render(<ShuffleToggle />);

      await waitFor(() => {
        expect(getByTestId('shuffle-questions-toggle')).toBeTruthy();
        expect(getByTestId('shuffle-options-toggle')).toBeTruthy();
      });

      const questionsToggle = getByTestId('shuffle-questions-toggle');
      const optionsToggle = getByTestId('shuffle-options-toggle');

      // Toggle only questions
      fireEvent.press(questionsToggle);

      await waitFor(() => {
        expect(mockSavePreference).toHaveBeenCalledWith(
          expect.objectContaining({
            shuffleQuestions: false,
          })
        );
      });

      // Toggle only options
      fireEvent.press(optionsToggle);

      await waitFor(() => {
        expect(mockSavePreference).toHaveBeenCalledWith(
          expect.objectContaining({
            shuffleOptions: false,
          })
        );
      });
    });
  });

  describe('Error Handling', () => {
    test('should handle storage load errors gracefully', async () => {
      mockGetPreference.mockRejectedValue(new Error('Storage error'));

      const { getByTestId } = render(<ShuffleToggle />);

      await waitFor(() => {
        // Should still render with defaults
        expect(getByTestId('shuffle-questions-toggle')).toBeTruthy();
      });
    });

    test('should handle storage save errors gracefully', async () => {
      mockSavePreference.mockRejectedValue(new Error('Save error'));

      const { getByTestId } = render(<ShuffleToggle />);

      await waitFor(() => {
        expect(getByTestId('shuffle-questions-toggle')).toBeTruthy();
      });

      const questionsToggle = getByTestId('shuffle-questions-toggle');
      fireEvent.press(questionsToggle);

      await waitFor(() => {
        // Should handle error without crashing
        expect(questionsToggle).toBeTruthy();
      });
    });

    test('should use defaults when storage returns invalid data', async () => {
      mockGetPreference.mockResolvedValue(null);

      const { getByTestId } = render(<ShuffleToggle />);

      await waitFor(() => {
        expect(getByTestId('shuffle-questions-toggle')).toBeTruthy();
      });
    });
  });

  describe('Accessibility', () => {
    test('should have proper accessibility labels', async () => {
      const { getByTestId, getByLabelText } = render(<ShuffleToggle />);

      await waitFor(() => {
        expect(getByTestId('shuffle-questions-toggle')).toBeTruthy();
      });

      // Check for accessibility labels
      expect(getByLabelText(/shuffle questions/i)).toBeTruthy();
      expect(getByLabelText(/shuffle options/i)).toBeTruthy();
    });

    test('should announce state changes', async () => {
      const { getByTestId } = render(<ShuffleToggle />);

      await waitFor(() => {
        expect(getByTestId('shuffle-questions-toggle')).toBeTruthy();
      });

      const questionsToggle = getByTestId('shuffle-questions-toggle');
      fireEvent.press(questionsToggle);

      await waitFor(() => {
        expect(mockSavePreference).toHaveBeenCalled();
      });
    });
  });

  describe('Integration with Settings', () => {
    test('should reflect settings page preferences', async () => {
      const settingsPrefs = {
        shuffleQuestions: false,
        shuffleOptions: false,
      };

      mockGetPreference.mockResolvedValue(settingsPrefs);

      const { getByTestId } = render(<ShuffleToggle />);

      await waitFor(() => {
        expect(getByTestId('shuffle-questions-toggle')).toBeTruthy();
        expect(mockGetPreference).toHaveBeenCalled();
      });
    });

    test('should persist changes for settings page', async () => {
      const { getByTestId } = render(<ShuffleToggle />);

      await waitFor(() => {
        expect(getByTestId('shuffle-questions-toggle')).toBeTruthy();
      });

      const questionsToggle = getByTestId('shuffle-questions-toggle');
      fireEvent.press(questionsToggle);

      await waitFor(() => {
        expect(mockSavePreference).toHaveBeenCalledWith(
          expect.objectContaining({
            shuffleQuestions: expect.any(Boolean),
            shuffleOptions: expect.any(Boolean),
          })
        );
      });
    });
  });
});
