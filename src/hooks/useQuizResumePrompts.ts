/**
 * Quiz Resume Prompts Hook
 *
 * Specialized hook for managing intelligent resume prompts and UI integration:
 * - Context-aware resume prompts
 * - Smart resume recommendations
 * - User decision tracking
 * - A/B testing support for prompt strategies
 * - Progressive disclosure of resume options
 */

import { useState, useEffect, useCallback } from 'react';
import { useEnhancedQuizProgressPersistence, ResumePromptContext } from './useEnhancedQuizProgressPersistence';

// ============================================================================
// TYPES
// ============================================================================

export interface ResumePromptOptions {
  showProgress: boolean;
  showTimeRemaining: boolean;
  showScore: boolean;
  showRecommendation: boolean;
  allowManualChoice: boolean;
  showExplanation: boolean;
}

export interface ResumeDecision {
  quizId: string;
  decision: 'resume' | 'restart' | 'discard';
  timestamp: number;
  context: ResumePromptContext;
  timeToDecision: number; // Time from prompt to decision
}

export interface PromptStrategy {
  id: string;
  name: string;
  description: string;
  shouldShow: (context: ResumePromptContext) => boolean;
  promptText: (context: ResumePromptContext) => string;
  options: string[];
  defaultAction: 'resume' | 'restart' | 'discard';
}

export interface UseQuizResumePromptsReturn {
  // Prompt State
  shouldShowPrompt: boolean;
  promptContext: ResumePromptContext | null;
  isPromptVisible: boolean;
  selectedStrategy: PromptStrategy | null;

  // Prompt Configuration
  configurePrompts: (options: Partial<ResumePromptOptions>) => void;
  getPromptOptions: () => ResumePromptOptions;

  // Prompt Display
  showPrompt: () => void;
  hidePrompt: () => void;
  getPromptText: () => string;
  getPromptOptionsButtons: () => { label: string; action: string; recommended?: boolean }[];

  // User Decisions
  makeDecision: (decision: 'resume' | 'restart' | 'discard') => Promise<void>;
  recordDecision: (decision: 'resume' | 'restart' | 'discard') => void;

  // Strategy Management
  setStrategy: (strategy: PromptStrategy) => void;
  getAvailableStrategies: () => PromptStrategy[];
  testStrategy: (strategy: PromptStrategy) => Promise<void>;

  // Analytics
  getDecisionHistory: (quizId?: string) => ResumeDecision[];
  getDecisionStats: () => {
    totalDecisions: number;
    resumeRate: number;
    restartRate: number;
    discardRate: number;
    averageDecisionTime: number;
  };
}

// ============================================================================
// PROMPT STRATEGIES
// ============================================================================

const PROMPT_STRATEGIES: PromptStrategy[] = [
  {
    id: 'progress-based',
    name: 'Progress-Based',
    description: 'Shows prompt based on completion percentage',
    shouldShow: (context) => context.completionPercentage >= 20 && !context.isExpired,
    promptText: (context) => {
      if (context.completionPercentage >= 80) {
        return `You're ${context.completionPercentage}% complete! Continue where you left off?`;
      } else if (context.completionPercentage >= 50) {
        return `You've made good progress (${context.completionPercentage}%). Want to continue?`;
      } else {
        return `You've started this quiz (${context.completionPercentage}% complete). Continue?`;
      }
    },
    options: ['Continue', 'Start Over', 'Cancel'],
    defaultAction: 'resume',
  },
  {
    id: 'time-based',
    name: 'Time-Based',
    description: 'Shows prompt based on time elapsed',
    shouldShow: (context) => context.timeElapsed > 5 * 60 * 1000 && !context.isExpired, // 5+ minutes
    promptText: (context) => {
      const minutes = Math.floor(context.timeElapsed / (1000 * 60));
      return `You spent ${minutes} minutes on this quiz. Continue your progress?`;
    },
    options: ['Continue', 'Start Over', 'Cancel'],
    defaultAction: 'resume',
  },
  {
    id: 'expiration-based',
    name: 'Expiration-Based',
    description: 'Shows prompt when progress is about to expire',
    shouldShow: (context) => {
      const hoursSinceUpdate = (Date.now() - context.lastUpdated) / (1000 * 60 * 60);
      return hoursSinceUpdate > 20 && !context.isExpired;
    },
    promptText: () => 'Your quiz progress is about to expire. Resume now to save your progress?',
    options: ['Resume Now', 'Start Over', 'Let it Expire'],
    defaultAction: 'resume',
  },
  {
    id: 'smart-recommendation',
    name: 'Smart Recommendation',
    description: 'Uses AI-powered recommendation for best action',
    shouldShow: (context) => !context.isExpired,
    promptText: (context) => {
      return `${context.reason}. Based on your progress, we recommend ${context.recommendedAction}ing.`;
    },
    options: ['Follow Recommendation', 'Choose Manually', 'Cancel'],
    defaultAction: 'resume',
  },
];

// ============================================================================
// DEFAULT CONFIGURATION
// ============================================================================

const DEFAULT_PROMPT_OPTIONS: ResumePromptOptions = {
  showProgress: true,
  showTimeRemaining: true,
  showScore: true,
  showRecommendation: true,
  allowManualChoice: true,
  showExplanation: true,
};

// ============================================================================
// HOOK
// ============================================================================

export function useQuizResumePrompts(
  quizId: string,
  persistenceHook: ReturnType<typeof useEnhancedQuizProgressPersistence>,
  options?: {
    initialOptions?: Partial<ResumePromptOptions>;
    initialStrategy?: string;
    onPromptShown?: (context: ResumePromptContext) => void;
    onDecisionMade?: (decision: ResumeDecision) => void;
  }
): UseQuizResumePromptsReturn {
  const {
    initialOptions,
    initialStrategy = 'progress-based',
    onPromptShown,
    onDecisionMade,
  } = options || {};

  // ============================================================================
  // STATE
  // ============================================================================

  const [promptOptions, setPromptOptions] = useState<ResumePromptOptions>({
    ...DEFAULT_PROMPT_OPTIONS,
    ...initialOptions,
  });

  const [isPromptVisible, setIsPromptVisible] = useState(false);
  const [selectedStrategy, setSelectedStrategy] = useState<PromptStrategy | null>(
    PROMPT_STRATEGIES.find(s => s.id === initialStrategy) || PROMPT_STRATEGIES[0]
  );

  const [decisionHistory, setDecisionHistory] = useState<ResumeDecision[]>([]);
  const [promptShownTime, setPromptShownTime] = useState<number>(0);

  // ============================================================================
  // EFFECTS
  // ============================================================================

  // Check if prompt should be shown when resume context changes
  useEffect(() => {
    const context = persistenceHook.resumeContext;

    if (context && shouldShowPromptForContext(context)) {
      // Auto-show prompt based on strategy
      showPromptInternal(context);
    }
  }, [persistenceHook.resumeContext]);

  // ============================================================================
  // PROMPT DISPLAY LOGIC
  // ============================================================================

  const shouldShowPromptForContext = useCallback((context: ResumePromptContext): boolean => {
    if (!selectedStrategy) {
      return false;
    }

    return selectedStrategy.shouldShow(context);
  }, [selectedStrategy]);

  const showPromptInternal = useCallback((context: ResumePromptContext) => {
    setIsPromptVisible(true);
    setPromptShownTime(Date.now());
    onPromptShown?.(context);
  }, [onPromptShown]);

  // ============================================================================
  // PUBLIC METHODS
  // ============================================================================

  const showPrompt = useCallback(() => {
    if (persistenceHook.resumeContext) {
      showPromptInternal(persistenceHook.resumeContext);
    }
  }, [persistenceHook.resumeContext, showPromptInternal]);

  const hidePrompt = useCallback(() => {
    setIsPromptVisible(false);
    setPromptShownTime(0);
  }, []);

  const getPromptText = useCallback((): string => {
    if (!selectedStrategy || !persistenceHook.resumeContext) {
      return 'Do you want to continue where you left off?';
    }

    return selectedStrategy.promptText(persistenceHook.resumeContext);
  }, [selectedStrategy, persistenceHook.resumeContext]);

  const getPromptOptionsButtons = useCallback(() => {
    const context = persistenceHook.resumeContext;
    if (!context || !selectedStrategy) {
      return [];
    }

    return selectedStrategy.options.map((option, index) => {
      let action: 'resume' | 'restart' | 'discard';
      let recommended = false;

      switch (index) {
        case 0:
          action = selectedStrategy.defaultAction;
          recommended = true;
          break;
        case 1:
          action = selectedStrategy.defaultAction === 'resume' ? 'restart' : 'resume';
          break;
        case 2:
          action = 'discard';
          break;
        default:
          action = 'discard';
      }

      return {
        label: option,
        action,
        recommended,
      };
    });
  }, [selectedStrategy, persistenceHook.resumeContext]);

  // ============================================================================
  // DECISION MAKING
  // ============================================================================

  const makeDecision = useCallback(async (decision: 'resume' | 'restart' | 'discard') => {
    const context = persistenceHook.resumeContext;
    if (!context) {
      return;
    }

    // Record the decision
    recordDecision(decision);

    // Execute the decision
    switch (decision) {
      case 'resume':
        await persistenceHook.smartResume();
        break;

      case 'restart':
        await persistenceHook.resetQuiz();
        break;

      case 'discard':
        await persistenceHook.clearProgress();
        break;
    }

    // Hide prompt
    hidePrompt();
  }, [persistenceHook, hidePrompt]);

  const recordDecision = useCallback((decision: 'resume' | 'restart' | 'discard') => {
    const context = persistenceHook.resumeContext;
    if (!context) {
      return;
    }

    const timeToDecision = promptShownTime > 0 ? Date.now() - promptShownTime : 0;

    const decisionRecord: ResumeDecision = {
      quizId,
      decision,
      timestamp: Date.now(),
      context,
      timeToDecision,
    };

    setDecisionHistory(prev => [...prev, decisionRecord]);
    onDecisionMade?.(decisionRecord);
  }, [quizId, persistenceHook.resumeContext, promptShownTime, onDecisionMade]);

  // ============================================================================
  // CONFIGURATION
  // ============================================================================

  const configurePrompts = useCallback((options: Partial<ResumePromptOptions>) => {
    setPromptOptions(prev => ({
      ...prev,
      ...options,
    }));
  }, []);

  const getPromptOptions = useCallback((): ResumePromptOptions => {
    return { ...promptOptions };
  }, [promptOptions]);

  // ============================================================================
  // STRATEGY MANAGEMENT
  // ============================================================================

  const setStrategy = useCallback((strategy: PromptStrategy) => {
    setSelectedStrategy(strategy);
  }, []);

  const getAvailableStrategies = useCallback((): PromptStrategy[] => {
    return [...PROMPT_STRATEGIES];
  }, []);

  const testStrategy = useCallback(async (strategy: PromptStrategy) => {
    setStrategy(strategy);

    // Show prompt with new strategy for testing
    if (persistenceHook.resumeContext) {
      showPromptInternal(persistenceHook.resumeContext);
    }
  }, [persistenceHook.resumeContext, setStrategy, showPromptInternal]);

  // ============================================================================
  // ANALYTICS
  // ============================================================================

  const getDecisionHistory = useCallback((quizIdFilter?: string): ResumeDecision[] => {
    if (!quizIdFilter) {
      return decisionHistory;
    }

    return decisionHistory.filter(d => d.quizId === quizIdFilter);
  }, [decisionHistory]);

  const getDecisionStats = useCallback(() => {
    if (decisionHistory.length === 0) {
      return {
        totalDecisions: 0,
        resumeRate: 0,
        restartRate: 0,
        discardRate: 0,
        averageDecisionTime: 0,
      };
    }

    const resumeCount = decisionHistory.filter(d => d.decision === 'resume').length;
    const restartCount = decisionHistory.filter(d => d.decision === 'restart').length;
    const discardCount = decisionHistory.filter(d => d.decision === 'discard').length;
    const totalTime = decisionHistory.reduce((sum, d) => sum + d.timeToDecision, 0);

    return {
      totalDecisions: decisionHistory.length,
      resumeRate: (resumeCount / decisionHistory.length) * 100,
      restartRate: (restartCount / decisionHistory.length) * 100,
      discardRate: (discardCount / decisionHistory.length) * 100,
      averageDecisionTime: totalTime / decisionHistory.length,
    };
  }, [decisionHistory]);

  // ============================================================================
  // COMPUTED VALUES
  // ============================================================================

  const shouldShowPrompt = isPromptVisible && persistenceHook.hasSavedProgress;
  const promptContext = persistenceHook.resumeContext;

  // ============================================================================
  // RETURN
  // ============================================================================

  return {
    // Prompt State
    shouldShowPrompt,
    promptContext,
    isPromptVisible,
    selectedStrategy,

    // Prompt Configuration
    configurePrompts,
    getPromptOptions,

    // Prompt Display
    showPrompt,
    hidePrompt,
    getPromptText,
    getPromptOptionsButtons,

    // User Decisions
    makeDecision,
    recordDecision,

    // Strategy Management
    setStrategy,
    getAvailableStrategies,
    testStrategy,

    // Analytics
    getDecisionHistory,
    getDecisionStats,
  };
}

export default useQuizResumePrompts;