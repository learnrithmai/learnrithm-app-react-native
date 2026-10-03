/**
 * Course wizard prefill tests (P1.1)
 *
 * Steps 1/3/4 of the course-create wizard prefill from the gamified
 * onboarding answers (subject, studyLevel, gradeLevel). The onboarding →
 * wizard value mappings live in courseCreationOptions and are pinned here.
 *
 * The critical property under test: every mapped value must be a real
 * option ID. The step screens highlight the card whose `id` equals the
 * stored value (`state.educationLevel === level.id`) — a mapping that
 * returned a label like "High School" would prefill the context yet render
 * nothing selected, and silently send a different value to the backend.
 */
import {
  educationLevelOptions,
  difficultyLevelOptions,
  educationLevelFromStudyLevel,
  difficultyFromGradeLevel,
} from '@/constants/courseCreationOptions';

describe('educationLevelFromStudyLevel (Step 3 prefill)', () => {
  it('maps onboarding study levels to wizard education-level option ids', () => {
    expect(educationLevelFromStudyLevel('secondary-school')).toBe('high-school');
    expect(educationLevelFromStudyLevel('university')).toBe('university');
    expect(educationLevelFromStudyLevel('professional-exam')).toBe('skill-development');
  });

  it('returns null for study levels with no honest wizard equivalent', () => {
    expect(educationLevelFromStudyLevel('language-skill')).toBeNull();
    expect(educationLevelFromStudyLevel('primary-school')).toBeNull();
    expect(educationLevelFromStudyLevel('something-else')).toBeNull();
  });

  it('returns null for empty/unknown input so the step stays unanswered', () => {
    expect(educationLevelFromStudyLevel('')).toBeNull();
    expect(educationLevelFromStudyLevel(null)).toBeNull();
    expect(educationLevelFromStudyLevel(undefined)).toBeNull();
    expect(educationLevelFromStudyLevel('high-school')).toBeNull(); // not an onboarding value
  });

  it('only ever returns ids that exist in educationLevelOptions', () => {
    const validIds = educationLevelOptions.map((option) => option.id);
    const onboardingValues = [
      'secondary-school',
      'university',
      'professional-exam',
      'language-skill',
      'primary-school',
      'something-else',
    ];

    onboardingValues.forEach((studyLevel) => {
      const mapped = educationLevelFromStudyLevel(studyLevel);
      if (mapped !== null) {
        expect(validIds).toContain(mapped);
      }
    });
  });
});

describe('difficultyFromGradeLevel (Step 4 prefill)', () => {
  it('maps onboarding self-assessment to wizard difficulty option ids', () => {
    expect(difficultyFromGradeLevel('struggling')).toBe('beginner');
    expect(difficultyFromGradeLevel('average')).toBe('intermediate');
    // The wizard has no expert tier — both strong buckets land on Advanced.
    expect(difficultyFromGradeLevel('pretty-good')).toBe('advanced');
    expect(difficultyFromGradeLevel('top-of-class')).toBe('advanced');
  });

  it('returns null for empty/unknown input so the step stays unanswered', () => {
    expect(difficultyFromGradeLevel('')).toBeNull();
    expect(difficultyFromGradeLevel(null)).toBeNull();
    expect(difficultyFromGradeLevel(undefined)).toBeNull();
    expect(difficultyFromGradeLevel('beginner')).toBeNull(); // not an onboarding value
  });

  it('only ever returns ids that exist in difficultyLevelOptions', () => {
    const validIds = difficultyLevelOptions.map((option) => option.id);
    const onboardingValues = ['struggling', 'average', 'pretty-good', 'top-of-class'];

    onboardingValues.forEach((gradeLevel) => {
      const mapped = difficultyFromGradeLevel(gradeLevel);
      if (mapped !== null) {
        expect(validIds).toContain(mapped);
      }
    });
  });
});
