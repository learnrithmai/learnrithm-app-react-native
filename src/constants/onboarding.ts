/**
 * Gamified Onboarding Constants
 *
 * All strings, options, and XP values for the gamified onboarding flow.
 */

export const ONBOARDING_STORAGE_KEYS = {
  ONBOARDING_COMPLETE: '@learnrithm/onboarding_complete',
  ONBOARDING_DATA: '@learnrithm/onboarding_data',
  ONBOARDING_STARTED_AT: '@learnrithm/onboarding_started_at',
  // Last onboarding screen the user reached. Persisted so a user who drops
  // out mid-flow resumes where they left off after an app restart.
  ONBOARDING_SCREEN: '@learnrithm/onboarding_screen',
} as const;

// Screen 1 - Grade & Confidence Options
export const GRADE_OPTIONS = [
  {
    id: 'struggling',
    emoji: '😰',
    label: 'Struggling',
    sublabel: "I'm falling behind",
    xp: 50,
  },
  {
    id: 'average',
    emoji: '😐',
    label: 'Average',
    sublabel: 'could be way better',
    xp: 50,
  },
  {
    id: 'pretty-good',
    emoji: '😊',
    label: 'Pretty good',
    sublabel: 'but I want more',
    xp: 50,
  },
  {
    id: 'top-of-class',
    emoji: '🏆',
    label: 'Top of my class',
    sublabel: "I want to stay there",
    xp: 50,
  },
] as const;

// Screen 2 - Study Level Options
export const STUDY_LEVEL_OPTIONS = [
  {
    id: 'secondary-school',
    emoji: '📘',
    label: 'Secondary School',
    sublabel: 'GCSE / A-Levels / High School',
    xp: 75,
  },
  {
    id: 'university',
    emoji: '🎓',
    label: 'University',
    sublabel: 'Degree Courses',
    xp: 75,
  },
  {
    id: 'professional-exam',
    emoji: '💼',
    label: 'Professional Exam',
    sublabel: 'SAT, GRE, Bar, CPA...',
    xp: 75,
  },
  {
    id: 'language-skill',
    emoji: '🌍',
    label: 'Language',
    sublabel: 'or new skill',
    xp: 75,
  },
  {
    id: 'primary-school',
    emoji: '🏫',
    label: 'Primary School',
    sublabel: '',
    xp: 75,
  },
  {
    id: 'something-else',
    emoji: '✏️',
    label: 'Something else',
    sublabel: '',
    xp: 75,
  },
] as const;

// Screen 3 - Trending Topics
export const TRENDING_TOPICS = [
  'Mathematics',
  'English Language',
  'Economics',
  'Biology',
  'Physics',
  'Chemistry',
  'Computer Science',
  'History',
] as const;

// Screen 4 - Pain Points Options
export const PAIN_POINTS = [
  {
    id: 'nothing-sticks',
    emoji: '😩',
    label: "I read but nothing sticks",
    xp: 0,
  },
  {
    id: 'run-out-of-time',
    emoji: '⏰',
    label: "I run out of time before exams",
    xp: 0,
  },
  {
    id: 'textbooks-overwhelming',
    emoji: '📚',
    label: "Textbooks are too overwhelming",
    xp: 0,
  },
  {
    id: 'dont-know-where-to-start',
    emoji: '🤯',
    label: "I don't know where to start",
    xp: 0,
  },
  {
    id: 'lose-focus',
    emoji: '😴',
    label: "I lose focus studying alone",
    xp: 0,
  },
  {
    id: 'dont-know-how-to-test',
    emoji: '🎯',
    label: "I don't know how to test myself",
    xp: 0,
  },
  {
    id: 'procrastination',
    emoji: '😓',
    label: "I keep procrastinating",
    xp: 0,
  },
  {
    id: 'forget-everything',
    emoji: '🧠',
    label: "I forget everything I learn",
    xp: 0,
  },
] as const;

// Screen 5 - Demo Cards
export const DEMO_CARDS = [
  {
    id: 'lessons',
    emoji: '📚',
    text: '6-lesson course built',
  },
  {
    id: 'quizzes',
    emoji: '✅',
    text: '10 quiz questions ready',
  },
  {
    id: 'videos',
    emoji: '🎥',
    text: 'Video explanations unlocked',
  },
  {
    id: 'progress',
    emoji: '📊',
    text: 'Progress tracker created',
  },
] as const;

// Screen 6 - Daily Goal Options
export const DAILY_GOAL_OPTIONS = [
  {
    id: '5-minutes',
    emoji: '⚡',
    label: '5 minutes',
    sublabel: 'Just getting started',
    minutes: 5,
    xp: 100,
    recommended: false,
  },
  {
    id: '10-minutes',
    emoji: '🔥',
    label: '10 minutes',
    sublabel: 'Solid consistency',
    minutes: 10,
    xp: 100,
    recommended: true,
  },
  {
    id: '20-minutes',
    emoji: '💪',
    label: '20 minutes',
    sublabel: 'Dedicated learner',
    minutes: 20,
    xp: 100,
    recommended: false,
  },
  {
    id: '30-minutes-plus',
    emoji: '🏆',
    label: '30 minutes+',
    sublabel: 'Serious achiever',
    minutes: 30,
    xp: 100,
    recommended: false,
  },
] as const;

// Screen 7 - Testimonials
// NOTE: These describe real app capabilities for the curricula Learnrithm serves
// (Nigeria + Middle-East IGCSE/A-Level/WAEC/JAMB). They intentionally do NOT
// attribute fabricated grade outcomes to named students at real universities.
export const TESTIMONIALS = [
  {
    quote: "Generate a full IGCSE or A-Level course from your syllabus in seconds.",
    author: 'For IGCSE & A-Level',
    institution: 'Cambridge · Edexcel · Oxford AQA',
  },
  {
    quote: "Turn your class notes into WAEC, NECO and JAMB practice questions.",
    author: 'For SS1–SS3 students',
    institution: 'WASSCE · NECO · JAMB',
  },
  {
    quote: "Get AI explanations and quizzes for any university module.",
    author: 'For university students',
    institution: 'Bring your own course materials',
  },
] as const;

// Screen XP Values
export const SCREEN_XP_VALUES = {
  1: 50,   // Grade Check
  2: 75,   // Study Level
  3: 100,  // Subject Input
  4: 75,   // Pain Points
  5: 150,  // Product Demo (big burst)
  6: 100,  // Goal Setting
  7: 50,   // Social Proof
  8: 100,  // Name Input
  9: 0,    // Signup (XP celebration but no new XP)
  10: 0,   // Course Ready
  11: 0,   // Reviews
  12: 0,   // Paywall
} as const;

// Auto-advance delays (in milliseconds)
export const AUTO_ADVANCE_DELAYS = {
  DEFAULT: 350,
  GOAL_SETTING: 400,
  NAME_INPUT: 0, // Manual button press
} as const;

// Animation durations (in milliseconds)
export const ANIMATION_DURATIONS = {
  FADE_IN: 400,
  CARD_TAP: 200,
  XP_FLOAT: 800,
  STAGGER_DELAY: 80,
  PROGRESS_BAR: 600,
  CONFETTI: 1200,
  COUNT_UP: 1200,
  BUILDING_ANIMATION: 2000,
} as const;

// Progress percentages per screen
export const SCREEN_PROGRESS = {
  1: 8,
  2: 17,
  3: 25,
  4: 33,
  5: 42,
  6: 50,
  7: 58,
  8: 67,
  9: 75,
  10: 83,
  11: 92,
  12: 100,
} as const;

// Copy strings
export const ONBOARDING_COPY = {
  screen1: {
    headline: "How are your grades right now, honestly?",
  },
  screen2: {
    headline: "What are you currently studying or preparing for?",
  },
  screen3: {
    headline: "Which subject or topic do you want to master first?",
    placeholder: "e.g. Organic Chemistry, Calculus, Business Law...",
    cta: "That's my subject →",
    ctaDisabled: "Type at least 2 characters",
  },
  screen4: {
    headline: "What's actually stopping you from doing well in {subject}?",
    instructions: "Select all that apply",
    cta: "These are my struggles →",
  },
  screen5: {
    headline: "This is what Learnrithm just built for {subject}.",
    subtext: "In 8 seconds. No textbook. No searching. Just results.",
    cta: "I want this →",
  },
  screen6: {
    headline: "Students who study daily are 3x more likely to improve. What's your goal?",
    streak: "🔥 Day 1 — Your streak starts today",
    recommended: "RECOMMENDED",
  },
  screen7: {
    headline: "Learnrithm turns your notes into courses, quizzes, and explanations.",
    stats: "AI course generation · IGCSE · A-Level · WAEC · JAMB · University",
    cta: "I'm ready →",
  },
  screen8: {
    headline: "One last thing before I build your course.",
    subtext: "What should I call you?",
    placeholder: "Enter your name",
    cta: "Let's go, {name} →",
    building: "Building your {subject} course...",
  },
  screen9: {
    xpCelebration: "🏆 You earned {xp} XP",
    headline: "Don't lose your personalised {subject} course.",
    subtext: "Create your free account in one tap to save everything.",
    google: "Continue with Google",
    apple: "Continue with Apple",
    email: "Continue with Email",
    reassurance: "🔒 No spam. No credit card needed. Takes 10 seconds.",
  },
  screen10: {
    headline: "{name}, your course is ready.",
    subtext: "Start free or unlock everything now.",
  },
} as const;