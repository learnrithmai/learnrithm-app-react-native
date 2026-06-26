/**
 * Difficulty Badge Test Utilities
 *
 * Helper functions and utilities for testing difficulty badge components:
 * - Test data generation
 * - Mock objects creation
 * - Test scenarios setup
 * - Assertion helpers
 */

import { fireEvent } from '@testing-library/react-native';
import { DifficultyLevel } from '@/components/DifficultyBadge';

// ============================================================================
// TEST DATA GENERATORS
// ============================================================================

/**
 * Generate test quiz data with difficulty
 */
export function generateTestQuizData(difficulty: DifficultyLevel = 'medium') {
  return {
    id: `quiz-${Date.now()}`,
    title: `Test ${difficulty} Quiz`,
    type: 'topic' as const,
    subject: 'Mathematics',
    difficulty,
    questionCount: 10,
    timeLimit: 600,
    createdAt: new Date().toISOString(),
  };
}

/**
 * Generate test question data with difficulty
 */
export function generateTestQuestionData(difficulty: DifficultyLevel = 'medium') {
  return {
    id: `q-${Date.now()}`,
    quizId: `quiz-${Date.now()}`,
    type: 'multiple-choice' as const,
    question: `Test ${difficulty} question`,
    options: ['Option A', 'Option B', 'Option C', 'Option D'],
    correctAnswer: 0,
    explanation: 'Test explanation',
    difficulty,
    topic: 'Test Topic',
    points: difficulty === 'easy' ? 10 : difficulty === 'medium' ? 15 : 20,
  };
}

/**
 * Generate test quiz results with difficulty breakdown
 */
export function generateTestQuizResults(difficulty: DifficultyLevel = 'medium') {
  return {
    quizId: `quiz-${Date.now()}`,
    score: 80,
    percentage: 80,
    correctAnswers: 8,
    incorrectAnswers: 2,
    skippedAnswers: 0,
    timeTaken: 300,
    maxStreak: 5,
    totalPoints: 120,
    completedAt: new Date().toISOString(),
    answers: [],
  };
}

// ============================================================================
// MOCK OBJECTS CREATION
// ============================================================================

/**
 * Create mock difficulty badge props
 */
export function createMockBadgeProps(
  difficulty: DifficultyLevel = 'medium',
  overrides: any = {}
) {
  return {
    difficulty,
    size: 'medium' as const,
    showIcon: true,
    showLabel: true,
    showPoints: false,
    enhanced: true,
    interactive: false,
    testID: 'test-difficulty-badge',
    ...overrides,
  };
}

/**
 * Create mock difficulty explanation modal props
 */
export function createMockModalProps(overrides: any = {}) {
  return {
    visible: true,
    onClose: jest.fn(),
    selectedDifficulty: 'medium' as DifficultyLevel,
    testID: 'test-difficulty-modal',
    ...overrides,
  };
}

/**
 * Create mock quiz metadata with difficulty
 */
export function createMockQuizMetadata(difficulty: DifficultyLevel = 'medium') {
  return {
    quizType: 'topic' as const,
    topicsCovered: ['Mathematics', 'Algebra'],
    totalQuestions: 10,
    difficulty,
  };
}

// ============================================================================
// TEST SCENARIOS SETUP
// ============================================================================

/**
 * Setup basic difficulty badge test scenario
 */
export function setupBadgeTestScenario(difficulty: DifficultyLevel = 'medium') {
  const props = createMockBadgeProps(difficulty);
  const testData = generateTestQuizData(difficulty);

  return {
    props,
    testData,
    expectedColor: getDifficultyColor(difficulty),
    expectedLabel: getDifficultyLabel(difficulty),
    expectedMultiplier: getDifficultyMultiplier(difficulty),
  };
}

/**
 * Setup interactive badge test scenario
 */
export function setupInteractiveBadgeScenario(difficulty: DifficultyLevel = 'medium') {
  const onPress = jest.fn();
  const props = createMockBadgeProps(difficulty, {
    interactive: true,
    onPress,
  });

  return {
    props,
    onPress,
    userInteraction: () => fireEvent.press(getByTestId('test-difficulty-badge')),
  };
}

/**
 * Setup modal test scenario
 */
export function setupModalTestScenario(selectedDifficulty?: DifficultyLevel) {
  const onClose = jest.fn();
  const props = createMockModalProps({
    selectedDifficulty,
    onClose,
  });

  return {
    props,
    onClose,
    closeModal: () => fireEvent.press(getByTestId('close-button')),
    confirmGotIt: () => fireEvent.press(getByTestId('got-it-button')),
  };
}

// ============================================================================
// ASSERTION HELPERS
// ============================================================================

/**
 * Assert difficulty badge renders correctly
 */
export function assertBadgeRenders(component: any, difficulty: DifficultyLevel) {
  expect(component.getByTestId('test-difficulty-badge')).toBeTruthy();
  expect(component.getByText(getDifficultyLabel(difficulty))).toBeTruthy();
}

/**
 * Assert difficulty badge has correct styling
 */
export function assertBadgeStyling(component: any, difficulty: DifficultyLevel) {
  const badge = component.getByTestId('test-difficulty-badge');
  expect(badge).toBeTruthy();
}

/**
 * Assert modal renders correctly
 */
export function assertModalRenders(component: any) {
  expect(component.getByTestId('test-difficulty-modal')).toBeTruthy();
  expect(component.getByText('Understanding Difficulty Levels')).toBeTruthy();
}

/**
 * Assert modal shows all difficulty levels
 */
export function assertModalShowsAllDifficulties(component: any) {
  expect(component.getByText('Easy')).toBeTruthy();
  expect(component.getByText('Medium')).toBeTruthy();
  expect(component.getByText('Hard')).toBeTruthy();
}

/**
 * Assert modal highlights selected difficulty
 */
export function assertModalHighlightsDifficulty(component: any, difficulty: DifficultyLevel) {
  expect(component.getByTestId(`difficulty-${difficulty}`)).toBeTruthy();
}

// ============================================================================
// UTILITY FUNCTIONS
// ============================================================================

/**
 * Get difficulty color
 */
export function getDifficultyColor(difficulty: DifficultyLevel): string {
  const colors = {
    easy: '#4CAF50',
    medium: '#FF9800',
    hard: '#F44336',
  };
  return colors[difficulty];
}

/**
 * Get difficulty label
 */
export function getDifficultyLabel(difficulty: DifficultyLevel): string {
  const labels = {
    easy: 'Easy',
    medium: 'Medium',
    hard: 'Hard',
  };
  return labels[difficulty];
}

/**
 * Get difficulty points multiplier
 */
export function getDifficultyMultiplier(difficulty: DifficultyLevel): string {
  const multipliers = {
    easy: '1x',
    medium: '1.5x',
    hard: '2x',
  };
  return multipliers[difficulty];
}

/**
 * Get difficulty description
 */
export function getDifficultyDescription(difficulty: DifficultyLevel): string {
  const descriptions = {
    easy: 'Build confidence with fundamental concepts',
    medium: 'Challenge yourself with intermediate problems',
    hard: 'Push your limits with advanced challenges',
  };
  return descriptions[difficulty];
}

/**
 * Check if difficulty is valid
 */
export function isValidDifficulty(difficulty: string): difficulty is DifficultyLevel {
  return ['easy', 'medium', 'hard'].includes(difficulty);
}

/**
 * Get all difficulty levels
 */
export function getAllDifficultyLevels(): DifficultyLevel[] {
  return ['easy', 'medium', 'hard'];
}

/**
 * Get difficulty test scenarios
 */
export function getDifficultyTestScenarios() {
  return getAllDifficultyLevels().map(difficulty => ({
    difficulty,
    label: getDifficultyLabel(difficulty),
    color: getDifficultyColor(difficulty),
    multiplier: getDifficultyMultiplier(difficulty),
    description: getDifficultyDescription(difficulty),
  }));
}
