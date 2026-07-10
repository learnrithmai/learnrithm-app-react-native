/**
 * Signup Step Utilities
 *
 * Provides utilities for managing signup step numbers across different authentication flows.
 */

// Define step order for different auth methods
const EMAIL_STEPS = [
  'SignupStepNameEmail',      // Step 1
  'SignupStepPassword',      // Step 2
  'SignupStepWhoAreYou',      // Step 3
  'SignupStepInstitution',   // Step 4
  'SignupStepAge',           // Step 5
  'SignupStepCountry',        // Step 6
  'SignupStepDiscoveryReferral', // Step 7
];

const APPLE_STEPS = [
  'SignupStepNameEmail',      // Step 1
  'SignupStepAge',           // Step 2
  'SignupStepWhoAreYou',      // Step 3
  'SignupStepInstitution',   // Step 4
  'SignupStepCountry',        // Step 5
  'SignupStepDiscoveryReferral', // Step 6
];

const GOOGLE_STEPS = [
  'SignupStepNameEmail',      // Step 1
  'SignupStepPassword',      // Step 2
  'SignupStepWhoAreYou',      // Step 3
  'SignupStepInstitution',   // Step 4
  'SignupStepAge',           // Step 5
  'SignupStepCountry',        // Step 6
  'SignupStepDiscoveryReferral', // Step 7
];

/**
 * Get step number for a given screen name and auth method
 */
export const getStepNumber = (
  screenName: string,
  authMethod: 'email' | 'apple' | 'google' = 'email'
): { stepNumber: number; totalSteps: number } => {
  let steps: string[];

  switch (authMethod) {
    case 'apple':
      steps = APPLE_STEPS;
      break;
    case 'google':
      steps = GOOGLE_STEPS;
      break;
    case 'email':
    default:
      steps = EMAIL_STEPS;
      break;
  }

  const stepNumber = steps.indexOf(screenName) + 1;
  const totalSteps = steps.length;

  return { stepNumber, totalSteps };
};

/**
 * Hook to automatically get step info for current screen
 * Usage: const { stepNumber, totalSteps } = useSignupStepInfo();
 */
export const useSignupStepInfo = (
  screenName: string,
  authMethod?: 'email' | 'apple' | 'google'
): { stepNumber: number; totalSteps: number } => {
  // In a real app, this would use useRoute() to get current screen name
  // For now, return default values
  const stepNumber = 1;
  const totalSteps = 7;

  return { stepNumber, totalSteps };
};