/**
 * Basic Quiz Skip Validation Tests
 *
 * Quick tests to verify core functionality
 */

import {
  validateSkipPermission,
  checkQuizRequirements,
  validateSkipConfirmation,
  QuizSkipValidator,
} from '../quizSkipValidation';

describe('QuizSkipValidation - Basic Tests', () => {
  test('should validate skip permission - allow skip', () => {
    const metadata = {
      title: 'Test Quiz',
      topic: 'Math',
      difficulty: 'medium',
      numberOfQuestions: 10,
      allowSkip: true,
      passingScore: 70,
    };

    const result = validateSkipPermission(metadata, {
      currentScore: 50,
      answeredQuestions: 5,
      totalQuestions: 10,
    });

    expect(result.canSkip).toBe(true);
    expect(result.errors).toHaveLength(0);
  });

  test('should validate skip permission - deny skip (disallowed)', () => {
    const metadata = {
      title: 'Test Quiz',
      topic: 'Math',
      difficulty: 'medium',
      numberOfQuestions: 10,
      allowSkip: false,
      passingScore: 70,
    };

    const result = validateSkipPermission(metadata, {
      currentScore: 50,
      answeredQuestions: 5,
      totalQuestions: 10,
    });

    expect(result.canSkip).toBe(false);
    expect(result.errors).toContain('This quiz does not allow skipping');
  });

  test('should validate skip permission - deny skip (too few answers)', () => {
    const metadata = {
      title: 'Test Quiz',
      topic: 'Math',
      difficulty: 'medium',
      numberOfQuestions: 10,
      allowSkip: true,
      passingScore: 70,
    };

    const result = validateSkipPermission(metadata, {
      currentScore: 50,
      answeredQuestions: 1,
      totalQuestions: 10,
    });

    expect(result.canSkip).toBe(false);
    expect(result.errors).toContain('You must answer at least 3 questions before skipping');
  });

  test('should validate skip permission - deny skip (score too high)', () => {
    const metadata = {
      title: 'Test Quiz',
      topic: 'Math',
      difficulty: 'medium',
      numberOfQuestions: 10,
      allowSkip: true,
      passingScore: 70,
    };

    const result = validateSkipPermission(metadata, {
      currentScore: 85,
      answeredQuestions: 6,
      totalQuestions: 10,
    });

    expect(result.canSkip).toBe(false);
    expect(result.errors).toContain('You cannot skip when your score is above the passing threshold');
  });

  test('should validate skip confirmation', () => {
    const result = validateSkipConfirmation({
      confirmed: true,
      understandImpact: true,
      currentScore: 50,
      questionsSkipped: 5,
    });

    expect(result.isValid).toBe(true);
    expect(result.errors).toHaveLength(0);
  });

  test('should reject skip confirmation - not confirmed', () => {
    const result = validateSkipConfirmation({
      confirmed: false,
      understandImpact: true,
      currentScore: 50,
      questionsSkipped: 5,
    });

    expect(result.isValid).toBe(false);
    expect(result.errors).toContain('Skip not confirmed by user');
  });

  test('should check quiz requirements - meets requirements', () => {
    const result = checkQuizRequirements({
      session: {
        quizId: 'quiz-123',
        currentIndex: 5,
        answers: [
          { questionId: 1, selectedAnswer: 0, isCorrect: true },
          { questionId: 2, selectedAnswer: 1, isCorrect: true },
          { questionId: 3, selectedAnswer: 0, isCorrect: false },
        ],
        startTime: Date.now() - 300000,
        timeLimit: 600000,
        isActive: true,
        isCompleted: false,
      },
      metadata: {
        title: 'Test Quiz',
        topic: 'Math',
        difficulty: 'medium',
        numberOfQuestions: 10,
        allowSkip: true,
        passingScore: 70,
        isActive: true,
      },
      topicProgress: {
        topicId: 'topic-123',
        completedLessons: 3,
        totalLessons: 5,
        requiredQuizScore: 70,
      },
    });

    expect(result.meetsRequirements).toBe(true);
    expect(result.errors).toHaveLength(0);
  });

  test('should check quiz requirements - quiz not active', () => {
    const result = checkQuizRequirements({
      session: {
        quizId: 'quiz-123',
        currentIndex: 5,
        answers: [],
        startTime: Date.now() - 300000,
        isActive: false,
        isCompleted: false,
      },
      metadata: {
        title: 'Test Quiz',
        topic: 'Math',
        difficulty: 'medium',
        numberOfQuestions: 10,
        allowSkip: true,
        passingScore: 70,
        isActive: true,
      },
    });

    expect(result.meetsRequirements).toBe(false);
    expect(result.errors).toContain('Quiz is not active');
  });

  test('should use QuizSkipValidator singleton', () => {
    const validator1 = QuizSkipValidator.getInstance();
    const validator2 = QuizSkipValidator.getInstance();

    expect(validator1).toBe(validator2);
  });

  test('should validate skip permission with warnings', () => {
    const metadata = {
      title: 'Test Quiz',
      topic: 'Math',
      difficulty: 'medium',
      numberOfQuestions: 10,
      allowSkip: true,
      passingScore: 70,
    };

    const result = validateSkipPermission(metadata, {
      currentScore: 50,
      answeredQuestions: 5,
      totalQuestions: 10,
      timeRemaining: 30000, // 30 seconds
    });

    expect(result.canSkip).toBe(true);
    expect(result.warnings).toContain('Warning: Low time remaining');
  });
});
