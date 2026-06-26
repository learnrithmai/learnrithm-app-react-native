/**
 * DifficultyProgress Component Tests
 *
 * TDD tests for the DifficultyProgress component including:
 * - Progress display for each difficulty level
 * - Completion percentages
 * - Next milestone display
 * - Difficulty-based achievements
 * - Accessibility
 */

import React from 'react';
import { render, waitFor } from '@testing-library/react-native';
import { DifficultyProgress } from '../DifficultyProgress';

describe('DifficultyProgress Component', () => {
  const mockProps = {
    easyProgress: 75,
    mediumProgress: 40,
    hardProgress: 10,
    totalQuizzes: 50,
    easyQuizzes: 30,
    mediumQuizzes: 15,
    hardQuizzes: 5,
  };

  describe('Rendering', () => {
    it('should render progress for all difficulty levels', () => {
      const { getByText } = render(<DifficultyProgress {...mockProps} />);

      expect(getByText('Easy')).toBeTruthy();
      expect(getByText('Medium')).toBeTruthy();
      expect(getByText('Hard')).toBeTruthy();
    });

    it('should display progress percentages', () => {
      const { getByText } = render(<DifficultyProgress {...mockProps} />);

      expect(getByText('75%')).toBeTruthy();
      expect(getByText('40%')).toBeTruthy();
      expect(getByText('10%')).toBeTruthy();
    });

    it('should show next difficulty milestone', () => {
      const { getByText } = render(<DifficultyProgress {...mockProps} />);

      expect(getByText(/Next milestone/i)).toBeTruthy();
    });

    it('should display quiz counts for each difficulty', () => {
      const { getByText } = render(<DifficultyProgress {...mockProps} />);

      expect(getByText('30 Easy')).toBeTruthy();
      expect(getByText('15 Medium')).toBeTruthy();
      expect(getByText('5 Hard')).toBeTruthy();
    });
  });

  describe('Progress Calculations', () => {
    it('should calculate correct completion percentages', () => {
      const { getByTestId } = render(<DifficultyProgress {...mockProps} />);

      const easyProgress = getByTestId('easy-progress-bar');
      expect(easyProgress).toBeTruthy();
    });

    it('should handle zero progress correctly', () => {
      const props = {
        easyProgress: 0,
        mediumProgress: 0,
        hardProgress: 0,
        totalQuizzes: 0,
        easyQuizzes: 0,
        mediumQuizzes: 0,
        hardQuizzes: 0,
      };

      const { getByText } = render(<DifficultyProgress {...props} />);

      expect(getByText('0%')).toBeTruthy();
    });

    it('should handle perfect completion', () => {
      const props = {
        easyProgress: 100,
        mediumProgress: 100,
        hardProgress: 100,
        totalQuizzes: 30,
        easyQuizzes: 10,
        mediumQuizzes: 10,
        hardQuizzes: 10,
      };

      const { getByText } = render(<DifficultyProgress {...props} />);

      expect(getByText('100%')).toBeTruthy();
    });
  });

  describe('Milestone Display', () => {
    it('should show appropriate next milestone', () => {
      const { getByText } = render(<DifficultyProgress {...mockProps} />);

      expect(getByText(/Medium mastery/i)).toBeTruthy();
    });

    it('should show milestone completion message', () => {
      const props = {
        easyProgress: 100,
        mediumProgress: 100,
        hardProgress: 50,
        totalQuizzes: 50,
        easyQuizzes: 20,
        mediumQuizzes: 20,
        hardQuizzes: 10,
      };

      const { getByText } = render(<DifficultyProgress {...props} />);

      expect(getByText(/Hard mastery/i)).toBeTruthy();
    });
  });

  describe('Achievements', () => {
    it('should display achievements for completed levels', () => {
      const props = {
        easyProgress: 100,
        mediumProgress: 100,
        hardProgress: 100,
        totalQuizzes: 30,
        easyQuizzes: 10,
        mediumQuizzes: 10,
        hardQuizzes: 10,
        achievements: ['Easy Master', 'Medium Master', 'Hard Master'],
      };

      const { getByText } = render(<DifficultyProgress {...props} />);

      expect(getByText('Easy Master')).toBeTruthy();
      expect(getByText('Medium Master')).toBeTruthy();
      expect(getByText('Hard Master')).toBeTruthy();
    });

    it('should hide achievements section when none earned', () => {
      const { queryByText } = render(<DifficultyProgress {...mockProps} />);

      expect(queryByText(/Achievements/i)).toBeNull();
    });
  });

  describe('Accessibility', () => {
    it('should have proper accessibility labels for progress bars', () => {
      const { getByTestId } = render(<DifficultyProgress {...mockProps} />);

      const easyProgress = getByTestId('easy-progress-bar');
      expect(easyProgress.props.accessibilityLabel).toContain('Easy progress');
    });

    it('should announce progress updates to screen readers', () => {
      const { getByTestId } = render(<DifficultyProgress {...mockProps} />);

      const mediumProgress = getByTestId('medium-progress-bar');
      expect(mediumProgress.props.accessibilityLabel).toBeTruthy();
    });
  });

  describe('Styling', () => {
    it('should apply difficulty-specific colors', () => {
      const { getByTestId } = render(<DifficultyProgress {...mockProps} />);

      const easyProgress = getByTestId('easy-progress-bar');
      const mediumProgress = getByTestId('medium-progress-bar');
      const hardProgress = getByTestId('hard-progress-bar');

      expect(easyProgress).toBeTruthy();
      expect(mediumProgress).toBeTruthy();
      expect(hardProgress).toBeTruthy();
    });

    it('should handle custom styles', () => {
      const customStyle = { marginTop: 20 };
      const { getByTestId } = render(
        <DifficultyProgress {...mockProps} style={customStyle} />
      );

      const container = getByTestId('difficulty-progress-container');
      expect(container).toBeTruthy();
    });
  });

  describe('Empty States', () => {
    it('should show empty state when no quizzes completed', () => {
      const props = {
        easyProgress: 0,
        mediumProgress: 0,
        hardProgress: 0,
        totalQuizzes: 0,
        easyQuizzes: 0,
        mediumQuizzes: 0,
        hardQuizzes: 0,
      };

      const { getByText } = render(<DifficultyProgress {...props} />);

      expect(getByText(/Start your journey/i)).toBeTruthy();
    });
  });

  describe('Integration', () => {
    it('should work with quiz results data', () => {
      const { getByText } = render(<DifficultyProgress {...mockProps} />);

      expect(getByText('Total: 50 quizzes')).toBeTruthy();
    });

    it('should be composable with other components', () => {
      const { getByTestId } = render(
        <>
          <DifficultyProgress {...mockProps} />
        </>
      );

      expect(getByTestId('difficulty-progress-container')).toBeTruthy();
    });
  });
});
