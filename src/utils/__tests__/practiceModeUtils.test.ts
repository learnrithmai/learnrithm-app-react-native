/**
 * Quiz Practice Mode Utilities Tests
 *
 * TDD tests for practice mode utility functions
 */

import {
  createPracticeSession,
  createPracticeResult,
  analyzeMistakes,
  generateLearningSuggestions,
  generatePracticeFeedback,
  generateEncouragement,
  calculateLearningVelocity,
  calculateConsistencyScore,
  generatePracticeAnalytics,
  suggestPracticeConfig,
  prioritizeQuestionsForPractice,
  validatePracticeSession,
  isPracticeSessionComplete,
} from '../practiceModeUtils';
import { PracticeQuestion, PracticeMistake, PracticeSession } from '@/types/quizPractice';
import { QuizQuestion } from '@/constants/quizData';

describe('practiceModeUtils', () => {
  const mockQuizQuestions: QuizQuestion[] = [
    {
      id: 'q1',
      quizId: 'quiz-1',
      type: 'multiple-choice',
      question: 'Test question 1',
      options: ['A', 'B', 'C', 'D'],
      correctAnswer: 0,
      explanation: 'Explanation 1',
      difficulty: 'easy',
      topic: 'Algebra',
      points: 10,
    },
    {
      id: 'q2',
      quizId: 'quiz-1',
      type: 'multiple-choice',
      question: 'Test question 2',
      options: ['A', 'B', 'C', 'D'],
      correctAnswer: 1,
      explanation: 'Explanation 2',
      difficulty: 'medium',
      topic: 'Geometry',
      points: 15,
    },
  ];

  const mockPracticeQuestions: PracticeQuestion[] = [
    {
      id: 'q1',
      question: 'Test question 1',
      options: ['A', 'B', 'C', 'D'],
      correctAnswer: 0,
      explanation: 'Explanation 1',
      difficulty: 'easy',
      topic: 'Algebra',
      attempts: 0,
      mastered: false,
    },
    {
      id: 'q2',
      question: 'Test question 2',
      options: ['A', 'B', 'C', 'D'],
      correctAnswer: 1,
      explanation: 'Explanation 2',
      difficulty: 'medium',
      topic: 'Geometry',
      attempts: 0,
      mastered: false,
    },
  ];

  describe('createPracticeSession', () => {
    it('should create a practice session from quiz questions', () => {
      const session = createPracticeSession({
        quizId: 'quiz-1',
        quizTitle: 'Test Quiz',
        topic: 'Math',
        questions: mockQuizQuestions,
      });

      expect(session.quizId).toBe('quiz-1');
      expect(session.quizTitle).toBe('Test Quiz');
      expect(session.topic).toBe('Math');
      expect(session.questions.length).toBe(2);
      expect(session.status).toBe('active');
      expect(session.currentIndex).toBe(0);
      expect(session.answers).toEqual([]);
      expect(session.mistakes).toEqual([]);
    });

    it('should apply custom practice config', () => {
      const session = createPracticeSession({
        quizId: 'quiz-1',
        quizTitle: 'Test Quiz',
        topic: 'Math',
        questions: mockQuizQuestions,
        practiceConfig: {
          untimed: false,
          maxAttemptsPerQuestion: 3,
        },
      });

      expect(session.config.untimed).toBe(false);
      expect(session.config.maxAttemptsPerQuestion).toBe(3);
    });

    it('should use default config when not provided', () => {
      const session = createPracticeSession({
        quizId: 'quiz-1',
        quizTitle: 'Test Quiz',
        topic: 'Math',
        questions: mockQuizQuestions,
      });

      expect(session.config.trackMistakes).toBe(true);
      expect(session.config.immediateFeedback).toBe(true);
    });

    it('should initialize questions with zero attempts', () => {
      const session = createPracticeSession({
        quizId: 'quiz-1',
        quizTitle: 'Test Quiz',
        topic: 'Math',
        questions: mockQuizQuestions,
      });

      session.questions.forEach((q) => {
        expect(q.attempts).toBe(0);
        expect(q.mastered).toBe(false);
      });
    });

    it('should include metadata in session', () => {
      const session = createPracticeSession({
        quizId: 'quiz-1',
        quizTitle: 'Test Quiz',
        topic: 'Math',
        questions: mockQuizQuestions,
        metadata: { difficulty: 'easy', courseId: 'course-1' },
      });

      expect(session.metadata?.difficulty).toBe('easy');
      expect(session.metadata?.courseId).toBe('course-1');
    });
  });

  describe('createPracticeResult', () => {
    it('should convert practice session to result', () => {
      const session: PracticeSession = {
        id: 'practice-1',
        quizId: 'quiz-1',
        quizTitle: 'Test Quiz',
        topic: 'Math',
        questions: mockPracticeQuestions,
        currentIndex: 2,
        startTime: Date.now(),
        endTime: Date.now(),
        config: {
          enabled: true,
          untimed: true,
          immediateFeedback: true,
          allowReview: true,
          trackMistakes: true,
          showHints: true,
          maxAttemptsPerQuestion: 0,
        },
        answers: [],
        mistakes: [],
        status: 'completed',
        metrics: {
          totalQuestions: 2,
          correctAnswers: 2,
          masteredQuestions: 2,
          needsPractice: 0,
          totalTimeSpent: 60,
          averageTimePerQuestion: 30,
          totalAttempts: 2,
          averageAttemptsPerQuestion: 1,
          topicsMastered: ['Algebra', 'Geometry'],
          topicsNeedingImprovement: [],
          improvementScore: 100,
        },
      };

      const result = createPracticeResult(session);

      expect(result.sessionId).toBe('practice-1');
      expect(result.quizId).toBe('quiz-1');
      expect(result.quizTitle).toBe('Test Quiz');
      expect(result.topic).toBe('Math');
      expect(result.status).toBe('completed');
      expect(result.metrics.masteredQuestions).toBe(2);
      expect(result.masteredQuestions.length).toBe(2);
    });
  });

  describe('analyzeMistakes', () => {
    it('should analyze mistakes correctly', () => {
      const mistakes: PracticeMistake[] = [
        {
          questionId: 'q1',
          incorrectAnswers: [1, 2],
          correctAnswer: 0,
          attempts: 2,
          eventuallyCorrect: false,
          totalTimeSpent: 30,
          difficulty: 'easy',
          topic: 'Algebra',
          timestamp: Date.now(),
        },
        {
          questionId: 'q2',
          incorrectAnswers: [0],
          correctAnswer: 1,
          attempts: 2,
          eventuallyCorrect: true,
          totalTimeSpent: 20,
          difficulty: 'medium',
          topic: 'Geometry',
          timestamp: Date.now(),
        },
      ];

      const analysis = analyzeMistakes(mistakes);

      expect(analysis.totalMistakes).toBe(2);
      expect(analysis.correctedMistakes).toBe(1);
      expect(analysis.persistentMistakes).toBe(1);
      expect(analysis.topicsNeedingPractice).toContain('Algebra');
      expect(analysis.suggestedTopics).toContain('Algebra');
    });

    it('should return empty analysis for no mistakes', () => {
      const analysis = analyzeMistakes([]);

      expect(analysis.totalMistakes).toBe(0);
      expect(analysis.correctedMistakes).toBe(0);
      expect(analysis.persistentMistakes).toBe(0);
      expect(analysis.topicsNeedingPractice).toEqual([]);
      expect(analysis.suggestedTopics).toEqual([]);
    });

    it('should analyze difficulty distribution', () => {
      const mistakes: PracticeMistake[] = [
        {
          questionId: 'q1',
          incorrectAnswers: [1],
          correctAnswer: 0,
          attempts: 1,
          eventuallyCorrect: false,
          totalTimeSpent: 10,
          difficulty: 'easy',
          timestamp: Date.now(),
        },
        {
          questionId: 'q2',
          incorrectAnswers: [0],
          correctAnswer: 1,
          attempts: 1,
          eventuallyCorrect: false,
          totalTimeSpent: 15,
          difficulty: 'medium',
          timestamp: Date.now(),
        },
        {
          questionId: 'q3',
          incorrectAnswers: [2],
          correctAnswer: 1,
          attempts: 1,
          eventuallyCorrect: false,
          totalTimeSpent: 20,
          difficulty: 'hard',
          timestamp: Date.now(),
        },
      ];

      const analysis = analyzeMistakes(mistakes);

      expect(analysis.difficultyAnalysis.easy).toBe(1);
      expect(analysis.difficultyAnalysis.medium).toBe(1);
      expect(analysis.difficultyAnalysis.hard).toBe(1);
    });
  });

  describe('generateLearningSuggestions', () => {
    it('should generate suggestions for mistakes', () => {
      const mistakes: PracticeMistake[] = [
        {
          questionId: 'q1',
          incorrectAnswers: [1],
          correctAnswer: 0,
          attempts: 1,
          eventuallyCorrect: false,
          totalTimeSpent: 10,
          difficulty: 'hard',
          topic: 'Algebra',
          timestamp: Date.now(),
        },
      ];

      const suggestions = generateLearningSuggestions(mistakes);

      expect(suggestions.length).toBeGreaterThan(0);
      expect(suggestions.some(s => s.includes('hard'))).toBe(true);
    });

    it('should return positive message for no mistakes', () => {
      const suggestions = generateLearningSuggestions([]);

      expect(suggestions).toContain('Excellent! No mistakes to review.');
    });

    it('should include corrected mistake encouragement', () => {
      const mistakes: PracticeMistake[] = [
        {
          questionId: 'q1',
          incorrectAnswers: [1],
          correctAnswer: 0,
          attempts: 2,
          eventuallyCorrect: true,
          totalTimeSpent: 20,
          difficulty: 'medium',
          topic: 'Algebra',
          timestamp: Date.now(),
        },
      ];

      const suggestions = generateLearningSuggestions(mistakes);

      expect(suggestions.some(s => s.includes('corrected'))).toBe(true);
    });
  });

  describe('generatePracticeFeedback', () => {
    it('should generate feedback for correct answer', () => {
      const feedback = generatePracticeFeedback({
        question: mockPracticeQuestions[0],
        userAnswer: 0,
        isCorrect: true,
        showEncouragement: false,
      });

      expect(feedback.questionId).toBe('q1');
      expect(feedback.isCorrect).toBe(true);
      expect(feedback.userAnswer).toBe(0);
      expect(feedback.correctAnswer).toBe(0);
      expect(feedback.suggestions.length).toBeGreaterThan(0);
    });

    it('should generate feedback for incorrect answer', () => {
      const feedback = generatePracticeFeedback({
        question: mockPracticeQuestions[0],
        userAnswer: 1,
        isCorrect: false,
        showEncouragement: true,
      });

      expect(feedback.isCorrect).toBe(false);
      expect(feedback.userAnswer).toBe(1);
      expect(feedback.showEncouragement).toBe(true);
      expect(feedback.encouragementMessage).toBeDefined();
      expect(feedback.suggestions.length).toBeGreaterThan(0);
    });

    it('should include difficulty-based suggestions', () => {
      const hardQuestion: PracticeQuestion = {
        ...mockPracticeQuestions[0],
        difficulty: 'hard',
      };

      const feedback = generatePracticeFeedback({
        question: hardQuestion,
        userAnswer: 1,
        isCorrect: false,
      });

      expect(
        feedback.suggestions.some(s => s.includes('challenging'))
      ).toBe(true);
    });

    it('should include topic in related topics', () => {
      const feedback = generatePracticeFeedback({
        question: mockPracticeQuestions[0],
        userAnswer: 1,
        isCorrect: false,
      });

      expect(feedback.relatedTopics).toContain('Algebra');
    });
  });

  describe('generateEncouragement', () => {
    it('should generate encouragement for high streak', () => {
      const encouragement = generateEncouragement({
        streak: 7,
        improvementScore: 70,
        mistakesCorrected: 2,
      });

      expect(encouragement).toContain('7-question streak');
    });

    it('should generate encouragement for high improvement score', () => {
      const encouragement = generateEncouragement({
        streak: 2,
        improvementScore: 85,
        mistakesCorrected: 1,
      });

      expect(encouragement).toContain('progress');
    });

    it('should generate encouragement for corrected mistakes', () => {
      const encouragement = generateEncouragement({
        streak: 1,
        improvementScore: 50,
        mistakesCorrected: 4,
      });

      expect(encouragement).toContain('corrected 4 mistakes');
    });

    it('should return null for low performance', () => {
      const encouragement = generateEncouragement({
        streak: 1,
        improvementScore: 40,
        mistakesCorrected: 0,
      });

      expect(encouragement).toBeNull();
    });
  });

  describe('calculateLearningVelocity', () => {
    it('should calculate questions per hour', () => {
      const sessions: PracticeSession[] = [
        {
          id: 'practice-1',
          quizId: 'quiz-1',
          quizTitle: 'Test Quiz',
          topic: 'Math',
          questions: mockPracticeQuestions,
          currentIndex: 2,
          startTime: Date.now() - 3600000, // 1 hour ago
          endTime: Date.now(),
          config: {
            enabled: true,
            untimed: true,
            immediateFeedback: true,
            allowReview: true,
            trackMistakes: true,
            showHints: true,
            maxAttemptsPerQuestion: 0,
          },
          answers: [
            {
              questionId: 'q1',
              selectedAnswer: 0,
              isCorrect: true,
              timeSpent: 30,
              attemptNumber: 1,
              timestamp: Date.now(),
              viewedExplanation: false,
            },
            {
              questionId: 'q2',
              selectedAnswer: 1,
              isCorrect: true,
              timeSpent: 45,
              attemptNumber: 1,
              timestamp: Date.now(),
              viewedExplanation: false,
            },
          ],
          mistakes: [],
          status: 'completed',
          metrics: {
            totalQuestions: 2,
            correctAnswers: 2,
            masteredQuestions: 2,
            needsPractice: 0,
            totalTimeSpent: 75,
            averageTimePerQuestion: 37,
            totalAttempts: 2,
            averageAttemptsPerQuestion: 1,
            topicsMastered: [],
            topicsNeedingImprovement: [],
            improvementScore: 100,
          },
        },
      ];

      const velocity = calculateLearningVelocity(sessions);

      expect(velocity).toBe(2); // 2 questions in 1 hour
    });

    it('should return 0 for no sessions', () => {
      const velocity = calculateLearningVelocity([]);

      expect(velocity).toBe(0);
    });
  });

  describe('calculateConsistencyScore', () => {
    it('should calculate consistency based on recent sessions', () => {
      const now = Date.now();
      const sessions: PracticeSession[] = [
        {
          id: 'practice-1',
          quizId: 'quiz-1',
          quizTitle: 'Test Quiz',
          topic: 'Math',
          questions: mockPracticeQuestions,
          currentIndex: 2,
          startTime: now - 86400000, // 1 day ago
          endTime: now,
          config: {
            enabled: true,
            untimed: true,
            immediateFeedback: true,
            allowReview: true,
            trackMistakes: true,
            showHints: true,
            maxAttemptsPerQuestion: 0,
          },
          answers: [],
          mistakes: [],
          status: 'completed',
          metrics: {
            totalQuestions: 2,
            correctAnswers: 0,
            masteredQuestions: 0,
            needsPractice: 0,
            totalTimeSpent: 0,
            averageTimePerQuestion: 0,
            totalAttempts: 0,
            averageAttemptsPerQuestion: 0,
            topicsMastered: [],
            topicsNeedingImprovement: [],
            improvementScore: 0,
          },
        },
      ];

      const score = calculateConsistencyScore(sessions);

      expect(score).toBeGreaterThan(0);
      expect(score).toBeLessThanOrEqual(100);
    });

    it('should return 0 for no sessions', () => {
      const score = calculateConsistencyScore([]);

      expect(score).toBe(0);
    });
  });

  describe('suggestPracticeConfig', () => {
    it('should suggest hints for low accuracy', () => {
      const config = suggestPracticeConfig({
        accuracy: 50,
        averageTime: 30,
        mistakesCount: 3,
      });

      expect(config.showHints).toBe(true);
      expect(config.immediateFeedback).toBe(true);
    });

    it('should suggest untimed for slow responses', () => {
      const config = suggestPracticeConfig({
        accuracy: 70,
        averageTime: 90,
        mistakesCount: 2,
      });

      expect(config.untimed).toBe(true);
    });

    it('should enable mistake tracking for many mistakes', () => {
      const config = suggestPracticeConfig({
        accuracy: 60,
        averageTime: 30,
        mistakesCount: 6,
      });

      expect(config.trackMistakes).toBe(true);
      expect(config.allowReview).toBe(true);
    });

    it('should return empty config for good performance', () => {
      const config = suggestPracticeConfig({
        accuracy: 85,
        averageTime: 30,
        mistakesCount: 1,
      });

      expect(Object.keys(config).length).toBe(0);
    });
  });

  describe('prioritizeQuestionsForPractice', () => {
    it('should prioritize questions with multiple attempts', () => {
      const questions: PracticeQuestion[] = [
        {
          ...mockPracticeQuestions[0],
          attempts: 4,
          mastered: false,
        },
        {
          ...mockPracticeQuestions[1],
          attempts: 1,
          mastered: false,
        },
      ];

      const prioritized = prioritizeQuestionsForPractice(questions);

      expect(prioritized[0].priority).toBe('high');
      expect(prioritized[0].reason).toContain('Multiple attempts');
      expect(prioritized[1].priority).toBe('medium');
    });

    it('should prioritize hard unmastered questions', () => {
      const questions: PracticeQuestion[] = [
        {
          ...mockPracticeQuestions[0],
          difficulty: 'hard',
          attempts: 1,
          mastered: false,
        },
      ];

      const prioritized = prioritizeQuestionsForPractice(questions);

      expect(prioritized[0].priority).toBe('high');
      expect(prioritized[0].reason).toContain('hard');
    });

    it('should deprioritize mastered questions', () => {
      const questions: PracticeQuestion[] = [
        {
          ...mockPracticeQuestions[0],
          attempts: 1,
          mastered: true,
        },
      ];

      const prioritized = prioritizeQuestionsForPractice(questions);

      expect(prioritized[0].priority).toBe('low');
    });
  });

  describe('validatePracticeSession', () => {
    it('should validate correct session', () => {
      const result = validatePracticeSession({
        questions: mockQuizQuestions,
      });

      expect(result.valid).toBe(true);
      expect(result.error).toBeUndefined();
    });

    it('should reject empty questions', () => {
      const result = validatePracticeSession({
        questions: [],
      });

      expect(result.valid).toBe(false);
      expect(result.error).toContain('No questions');
    });

    it('should reject too few questions', () => {
      const result = validatePracticeSession({
        questions: [mockQuizQuestions[0]],
      });

      expect(result.valid).toBe(false);
      expect(result.error).toContain('at least 3');
    });

    it('should reject invalid max attempts', () => {
      const result = validatePracticeSession({
        questions: mockQuizQuestions,
        practiceConfig: {
          maxAttemptsPerQuestion: 0,
        },
      });

      expect(result.valid).toBe(true); // 0 means unlimited, which is valid
    });

    it('should reject negative max attempts', () => {
      const result = validatePracticeSession({
        questions: mockQuizQuestions,
        practiceConfig: {
          maxAttemptsPerQuestion: -1,
        },
      });

      expect(result.valid).toBe(false);
      expect(result.error).toContain('at least 1');
    });
  });

  describe('isPracticeSessionComplete', () => {
    it('should return true when all questions answered', () => {
      const session: PracticeSession = {
        id: 'practice-1',
        quizId: 'quiz-1',
        quizTitle: 'Test Quiz',
        topic: 'Math',
        questions: mockPracticeQuestions,
        currentIndex: 2,
        startTime: Date.now(),
        config: {
          enabled: true,
          untimed: true,
          immediateFeedback: true,
          allowReview: true,
          trackMistakes: false,
          showHints: true,
          maxAttemptsPerQuestion: 0,
        },
        answers: [
          {
            questionId: 'q1',
            selectedAnswer: 0,
            isCorrect: true,
            timeSpent: 10,
            attemptNumber: 1,
            timestamp: Date.now(),
            viewedExplanation: false,
          },
          {
            questionId: 'q2',
            selectedAnswer: 1,
            isCorrect: true,
            timeSpent: 15,
            attemptNumber: 1,
            timestamp: Date.now(),
            viewedExplanation: false,
          },
        ],
        mistakes: [],
        status: 'active',
        metrics: {
          totalQuestions: 2,
          correctAnswers: 2,
          masteredQuestions: 2,
          needsPractice: 0,
          totalTimeSpent: 25,
          averageTimePerQuestion: 12,
          totalAttempts: 2,
          averageAttemptsPerQuestion: 1,
          topicsMastered: [],
          topicsNeedingImprovement: [],
          improvementScore: 100,
        },
      };

      const complete = isPracticeSessionComplete(session);

      expect(complete).toBe(true);
    });

    it('should check mistakes when tracking enabled', () => {
      const session: PracticeSession = {
        id: 'practice-1',
        quizId: 'quiz-1',
        quizTitle: 'Test Quiz',
        topic: 'Math',
        questions: mockPracticeQuestions,
        currentIndex: 2,
        startTime: Date.now(),
        config: {
          enabled: true,
          untimed: true,
          immediateFeedback: true,
          allowReview: true,
          trackMistakes: true,
          showHints: true,
          maxAttemptsPerQuestion: 0,
        },
        answers: [
          {
            questionId: 'q1',
            selectedAnswer: 0,
            isCorrect: true,
            timeSpent: 10,
            attemptNumber: 1,
            timestamp: Date.now(),
            viewedExplanation: false,
          },
          {
            questionId: 'q2',
            selectedAnswer: 0,
            isCorrect: false,
            timeSpent: 15,
            attemptNumber: 1,
            timestamp: Date.now(),
            viewedExplanation: false,
          },
        ],
        mistakes: [
          {
            questionId: 'q2',
            incorrectAnswers: [0],
            correctAnswer: 1,
            attempts: 1,
            eventuallyCorrect: false,
            totalTimeSpent: 15,
            difficulty: 'medium',
            topic: 'Geometry',
            timestamp: Date.now(),
          },
        ],
        status: 'active',
        metrics: {
          totalQuestions: 2,
          correctAnswers: 1,
          masteredQuestions: 1,
          needsPractice: 1,
          totalTimeSpent: 25,
          averageTimePerQuestion: 12,
          totalAttempts: 2,
          averageAttemptsPerQuestion: 1,
          topicsMastered: [],
          topicsNeedingImprovement: ['Geometry'],
          improvementScore: 50,
        },
      };

      const complete = isPracticeSessionComplete(session);

      expect(complete).toBe(false); // Not all mistakes corrected
    });

    it('should return true when all questions mastered', () => {
      const session: PracticeSession = {
        id: 'practice-1',
        quizId: 'quiz-1',
        quizTitle: 'Test Quiz',
        topic: 'Math',
        questions: [
          { ...mockPracticeQuestions[0], mastered: true },
          { ...mockPracticeQuestions[1], mastered: true },
        ],
        currentIndex: 2,
        startTime: Date.now(),
        config: {
          enabled: true,
          untimed: true,
          immediateFeedback: true,
          allowReview: true,
          trackMistakes: false,
          showHints: true,
          maxAttemptsPerQuestion: 0,
        },
        answers: [],
        mistakes: [],
        status: 'active',
        metrics: {
          totalQuestions: 2,
          correctAnswers: 2,
          masteredQuestions: 2,
          needsPractice: 0,
          totalTimeSpent: 0,
          averageTimePerQuestion: 0,
          totalAttempts: 0,
          averageAttemptsPerQuestion: 0,
          topicsMastered: [],
          topicsNeedingImprovement: [],
          improvementScore: 100,
        },
      };

      const complete = isPracticeSessionComplete(session);

      expect(complete).toBe(true);
    });
  });
});
