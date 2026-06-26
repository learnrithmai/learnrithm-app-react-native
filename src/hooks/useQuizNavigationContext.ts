/**
 * useQuizNavigationContext Hook
 *
 * Manages navigation context for quiz screens when called from lessons
 * Handles parsing of URL parameters and provides structured navigation context
 */

import { useMemo } from 'react';
import { useLocalSearchParams } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';

export interface QuizNavigationContext {
  // Lesson context
  lessonId: string | null;
  courseId: string | null;
  returnTo: 'lesson' | 'quiz' | null;
  returnWithResults: boolean;
  nextTopicId: string | null;
  isFinalQuiz: boolean;
  fromModal: boolean;

  // Callback context
  callbackParams: any;

  // Navigation helpers
  shouldReturnToLesson: boolean;
  hasNextTopic: boolean;
}

export const useQuizNavigationContext = (): QuizNavigationContext => {
  const {
    lessonId,
    courseId,
    returnTo,
    returnWithResults,
    nextTopicId,
    isFinalQuiz,
    fromModal,
    callbackParams,
  } = useLocalSearchParams();

  const context = useMemo(() => {
    // Parse callback parameters
    let parsedCallbackParams = null;
    if (callbackParams && typeof callbackParams === 'string') {
      try {
        parsedCallbackParams = JSON.parse(callbackParams);
      } catch (error) {
        console.warn('Failed to parse callback params:', error);
      }
    }

    return {
      // Lesson context
      lessonId: typeof lessonId === 'string' ? lessonId : null,
      courseId: typeof courseId === 'string' ? courseId : null,
      returnTo: (typeof returnTo === 'string' ? returnTo : null) as 'lesson' | 'quiz' | null,
      returnWithResults: returnWithResults === 'true',
      nextTopicId: typeof nextTopicId === 'string' ? nextTopicId : null,
      isFinalQuiz: isFinalQuiz === 'true',
      fromModal: fromModal === 'true',

      // Callback context
      callbackParams: parsedCallbackParams,

      // Navigation helpers
      shouldReturnToLesson: returnTo === 'lesson' && typeof lessonId === 'string',
      hasNextTopic: typeof nextTopicId === 'string' && nextTopicId.length > 0,
    };
  }, [
    lessonId,
    courseId,
    returnTo,
    returnWithResults,
    nextTopicId,
    isFinalQuiz,
    fromModal,
    callbackParams,
  ]);

  return context;
};

/**
 * Store quiz results for lesson callback
 */
export const storeQuizResultsForLesson = async (results: any, context: QuizNavigationContext): Promise<void> => {
  try {
    if (!context.lessonId || !context.courseId) {
      throw new Error('Missing lesson context for storing quiz results');
    }

    const resultsWithContext = {
      ...results,
      lessonId: context.lessonId,
      courseId: context.courseId,
      timestamp: new Date().toISOString(),
    };

    await AsyncStorage.setItem('quizResults', JSON.stringify(resultsWithContext));
  } catch (error) {
    console.error('Error storing quiz results for lesson:', error);
    throw error;
  }
};

/**
 * Store next lesson data for navigation
 */
export const storeNextLessonData = async (context: QuizNavigationContext): Promise<void> => {
  try {
    if (!context.nextTopicId || !context.courseId) {
      return; // No next topic to store
    }

    const nextLessonData = {
      id: context.nextTopicId,
      courseId: context.courseId,
      title: 'Next Lesson',
      content: '',
    };

    await AsyncStorage.setItem('currentLessonData', JSON.stringify(nextLessonData));
  } catch (error) {
    console.error('Error storing next lesson data:', error);
    throw error;
  }
};
