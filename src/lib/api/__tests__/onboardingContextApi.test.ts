/**
 * Tests for the onboarding-context emit (src/lib/api/onboardingContextApi).
 * The apiClient module is mocked so client.ts's heavy native deps never load.
 */
jest.mock('../client', () => ({
  __esModule: true,
  default: {
    get: jest.fn(),
    post: jest.fn(),
  },
}));

import apiClient from '../client';
import {
  submitOnboardingContext,
  submitOnboardingContextSafe,
} from '../onboardingContextApi';

const mockPost = apiClient.post as jest.Mock;

// Load the module in an isolated registry so the once-per-session dedupe flag
// starts fresh per test (require inside isolateModules also re-runs the
// jest.mock factory, giving fresh jest.fn()s on the client).
const loadIsolated = (): { api: typeof import('../onboardingContextApi'); post: jest.Mock } => {
  let api!: typeof import('../onboardingContextApi');
  let post!: jest.Mock;
  jest.isolateModules(() => {
    api = require('../onboardingContextApi');
    post = require('../client').default.post;
  });
  return { api, post };
};

describe('onboardingContextApi', () => {
  beforeEach(() => {
    mockPost.mockReset();
  });

  it('submitOnboardingContext POSTs to /onboarding-context and returns the payload', async () => {
    mockPost.mockResolvedValue({ data: { success: true } });
    const out = await submitOnboardingContext({
      subject: 'Mathematics',
      educationLevel: 'university',
    });
    expect(mockPost).toHaveBeenCalledWith('/onboarding-context', {
      subject: 'Mathematics',
      educationLevel: 'university',
    });
    expect(out).toEqual({ success: true });
  });

  it('drops empty, blank and null fields from the payload', async () => {
    mockPost.mockResolvedValue({ data: { success: true } });
    await submitOnboardingContext({
      subject: '   ',
      educationLevel: undefined,
      curriculum: null as any,
      country: 'Nigeria',
      interests: [],
    });
    expect(mockPost).toHaveBeenCalledWith('/onboarding-context', {
      country: 'Nigeria',
    });
  });

  it('submitOnboardingContextSafe swallows backend failures', async () => {
    const { api, post } = loadIsolated();
    post.mockRejectedValue(new Error('backend down'));
    const logSpy = jest.spyOn(console, 'log').mockImplementation(() => {});

    expect(() => api.submitOnboardingContextSafe({ subject: 'Physics' })).not.toThrow();
    // Let the rejection settle — it must have been caught, not left unhandled.
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(post).toHaveBeenCalledTimes(1);
    expect(logSpy).toHaveBeenCalledWith(
      '[OnboardingContext] context emit failed (ignored):',
      expect.any(Error)
    );
    logSpy.mockRestore();
  });

  it('emits at most once per session (dedupes StrictMode-style double-invoke)', () => {
    const { api, post } = loadIsolated();
    post.mockResolvedValue({ data: { success: true } });

    api.submitOnboardingContextSafe({ subject: 'Biology' });
    api.submitOnboardingContextSafe({ subject: 'Biology' });

    expect(post).toHaveBeenCalledTimes(1);
    expect(post).toHaveBeenCalledWith('/onboarding-context', { subject: 'Biology' });
  });
});
