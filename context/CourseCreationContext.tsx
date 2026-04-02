/**
 * Course Creation Context
 *
 * Manages the 8-step course creation flow state.
 * Follows the same patterns as OnboardingContext for consistency.
 */

import React, { createContext, useContext, useState, ReactNode } from 'react';

export interface Country {
  name: string;
  code: string;
  flag: string;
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

  // Progress tracking
  currentStep: number;
  totalSteps: number;
}

interface CourseCreationContextType {
  state: CourseCreationState;
  update: (key: keyof CourseCreationState, value: any) => void;
  updateMultiple: (updates: Partial<CourseCreationState>) => void;
  reset: () => void;
  goToStep: (step: number) => void;
  nextStep: () => void;
  previousStep: () => void;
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
  currentStep: 1,
  totalSteps: 8,
};

const CourseCreationContext = createContext<CourseCreationContextType | undefined>(undefined);

export function CourseCreationProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<CourseCreationState>(initialState);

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

  const reset = () => {
    setState(initialState);
  };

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
      }}
    >
      {children}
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
