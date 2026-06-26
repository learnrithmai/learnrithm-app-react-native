/**
 * StreakFreezeIntegration Component
 *
 * Complete integration component for streak freeze functionality in quiz screens.
 * Combines all freeze-related UI elements and manages activation flow.
 *
 * Features:
 * - Freeze activation button
 * - Active freeze indicator
 * - Activation confirmation modal
 * - Wrong answer freeze prompt
 * - Auto-activation suggestions
 * - Usage tracking
 * - Haptic feedback
 */

import React, { useState, useEffect, useCallback } from 'react';
import { View, StyleSheet, Alert } from 'react-native';
import { useStreakTracker } from '@/hooks/useStreakTracker';
import StreakFreezeButton from './StreakFreezeButton';
import StreakFreezeActivationModal from './StreakFreezeActivationModal';
import StreakFreezeActiveIndicator from './StreakFreezeActiveIndicator';
import { QuizStreakState, FreezeInventory } from '@/types/quizStreak';
import * as Haptics from 'expo-haptics';

// ============================================================================
// TYPES
// ============================================================================

interface StreakFreezeIntegrationProps {
  autoLoad?: boolean;
  showActivationButton?: boolean;
  showActiveIndicator?: boolean;
  compactMode?: boolean;
  onFreezeActivated?: (success: boolean) => void;
  onFreezeExpired?: () => void;
  onStreakLost?: (finalStreak: number) => void;
}

// ============================================================================
// MAIN COMPONENT
// ============================================================================

const StreakFreezeIntegration: React.FC<StreakFreezeIntegrationProps> = ({
  autoLoad = true,
  showActivationButton = true,
  showActiveIndicator = true,
  compactMode = false,
  onFreezeActivated,
  onFreezeExpired,
  onStreakLost,
}) => {
  const {
    streakState,
    freezeInventory,
    processAnswer,
    activateFreeze,
    resetStreak,
    getCurrentStreak,
    getStreakTier,
    getBonusMultiplier,
    isFreezeActive,
    hasAvailableFreezes,
    isLoading,
    calculateTotalPoints,
  } = useStreakTracker(autoLoad);

  const [showActivationModal, setShowActivationModal] = useState(false);
  const [selectedFreeze, setSelectedFreeze] = useState<string | null>(null);
  const [showWrongAnswerPrompt, setShowWrongAnswerPrompt] = useState(false);
  const [lastAnswerWasWrong, setLastAnswerWasWrong] = useState(false);

  // Track wrong answers for auto-prompt
  useEffect(() => {
    if (lastAnswerWasWrong && !isFreezeActive() && hasAvailableFreezes()) {
      // Show prompt after wrong answer if freeze is available
      const timer = setTimeout(() => {
        setShowWrongAnswerPrompt(true);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      }, 1000);

      return () => clearTimeout(timer);
    }
  }, [lastAnswerWasWrong]);

  // Handle freeze activation
  const handleActivateFreeze = useCallback(async (freezeId?: string) => {
    if (isFreezeActive() || !hasAvailableFreezes()) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      return;
    }

    // If no specific freeze selected, show selector or use first available
    if (!freezeId) {
      const availableFreezes = freezeInventory.availableFreezes.filter(
        (f) => f.quantity > 0
      );

      if (availableFreezes.length === 0) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        return;
      }

      // If multiple available, show modal for selection
      if (availableFreezes.length > 1) {
        setSelectedFreeze(null);
        setShowActivationModal(true);
        return;
      }

      freezeId = availableFreezes[0].freezeId;
    }

    // Show confirmation modal
    const freeze = freezeInventory.availableFreezes.find(
      (f) => f.freezeId === freezeId
    );

    if (freeze) {
      setSelectedFreeze(freezeId);
      setShowActivationModal(true);
    }
  }, [freezeInventory, isFreezeActive, hasAvailableFreezes]);

  // Confirm freeze activation
  const handleConfirmActivation = useCallback(async () => {
    if (!selectedFreeze) return;

    try {
      const result = await activateFreeze(selectedFreeze);

      if (result.success) {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
        setShowActivationModal(false);
        setShowWrongAnswerPrompt(false);
        setSelectedFreeze(null);
        onFreezeActivated?.(true);
      } else {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        Alert.alert('Activation Failed', result.message);
        onFreezeActivated?.(false);
      }
    } catch (error) {
      console.error('Error activating freeze:', error);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert('Error', 'Failed to activate freeze. Please try again.');
      onFreezeActivated?.(false);
    }
  }, [selectedFreeze, activateFreeze, onFreezeActivated]);

  // Cancel activation
  const handleCancelActivation = useCallback(() => {
    setShowActivationModal(false);
    setSelectedFreeze(null);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }, []);

  // Process answer through streak tracker
  const handleProcessAnswer = useCallback(async (
    isCorrect: boolean,
    basePoints: number = 100
  ) => {
    setLastAnswerWasWrong(!isCorrect);

    const result = await processAnswer(isCorrect, basePoints);

    // Handle streak lost event
    if (!isCorrect && !isFreezeActive()) {
      onStreakLost?.(streakState.currentStreak);
    }

    // Handle freeze expired event
    if (streakState.freezeActive && !result.freezeActive) {
      onFreezeExpired?.();
    }

    return result;
  }, [processAnswer, streakState, isFreezeActive, onStreakLost, onFreezeExpired]);

  // Get selected freeze for modal
  const getSelectedFreeze = () => {
    if (!selectedFreeze) return null;

    const freeze = freezeInventory.availableFreezes.find(
      (f) => f.freezeId === selectedFreeze
    );

    return freeze || freezeInventory.availableFreezes[0] || null;
  };

  return (
    <View style={styles.container}>
      {/* Active Freeze Indicator */}
      {showActiveIndicator && streakState.freezeActive && (
        <StreakFreezeActiveIndicator
          isActive={streakState.freezeActive}
          activeFreeze={freezeInventory.activeFreeze}
          remainingTurns={streakState.freezeRemainingTurns}
          currentStreak={streakState.currentStreak}
          compact={compactMode}
          showWarning={true}
        />
      )}

      {/* Freeze Activation Button */}
      {showActivationButton && !streakState.freezeActive && (
        <StreakFreezeButton
          inventory={freezeInventory}
          onActivate={handleActivateFreeze}
          isLoading={isLoading}
          showStats={true}
          showFreezeSelector={true}
          compact={compactMode}
          style={styles.activationButton}
        />
      )}

      {/* Activation Confirmation Modal */}
      <StreakFreezeActivationModal
        visible={showActivationModal}
        freeze={getSelectedFreeze()}
        inventory={freezeInventory}
        onConfirm={handleConfirmActivation}
        onCancel={handleCancelActivation}
        currentStreak={streakState.currentStreak}
        streakTier={streakState.streakTier}
      />

      {/* Wrong Answer Freeze Prompt */}
      {showWrongAnswerPrompt && !streakState.freezeActive && hasAvailableFreezes() && (
        <StreakFreezeActivationModal
          visible={showWrongAnswerPrompt}
          freeze={freezeInventory.availableFreezes[0]}
          inventory={freezeInventory}
          onConfirm={handleConfirmActivation}
          onCancel={() => {
            setShowWrongAnswerPrompt(false);
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          }}
          currentStreak={streakState.currentStreak}
          streakTier={streakState.streakTier}
        />
      )}
    </View>
  );
};

// ============================================================================
// EXPORT HOOK
// ============================================================================

export const useStreakFreezeIntegration = () => {
  const [isActive, setIsActive] = useState(false);
  const [remainingTurns, setRemainingTurns] = useState(0);

  const handleFreezeActivated = (success: boolean) => {
    if (success) {
      setIsActive(true);
      // You would get remaining turns from the actual hook
    }
  };

  const handleFreezeExpired = () => {
    setIsActive(false);
    setRemainingTurns(0);
  };

  return {
    isActive,
    remainingTurns,
    handleFreezeActivated,
    handleFreezeExpired,
  };
};

// ============================================================================
// STYLES
// ============================================================================

const styles = StyleSheet.create({
  container: {
    position: 'relative',
    zIndex: 100,
  },
  activationButton: {
    margin: Spacing.sm,
  },
});

export default StreakFreezeIntegration;