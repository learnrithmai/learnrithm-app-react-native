/**
 * Quiz Gamification Bar Component Tests
 *
 * Tests for the gamification bar component showing XP, level, and progress
 */

import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import QuizGamificationBar from '../QuizGamificationBar';

describe('QuizGamificationBar', () => {
  const mockState = {
    totalXP: 1250,
    currentLevel: 3,
    levelProgress: 50,
    xpHistory: [],
    achievements: [],
    recentlyUnlocked: [],
    dailyChallenge: null,
    challengeHistory: {
      completed: [],
      streak: 0,
      totalCompleted: 0,
      bestStreak: 0,
    },
    leaderboardPosition: null,
    leaderboardComparison: null,
    currentStreak: 5,
    bestStreak: 10,
    lastQuizDate: null,
    totalQuizzesCompleted: 0,
    totalCorrectAnswers: 0,
    totalQuestionsAnswered: 0,
    averageAccuracy: 0,
    totalTimeSpent: 0,
  };

  it('should render current level', () => {
    const { getByText } = render(<QuizGamificationBar state={mockState} />);
    expect(getByText('Level 3')).toBeTruthy();
  });

  it('should display total XP', () => {
    const { getByText } = render(<QuizGamificationBar state={mockState} />);
    expect(getByText('1,250 XP')).toBeTruthy();
  });

  it('should show progress percentage', () => {
    const { getByText } = render(<QuizGamificationBar state={mockState} />);
    expect(getByText('50%')).toBeTruthy();
  });

  it('should display current streak', () => {
    const { getByText } = render(<QuizGamificationBar state={mockState} />);
    expect(getByText('5 🔥')).toBeTruthy();
  });

  it('should call onPress when tapped', () => {
    const onPress = jest.fn();
    const { getByTestId } = render(
      <QuizGamificationBar state={mockState} onPress={onPress} />
    );

    fireEvent.press(getByTestId('gamification-bar'));
    expect(onPress).toHaveBeenCalled();
  });

  it('should show level up animation when leveling up', () => {
    const { getByTestId } = render(
      <QuizGamificationBar state={mockState} showLevelUpAnimation={true} />
    );

    expect(getByTestId('level-up-animation')).toBeTruthy();
  });

  it('should handle zero state gracefully', () => {
    const zeroState = {
      totalXP: 0,
      currentLevel: 1,
      levelProgress: 0,
      xpHistory: [],
      achievements: [],
      recentlyUnlocked: [],
      dailyChallenge: null,
      challengeHistory: {
        completed: [],
        streak: 0,
        totalCompleted: 0,
        bestStreak: 0,
      },
      leaderboardPosition: null,
      leaderboardComparison: null,
      currentStreak: 0,
      bestStreak: 0,
      lastQuizDate: null,
      totalQuizzesCompleted: 0,
      totalCorrectAnswers: 0,
      totalQuestionsAnswered: 0,
      averageAccuracy: 0,
      totalTimeSpent: 0,
    };

    const { getByText } = render(<QuizGamificationBar state={zeroState} />);
    expect(getByText('Level 1')).toBeTruthy();
    expect(getByText('0 XP')).toBeTruthy();
  });

  it('should format large XP numbers', () => {
    const largeXPState = {
      ...mockState,
      totalXP: 15000,
    };

    const { getByText } = render(<QuizGamificationBar state={largeXPState} />);
    expect(getByText('15,000 XP')).toBeTruthy();
  });
});
