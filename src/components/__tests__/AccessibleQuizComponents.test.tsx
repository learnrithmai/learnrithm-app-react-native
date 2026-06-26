/**
 * AccessibleQuizComponents Tests
 *
 * Test suite for accessible quiz components including:
 * - AccessibleQuizAnswer
 * - AccessibleQuizQuestion
 * - AccessibleQuizTimer
 * - AccessibleQuizControls
 */

import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import { AccessibleQuizAnswer } from '../AccessibleQuizAnswer';
import { AccessibleQuizQuestion } from '../AccessibleQuizQuestion';
import { AccessibleQuizTimer } from '../AccessibleQuizTimer';
import { AccessibleQuizControls } from '../AccessibleQuizControls';

describe('AccessibleQuizAnswer', () => {
  it('should render answer option with accessibility labels', () => {
    const mockOnSelect = jest.fn();
    const { getByText, getByTestId } = render(
      <AccessibleQuizAnswer
        optionText="Paris"
        optionIndex={0}
        isSelected={false}
        onSelect={mockOnSelect}
      />
    );

    expect(getByText('Paris')).toBeTruthy();
    expect(getByTestId('quiz-answer-0')).toBeTruthy();
  });

  it('should handle selection', () => {
    const mockOnSelect = jest.fn();
    const { getByTestId } = render(
      <AccessibleQuizAnswer
        optionText="London"
        optionIndex={1}
        isSelected={false}
        onSelect={mockOnSelect}
      />
    );

    fireEvent.press(getByTestId('quiz-answer-1'));
    expect(mockOnSelect).toHaveBeenCalledWith(1);
  });

  it('should show selected state', () => {
    const mockOnSelect = jest.fn();
    const { getByTestId } = render(
      <AccessibleQuizAnswer
        optionText="Berlin"
        optionIndex={2}
        isSelected={true}
        onSelect={mockOnSelect}
      />
    );

    const button = getByTestId('quiz-answer-2');
    expect(button.props.accessibilityState?.selected).toBe(true);
  });

  it('should show correct state when enabled', () => {
    const { getByText } = render(
      <AccessibleQuizAnswer
        optionText="Madrid"
        optionIndex={0}
        isSelected={true}
        isCorrect={true}
        showCorrectness={true}
        onSelect={jest.fn()}
      />
    );

    expect(getByText('✓')).toBeTruthy();
  });

  it('should show incorrect state', () => {
    const { getByText } = render(
      <AccessibleQuizAnswer
        optionText="Rome"
        optionIndex={1}
        isSelected={true}
        isCorrect={false}
        showCorrectness={true}
        onSelect={jest.fn()}
      />
    );

    expect(getByText('✗')).toBeTruthy();
  });

  it('should be disabled when specified', () => {
    const mockOnSelect = jest.fn();
    const { getByTestId } = render(
      <AccessibleQuizAnswer
        optionText="Vienna"
        optionIndex={0}
        isSelected={false}
        onSelect={mockOnSelect}
        disabled={true}
      />
    );

    const button = getByTestId('quiz-answer-0');
    expect(button.props.accessibilityState?.disabled).toBe(true);

    fireEvent.press(button);
    expect(mockOnSelect).not.toHaveBeenCalled();
  });
});

describe('AccessibleQuizQuestion', () => {
  it('should render question with proper labels', () => {
    const { getByText } = render(
      <AccessibleQuizQuestion
        questionNumber={1}
        totalQuestions={10}
        questionText="What is the capital of France?"
      />
    );

    expect(getByText('Question 1 of 10')).toBeTruthy();
    expect(getByText('What is the capital of France?')).toBeTruthy();
  });

  it('should display timer when provided', () => {
    const { getByText } = render(
      <AccessibleQuizQuestion
        questionNumber={1}
        totalQuestions={10}
        questionText="Test question"
        timerDisplay="5:00"
      />
    );

    expect(getByText('5:00')).toBeTruthy();
  });

  it('should have proper accessibility roles', () => {
    const { getByText } = render(
      <AccessibleQuizQuestion
        questionNumber={2}
        totalQuestions={5}
        questionText="Test question"
      />
    );

    const questionText = getByText('Test question');
    expect(questionText.props.accessibilityRole).toBe('header');
  });
});

describe('AccessibleQuizTimer', () => {
  it('should render timer with proper time format', () => {
    const { getByText } = render(
      <AccessibleQuizTimer
        timeRemaining={300}
        totalTime={600}
      />
    );

    expect(getByText('5:00')).toBeTruthy();
  });

  it('should show low time warning when critical', () => {
    const { getByText } = render(
      <AccessibleQuizTimer
        timeRemaining={30}
        totalTime={600}
        showWarning={true}
      />
    );

    expect(getByText('⚠️ Low time')).toBeTruthy();
  });

  it('should have timer accessibility role', () => {
    const { getByText } = render(
      <AccessibleQuizTimer
        timeRemaining={120}
        totalTime={600}
      />
    );

    const timerText = getByText('2:00');
    expect(timerText.parent.props.accessibilityRole).toBe('timer');
  });

  it('should format seconds correctly', () => {
    const { getByText } = render(
      <AccessibleQuizTimer
        timeRemaining={45}
        totalTime={600}
      />
    );

    expect(getByText('0:45')).toBeTruthy();
  });
});

describe('AccessibleQuizControls', () => {
  it('should render submit button', () => {
    const mockOnSubmit = jest.fn();
    const { getByText } = render(
      <AccessibleQuizControls
        canSubmit={true}
        onSubmit={mockOnSubmit}
        onSkip={jest.fn()}
      />
    );

    expect(getByText('Submit answer')).toBeTruthy();
  });

  it('should render skip button when allowed', () => {
    const { getByText } = render(
      <AccessibleQuizControls
        canSkip={true}
        canSubmit={true}
        onSubmit={jest.fn()}
        onSkip={jest.fn()}
      />
    );

    expect(getByText('Skip this question')).toBeTruthy();
  });

  it('should render submit quiz button', () => {
    const mockOnSubmitQuiz = jest.fn();
    const { getByText } = render(
      <AccessibleQuizControls
        canSubmitQuiz={true}
        onSubmit={jest.fn()}
        onSkip={jest.fn()}
        onSubmitQuiz={mockOnSubmitQuiz}
      />
    );

    expect(getByText('Submit quiz')).toBeTruthy();
  });

  it('should handle submit press', () => {
    const mockOnSubmit = jest.fn();
    const { getByText } = render(
      <AccessibleQuizControls
        canSubmit={true}
        onSubmit={mockOnSubmit}
        onSkip={jest.fn()}
      />
    );

    fireEvent.press(getByText('Submit answer'));
    expect(mockOnSubmit).toHaveBeenCalled();
  });

  it('should handle skip press', () => {
    const mockOnSkip = jest.fn();
    const { getByText } = render(
      <AccessibleQuizControls
        canSkip={true}
        canSubmit={true}
        onSubmit={jest.fn()}
        onSkip={mockOnSkip}
      />
    );

    fireEvent.press(getByText('Skip this question'));
    expect(mockOnSkip).toHaveBeenCalled();
  });

  it('should disable buttons when specified', () => {
    const mockOnSubmit = jest.fn();
    const { getByText } = render(
      <AccessibleQuizControls
        canSubmit={true}
        onSubmit={mockOnSubmit}
        onSkip={jest.fn()}
        disabled={true}
      />
    );

    const button = getByText('Submit answer').parent;
    expect(button.props.accessibilityState?.disabled).toBe(true);

    fireEvent.press(button);
    expect(mockOnSubmit).not.toHaveBeenCalled();
  });

  it('should not render skip button when not allowed', () => {
    const { queryByText } = render(
      <AccessibleQuizControls
        canSkip={false}
        canSubmit={true}
        onSubmit={jest.fn()}
        onSkip={jest.fn()}
      />
    );

    expect(queryByText('Skip this question')).toBeNull();
  });
});

describe('Integration Tests', () => {
  it('should render complete accessible quiz interface', () => {
    const { getByText, getByTestId } = render(
      <>
        <AccessibleQuizQuestion
          questionNumber={1}
          totalQuestions={1}
          questionText="What is 2 + 2?"
        />
        <AccessibleQuizAnswer
          optionText="3"
          optionIndex={0}
          isSelected={false}
          onSelect={jest.fn()}
        />
        <AccessibleQuizAnswer
          optionText="4"
          optionIndex={1}
          isSelected={false}
          onSelect={jest.fn()}
        />
        <AccessibleQuizTimer
          timeRemaining={300}
          totalTime={600}
        />
        <AccessibleQuizControls
          canSubmit={true}
          onSubmit={jest.fn()}
          onSkip={jest.fn()}
        />
      </>
    );

    expect(getByText('Question 1 of 1')).toBeTruthy();
    expect(getByText('What is 2 + 2?')).toBeTruthy();
    expect(getByText('3')).toBeTruthy();
    expect(getByText('4')).toBeTruthy();
    expect(getByText('5:00')).toBeTruthy();
    expect(getByText('Submit answer')).toBeTruthy();
  });

  it('should handle complete quiz flow', () => {
    const mockOnSelect = jest.fn();
    const mockOnSubmit = jest.fn();

    const { getByTestId, getByText } = render(
      <>
        <AccessibleQuizQuestion
          questionNumber={1}
          totalQuestions={1}
          questionText="Select the correct answer"
        />
        <AccessibleQuizAnswer
          optionText="Option A"
          optionIndex={0}
          isSelected={false}
          onSelect={mockOnSelect}
        />
        <AccessibleQuizControls
          canSubmit={true}
          onSubmit={mockOnSubmit}
          onSkip={jest.fn()}
        />
      </>
    );

    // Select answer
    fireEvent.press(getByTestId('quiz-answer-0'));
    expect(mockOnSelect).toHaveBeenCalledWith(0);

    // Submit quiz
    fireEvent.press(getByText('Submit answer'));
    expect(mockOnSubmit).toHaveBeenCalled();
  });
});
