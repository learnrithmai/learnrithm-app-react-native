/**
 * Course Copy
 *
 * Copy text for all course creation screens.
 * Transformed from generic template copy to distinctive, sophisticated voice.
 */

export const courseCopy = {
  landing: {
    title: "Your Learning Journey",
    subtitle: "Create personalized courses tailored to your goals",
    startCreating: "Begin Your Journey",
    emptyState: "No courses yet. Start your first one!",
  },
  createEntry: {
    title: "Let's create your course",
    subtitle: "We'll craft a personalized learning experience in 8 thoughtful steps",
    getStarted: "Start Creating",
  },
  // BUG-008: the old step-1 copy ("Begin Your Learning Journey" / "What
  // subject will you master first?") echoed onboarding's Screen 3 question
  // ("Which subject or topic do you want to master first?"), so learners who
  // had just typed their subject read this as the same question being asked
  // again. The copy now says what the screen actually does: the subject
  // picked here becomes a course. ("Add a course" rather than "Add your
  // first course" — this step is also reachable when creating later courses.)
  step1: {
    title: "Add a course",
    subtitle: "Pick the subject your course will cover. We'll build the lessons and quizzes around it.",
    continue: "Start Exploring",
  },
  step2: {
    title: "Sharpen Your Focus",
    subtitle: "Which specific topics will you explore?",
    continue: "Continue",
    selected: "selected",
  },
  step3: {
    title: "Your Learning Foundation",
    subtitle: "Where are you in your educational journey?",
    continue: "Continue",
  },
  step4: {
    title: "Choose Your Challenge",
    subtitle: "Select the difficulty that matches your goals",
    continue: "Continue",
  },
  step5: {
    title: "Where Are You Learning From?",
    subtitle: "Select your country so your course fits your region",
    continue: "Continue",
    searchPlaceholder: "Search countries...",
    noResults: "No countries found",
    noResultsHint: "Check your spelling or try a shorter search",
  },
  step6: {
    title: "Your Academic Home",
    subtitle: "Connect your course to your school community (optional)",
    continue: "Continue",
    skip: "Skip for Now",
    placeholder: "Enter your school name",
    charCount: "characters",
  },
  step7: {
    title: "Your Learning Path",
    subtitle: "Select the curriculum that guides your journey",
    continue: "Continue",
  },
  step8: {
    title: "Select Your Tools",
    subtitle: "Choose the materials that fit your learning style",
    continue: "Create Your Course",
    premiumBadge: "Premium",
  },
  success: {
    title: "Your Course Awaits",
    subtitle: "Your personalized learning journey is ready to begin",
    startLearning: "Start Learning",
    editCourse: "Refine Course",
  },
  common: {
    back: "Go back",
    stepOf: "Step {step} of {total}",
  },
};
