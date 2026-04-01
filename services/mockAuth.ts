/**
 * Mock Authentication Service
 *
 * Simulates API calls for authentication without a real backend.
 * All methods return promises with artificial delays to mimic network requests.
 *
 * In production, replace these with actual API calls to your auth backend.
 */

/**
 * Delay helper for simulating network latency
 */
const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

/**
 * Result of signing in with a social provider
 */
export interface SocialAuthResult {
  name: string;
  email: string;
}

/**
 * Onboarding data structure
 */
export interface OnboardingData {
  name: string;
  email: string;
  password: string;
  age: string;
  country: string;
  whoAreYou: string;
  institutionName: string;
  howDidYouHear: string;
  referralCode: string;
  authMethod: 'email' | 'apple' | 'google';
}

/**
 * Mock authentication service
 */
export const mockAuth = {
  /**
   * Simulate Apple Sign In
   * Returns mock user data after delay
   */
  signInWithApple: async (): Promise<SocialAuthResult> => {
    await delay(1200); // Simulate network request
    return {
      name: 'Alex Johnson',
      email: 'alex@icloud.com',
    };
  },

  /**
   * Simulate Google Sign In
   * Returns mock user data after delay
   */
  signInWithGoogle: async (): Promise<SocialAuthResult> => {
    await delay(1000); // Simulate network request
    return {
      name: 'Alex Johnson',
      email: 'alex@gmail.com',
    };
  },

  /**
   * Simulate email signup with full onboarding data
   * In production, this would create a user account in your backend
   */
  signUpWithEmail: async (data: OnboardingData): Promise<{ success: boolean; userId?: string }> => {
    await delay(1500); // Simulate network request
    console.log('Signup data:', data);
    return {
      success: true,
      userId: 'mock-user-' + Date.now(),
    };
  },

  /**
   * Simulate completing onboarding after social auth
   * Called when user signs up with Apple/Google and completes onboarding questions
   */
  completeSocialOnboarding: async (data: Omit<OnboardingData, 'password'>): Promise<{ success: boolean; userId?: string }> => {
    await delay(1200); // Simulate network request
    console.log('Social onboarding data:', data);
    return {
      success: true,
      userId: 'mock-user-' + Date.now(),
    };
  },

  /**
   * Simulate sign in with email and password
   * In production, this would authenticate against your backend
   * For mock purposes, accepts any email/password combination
   */
  signIn: async (email: string, password: string): Promise<{ success: boolean; userId?: string }> => {
    await delay(1000); // Simulate network request
    console.log('Sign in:', { email, password: '***' });
    // Mock implementation - accepts any credentials
    return {
      success: true,
      userId: 'mock-user-' + Date.now(),
    };
  },

  /**
   * Simulate password reset request
   * In production, this would send a password reset email
   */
  forgotPassword: async (email: string): Promise<{ success: boolean }> => {
    await delay(800); // Simulate network request
    console.log('Password reset requested for:', email);
    return { success: true };
  },
};
