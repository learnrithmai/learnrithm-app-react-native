/**
 * Course Creation Entry Point
 *
 * Redirects to the first step of course creation (Step 1: Course Subject)
 */

import { useEffect } from 'react';
import { useRouter } from 'expo-router';
import { useCourseCreation } from '@/context/CourseCreationContext';
import * as Haptics from 'expo-haptics';

export default function CourseCreateIndex() {
  const router = useRouter();
  const { reset } = useCourseCreation();

  useEffect(() => {
    // Reset the course creation context for a fresh start
    reset();
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    // Navigate to the first step
    router.push('/course/create/Step1CourseSubject');
  }, [router, reset]);

  return null;
}