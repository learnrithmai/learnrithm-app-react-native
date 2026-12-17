import type { CourseCreationState } from '@/context/CourseCreationContext';

/**
 * The screen hint plus what THIS student has actually chosen so far in course
 * setup (subject, focus areas, level, difficulty, country, curriculum), so ad
 * requests describe the real situation and differ naturally per student.
 * The school name is left out: it can identify where a student studies.
 */
export function describeSetupChoices(
  hint: string | undefined,
  state: Pick<CourseCreationState, 'courseSubject' | 'focusAreas' | 'educationLevel' | 'difficultyLevel' | 'country' | 'curriculum'>,
): string | undefined {
  const parts = [
    state.courseSubject && `subject: ${state.courseSubject}`,
    state.focusAreas?.length ? `focus: ${state.focusAreas.slice(0, 5).join(', ')}` : null,
    state.educationLevel && `level: ${state.educationLevel}`,
    state.difficultyLevel && `difficulty: ${state.difficultyLevel}`,
    state.country?.name && `country: ${state.country.name}`,
    state.curriculum && `curriculum: ${state.curriculum}`,
  ].filter(Boolean);
  if (!hint && !parts.length) return undefined;
  return [hint, ...parts].filter(Boolean).join('; ');
}
