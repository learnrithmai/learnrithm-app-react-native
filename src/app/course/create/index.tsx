/**
 * Course Creation Entry Point
 *
 * Redirects to the first step of course creation (Step 1: Course Subject)
 */

import { useEffect, useRef } from 'react';
import { useRouter } from 'expo-router';
import { useCourseCreation } from '@/context/CourseCreationContext';
import * as Haptics from 'expo-haptics';

export default function CourseCreateIndex() {
  const router = useRouter();
  const { reset } = useCourseCreation();
  const hasInitialized = useRef(false);

  useEffect(() => {
    // Prevent multiple executions
    if (hasInitialized.current) {
      return;
    }

    // Reset the course creation context for a fresh start
    reset();
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    // Navigate to the first step
    router.push('/course/create/Step1CourseSubject');

    // Mark as initialized
    hasInitialized.current = true;
  }, [router, reset]);

  return null;
}