/**
 * Course Creation Context
 *
 * Manages the 8-step course creation flow state.
 * Follows the same patterns as OnboardingContext for consistency.
 */

import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { JobStatus, GeneratedCourse } from '../types/ai';
import { aiApi } from '../lib/api/aiApi';
import { useAuth } from '@/context/AuthContext';
import LimitReachedModal from '@/components/LimitReachedModal';
import { logCourseEvent, ANALYTICS_PARAMS, PARAM_VALUES } from '@/services/analytics';

// Safe hook to handle case where AuthProvider is not available
const useAuthSafe = () => {
  try {
    return useAuth();
  } catch (error) {
    console.warn('useAuth called outside AuthProvider, returning default values');
    return {
      usageStats: null,
      refreshUsageStats: async () => {},
      isPro: false,
    };
  }
};

export interface Country {
  name: string;
  code: string;
  flag: string;
}

export interface SelectedTopic {
  id: string;
  name: string;
  subtopics: string[];
}

export interface CourseCreationState {
  // Step 1: Course selection
  courseSubject: string | null;

  // Step 2: Focus areas (multi-select)
  focusAreas: string[];

  // Step 3: Education level
  educationLevel: string | null;

  // Step 4: Difficulty level
  difficultyLevel: string | null;

  // Step 5: Country
  country: Country | null;

  // Step 6: School name
  schoolName: string;

  // Step 7: Curriculum
  curriculum: string | null;

  // Step 8: Learning materials
  learningMaterials: string | null;

  /**
   * Optional: text from the learner's own scanned notes (Step 8 "Scan your
   * notes"). Sent as `documentContent`, which the course generator already
   * uses to ground the course in a document.
   */
  notesContent: string | null;
  notesTitle: string | null;

  // Step 9: Selected subtopics (from TopicsSelection)
  selectedSubtopics: SelectedTopic[];

  // Progress tracking
  currentStep: number;
  totalSteps: number;

  // AI Generation fields
  aiJobId: string | null;
  aiJobStatus: JobStatus | null;
  aiCourseResult: GeneratedCourse | null;
  isGeneratingCourse: boolean;
  generationProgress: number;
  generationError: string | null;
}

interface CourseCreationContextType {
  state: CourseCreationState;
  update: (key: keyof CourseCreationState, value: any) => void;
  updateMultiple: (updates: Partial<CourseCreationState>) => void;
  reset: () => void;
  goToStep: (step: number) => void;
  nextStep: () => void;
  previousStep: () => void;

  // AI Generation methods
  startAICourseGeneration: (request: any) => Promise<string>;
  cancelAIGeneration: () => Promise<void>;
  resetAIGeneration: () => void;
}

const initialState: CourseCreationState = {
  courseSubject: null,
  focusAreas: [],
  educationLevel: null,
  difficultyLevel: null,
  country: null,
  schoolName: '',
  curriculum: null,
  learningMaterials: null,
  notesContent: null,
  notesTitle: null,
  selectedSubtopics: [],
  currentStep: 1,
  totalSteps: 8,

  // AI Generation initial state
  aiJobId: null,
  aiJobStatus: null,
  aiCourseResult: null,
  isGeneratingCourse: false,
  generationProgress: 0,
  generationError: null,
};

const CourseCreationContext = createContext<CourseCreationContextType | undefined>(undefined);

export function CourseCreationProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<CourseCreationState>(initialState);
  const [showCourseLimitModal, setShowCourseLimitModal] = useState(false);
  const [limitModalShownRecently, setLimitModalShownRecently] = useState(false);
  const { usageStats, refreshUsageStats, isPro } = useAuthSafe();

  const checkCourseGenerationLimit = (): boolean => {
    if (isPro) return true;

    if (!usageStats) {
      refreshUsageStats();
      return false;
    }

    return usageStats.remainingCourses > 0;
  };

  const update = (key: keyof CourseCreationState, value: any) => {
    setState((prevState) => ({
      ...prevState,
      [key]: value,
    }));
  };

  const updateMultiple = (updates: Partial<CourseCreationState>) => {
    setState((prevState) => ({
      ...prevState,
      ...updates,
    }));
  };

  const reset = useCallback(() => {
    setState(initialState);
  }, []); // Empty dependency array since initialState is constant

  const goToStep = (step: number) => {
    setState((prevState) => ({
      ...prevState,
      currentStep: Math.max(1, Math.min(step, prevState.totalSteps)),
    }));
  };

  const nextStep = () => {
    setState((prevState) => ({
      ...prevState,
      currentStep: Math.min(prevState.currentStep + 1, prevState.totalSteps),
    }));
  };

  const previousStep = () => {
    setState((prevState) => ({
      ...prevState,
      currentStep: Math.max(prevState.currentStep - 1, 1),
    }));
  };

  const startAICourseGeneration = async (request: any): Promise<string> => {
    try {
      // Check if user can generate a course
      if (!checkCourseGenerationLimit()) {
        // Check if we've shown the limit modal recently (within last 5 minutes)
        const lastShown = await AsyncStorage.getItem('@course_limit_modal_last_shown');
        const now = Date.now();
        const FIVE_MINUTES = 5 * 60 * 1000;

        if (lastShown && (now - parseInt(lastShown)) < FIVE_MINUTES) {
          // Modal was shown recently, don't show it again
          console.log('[CourseCreation] Limit modal shown recently, skipping');
          throw new Error('Course limit reached');
        }

        // Store when we showed the modal
        await AsyncStorage.setItem('@course_limit_modal_last_shown', now.toString());

        setShowCourseLimitModal(true);
        logCourseEvent('COURSE_LIMIT_REACHED', {
          [ANALYTICS_PARAMS.USER_PLAN]: isPro ? PARAM_VALUES.PLAN.PRO : PARAM_VALUES.PLAN.FREE,
        }).catch(console.error);
        throw new Error('Course limit reached');
      }

      setState(prev => ({
        ...prev,
        isGeneratingCourse: true,
        generationProgress: 0,
        generationError: null
      }));

      const response = await aiApi.generateCourse(request);

      setState(prev => ({
        ...prev,
        aiJobId: response.jobId,
        aiJobStatus: { id: response.jobId, status: response.status, progress: 0 } as JobStatus
      }));

      // Refresh usage stats after successful generation
      await refreshUsageStats();

      return response.jobId;
    } catch (error) {
      const err = error as Error;
      if (err.message !== 'Course limit reached') {
        setState(prev => ({
          ...prev,
          isGeneratingCourse: false,
          generationError: err.message
        }));
      }
      throw err;
    }
  };

  const cancelAIGeneration = async (): Promise<void> => {
    const { aiJobId } = state;

    if (aiJobId) {
      try {
        await aiApi.cancelJob(aiJobId);
        setState(prev => ({
          ...prev,
          isGeneratingCourse: false,
          aiJobId: null,
          aiJobStatus: null,
          generationError: 'Generation cancelled by user'
        }));
      } catch (error) {
        console.error('Error cancelling AI generation:', error);
        throw error;
      }
    }
  };

  const resetAIGeneration = (): void => {
    setState(prev => ({
      ...prev,
      aiJobId: null,
      aiJobStatus: null,
      aiCourseResult: null,
      isGeneratingCourse: false,
      generationProgress: 0,
      generationError: null
    }));
  };

  return (
    <CourseCreationContext.Provider
      value={{
        state,
        update,
        updateMultiple,
        reset,
        goToStep,
        nextStep,
        previousStep,
        startAICourseGeneration,
        cancelAIGeneration,
        resetAIGeneration
      }}
    >
      {children}

      {usageStats && (
        <LimitReachedModal
          visible={showCourseLimitModal}
          limitType="course"
          usedAmount={usageStats.coursesGenerated}
          totalLimit={5}
          onDismiss={() => setShowCourseLimitModal(false)}
        />
      )}
    </CourseCreationContext.Provider>
  );
}

export function useCourseCreation() {
  const context = useContext(CourseCreationContext);
  if (context === undefined) {
    throw new Error('useCourseCreation must be used within a CourseCreationProvider');
  }
  return context;
}
