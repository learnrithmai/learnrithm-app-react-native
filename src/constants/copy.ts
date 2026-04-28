/**
 * Copy Strings
 *
 * Centralized copy for all auth and onboarding screens.
 * Ensures consistent, brand-appropriate messaging.
 *
 * Brand voice:
 * - Warm but focused
 * - Motivating but grounded
 * - Smart but never cold
 * - Educational but not boring
 */

export const copy = {
  // Welcome Screen
  welcome: {
    hero: 'Lets Help You Get An A In That Exam',
    subhero: 'Your AI tutor Teaches You Subject That You Have Difficulty Learning To Make Sure You Get An A',
    getStarted: "Get Started",
    alreadyHaveAccount: "I already have an account",
  },

  // Auth Choice Screen
  authChoice: {
    title: 'Create your account',
    subtitle: 'Choose how you\'d like to join',
    alreadyHaveAccount: 'Already have an account? ',
    signIn: 'Sign in',
  },

  // Sign In Screen
  signIn: {
    title: 'Welcome back.',
    subtitle: 'Sign in to continue your learning.',
    email: 'Email',
    password: 'Password',
    forgotPassword: 'Forgot password?',
    signIn: 'Sign In',
    or: 'or',
    noAccount: "Don't have an account? ",
    createAccount: 'Create one',
  },

  // Email Signup Steps
  signup: {
    step1: {
      title: "What's your name?",
      subtitle: 'We\'ll use this to personalize your experience.',
      nameLabel: 'Full name',
      namePlaceholder: 'Enter your full name',
      emailLabel: 'Email',
      emailPlaceholder: 'Enter your email',
      continue: 'Continue',
    },
    step2: {
      title: 'Create a password',
      subtitle: 'At least 8 characters. Make it something memorable.',
      weak: 'Too short',
      fair: 'Almost there',
      strong: 'Strong password',
      continue: 'Continue',
    },
    step3: {
      title: 'How old are you?',
      subtitle: 'This helps us recommend the right content for your level.',
      label: 'Age',
      placeholder: 'Enter your age',
      invalidAge: 'Please enter a valid age (5-100)',
      continue: 'Continue',
    },
    step4: {
      title: 'Where are you based?',
      subtitle: 'We\'ll show you relevant schools and content.',
      selectButton: 'Select your country',
      continue: 'Continue',
    },
    step5: {
      title: 'Tell us who you are.',
      subtitle: 'We\'ll tailor your experience to fit your role.',
      continue: 'Continue',
    },
    step6: {
      title: 'Where do you study or work?',
      subtitle: 'Type your school, university, or company name.',
      label: 'Institution name',
      placeholder: 'Enter institution name',
      continue: 'Continue',
    },
    step7: {
      title: 'Almost done!',
      subtitle: 'How did you hear about Learnrithm AI?',
      discoveryLabel: 'How did you hear about us?',
      referralLabel: 'Got a referral code?',
      referralPlaceholder: 'Enter code (optional)',
      complete: 'Complete Setup',
    },
  },

  // Success Screen
  success: {
    title: "You're officially a Learnrithm student.",
    subtitle: 'Your AI tutor is personalizing your experience right now.',
    welcome: 'Welcome, ',
    startLearning: 'Start your first session',
  },

  // Validation Errors
  validation: {
    nameRequired: 'Please enter your name',
    nameTooShort: 'Name must be at least 2 characters',
    nameTooLong: 'Name must be less than 50 characters',
    emailRequired: 'Please enter your email',
    emailInvalid: 'Please enter a valid email address',
    passwordRequired: 'Please enter a password',
    passwordTooShort: 'Password must be at least 8 characters',
    ageRequired: 'Please enter your age',
    ageInvalid: 'Please enter a valid age (5-100)',
    countryRequired: 'Please select your country',
    roleRequired: 'Please select your role',
    institutionRequired: 'Please enter your institution',
    institutionTooShort: 'Institution name must be at least 2 characters',
    discoveryRequired: 'Please select how you heard about us',
  },

  // Social Auth
  social: {
    apple: 'Continue with Apple',
    google: 'Continue with Google',
    email: 'Continue with Email',
  },

  // Common
  common: {
    back: 'Back',
    next: 'Next',
    continue: 'Continue',
    done: 'Done',
    skip: 'Skip',
    cancel: 'Cancel',
    save: 'Save',
    close: 'Close',
    search: 'Search',
    loading: 'Loading...',
    error: 'Something went wrong. Please try again.',
  },
};
