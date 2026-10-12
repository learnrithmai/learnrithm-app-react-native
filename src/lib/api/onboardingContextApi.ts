/**
 * Onboarding context API — passive, fail-safe emit of the answers collected
 * during onboarding (subject, education level, interests) to the backend.
 *
 * Contract (must hold forever — onboarding is off-limits to restructuring):
 * - Fire-and-forget: callers invoke submitOnboardingContextSafe() and never
 *   await it; the promise returned by submitOnboardingContext() may reject,
 *   the safe wrapper swallows everything so a backend outage can never
 *   affect the onboarding flow.
 * - Once per completion: a module-level guard dedupes StrictMode-style
 *   double effects / rapid double taps — at most one POST per app session.
 *
 * Follows the avatarApi.ts pattern (shared apiClient default import, POST via
 * relative path so the interceptor adds the auth token + Sentry breadcrumbs).
 */
import apiClient from './client';

export interface OnboardingContextInput {
  subject?: string;
  educationLevel?: string;
  curriculum?: string;
  country?: string;
  interests?: string[];
}

export interface OnboardingContextResponse {
  success: boolean;
  message?: string;
}

/** Flips on the first safe emit; reset only by tests (via jest.resetModules). */
let hasEmitted = false;

/**
 * POST the onboarding answers to /onboarding-context. Throws on network/HTTP
 * errors — use submitOnboardingContextSafe() for the fire-and-forget path.
 */
export const submitOnboardingContext = async (
  input: OnboardingContextInput
): Promise<OnboardingContextResponse> => {
  // Drop empty fields so the backend only ever sees real answers.
  const payload: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(input)) {
    if (value === undefined || value === null) continue;
    if (Array.isArray(value)) {
      if (value.length === 0) continue;
    } else if (typeof value === 'string' && value.trim().length === 0) {
      continue;
    }
    payload[key] = value;
  }

  const response = await apiClient.post('/onboarding-context', payload);
  return response.data;
};

/**
 * Fire-and-forget wrapper: never throws, never blocks the caller, and emits
 * at most once per app session (dedupes double effects / double taps).
 */
export const submitOnboardingContextSafe = (input: OnboardingContextInput): void => {
  if (hasEmitted) return;
  hasEmitted = true;

  submitOnboardingContext(input).catch((error) => {
    if ((globalThis as any).__DEV__) {
      // Dev-only: swallowed in production — this emit is best-effort telemetry.
      console.log('[OnboardingContext] context emit failed (ignored):', error);
    }
  });
};
