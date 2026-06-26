/**
 * Quiz Hint System Types
 *
 * Manages hint functionality including:
 * - Hint availability and limits
 * - Hint usage tracking
 * - Score penalties for hints
 * - Hint content and display
 */

export interface QuizHint {
  id: string;
  questionId: string | number;
  text: string;
  type?: 'text' | 'formula' | 'example' | 'partial';
  penalty?: number; // Percentage or points to deduct
  order?: number; // For multiple hints per question
}

export interface HintUsage {
  questionId: string | number;
  hintId: string;
  usedAt: number; // timestamp
  penaltyApplied: number;
}

export interface HintState {
  hintsUsed: HintUsage[];
  totalPenalty: number;
  remainingHints: number; // Global hint limit for quiz
  hintsPerQuestion: number; // Limit per question
}

export interface HintConfig {
  maxHintsPerQuiz: number;
  maxHintsPerQuestion: number;
  defaultPenalty: number; // Percentage or points
  allowMultipleHints: boolean;
  showHintCount: boolean;
}

export interface HintButtonProps {
  questionId: string | number;
  hints: QuizHint[];
  onHintUsed: (hint: QuizHint, penalty: number) => void;
  disabled?: boolean;
  remainingHints?: number;
  usedHintIds?: string[];
  accessibilityLabel?: string;
}

export interface HintModalProps {
  visible: boolean;
  onClose: () => void;
  hints: QuizHint[];
  usedHintIds: string[];
  onHintSelect: (hint: QuizHint) => void;
  questionId: string | number;
  remainingHints?: number;
}

// Default configuration
export const DEFAULT_HINT_CONFIG: HintConfig = {
  maxHintsPerQuiz: 5,
  maxHintsPerQuestion: 2,
  defaultPenalty: 10, // 10% penalty per hint
  allowMultipleHints: true,
  showHintCount: true,
};

// Hint types for categorization
export type HintType = 'text' | 'formula' | 'example' | 'partial';

// Hint penalty calculation result
export interface HintPenaltyResult {
  originalPoints: number;
  penalty: number;
  finalPoints: number;
  penaltyPercentage: number;
}
