/**
 * Quiz Skip Validation Tests
 *
 * Tests the quiz skip functionality including:
 * - Skip permission validation
 * - Quiz requirement checking
 * - Skip warning conditions
 * - Skip confirmation validation
 * - Edge cases and error handling
 */

import { QuizSkipValidator, validateSkipPermission, checkQuizRequirements, validateSkipConfirmation } from '../quizSkipValidation';
import { QuizError } from '../quizErrorHandler';

describe('QuizSkipValidation', () => {
  let validator: QuizSkipValidator;

  beforeEach(() => {
    validator = QuizSkipValidator.getInstance();
  });

  const mockQuizMetadata = {
    title: 'Test Quiz',
    topic: 'Mathematics',
    difficulty: 'medium',
    numberOfQuestions: 10,
    allowSkip: true,
    requireAllCorrect: false,
    passingScore: 70,
    allowMultipleAttempts: true,
    showAnswersAfter: true,
    isActive: true,
  };

  const mockQuizSession = {
    quizId: 'quiz-123',
    currentIndex: 5,
    answers: [
      { questionId: 1, selectedAnswer: 0, isCorrect: true },
      { questionId: 2, selectedAnswer: 1, isCorrect: true },
      { questionId: 3, selectedAnswer: 0, isCorrect: false },
      { questionId: 4, selectedAnswer: 2, isCorrect: true },
      { questionId: 5, selectedAnswer: 1, isCorrect: true },
    ],
    startTime: Date.now() - 300000, // 5 minutes ago
    timeLimit: 600000, // 10 minutes
    isActive: true,
    isCompleted: false,
  };

  const mockTopicProgress = {
    topicId: 'topic-123',
    completedLessons: 3,
    totalLessons: 5,
    requiredQuizScore: 70,
    masteryLevel: 'intermediate',
  };

  describe('validateSkipPermission', () => {
    test('should allow skip when quiz allows it', () => {
      const result = validateSkipPermission(mockQuizMetadata, {
        currentScore: 60,
        answeredQuestions: 5,
        totalQuestions: 10,
      });

      expect(result.canSkip).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    test('should deny skip when quiz does not allow skipping', () => {
      const restrictedMetadata = {
        ...mockQuizMetadata,
        allowSkip: false,
      };

      const result = validateSkipPermission(restrictedMetadata, {
        currentScore: 60,
        answeredQuestions: 5,
        totalQuestions: 10,
      });

      expect(result.canSkip).toBe(false);
      expect(result.errors).toContain('This quiz does not allow skipping');
    });

    test('should deny skip when minimum answer requirement not met', () => {
      const result = validateSkipPermission(mockQuizMetadata, {
        currentScore: 40,
        answeredQuestions: 2,
        totalQuestions: 10,
      });

      expect(result.canSkip).toBe(false);
      expect(result.errors).toContain('You must answer at least 3 questions before skipping');
    });

    test('should deny skip when user is passing the quiz', () => {
      const result = validateSkipPermission(mockQuizMetadata, {
        currentScore: 85,
        answeredQuestions: 6,
        totalQuestions: 10,
      });

      expect(result.canSkip).toBe(false);
      expect(result.errors).toContain('You cannot skip when your score is above the passing threshold');
    });

    test('should deny skip when too few questions remaining', () => {
      const result = validateSkipPermission(mockQuizMetadata, {
        currentScore: 50,
        answeredQuestions: 9,
        totalQuestions: 10,
      });

      expect(result.canSkip).toBe(false);
      expect(result.errors).toContain('Not enough questions remaining to justify skipping');
    });

    test('should warn when time is nearly exhausted', () => {
      const result = validateSkipPermission(mockQuizMetadata, {
        currentScore: 50,
        answeredQuestions: 5,
        totalQuestions: 10,
        timeRemaining: 30000, // 30 seconds
      });

      expect(result.canSkip).toBe(true);
      expect(result.warnings).toContain('Warning: Low time remaining');
    });
  });

  describe('checkQuizRequirements', () => {
    test('should pass when all requirements are met', () => {
      const result = checkQuizRequirements({
        session: mockQuizSession,
        metadata: mockQuizMetadata,
        topicProgress: mockTopicProgress,
      });

      expect(result.meetsRequirements).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    test('should fail when quiz is not active', () => {
      const result = checkQuizRequirements({
        session: { ...mockQuizSession, isActive: false },
        metadata: mockQuizMetadata,
        topicProgress: mockTopicProgress,
      });

      expect(result.meetsRequirements).toBe(false);
      expect(result.errors).toContain('Quiz is not active');
    });

    test('should fail when quiz is already completed', () => {
      const result = checkQuizRequirements({
        session: { ...mockQuizSession, isCompleted: true },
        metadata: mockQuizMetadata,
        topicProgress: mockTopicProgress,
      });

      expect(result.meetsRequirements).toBe(false);
      expect(result.errors).toContain('Quiz is already completed');
    });

    test('should fail when topic prerequisites are not met', () => {
      const result = checkQuizRequirements({
        session: mockQuizSession,
        metadata: mockQuizMetadata,
        topicProgress: {
          ...mockTopicProgress,
          completedLessons: 1,
          totalLessons: 5,
        },
      });

      expect(result.meetsRequirements).toBe(false);
      expect(result.errors).toContain('Topic prerequisites not met');
    });

    test('should fail when time limit is exceeded', () => {
      const result = checkQuizRequirements({
        session: {
          ...mockQuizSession,
          startTime: Date.now() - 700000, // 11.67 minutes ago
        },
        metadata: mockQuizMetadata,
        topicProgress: mockTopicProgress,
      });

      expect(result.meetsRequirements).toBe(false);
      expect(result.errors).toContain('Time limit exceeded');
    });

    test('should fail when metadata is invalid', () => {
      const result = checkQuizRequirements({
        session: mockQuizSession,
        metadata: { ...mockQuizMetadata, isActive: false },
        topicProgress: mockTopicProgress,
      });

      expect(result.meetsRequirements).toBe(false);
      expect(result.errors).toContain('Quiz metadata is invalid');
    });
  });

  describe('validateSkipConfirmation', () => {
    test('should accept valid skip confirmation', () => {
      const result = validateSkipConfirmation({
        confirmed: true,
        understandImpact: true,
        currentScore: 50,
        questionsSkipped: 5,
      });

      expect(result.isValid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    test('should reject when not confirmed', () => {
      const result = validateSkipConfirmation({
        confirmed: false,
        understandImpact: true,
        currentScore: 50,
        questionsSkipped: 5,
      });

      expect(result.isValid).toBe(false);
      expect(result.errors).toContain('Skip not confirmed by user');
    });

    test('should reject when impact not understood', () => {
      const result = validateSkipConfirmation({
        confirmed: true,
        understandImpact: false,
        currentScore: 50,
        questionsSkipped: 5,
      });

      expect(result.isValid).toBe(false);
      expect(result.errors).toContain('User does not understand skip impact');
    });

    test('should warn about score impact', () => {
      const result = validateSkipConfirmation({
        confirmed: true,
        understandImpact: true,
        currentScore: 30,
        questionsSkipped: 7,
      });

      expect(result.isValid).toBe(true);
      expect(result.warnings).toContain('Skipping will significantly impact final score');
    });

    test('should validate skip context', () => {
      const result = validateSkipConfirmation({
        confirmed: true,
        understandImpact: true,
        currentScore: 50,
        questionsSkipped: 5,
        context: {
          reason: 'time_pressure',
          timeRemaining: 45000,
        },
      });

      expect(result.isValid).toBe(true);
      expect(result.context?.reason).toBe('time_pressure');
    });
  });

  describe('QuizSkipValidator edge cases', () => {
    test('should handle null session gracefully', () => {
      const result = validator.validateSkipPermission(null, {
        currentScore: 50,
        answeredQuestions: 5,
        totalQuestions: 10,
      });

      expect(result.canSkip).toBe(false);
      expect(result.errors).toContain('Quiz session is required');
    });

    test('should handle undefined metadata', () => {
      const result = validator.validateSkipPermission(undefined, {
        currentScore: 50,
        answeredQuestions: 5,
        totalQuestions: 10,
      });

      expect(result.canSkip).toBe(false);
      expect(result.errors).toContain('Quiz metadata is required');
    });

    test('should handle negative answered questions', () => {
      const result = validateSkipPermission(mockQuizMetadata, {
        currentScore: 50,
        answeredQuestions: -1,
        totalQuestions: 10,
      });

      expect(result.canSkip).toBe(false);
      expect(result.errors).toContain('Invalid answered questions count');
    });

    test('should handle zero total questions', () => {
      const result = validateSkipPermission(mockQuizMetadata, {
        currentScore: 50,
        answeredQuestions: 5,
        totalQuestions: 0,
      });

      expect(result.canSkip).toBe(false);
      expect(result.errors).toContain('Invalid total questions count');
    });

    test('should handle extreme scores', () => {
      const result = validateSkipPermission(mockQuizMetadata, {
        currentScore: 150,
        answeredQuestions: 5,
        totalQuestions: 10,
      });

      expect(result.canSkip).toBe(false);
      expect(result.errors).toContain('Invalid score percentage');
    });
  });

  describe('Integration scenarios', () => {
    test('should handle complete skip validation flow', () => {
      // First check requirements
      const requirements = checkQuizRequirements({
        session: mockQuizSession,
        metadata: mockQuizMetadata,
        topicProgress: mockTopicProgress,
      });

      expect(requirements.meetsRequirements).toBe(true);

      // Then check skip permission
      const permission = validateSkipPermission(mockQuizMetadata, {
        currentScore: 50,
        answeredQuestions: 5,
        totalQuestions: 10,
      });

      expect(permission.canSkip).toBe(true);

      // Finally validate confirmation
      const confirmation = validateSkipConfirmation({
        confirmed: true,
        understandImpact: true,
        currentScore: 50,
        questionsSkipped: 5,
      });

      expect(confirmation.isValid).toBe(true);
    });

    test('should fail fast on first validation error', () => {
      const requirements = checkQuizRequirements({
        session: { ...mockQuizSession, isActive: false },
        metadata: mockQuizMetadata,
        topicProgress: mockTopicProgress,
      });

      expect(requirements.meetsRequirements).toBe(false);

      // Should not proceed to permission check
      const permission = validateSkipPermission(mockQuizMetadata, {
        currentScore: 50,
        answeredQuestions: 5,
        totalQuestions: 10,
      });

      // Permission check should still work independently
      expect(permission.canSkip).toBe(true);
    });
  });
});
