/**
 * Quiz Cheat Detection Hook
 *
 * Custom hook for integrating cheat detection into quiz screens
 * Manages cheat detection service and warning display
 */

import { useState, useCallback, useRef } from 'react';
import { Alert } from 'react-native';
import CheatDetectionService from '@/services/cheatDetectionService';
import type { CheatWarning, CheatPenalty, QuizCheatReport } from '@/types/cheatDetection';

interface UseQuizCheatDetectionOptions {
  quizId: string;
  enabled?: boolean;
  maxTabSwitches?: number;
  maxScreenshots?: number;
  onQuizCancelled?: (reason: string) => void;
  onPenaltyApplied?: (penalty: CheatPenalty) => void;
}

interface CheatDetectionState {
  isActive: boolean;
  isCancelled: boolean;
  currentWarning: CheatWarning | null;
  warningCount: number;
  integrityScore: number;
}

export function useQuizCheatDetection(options: UseQuizCheatDetectionOptions) {
  const {
    quizId,
    enabled = true,
    maxTabSwitches = 3,
    maxScreenshots = 2,
    onQuizCancelled,
    onPenaltyApplied
  } = options;

  const [cheatState, setCheatState] = useState<CheatDetectionState>({
    isActive: false,
    isCancelled: false,
    currentWarning: null,
    warningCount: 0,
    integrityScore: 100
  });

  const serviceRef = useRef<CheatDetectionService | null>(null);

  // Initialize cheat detection
  const initialize = useCallback(async () => {
    if (!enabled) {
      return;
    }

    try {
      const service = new CheatDetectionService({
        enabled: true,
        maxTabSwitches,
        maxScreenshots,
        minTimePerQuestion: 2000,
        maxTimeDeviation: 2.5,
        rapidSelectionThreshold: 3,
        warnAfterWarnings: 2,
        enableAutoCancel: true,
        pointDeductionPerViolation: 5
      });

      serviceRef.current = service;

      await service.initialize(quizId, {
        onWarning: handleWarning,
        onPenalty: handlePenalty,
        onCancelled: handleCancellation
      });

      setCheatState(prev => ({
        ...prev,
        isActive: true
      }));
    } catch (error) {
      console.error('Failed to initialize cheat detection:', error);
    }
  }, [enabled, maxTabSwitches, maxScreenshots, quizId]);

  // Handle warning
  const handleWarning = useCallback((warning: CheatWarning) => {
    setCheatState(prev => ({
      ...prev,
      currentWarning: warning,
      warningCount: prev.warningCount + 1
    }));
  }, []);

  // Handle penalty
  const handlePenalty = useCallback((penalty: CheatPenalty) => {
    if (onPenaltyApplied) {
      onPenaltyApplied(penalty);
    }

    // Show alert for point deductions
    if (penalty.type === 'POINT_DEDUCTION') {
      Alert.alert(
        'Penalty Applied',
        penalty.message,
        [{ text: 'OK', style: 'default' }]
      );
    }
  }, [onPenaltyApplied]);

  // Handle cancellation
  const handleCancellation = useCallback((reason: string) => {
    setCheatState(prev => ({
      ...prev,
      isCancelled: true,
      isActive: false
    }));

    if (onQuizCancelled) {
      onQuizCancelled(reason);
    }
  }, [onQuizCancelled]);

  // Start question timing
  const startQuestion = useCallback((questionIndex: number) => {
    serviceRef.current?.startQuestion(questionIndex);
  }, []);

  // Record answer
  const recordAnswer = useCallback(async (questionIndex: number, answer: string) => {
    await serviceRef.current?.recordAnswer(questionIndex, answer);
  }, []);

  // Record screenshot
  const recordScreenshot = useCallback(async () => {
    await serviceRef.current?.recordScreenshot();
  }, []);

  // Get integrity score
  const getIntegrityScore = useCallback(async (totalQuestions: number): Promise<number> => {
    if (!serviceRef.current) return 100;

    const score = await serviceRef.current.getIntegrityScore(totalQuestions);
    setCheatState(prev => ({ ...prev, integrityScore: score }));

    return score;
  }, []);

  // Get cheat report
  const getReport = useCallback(async (): Promise<QuizCheatReport | null> => {
    return serviceRef.current?.getReport() || null;
  }, []);

  // Dismiss warning
  const dismissWarning = useCallback(() => {
    setCheatState(prev => ({
      ...prev,
      currentWarning: null
    }));
  }, []);

  // Stop cheat detection
  const stop = useCallback(async () => {
    if (serviceRef.current) {
      await serviceRef.current.stop();
      serviceRef.current = null;
    }

    setCheatState(prev => ({
      ...prev,
      isActive: false
    }));
  }, []);

  // Cancel quiz
  const cancelQuiz = useCallback(async (reason: string) => {
    await serviceRef.current?.cancelQuiz(reason);
  }, []);

  return {
    initialize,
    startQuestion,
    recordAnswer,
    recordScreenshot,
    getIntegrityScore,
    getReport,
    dismissWarning,
    stop,
    cancelQuiz,
    cheatState,
    isCheatDetectionEnabled: enabled
  };
}
