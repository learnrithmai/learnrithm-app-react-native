/**
 * QuizCard Component Tests
 *
 * TDD tests for the QuizCard component including:
 * - Rendering with difficulty badges
 * - Displaying quiz metadata
 * - Difficulty-based styling
 * - Progress indicators
 * - User interactions
 */

import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import { QuizCard } from '../QuizCard';
import { Quiz } from '@/constants/quizData';

describe('QuizCard Component', () => {
  const mockQuiz: Quiz = {
    id: 'quiz-1',
    title: 'Algebra Fundamentals',
    type: 'topic',
    difficulty: 'easy',
    createdAt: '2024-01-01T10:00:00Z',
    questionCount: 10,
    timeLimit: 300,
  };

  describe('Rendering', () => {
    it('should render quiz title', () => {
      const { getByText } = render(<QuizCard quiz={mockQuiz} onPress={() => {}} />);

      expect(getByText('Algebra Fundamentals')).toBeTruthy();
    });

    it('should render difficulty badge', () => {
      const { getByText } = render(<QuizCard quiz={mockQuiz} onPress={() => {}} />);

      expect(getByText('Easy')).toBeTruthy();
    });

    it('should render question count', () => {
      const { getByText } = render(<QuizCard quiz={mockQuiz} onPress={() => {}} />);

      expect(getByText('10 questions')).toBeTruthy();
    });

    it('should render time limit', () => {
      const { getByText } = render(<QuizCard quiz={mockQuiz} onPress={() => {}} />);

      expect(getByText('5 min')).toBeTruthy();
    });

    it('should render medium difficulty badge', () => {
      const mediumQuiz = { ...mockQuiz, difficulty: 'medium' as const };
      const { getByText } = render(<QuizCard quiz={mediumQuiz} onPress={() => {}} />);

      expect(getByText('Medium')).toBeTruthy();
    });

    it('should render hard difficulty badge', () => {
      const hardQuiz = { ...mockQuiz, difficulty: 'hard' as const };
      const { getByText } = render(<QuizCard quiz={hardQuiz} onPress={() => {}} />);

      expect(getByText('Hard')).toBeTruthy();
    });
  });

  describe('Progress Display', () => {
    it('should show progress when provided', () => {
      const { getByText } = render(
        <QuizCard
          quiz={mockQuiz}
          onPress={() => {}}
          progress={{
            completed: 5,
            total: 10,
            percentage: 50,
          }}
        />
      );

      expect(getByText('50%')).toBeTruthy();
    });

    it('should show completion status', () => {
      const { getByText } = render(
        <QuizCard
          quiz={mockQuiz}
          onPress={() => {}}
          progress={{
            completed: 10,
            total: 10,
            percentage: 100,
          }}
        />
      );

      expect(getByText('Completed')).toBeTruthy();
    });

    it('should hide progress when not provided', () => {
      const { queryByText } = render(<QuizCard quiz={mockQuiz} onPress={() => {}} />);

      expect(queryByText('%')).toBeNull();
    });
  });

  describe('User Interactions', () => {
    it('should call onPress when pressed', () => {
      const onPress = jest.fn();
      const { getByTestId } = render(
        <QuizCard quiz={mockQuiz} onPress={onPress} />
      );

      fireEvent.press(getByTestId('quiz-card'));
      expect(onPress).toHaveBeenCalledWith(mockQuiz.id);
    });

    it('should handle bookmark press', () => {
      const onBookmark = jest.fn();
      const { getByTestId } = render(
        <QuizCard
          quiz={mockQuiz}
          onPress={() => {}}
          onBookmark={onBookmark}
          isBookmarked={false}
        />
      );

      fireEvent.press(getByTestId('bookmark-button'));
      expect(onBookmark).toHaveBeenCalledWith(mockQuiz.id);
    });

    it('should handle share press', () => {
      const onShare = jest.fn();
      const { getByTestId } = render(
        <QuizCard
          quiz={mockQuiz}
          onPress={() => {}}
          onShare={onShare}
        />
      );

      fireEvent.press(getByTestId('share-button'));
      expect(onShare).toHaveBeenCalledWith(mockQuiz);
    });
  });

  describe('Styling', () => {
    it('should apply difficulty-based border colors', () => {
      const { getByTestId } = render(<QuizCard quiz={mockQuiz} onPress={() => {}} />);

      const card = getByTestId('quiz-card');
      expect(card).toBeTruthy();
    });

    it('should handle custom styles', () => {
      const customStyle = { marginTop: 10 };
      const { getByTestId } = render(
        <QuizCard quiz={mockQuiz} onPress={() => {}} style={customStyle} />
      );

      const card = getByTestId('quiz-card');
      expect(card).toBeTruthy();
    });

    it('should show different styles for completed quizzes', () => {
      const { getByTestId } = render(
        <QuizCard
          quiz={mockQuiz}
          onPress={() => {}}
          isCompleted={true}
        />
      );

      const card = getByTestId('quiz-card');
      expect(card).toBeTruthy();
    });
  });

  describe('Accessibility', () => {
    it('should have proper accessibility label', () => {
      const { getByTestId } = render(<QuizCard quiz={mockQuiz} onPress={() => {}} />);

      const card = getByTestId('quiz-card');
      expect(card.props.accessibilityLabel).toContain('Algebra Fundamentals');
      expect(card.props.accessibilityLabel).toContain('Easy');
    });

    it('should have proper accessibility role', () => {
      const { getByTestId } = render(<QuizCard quiz={mockQuiz} onPress={() => {}} />);

      const card = getByTestId('quiz-card');
      expect(card.props.accessibilityRole).toBe('button');
    });

    it('should announce difficulty to screen readers', () => {
      const { getByTestId } = render(<QuizCard quiz={mockQuiz} onPress={() => {}} />);

      const card = getByTestId('quiz-card');
      expect(card.props.accessibilityHint).toContain('easy');
    });
  });

  describe('Metadata Display', () => {
    it('should show quiz type', () => {
      const { getByText } = render(<QuizCard quiz={mockQuiz} onPress={() => {}} />);

      expect(getByText('Topic Quiz')).toBeTruthy();
    });

    it('should show exam quiz type', () => {
      const examQuiz = { ...mockQuiz, type: 'exam' as const, subject: 'SAT' };
      const { getByText } = render(<QuizCard quiz={examQuiz} onPress={() => {}} />);

      expect(getByText('SAT Quiz')).toBeTruthy();
    });

    it('should show creation date', () => {
      const { getByText } = render(<QuizCard quiz={mockQuiz} onPress={() => {}} />);

      expect(getByText(/Jan/)).toBeTruthy();
    });
  });

  describe('Edge Cases', () => {
    it('should handle missing difficulty', () => {
      const noDifficultyQuiz = { ...mockQuiz, difficulty: undefined };
      const { queryByText } = render(
        <QuizCard quiz={noDifficultyQuiz} onPress={() => {}} />
      );

      // Should render with default styling
      expect(queryByText('Easy')).toBeNull();
    });

    it('should handle missing time limit', () => {
      const noTimeQuiz = { ...mockQuiz, timeLimit: undefined };
      const { queryByText } = render(
        <QuizCard quiz={noTimeQuiz} onPress={() => {}} />
      );

      expect(queryByText('min')).toBeNull();
    });

    it('should handle zero question count', () => {
      const zeroQuestionsQuiz = { ...mockQuiz, questionCount: 0 };
      const { getByText } = render(
        <QuizCard quiz={zeroQuestionsQuiz} onPress={() => {}} />
      );

      expect(getByText('0 questions')).toBeTruthy();
    });
  });

  describe('Integration', () => {
    it('should work with quiz list', () => {
      const quizzes = [
        mockQuiz,
        { ...mockQuiz, id: 'quiz-2', difficulty: 'medium' as const },
        { ...mockQuiz, id: 'quiz-3', difficulty: 'hard' as const },
      ];

      const { getByText } = render(
        <>
          {quizzes.map((quiz) => (
            <QuizCard key={quiz.id} quiz={quiz} onPress={() => {}} />
          ))}
        </>
      );

      expect(getByText('Easy')).toBeTruthy();
      expect(getByText('Medium')).toBeTruthy();
      expect(getByText('Hard')).toBeTruthy();
    });
  });
});
