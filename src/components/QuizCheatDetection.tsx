/**
 * Quiz Cheat Detection Integration Component
 *
 * Component that integrates cheat detection into quiz screens
 * Displays warnings and manages cheat detection lifecycle
 */

import React, { useEffect, useState } from 'react';
import { View, StyleSheet } from 'react-native';
import { CheatWarningModal } from './CheatWarningModal';
import type { CheatWarning, CheatPenalty, QuizCheatReport } from '@/types/cheatDetection';

interface QuizCheatDetectionProps {
  children: React.ReactNode;
  quizId: string;
  enabled?: boolean;
  maxTabSwitches?: number;
  maxScreenshots?: number;
  onQuizCancelled?: (reason: string) => void;
  onPenaltyApplied?: (penalty: CheatPenalty) => void;
  onIntegrityScoreChange?: (score: number) => void;
  onReportGenerated?: (report: QuizCheatReport) => void;
  totalQuestions?: number;
}

interface CheatDetectionState {
  isActive: boolean;
  isCancelled: boolean;
  currentWarning: CheatWarning | null;
  warningCount: number;
  integrityScore: number;
}

export function QuizCheatDetection({
  children,
  quizId,
  enabled = true,
  maxTabSwitches = 3,
  maxScreenshots = 2,
  onQuizCancelled,
  onPenaltyApplied,
  onIntegrityScoreChange,
  onReportGenerated,
  totalQuestions = 10
}: QuizCheatDetectionProps) {
  const [cheatState, setCheatState] = useState<CheatDetectionState>({
    isActive: false,
    isCancelled: false,
    currentWarning: null,
    warningCount: 0,
    integrityScore: 100
  });

  const [service, setService] = useState<any>(null);

  useEffect(() => {
    if (!enabled) {
      return;
    }

    let mounted = true;
    let currentService: any = null;

    const initializeCheatDetection = async () => {
      try {
        // Dynamic import to avoid circular dependencies
        const CheatDetectionService = (await import('@/services/cheatDetectionService')).default;

        const cheatService = new CheatDetectionService({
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

        await cheatService.initialize(quizId, {
          onWarning: (warning: CheatWarning) => {
            if (mounted) {
              setCheatState(prev => ({
                ...prev,
                currentWarning: warning,
                warningCount: prev.warningCount + 1
              }));
            }
          },
          onPenalty: (penalty: CheatPenalty) => {
            if (onPenaltyApplied) {
              onPenaltyApplied(penalty);
            }
          },
          onCancelled: (reason: string) => {
            if (mounted) {
              setCheatState(prev => ({
                ...prev,
                isCancelled: true,
                isActive: false
              }));

              if (onQuizCancelled) {
                onQuizCancelled(reason);
              }
            }
          }
        });

        if (mounted) {
          currentService = cheatService;
          setService(cheatService);
          setCheatState(prev => ({ ...prev, isActive: true }));
        }
      } catch (error) {
        console.error('Failed to initialize cheat detection:', error);
      }
    };

    initializeCheatDetection();

    return () => {
      mounted = false;
      if (currentService) {
        currentService.stop();
      }
    };
  }, [enabled, maxTabSwitches, maxScreenshots, quizId, onQuizCancelled, onPenaltyApplied]);

  // Update integrity score periodically
  useEffect(() => {
    if (!service || !enabled) return;

    const updateScore = async () => {
      try {
        const score = await service.getIntegrityScore(totalQuestions);
        if (onIntegrityScoreChange) {
          onIntegrityScoreChange(score);
        }
        setCheatState(prev => ({ ...prev, integrityScore: score }));
      } catch (error) {
        console.error('Failed to update integrity score:', error);
      }
    };

    // Update score every 10 seconds
    const interval = setInterval(updateScore, 10000);

    return () => clearInterval(interval);
  }, [service, enabled, totalQuestions, onIntegrityScoreChange]);

  const handleWarningDismiss = async () => {
    setCheatState(prev => ({ ...prev, currentWarning: null }));
  };

  const handleStartQuestion = (questionIndex: number) => {
    if (service && !cheatState.isCancelled) {
      service.startQuestion(questionIndex);
    }
  };

  const handleRecordAnswer = async (questionIndex: number, answer: string) => {
    if (service && !cheatState.isCancelled) {
      await service.recordAnswer(questionIndex, answer);
    }
  };

  const handleRecordScreenshot = async () => {
    if (service && !cheatState.isCancelled) {
      await service.recordScreenshot();
    }
  };

  const handleGetReport = async (): Promise<QuizCheatReport | null> => {
    if (!service) return null;

    try {
      const report = await service.getReport();
      if (onReportGenerated && report) {
        onReportGenerated(report);
      }
      return report;
    } catch (error) {
      console.error('Failed to get cheat report:', error);
      return null;
    }
  };

  const handleStop = async () => {
    if (service) {
      await service.stop();
    }
  };

  // If quiz was cancelled, don't render children
  if (cheatState.isCancelled) {
    return (
      <View style={styles.cancelledContainer}>
        {/* Could show cancellation screen here */}
      </View>
    );
  }

  return (
    <>
      {children}
      {cheatState.currentWarning && (
        <CheatWarningModal
          visible={!!cheatState.currentWarning}
          warning={cheatState.currentWarning}
          onDismiss={handleWarningDismiss}
          autoDismiss={cheatState.currentWarning.severity === 'LOW'}
        />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  cancelledContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20
  }
});

// Export hook for easier integration
export function useQuizCheatDetectionAPI() {
  const [api, setApi] = useState<{
    startQuestion: (index: number) => void;
    recordAnswer: (index: number, answer: string) => Promise<void>;
    recordScreenshot: () => Promise<void>;
    getReport: () => Promise<QuizCheatReport | null>;
    stop: () => Promise<void>;
  } | null>(null);

  useEffect(() => {
    // This will be set by the QuizCheatDetection component
    // For now, return a placeholder
    setApi({
      startQuestion: () => {},
      recordAnswer: async () => {},
      recordScreenshot: async () => {},
      getReport: async () => null,
      stop: async () => {}
    });
  }, []);

  return api;
}
