/**
 * Course Creation Options
 *
 * Defines all selectable options for the 8-step course creation flow.
 * Uses sophisticated design identifiers instead of emojis to eliminate "vibe coded slop".
 */

export type VisualPattern = 'geometric' | 'organic' | 'linear' | 'radial';
export type IconShape = 'hexagon' | 'circle' | 'diamond' | 'triangle' | 'square';
export type LevelIndicator = 'foundation' | 'intermediate' | 'advanced' | 'professional';
export type DifficultyVisual = 'seedling' | 'sapling' | 'tree' | 'forest';

export interface FocusAreaOption {
  id: string;
  label: string;
}

export interface SubjectOption {
  id: string;
  label: string;
  color: string;
  pattern: VisualPattern;
  iconShape: IconShape;
  focusAreas: FocusAreaOption[];
}

export interface EducationLevelOption {
  id: string;
  label: string;
  description: string;
  levelIndicator: LevelIndicator;
  icon?: string;
}

export interface DifficultyLevelOption {
  id: string;
  label: string;
  description: string;
  color: string;
  difficultyVisual: DifficultyVisual;
  icon?: string;
}

export interface CurriculumOption {
  id: string;
  label: string;
  country: string;
  gradeRange: string;
  flag?: string;
}

export interface LearningMaterialOption {
  id: string;
  label: string;
  description: string;
  isPremium: boolean;
  materialType: 'text' | 'video' | 'interactive' | 'mixed';
  icon?: string;
}

// Step 1: Course Subjects
export const subjectOptions: SubjectOption[] = [
  {
    id: 'math',
    label: 'Math',
    color: '#00A4EF',
    pattern: 'geometric',
    iconShape: 'hexagon',
    focusAreas: [
      { id: 'algebra', label: 'Algebra' },
      { id: 'calculus', label: 'Calculus' },
      { id: 'geometry', label: 'Geometry' },
      { id: 'statistics', label: 'Statistics' },
      { id: 'trigonometry', label: 'Trigonometry' },
      { id: 'number-theory', label: 'Number Theory' },
    ],
  },
  {
    id: 'science',
    label: 'Science',
    color: '#FF9600',
    pattern: 'geometric',
    iconShape: 'hexagon',
    focusAreas: [
      { id: 'biology', label: 'Biology' },
      { id: 'chemistry', label: 'Chemistry' },
      { id: 'physics', label: 'Physics' },
      { id: 'earth-science', label: 'Earth Science' },
      { id: 'astronomy', label: 'Astronomy' },
      { id: 'environmental', label: 'Environmental' },
    ],
  },
  {
    id: 'history',
    label: 'History',
    color: '#FF4B4B',
    pattern: 'organic',
    iconShape: 'circle',
    focusAreas: [
      { id: 'world-history', label: 'World History' },
      { id: 'ancient-civilizations', label: 'Ancient Civilizations' },
      { id: 'modern-history', label: 'Modern History' },
      { id: 'geography', label: 'Geography' },
      { id: 'political-science', label: 'Political Science' },
    ],
  },
  {
    id: 'english',
    label: 'English',
    color: '#58CC02',
    pattern: 'organic',
    iconShape: 'circle',
    focusAreas: [
      { id: 'reading', label: 'Reading' },
      { id: 'writing', label: 'Writing' },
      { id: 'grammar', label: 'Grammar' },
      { id: 'literature', label: 'Literature' },
      { id: 'vocabulary', label: 'Vocabulary' },
      { id: 'creative-writing', label: 'Creative Writing' },
    ],
  },
  {
    id: 'coding',
    label: 'Coding',
    color: '#8842D2',
    pattern: 'linear',
    iconShape: 'diamond',
    focusAreas: [
      { id: 'web-development', label: 'Web Development' },
      { id: 'mobile-development', label: 'Mobile Development' },
      { id: 'data-science', label: 'Data Science' },
      { id: 'machine-learning', label: 'Machine Learning' },
      { id: 'game-development', label: 'Game Development' },
      { id: 'app-development', label: 'App Development' },
    ],
  },
  {
    id: 'other',
    label: 'Other',
    color: '#FFC800',
    pattern: 'radial',
    iconShape: 'triangle',
    focusAreas: [
      { id: 'art', label: 'Art' },
      { id: 'music', label: 'Music' },
      { id: 'languages', label: 'Languages' },
      { id: 'physical-education', label: 'Physical Education' },
      { id: 'health', label: 'Health' },
      { id: 'business', label: 'Business' },
    ],
  },
];

// Step 3: Education Levels
export const educationLevelOptions: EducationLevelOption[] = [
  {
    id: 'high-school',
    label: 'High School',
    description: 'Grades 9-12',
    levelIndicator: 'intermediate',
    icon: 'school',
  },
  {
    id: 'k-12',
    label: 'K-12',
    description: 'Kindergarten through 12th grade',
    levelIndicator: 'foundation',
    icon: 'school-outline',
  },
  {
    id: 'university',
    label: 'University',
    description: 'College and university level',
    levelIndicator: 'advanced',
    icon: 'school',
  },
  {
    id: 'skill-development',
    label: 'Skill Development',
    description: 'Professional and personal growth',
    levelIndicator: 'professional',
    icon: 'briefcase',
  },
];

// Step 4: Difficulty Levels
export const difficultyLevelOptions: DifficultyLevelOption[] = [
  {
    id: 'beginner',
    label: 'Beginner',
    description: "I'm just starting out",
    color: '#58CC02',
    difficultyVisual: 'seedling',
  },
  {
    id: 'intermediate',
    label: 'Intermediate',
    description: 'I know the basics',
    color: '#1CB0F6',
    difficultyVisual: 'sapling',
  },
  {
    id: 'advanced',
    label: 'Advanced',
    description: 'I want to challenge myself',
    color: '#FF9600',
    difficultyVisual: 'tree',
  },
];

// Step 7: Curriculum Options
export const curriculumOptions: CurriculumOption[] = [
  {
    id: 'common-core',
    label: 'Common Core',
    country: 'United States',
    gradeRange: 'K-12',
  },
  {
    id: 'ib',
    label: 'IB Diploma',
    country: 'International',
    gradeRange: '16-19',
  },
  {
    id: 'cambridge-igcse',
    label: 'Cambridge IGCSE',
    country: 'United Kingdom',
    gradeRange: '14-16',
  },
  {
    id: 'cambridge-a-level',
    label: 'Cambridge A-Level',
    country: 'United Kingdom',
    gradeRange: '16-18',
  },
  {
    id: 'cbse',
    label: 'CBSE',
    country: 'India',
    gradeRange: 'K-12',
  },
  {
    id: 'australian-curriculum',
    label: 'Australian Curriculum',
    country: 'Australia',
    gradeRange: 'K-12',
  },
  {
    id: 'canadian-curriculum',
    label: 'Canadian Curriculum',
    country: 'Canada',
    gradeRange: 'K-12',
  },
  {
    id: 'national-curriculum-uk',
    label: 'National Curriculum',
    country: 'United Kingdom',
    gradeRange: 'K-12',
  },
  {
    id: 'state-standards',
    label: 'State Standards',
    country: 'United States',
    gradeRange: 'K-12',
  },
];

// Step 8: Learning Materials
export const learningMaterialsOptions: LearningMaterialOption[] = [
  {
    id: 'text',
    label: 'Text-based Content',
    description: 'Comprehensive written materials and explanations',
    isPremium: false,
    materialType: 'text',
  },
  {
    id: 'video-text',
    label: 'Video + Text',
    description: 'Enhanced learning with video recommendations',
    isPremium: true,
    materialType: 'mixed',
  },
];

// Helper function to get subject color
export function getSubjectColor(subjectId: string | null): string {
  const subject = subjectOptions.find((s) => s.id === subjectId);
  return subject?.color || '#00A4EF';
}

// Helper function to get focus areas for a subject
export function getFocusAreasForSubject(subjectId: string | null): FocusAreaOption[] {
  const subject = subjectOptions.find((s) => s.id === subjectId);
  return subject?.focusAreas || [];
}

// ─── ONBOARDING → WIZARD PREFILL MAPPINGS ────────────────────────────────────
// The course wizard prefills Steps 1/3/4 from the gamified-onboarding answers
// so a learner who already told us their subject / level / ability doesn't
// have to answer again. The wizard stores option IDS (not labels) in
// CourseCreationContext — the step screens highlight the card whose `id`
// matches the stored value — so the onboarding values must be translated to
// option ids for a prefill to actually select a card.

/**
 * Map onboarding `studyLevel` (Screen 2) to a Step 3 education-level option id.
 * Returns null when there is no honest wizard equivalent ('language-skill',
 * 'primary-school', 'something-else', or empty) — the step stays unanswered.
 */
export function educationLevelFromStudyLevel(studyLevel: string | null | undefined): string | null {
  switch (studyLevel) {
    case 'secondary-school':
      return 'high-school'; // option label: "High School"
    case 'university':
      return 'university'; // option label: "University"
    case 'professional-exam':
      return 'skill-development'; // option label: "Skill Development" (professional track)
    default:
      return null;
  }
}

/**
 * Map onboarding `gradeLevel` (Screen 1) to a Step 4 difficulty-level option id.
 * The wizard has no "expert" tier, so both strong buckets map to 'advanced'.
 */
export function difficultyFromGradeLevel(gradeLevel: string | null | undefined): string | null {
  switch (gradeLevel) {
    case 'struggling':
      return 'beginner';
    case 'average':
      return 'intermediate';
    case 'pretty-good':
    case 'top-of-class':
      return 'advanced';
    default:
      return null;
  }
}

// Helper function to get curriculum options by country
export function getCurriculumByCountry(countryCode: string): CurriculumOption[] {
  const countryMap: { [key: string]: string } = {
    US: 'United States',
    GB: 'United Kingdom',
    IN: 'India',
    AU: 'Australia',
    CA: 'Canada',
  };

  const countryName = countryMap[countryCode];
  if (!countryName) {
    return curriculumOptions;
  }

  const curriculums = curriculumOptions.filter((c) => c.country === countryName);
  return curriculums.length > 0 ? curriculums : curriculumOptions;
}
