/**
 * API Client for Quiz Integration
 *
 * Centralized axios instance with:
 * - Base URL configuration
 * - Request/response interceptors
 * - Error handling
 * - Automatic authentication token management
 * - Quiz-specific API methods
 */

import axios, { AxiosInstance, AxiosError, InternalAxiosRequestConfig } from 'axios';
import { attachAchievementTracking } from '@/lib/achievements/apiEvents';
import { attachXpAwardTracking } from '@/lib/xp/awardEvents';
import { normalizeEconomy } from '@/lib/xp/normalize';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Sentry from '@sentry/react-native';
import { performanceMonitoringService } from '../../services/performanceMonitoring';
import { apiRetryService } from '../../services/apiRetryService';
import { offlineRequestQueue } from '../../services/offlineRequestQueue';
import { runBackgroundJob, jobStorageKey, type JobStatusPayload } from './backgroundJobs';
import {
  NextStepResponse,
  TopicCompletionResponse,
  QuizGenerationResponse,
  ComprehensiveQuizGenerationResponse,
  DocumentUploadResponse,
  QuizResultsResponse,
  SaveQuizResultResponse,
  SaveQuizResultRequest,
  PersonalizedCourseResponse,
  ProgressiveCourseResponse,
  QuizAnalysisResponse,
  QuizAnalysisRequest,
  CourseTopicsResponse,
  CourseQuizResultsResponse,
  GenerateQuizRequest,
  GenerateQuizResponse,
  ExamBankCatalogEntry,
  GenerateFromBankRequest,
  GenerateFromBankResponse,
  GeneratePersonalizedCourseRequest,
  GenerateProgressiveCourseRequest,
  OnboardingSampleQuestion,
  CourseReportResponse,
  AdaptiveRemediationResponse,
  NextRecommendationResponse,
} from '../../types/quizApi';
import {
  UserProgress,
  QuizResultGamification,
  DailyTask,
  DailyTaskType,
  DailyTaskCompletionResult,
  syncGamificationState,
} from '../../types/quizGamification';

// Extended type for request config with metadata
interface ExtendedAxiosRequestConfig extends InternalAxiosRequestConfig {
  metadata?: {
    startTime?: number;
    performanceMetricId?: string;
  };
}

// API Configuration
export const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:5000/api/v2';
const API_TIMEOUT = 90000; // 90 seconds - increased for AI operations that can take 30-60s

// Storage key for access token
const ACCESS_TOKEN_KEY = 'auth_access_token';

/**
 * Coerce a backend response field to a finite number, falling back when the
 * value is missing OR parses to NaN/Infinity. Prevents NaN from propagating
 * into the UI when the server returns a non-numeric value (string, null in
 * unexpected places, serialization glitch). Use for every numeric field
 * unpacked from a response payload.
 */
function safeNum(v: unknown, fallback: number): number {
  if (v == null) return fallback;
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) ? n : fallback;
}

// Usage statistics
export const getUserUsage = async (): Promise<{
  coursesGenerated: number;
  quizQuestionsGenerated: number;
  isPro: boolean;
  remainingCourses: number;
  remainingQuizQuestions: number;
}> => {
  const response = await apiClient.get('/user/usage');
  return response.data;
};

// Types for Quiz API
export interface QuizSession {
  id: string;
  title: string;
  topic: string;
  sessionCode: string;
  isActive: boolean;
  createdAt: string;
  expiresAt: string | null;
  participantCount: number;
}

export interface QuizQuestion {
  id: string | number;
  question: string;
  options: string[];
  correctAnswer: string | number;
  explanation?: string;
  explanationVideo?: string;
  difficulty?: string;
  topic?: string;
  points?: number;
  type?: string;
}

export interface QuizMetadata {
  title: string;
  topic: string;
  subtopics: string[];
  difficulty: string;
  numberOfQuestions: number;
  timeLimit: number | null;
  allowMultipleAttempts: boolean;
  showAnswersAfter: boolean;
  isActive: boolean;
  creatorEmail: string;
  createdAt: string;
  expiresAt: string | null;
}

export interface CompletedQuestion {
  id: string | number;
  question: string;
  options: string[];
  correctAnswer: string;
  userAnswer?: string;
  selectedAnswer?: string;
  explanation?: string;
}

export interface QuizSubmitResult {
  id: string;
  score: number;
  total: number;
  accuracy: number;
  timeSpent: number | null;
}

export interface LeaderboardEntry {
  name: string | null;
  email: string;
  score: number;
  total: number;
  accuracy: number;
  timeSpent: number | null;
  completedAt: string;
  rank: number;
}

export interface LeaderboardResponse {
  title: string;
  isActive: boolean;
  rows: LeaderboardEntry[];
}

export interface CreateSessionRequest {
  title: string;
  topic: string;
  subtopics?: string[];
  difficulty: string;
  numberOfQuestions: number;
  questions: any[];
  timeLimit?: number;
  allowMultipleAttempts?: boolean;
  showAnswersAfter?: boolean;
  expiresAt?: string;
}

export interface SubmitQuizRequest {
  completedQuestions: CompletedQuestion[];
  timeSpent?: number;
}

export interface InviteStudentsRequest {
  sessionCode: string;
  emails: string[];
}

// Create axios instance

// ─── 401 recovery (BUG-007: Android "logged out at random") ─────────────────
// Old behaviour: ANY 401 from any endpoint wiped the stored session and
// navigated to sign-in. The backend access token expires after ~6h, so every
// Android cold start (the OS kills backgrounded processes aggressively, so
// cold starts are frequent) raced an expired token straight into a forced
// logout. The response interceptor now:
//   1. attempts ONE silent token refresh (single-flight — parallel 401s share
//      it) and retries the original request once with the fresh token;
//   2. logs the user out ONLY on a definitive rejection ('invalid' — the
//      refresh endpoint said 401/403, or no refresh token exists);
//   3. NEVER logs out on transient refresh failures (offline, timeout, 5xx).
type RefreshOutcome = 'refreshed' | 'invalid' | 'transient';

// One in-flight refresh per burst, shared by every concurrent 401.
let refreshInFlight: Promise<RefreshOutcome> | null = null;

const attemptTokenRefresh = (): Promise<RefreshOutcome> => {
  if (!refreshInFlight) {
    // Lazy require (same pattern as the analytics hook below): authService
    // imports this module, so a static import here would create a cycle.
    const { authService } = require('./authService');
    refreshInFlight = authService
      .refreshTokensDetailed()
      .then((result: { outcome: RefreshOutcome }) => result.outcome)
      .finally(() => {
        refreshInFlight = null;
      });
  }
  return refreshInFlight;
};

// Serialized forced logout: N parallel definitive 401s produce ONE session
// clear + ONE navigation, not N stacked navigations (AuthContext debounces
// too — this is the request-side half).
const FORCED_LOGOUT_DEDUPE_MS = 3000;
let lastForcedLogoutAt = 0;

const clearAuthAndNotify = async (
  url: string,
  status: number,
  data: any
): Promise<void> => {
  // An anonymous 401 (no session tokens at all — pre-login public endpoint)
  // has nothing to clear and must NEVER navigate the user anywhere: found
  // live when the Welcome screen's /ads/intent 401'd mid-signup.
  const [accessToken, refreshToken] = await Promise.all([
    AsyncStorage.getItem(ACCESS_TOKEN_KEY),
    AsyncStorage.getItem('auth_refresh_token').catch(() => null),
  ]);
  if (!accessToken && !refreshToken) {
    console.warn(
      `[API Client] 401 on ${url} with NO session tokens — anonymous request, not logging out`
    );
    return;
  }

  try {
    await AsyncStorage.multiRemove([
      'auth_access_token',
      'auth_refresh_token',
      'auth_user_data',
      'auth_token_expires',
    ]);
  } catch (clearError) {
    console.error('Error clearing auth data on 401:', clearError);
  }

  if (Date.now() - lastForcedLogoutAt < FORCED_LOGOUT_DEDUPE_MS) {
    console.warn(
      `[API Client] Forced logout already dispatched — skipping duplicate for ${url}`
    );
    return;
  }
  lastForcedLogoutAt = Date.now();

  // Diagnostic trail (BUG-007): record exactly WHY a session was destroyed.
  console.error(
    `[API Client] FORCED LOGOUT: definitive auth rejection — url=${url} status=${status} code=${
      data?.code || 'n/a'
    } error=${data?.error || 'n/a'}`
  );
  Sentry.addBreadcrumb({
    category: 'auth',
    message: `Forced logout after definitive auth rejection (${status}) on ${url}`,
    level: 'error',
    data: { url, status, errorCode: data?.code },
  });

  if (typeof global !== 'undefined' && (global as any).handleAuthError) {
    (global as any).handleAuthError();
  }
};

/** Test hook: reset the module-scoped 401 recovery state (in-flight refresh +
 *  forced-logout dedupe window). App code never calls this. */
export const __resetAuthRecoveryStateForTests = (): void => {
  refreshInFlight = null;
  lastForcedLogoutAt = 0;
};

const createApiClient = (): AxiosInstance => {
  const client = axios.create({
    baseURL: API_BASE_URL,
    timeout: API_TIMEOUT,
    headers: {
      'Content-Type': 'application/json',
    },
  });

  // Request interceptor - add auth token and start performance tracking
  client.interceptors.request.use(
    async (config: ExtendedAxiosRequestConfig) => {
      try {
        // Store start time for performance tracking
        config.metadata = {
          ...config.metadata,
          startTime: Date.now(),
        };

        // Start performance monitoring for this API call
        const method = config.method?.toUpperCase() || 'GET';
        const url = config.url || 'unknown';
        const endpoint = `${method} ${url}`;

        const performanceMetricId = performanceMonitoringService.startPerformanceMetric(
          endpoint,
          'api',
          {
            method,
            url,
            hasAuth: !!config.headers.Authorization,
          }
        );

        config.metadata.performanceMetricId = performanceMetricId;

        // Skip token for auth endpoints
        if (config.url?.includes('/auth/')) {
          return config;
        }

        // Get stored access token
        const token = await AsyncStorage.getItem(ACCESS_TOKEN_KEY);

        if (token) {
          config.headers.Authorization = `Bearer ${token}`;
        } else {
          console.warn('[API Client] No auth token found for request:', config.url);
        }

        // Add breadcrumb for request
        Sentry.addBreadcrumb({
          category: 'http',
          message: `Sending ${config.method?.toUpperCase() || 'GET'} to ${config.url}`,
          level: 'info',
          data: {
            url: config.url,
            method: config.method,
            headers: {
              ...config.headers,
              Authorization: '[REDACTED]', // Don't send auth tokens
            },
          },
        });
      } catch (error) {
        console.error('[API Client] Error adding auth token to request:', error);
      }

      return config;
    },
    (error) => {
      // Capture request setup errors in Sentry
      Sentry.captureException(error);
      return Promise.reject(error);
    }
  );

  // Response interceptor - handle auth errors, Sentry tracking, and performance monitoring
  client.interceptors.response.use(
    (response) => {
      const extendedConfig = response.config as ExtendedAxiosRequestConfig;
      const startTime = extendedConfig.metadata?.startTime;
      const duration = startTime ? Date.now() - startTime : 0;
      const performanceMetricId = extendedConfig.metadata?.performanceMetricId;

      // End performance monitoring for successful response
      if (performanceMetricId) {
        performanceMonitoringService.endPerformanceMetric(performanceMetricId, {
          status: response.status,
          success: true,
          responseSize: JSON.stringify(response.data)?.length || 0,
        });
      }

      // Add success breadcrumb
      Sentry.addBreadcrumb({
        category: 'http',
        message: `Received ${response.status} from ${response.config.url}`,
        level: 'info',
        data: {
          url: response.config.url,
          status: response.status,
          duration: duration,
          responseSize: JSON.stringify(response.data)?.length || 0,
        },
      });

      return response;
    },
    async (error: AxiosError) => {
      // Fire-and-forget analytics on every API error
      try {
        const { logEvent } = require('../../services/analytics');
        logEvent('API_ERROR', {
          endpoint: error?.config?.url || 'unknown',
          status_code: error?.response?.status || 0,
          error_code: error?.code || 'network',
        }).catch(() => {});
      } catch {}

      const extendedConfig = error.config as ExtendedAxiosRequestConfig | undefined;
      const startTime = extendedConfig?.metadata?.startTime;
      const duration = startTime ? Date.now() - startTime : 0;
      const performanceMetricId = extendedConfig?.metadata?.performanceMetricId;

      // End performance monitoring for error response
      if (performanceMetricId) {
        performanceMonitoringService.endPerformanceMetric(performanceMetricId, {
          status: error.response?.status || 0,
          success: false,
          error: error.message,
        });
      }

      if (error.response) {
        // Server responded with error status
        const status = error.response.status;
        const data = error.response.data as any;

        switch (status) {
          case 400:
            // Bad Request - often due to validation errors
            console.warn('Bad Request:', data?.error || 'Please check your input and try again.');
            break;
          case 401: {
            // Check if this is an AI service error (don't logout for AI API issues)
            const url = error.config?.url || '';
            const isAIError = url.includes('/ai/') || url.includes('/openai/');

            if (isAIError) {
              // Don't logout for AI service errors - let the caller handle it
              console.error('AI Service Error:', data?.error || 'AI service temporarily unavailable. Please try again.');
              break;
            }

            // Ads endpoints serve ANONYMOUS users too (/ads/intent fires on the
            // pre-login Welcome screen) — a 401 there is "no session", never a
            // reason to destroy one. Found live: tapping Get Started while the
            // ad intent 401'd force-logged-out mid-signup.
            if (url.includes('/ads/')) {
              console.warn('[API Client] 401 on ads endpoint (anonymous) — ignoring');
              break;
            }

            // BUG-007: a 401 on a DATA endpoint no longer force-logs-out. The
            // access token expires server-side after ~6h, so a plain 401
            // usually just means "expired — refresh silently and retry". Only
            // a definitive rejection by the refresh flow clears the session.
            if (!url.includes('/auth/')) {
              const retryConfig = error.config as
                | (ExtendedAxiosRequestConfig & { __authRetried401?: boolean })
                | undefined;

              if (retryConfig && !retryConfig.__authRetried401) {
                const outcome = await attemptTokenRefresh();

                if (outcome === 'refreshed') {
                  console.log(
                    `[API Client] 401 recovered after token refresh, retrying ${url}`
                  );
                  retryConfig.__authRetried401 = true; // never retry more than once
                  // Belt-and-braces: the request interceptor re-attaches the
                  // fresh token from storage, but set it explicitly too so the
                  // retry is deterministic even if that read hiccups.
                  const freshToken = await AsyncStorage.getItem(ACCESS_TOKEN_KEY);
                  if (freshToken) {
                    retryConfig.headers = (retryConfig.headers ?? {}) as any;
                    (retryConfig.headers as any).Authorization = `Bearer ${freshToken}`;
                  }
                  return client(retryConfig);
                }

                if (outcome === 'transient') {
                  // Offline / 5xx while refreshing: keep the session, let the
                  // caller see the original 401 and its own error handling.
                  console.warn(
                    `[API Client] 401 on ${url} with transient refresh failure — session preserved`
                  );
                  break;
                }

                // 'invalid' → refresh endpoint definitively rejected the session.
                await clearAuthAndNotify(url, status, data);
                break;
              }

              // No config to retry, or already retried once and STILL 401 →
              // the server has definitively rejected the (refreshed) session.
              await clearAuthAndNotify(url, status, data);
              break;
            }

            // Auth endpoints (/auth/login, /auth/refresh-tokens, /auth/logout):
            // a 401 here IS the definitive verdict on the credentials/session.
            console.error('Session Expired:', data?.error || 'Please log in again to continue.');
            await clearAuthAndNotify(url, status, data);
            break;
          }
          case 403:
            console.warn('Access Denied:', data?.error || 'You don\'t have permission to access this resource.');
            break;
          case 404:
            console.warn('Not Found:', data?.error || 'The requested resource was not found. It may have been moved or deleted.');
            break;
          case 409:
            console.warn('Conflict:', data?.error || 'This action conflicts with existing data. Please refresh and try again.');
            break;
          case 410:
            console.warn('No Longer Available:', data?.error || 'This resource is no longer available. It may have been removed.');
            break;
          default:
            console.warn('API Error:', data?.error || 'Something went wrong. Please try again.');
        }

        // Capture HTTP errors in Sentry
        Sentry.captureException(error, {
          contexts: {
            http: {
              url: error.config?.url,
              method: error.config?.method,
              status: error.response?.status,
              response: data?.error || error.message,
              duration: duration,
            },
          },
          tags: {
            http_status: status.toString(),
            error_type: 'http_error',
          },
          level: status >= 500 ? 'error' : 'warning',
        });
      } else if (error.request) {
        // Request made but no response
        console.error('Network Error:', 'Unable to reach the server. Please check your internet connection and try again.');

        Sentry.captureException(error, {
          contexts: {
            http: {
              url: error.config?.url,
              method: error.config?.method,
              error: 'Unable to reach the server. Please check your internet connection.',
              duration: duration,
            },
          },
          tags: {
            network_error: 'true',
            error_type: 'network_error',
          },
        });
      } else {
        // Error in request setup
        console.error('Request Error:', 'There was a problem setting up your request. Please try again.');

        Sentry.captureException(error, {
          contexts: {
            http: {
              error: 'Problem setting up request',
              duration: duration,
            },
          },
          tags: {
            error_type: 'request_setup_error',
          },
        });
      }

      return Promise.reject(error);
    }
  );

  // Achievements: quiz/course created or completed, detected from responses.
  attachAchievementTracking(client);
  // XP awards in any response open the reward sheet and refresh /user/progress.
  attachXpAwardTracking(client, () => {
    setTimeout(() => void syncGamificationState(), 0);
  });

  return client;
};

// Create API client instance
const apiClient = createApiClient();

/** GET /ai/jobs/:jobId — status of a background generation job (owner only). */
const getBackgroundJobStatus = async (jobId: string): Promise<JobStatusPayload> =>
  (await apiClient.get(`/ai/jobs/${jobId}`)).data;

// Quiz API Methods
export const quizApi = {
  /**
   * Get all quiz sessions for the current user
   */
  getSessions: async (): Promise<{ success: boolean; sessions: QuizSession[] }> => {
    try {
      const response = await apiClient.get('/quiz/sessions');
      return {
        success: response.data?.success ?? true,
        sessions: Array.isArray(response.data?.sessions) ? response.data.sessions : []
      };
    } catch (error) {
      console.error('Error getting quiz sessions:', error);
      return { success: false, sessions: [] };
    }
  },

  /**
   * Create a new quiz session
   */
  createSession: async (data: CreateSessionRequest): Promise<{
    success: boolean;
    sessionCode: string;
    joinLink: string;
    sessionId: string;
  }> => {
    try {
      // Filter out null/undefined values to avoid backend validation errors
      const cleanData = Object.fromEntries(
        Object.entries(data).filter(([_, value]) => value !== null && value !== undefined)
      );

      const response = await apiClient.post('/quiz/sessions', cleanData);
      return {
        success: response.data?.success ?? true,
        sessionCode: response.data?.sessionCode ?? '',
        joinLink: response.data?.joinLink ?? '',
        sessionId: response.data?.sessionId ?? ''
      };
    } catch (error) {
      console.error('Error creating quiz session:', error);
      throw error;
    }
  },

  /**
   * Get session metadata for joining (public endpoint)
   */
  joinSession: async (sessionCode: string): Promise<{
    success: boolean;
    metadata: QuizMetadata;
  }> => {
    try {
      const response = await apiClient.get(`/quiz/join/${sessionCode}`);
      return {
        success: response.data?.success ?? true,
        metadata: {
          title: response.data?.metadata?.title ?? 'Untitled Quiz',
          topic: response.data?.metadata?.topic ?? 'General',
          subtopics: Array.isArray(response.data?.metadata?.subtopics) ? response.data.metadata.subtopics : [],
          difficulty: response.data?.metadata?.difficulty ?? 'medium',
          numberOfQuestions: response.data?.metadata?.numberOfQuestions ?? 0,
          timeLimit: response.data?.metadata?.timeLimit ?? null,
          allowMultipleAttempts: response.data?.metadata?.allowMultipleAttempts ?? true,
          showAnswersAfter: response.data?.metadata?.showAnswersAfter ?? true,
          isActive: response.data?.metadata?.isActive ?? true,
          creatorEmail: response.data?.metadata?.creatorEmail ?? '',
          createdAt: response.data?.metadata?.createdAt ?? new Date().toISOString(),
          expiresAt: response.data?.metadata?.expiresAt ?? null
        }
      };
    } catch (error) {
      console.error('Error joining quiz session:', error);
      throw error;
    }
  },

  /**
   * Start a quiz session and get questions
   */
  startSession: async (sessionCode: string): Promise<{
    success: boolean;
    questions: QuizQuestion[];
    timeLimit: number | null;
    showAnswersAfter: boolean;
    metadata: {
      title: string;
      topic: string;
      difficulty: string;
      numberOfQuestions: number;
    };
  }> => {
    const retryResult = await apiRetryService.executeWithRetry(
      () => apiClient.post(`/quiz/session/${sessionCode}/start`),
      {
        operation: 'startSession',
        url: `/quiz/session/${sessionCode}/start`,
        method: 'POST',
        priority: 'high',
      }
    );

    if (!retryResult.success) {
      // If offline, queue the request
      if (!retryResult.circuitBreakerTripped) {
        await offlineRequestQueue.enqueue({
          url: `/quiz/session/${sessionCode}/start`,
          method: 'POST',
          priority: 'high',
          category: 'quiz_submit',
          data: {},
          maxAttempts: 3,
        });
      }

      throw retryResult.error || new Error('Failed to start quiz session');
    }

    // executeWithRetry resolves with the raw AxiosResponse (the response
    // interceptor returns `response`, not `response.data`) — unwrap one
    // level so callers receive the body ({ questions, timeLimit, ... }).
    // Returning the AxiosResponse made quiz/[quizId] read `response.questions`
    // off the wrong object → "No questions available" despite a 200.
    const payload = retryResult.data as { data?: unknown } | undefined;
    return ((payload && typeof payload === 'object' && 'data' in payload
      ? payload.data
      : payload) ?? undefined) as never;
  },

  /**
   * Submit quiz answers
   */
  submitSession: async (sessionCode: string, data: SubmitQuizRequest): Promise<{
    success: boolean;
    result: QuizSubmitResult;
  }> => {
    try {
      const response = await apiClient.post(`/quiz/session/${sessionCode}/submit`, data);
      return {
        success: response.data?.success ?? true,
        result: {
          id: response.data?.result?.id ?? '',
          score: response.data?.result?.score ?? 0,
          total: response.data?.result?.total ?? 0,
          accuracy: response.data?.result?.accuracy ?? 0,
          timeSpent: response.data?.result?.timeSpent ?? null
        }
      };
    } catch (error) {
      console.error('Error submitting quiz session:', error);
      throw error;
    }
  },

  /**
   * Get leaderboard for a session (creator only)
   */
  getLeaderboard: async (sessionCode: string): Promise<LeaderboardResponse> => {
    try {
      const response = await apiClient.get(`/quiz/session/${sessionCode}/leaderboard`);
      return {
        title: response.data?.title ?? 'Quiz Leaderboard',
        isActive: response.data?.isActive ?? true,
        rows: Array.isArray(response.data?.rows) ? response.data.rows : []
      };
    } catch (error) {
      console.error('Error getting quiz leaderboard:', error);
      return {
        title: 'Quiz Leaderboard',
        isActive: false,
        rows: []
      };
    }
  },

  /**
   * Close a quiz session (creator only)
   */
  closeSession: async (sessionCode: string): Promise<{ success: boolean; message?: string }> => {
    const response = await apiClient.post(`/quiz/session/${sessionCode}/close`);
    return response.data;
  },

  /**
   * Invite students to a quiz session via email
   */
  inviteStudents: async (data: InviteStudentsRequest): Promise<{
    success: boolean;
    sent: number;
    failed: string[];
  }> => {
    const response = await apiClient.post('/quiz/invite-students', data);
    return response.data;
  },

  /**
   * Upload document and extract text for quiz generation
   */
  uploadDocument: async (file: {
    uri: string;
    name: string;
    mimeType?: string;
  }): Promise<DocumentUploadResponse> => {
    const formData = new FormData();
    formData.append('document', {
      uri: file.uri,
      name: file.name,
      type: file.mimeType || 'application/pdf',
    } as any);

    const response = await apiClient.post('/quiz/upload-document', formData, {
      // KEEP this manual header: axios goes through RN's native XHR, where
      // {uri,name,type} FormData works — and the manual multipart header
      // stops axios's transformRequest from JSON.stringifying the FormData.
      // (The "Unsupported FormDataPart" error only comes from the new
      // expo/fetch converter — a different code path.)
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  },

  /**
   * Get quiz results for current user
   */
  getResults: async (): Promise<QuizResultsResponse> => {
    const response = await apiClient.get('/quiz/results');
    return response.data;
  },

  /**
   * Save quiz result (solo quiz)
   *
   * The backend attaches gamification fields ({ xpEarned, coinsGained,
   * leveledUp, newLevel, nextLevelThreshold, breakdown, balance }) to the
   * response when XP is awarded. We surface them via the intersection type so
   * callers in the quiz-completion path can drive the level-up modal, the
   * +XP toast, and the local celebration notification.
   */
  saveResult: async (
    data: SaveQuizResultRequest
  ): Promise<SaveQuizResultResponse & Partial<QuizResultGamification>> => {
    const response = await apiClient.post('/quiz/save-result', data);
    return response.data;
  },

  // ─── Adaptive learning engine (personalized course intelligence) ─────────

  /**
   * End-of-course personalized report — evidence-based summary of what the
   * learner learned well, improved on, and should review (with a spaced-review
   * plan). Cached server-side once real evidence exists.
   */
  getCourseReport: async (courseId: string): Promise<CourseReportResponse> => {
    const response = await apiClient.get(`/course/${courseId}/report`);
    return response.data;
  },

  /**
   * Micro-lesson (remediation) for the learner's weakest verified concept in a
   * subject — short explanation, worked example, and 3 practice questions.
   */
  getAdaptiveRemediation: async (subject: string, parentLessonTitle?: string): Promise<AdaptiveRemediationResponse> => {
    const response = await apiClient.post('/course/adaptive/remediation', {
      subject,
      ...(parentLessonTitle ? { parentLessonTitle } : {}),
    });
    return response.data;
  },

  /**
   * Next-step recommendation for a concept: CONTINUE / REVIEW / RETEACH /
   * PRACTICE / CHALLENGE with a plain-language reason (mastery-driven).
   */
  getNextRecommendation: async (subject: string, concept?: string): Promise<NextRecommendationResponse> => {
    const params = new URLSearchParams({ subject });
    if (concept) params.append('concept', concept);
    const response = await apiClient.get(`/course/adaptive/next-recommendation?${params.toString()}`);
    return response.data;
  },

  /**
   * Generate quiz questions using AI
   */
  generateQuiz: async (data: GenerateQuizRequest): Promise<GenerateQuizResponse> =>
    // Background job: survives the app being backgrounded; resumes on re-call.
    runBackgroundJob<GenerateQuizResponse>(jobStorageKey('quiz', data), {
      start: async () => (await apiClient.post('/ai/generate-quiz', { ...data, async: true })).data,
      getStatus: getBackgroundJobStatus,
    }),

  /**
   * Fetch the public exam-bank catalog (GET /exams) — active exams with
   * subjects, covered years and real ingested question counts. Drives the
   * Exam Prep sheet. Throws on network/HTTP errors so the caller can offer a
   * retry; a malformed-but-200 payload resolves to an empty array (callers
   * fall back to their static exam list either way).
   */
  getExams: async (): Promise<ExamBankCatalogEntry[]> => {
    const response = await apiClient.get('/exams');
    const data = response.data?.data;
    return Array.isArray(data) ? data : [];
  },

  /**
   * Generate a quiz from real past-exam questions (POST /quiz/generate-from-bank)
   */
  generateFromBank: async (data: GenerateFromBankRequest): Promise<GenerateFromBankResponse> => {
    const response = await apiClient.post('/quiz/generate-from-bank', data);
    return response.data;
  },

  /**
   * Fetch the graded onboarding sample mini-quiz (array of 3 questions) for a
   * subject/level. Backend: GET /quiz/onboarding-sample?subject=&level=
   *
   * The response body is the array of questions directly. We guard the shape
   * so a malformed payload resolves to an empty array rather than throwing —
   * Screen5 treats an empty array as a skip (the funnel must never block on
   * this endpoint).
   */
  getOnboardingSample: async (
    subject: string,
    level?: string
  ): Promise<OnboardingSampleQuestion[]> => {
    const { data } = await apiClient.get('/quiz/onboarding-sample', {
      params: { subject, level },
    });
    return Array.isArray(data) ? (data as OnboardingSampleQuestion[]) : [];
  },

  /**
   * Generate personalized course from quiz results
   */
  generatePersonalizedCourse: async (data: GeneratePersonalizedCourseRequest): Promise<PersonalizedCourseResponse> => {
    const response = await apiClient.post('/quiz/generate-personalized-course', data);
    return response.data;
  },

  /**
   * Generate progressive course mid-quiz
   */
  generateProgressiveCourse: async (data: GenerateProgressiveCourseRequest): Promise<ProgressiveCourseResponse> => {
    const response = await apiClient.post('/quiz/generate-progressive-course', data);
    return response.data;
  },

  /**
   * Analyze quiz results with AI
   */
  analyzeQuizResults: async (data: QuizAnalysisRequest): Promise<QuizAnalysisResponse> => {
    const response = await apiClient.post('/ai/analyze-quiz-results', data);
    return response.data;
  },

  /**
   * Get user progress statistics
   *
   * NOTE: this hits /progress/progress and returns COURSES-ONLY stats
   * (coursesGenerated/quizzesGenerated/averageScore). It is NOT the XP
   * endpoint. For XP/level/coins/streak use getUserProgress() below, which
   * hits the XP-bearing /user/progress.
   */
  getProgress: async (): Promise<{
    success: boolean;
    progress: {
      coursesGenerated: number;
      quizzesGenerated: number;
      averageScore: number;
    };
  }> => {
    const response = await apiClient.get('/progress/progress');
    return response.data;
  },

  /**
   * Get the unified XP/level/coins/streak state (GET /user/progress).
   * Single XP read app-wide; consumed via src/hooks/useUserProgress.ts.
   * Defensively normalizes the payload so a partial/alt-shaped response
   * (e.g. wrapped in { progress }) still resolves to a usable UserProgress.
   *
   * NOTE: this method throws on network/HTTP errors — the caller (useUserProgress)
   * owns the fallback policy (preserve last cache, surface error to UI).
   */
  getUserProgress: async (): Promise<UserProgress> => {
    const response = await apiClient.get('/user/progress');
    const raw = response.data ?? {};
    // Response shape: {success: true, data: {currentStreak, currentXp, ...}}
    // Unwrap the `data` field; fall back to raw for legacy shapes.
    const p = (raw.data && typeof raw.data === 'object')
      ? raw.data
      : (raw.progress && typeof raw.progress === 'object' ? raw.progress : raw);
    return {
      currentXp: safeNum(p.currentXp ?? p.totalXP ?? p.xp, 0),
      currentLevel: safeNum(p.currentLevel ?? p.level, 1),
      nextLevelThreshold: safeNum(p.nextLevelThreshold ?? p.nextLevelXp, 0),
      coins: safeNum(p.coins ?? p.coinBalance, 0),
      currentStreak: safeNum(p.currentStreak ?? p.streak, 0),
      // Backend ships `maxStreak`; keep `bestStreak` populated too so legacy
      // consumers keep working regardless of which field they read.
      maxStreak: safeNum(p.maxStreak ?? p.bestStreak ?? p.currentStreak, 0),
      bestStreak: safeNum(p.bestStreak ?? p.maxStreak ?? p.currentStreak, 0),
      streakFreezeCount: safeNum(p.streakFreezeCount, 0),
      lastActive: p.lastActive != null ? String(p.lastActive) : null,
      levelStartXp:
        p.levelStartXp != null ? safeNum(p.levelStartXp, 0) : undefined,
      xpIntoLevel: p.xpIntoLevel != null ? safeNum(p.xpIntoLevel, 0) : undefined,
      xpToNextLevel: p.xpToNextLevel != null ? safeNum(p.xpToNextLevel, 0) : undefined,
      streakBonusPct: p.streakBonusPct != null ? safeNum(p.streakBonusPct, 0) : undefined,
      doubleXpAvailableToday: typeof p.doubleXpAvailableToday === 'boolean' ? p.doubleXpAvailableToday : undefined,
      weeklyXp: p.weeklyXp != null ? safeNum(p.weeklyXp, 0) : undefined,
      // XP economy (coins, league, power-ups, unlocks); null on older servers.
      economy: normalizeEconomy(p.economy),
      totalQuizzesCompleted: safeNum(p.totalQuizzesCompleted, 0),
    };
  },

  /**
   * Purchase a streak-freeze shield (POST /user/streak-freeze/purchase).
   * Deducts coins server-side; returns the updated freeze count + coin balance.
   * Caller should follow with useUserProgress().refresh() to re-render.
   */
  purchaseStreakFreeze: async (): Promise<{
    success: boolean;
    streakFreezeCount?: number;
    coins?: number;
  }> => {
    const response = await apiClient.post('/user/streak-freeze/purchase');
    const raw = response.data ?? {};
    // Backend nests the payload under `data`
    // ({success, data:{streakFreezeCount, remainingCoins, cap}}); accept a
    // flat top-level shape too so legacy/mock responses keep working.
    const d = (raw.data && typeof raw.data === 'object' ? raw.data : raw) as Record<string, any>;
    return {
      success: raw.success ?? true,
      streakFreezeCount:
        d.streakFreezeCount != null
          ? safeNum(d.streakFreezeCount, 0)
          : undefined,
      // Backend names the balance `remainingCoins`; keep a `coins` fallback.
      coins:
        d.remainingCoins != null
          ? safeNum(d.remainingCoins, 0)
          : d.coins != null
            ? safeNum(d.coins, 0)
            : undefined,
    };
  },

  /**
   * Restore a lost streak (POST /user/streak/restore). Returns the restored
   * streak count. Caller should follow with useUserProgress().refresh().
   */
  restoreStreak: async (): Promise<{
    success: boolean;
    currentStreak?: number;
  }> => {
    const response = await apiClient.post('/user/streak/restore');
    const raw = response.data ?? {};
    // Same nested `data` envelope as purchaseStreakFreeze; accept both shapes.
    const d = (raw.data && typeof raw.data === 'object' ? raw.data : raw) as Record<string, any>;
    return {
      success: raw.success ?? true,
      currentStreak:
        d.currentStreak != null ? safeNum(d.currentStreak, 0) : undefined,
    };
  },

  /**
   * Get today's daily tasks (GET /user/daily-tasks).
   */
  getDailyTasks: async (): Promise<{ success: boolean; tasks: DailyTask[] }> => {
    try {
      const response = await apiClient.get('/user/daily-tasks');
      const rawTasks = Array.isArray(response.data?.data?.tasks)
        ? response.data.data.tasks
        : Array.isArray(response.data?.tasks)
          ? response.data.tasks
          : Array.isArray(response.data?.data)
            ? response.data.data
            : [];
      const tasks: DailyTask[] = rawTasks.map((t: any) => ({
        taskType: t.taskType as DailyTaskType,
        completed: !!t.completed,
        xpAwarded: safeNum(t.xpAwarded ?? t.xp, 0),
      }));
      return { success: response.data?.success ?? true, tasks };
    } catch (error) {
      console.error('Error getting daily tasks:', error);
      return { success: false, tasks: [] };
    }
  },

  /**
   * Mark a daily task complete (POST /user/daily-tasks/:taskType/complete).
   * Returns the XP/level delta awarded by the backend.
   */
  completeDailyTask: async (
    taskType: DailyTaskType
  ): Promise<{ success: boolean; result?: DailyTaskCompletionResult }> => {
    const response = await apiClient.post(
      `/user/daily-tasks/${taskType}/complete`
    );
    const data = response.data ?? {};
    const result: DailyTaskCompletionResult | undefined =
      data.result && typeof data.result === 'object'
        ? {
            xpEarned: safeNum(data.result.xpEarned, 0),
            leveledUp: !!data.result.leveledUp,
            newLevel: safeNum(data.result.newLevel, 0),
            coinsGained: safeNum(data.result.coinsGained, 0),
          }
        : undefined;
    return { success: data.success ?? true, result };
  },

  /**
   * Get the global leaderboard (GET /leaderboard).
   */
  getGlobalLeaderboard: async (): Promise<{ success: boolean; leaderboard: any[] }> => {
    try {
      const response = await apiClient.get('/leaderboard');
      // Backend GET /leaderboard returns { success, data: { entries, ... } }.
      // Accept several shapes defensively so a backend envelope change doesn't
      // silently empty the list (the prior bug → "couldn't load leaderboard").
      const body = response.data;
      const rows = Array.isArray(body?.data?.entries)
        ? body.data.entries
        : Array.isArray(body?.entries)
          ? body.entries
          : Array.isArray(body?.leaderboard)
            ? body.leaderboard
            : Array.isArray(body)
              ? body
              : [];
      return { success: body?.success ?? true, leaderboard: rows };
    } catch (error) {
      console.error('Error getting leaderboard:', error);
      return { success: false, leaderboard: [] };
    }
  },

  /**
   * Create a new course (manual creation)
   */
  createCourse: async (data: {
    title: string;
    content: string;
    mainTopic: string;
    subtopic: string;
    difficulty?: string;
    contentType?: string;
    videoId?: string | null;
    description?: string;
    metadata?: any;
  }): Promise<{
    success: boolean;
    course?: {
      id: string;
      title: string;
      description?: string;
      mainTopic: string;
      subtopic: string;
      content?: string;
      contentType?: string;
      difficulty?: string;
      progress: number;
      completed: boolean;
      isPublic: boolean;
      publicId?: string;
      createdAt: Date;
      updatedAt: Date;
      videoId?: string | null;
    };
    message?: string;
  }> => {
    const response = await apiClient.post('/course', data);
    return response.data;
  },

  /**
   * Get a single course by ID
   */
  getCourse: async (courseId: string): Promise<{
    success: boolean;
    course?: {
      id: string;
      title: string;
      description?: string;
      mainTopic: string;
      subtopic: string;
      content?: string;
      contentType?: string;
      difficulty?: string;
      progress: number;
      completed: boolean;
      isPublic: boolean;
      publicId?: string;
      createdAt: Date;
      updatedAt: Date;
      videoId?: string | null;
      metadata?: any;
    };
    message?: string;
  }> => {
    const response = await apiClient.get(`/course/${courseId}`);
    return response.data;
  },

  /**
   * Enable public sharing for a course (generates the shareable publicId).
   * Returns the publicId used to build the web share URL:
   *   https://app.learnrithm.com/course/share/{publicId}
   */
  toggleCourseShare: async (courseId: string, isPublic: boolean): Promise<{
    success: boolean;
    course?: { id: string; isPublic: boolean | null; publicId: string | null };
    message?: string;
  }> => {
    const response = await apiClient.post(`/course/${courseId}/share`, { isPublic });
    return response.data;
  },

  /**
   * List all courses for the authenticated user
   */
  listCourses: async (): Promise<{
    success: boolean;
    courses?: {
      id: string;
      title: string;
      description?: string;
      mainTopic: string;
      subtopic: string;
      content?: string;
      contentType?: string;
      difficulty?: string;
      progress: number;
      completed: boolean;
      createdAt: Date;
      updatedAt: Date;
      videoId?: string | null;
      metadata?: any;
    }[];
  }> => {
    const response = await apiClient.get('/course');
    return response.data;
  },

  /**
   * Get optimized courses list for dashboard (lightweight, limited)
   */
  listDashboardCourses: async (limit: number = 10): Promise<{
    success: boolean;
    courses?: {
      id: string;
      title: string;
      mainTopic: string;
      subtopic: string;
      progress: number;
      completed: boolean;
      createdAt: Date;
      updatedAt: Date;
      contentType?: string;
      difficulty?: string;
    }[];
  }> => {
    const response = await apiClient.get(`/course/dashboard?limit=${limit}`);
    return response.data;
  },

  /**
   * Get optimized quiz results for dashboard (lightweight, limited)
   */
  getDashboardResults: async (limit: number = 10): Promise<{
    success: boolean;
    quizResults?: {
      id: string;
      topic: string;
      score: number;
      totalQuestions: number;
      accuracy: number;
      createdAt: Date;
      completed: boolean;
    }[];
  }> => {
    const response = await apiClient.get(`/quiz/dashboard?limit=${limit}`);
    return response.data;
  },

  /**
   * Get next step in learning flow for a topic
   */
  getNextStep: async (topicId: string, courseId?: string): Promise<NextStepResponse> => {
    // courseId is REQUIRED by the backend — without it the call 400s and the
    // lesson screen silently falls back to plain navigation (no checkpoint quiz).
    const query = courseId ? `?courseId=${encodeURIComponent(courseId)}` : '';
    const response = await apiClient.get(`/topic/${topicId}/next-step${query}`);
    return response.data;
  },

  /**
   * Mark a topic as completed
   */
  completeTopic: async (topicId: string, courseId: string): Promise<TopicCompletionResponse> => {
    const response = await apiClient.post(`/topic/${topicId}/complete`, { courseId });
    return response.data;
  },

  /**
   * Get all topics for a course
   */
  getCourseTopics: async (courseIdentifier: string): Promise<CourseTopicsResponse> => {
    const response = await apiClient.get(`/course/${courseIdentifier}/topics`);
    return response.data;
  },

  /**
   * Get quiz results for a specific course
   */
  getCourseQuizResults: async (courseId: string): Promise<CourseQuizResultsResponse> => {
    const response = await apiClient.get(`/user/course/${courseId}/quiz-results`);
    return response.data;
  },

  /**
   * Generate a quiz for a specific topic
   * @param topicId - The ID of the topic
   * @param theoryContent - Optional theory content to send directly (avoids backend lookup)
   */
  generateTopicQuiz: async (topicId: string, theoryContent?: string): Promise<QuizGenerationResponse> => {
    const body = {
      quizType: 'topic',
      topicId: topicId,
      topicsCovered: [],
      theoryContent: theoryContent // Send theory content directly if provided
    };
    const payload: any = await runBackgroundJob(jobStorageKey('topic-quiz', body), {
      start: async () => (await apiClient.post('/quiz/generate', { ...body, async: true })).data,
      getStatus: getBackgroundJobStatus,
    });
    // Backend wraps the quiz in { success, data: { questions, ... } } — unwrap
    // so consumers get the quiz object directly (state.quiz.questions etc.).
    return (payload?.data ?? payload) as QuizGenerationResponse;
  },

  /**
   * Generate a comprehensive quiz covering multiple topics
   */
  generateComprehensiveQuiz: async (topicIds: string[]): Promise<ComprehensiveQuizGenerationResponse> => {
    const body = {
      quizType: 'comprehensive',
      topicId: null,
      topicsCovered: topicIds
    };
    const payload: any = await runBackgroundJob(jobStorageKey('comprehensive-quiz', body), {
      start: async () => (await apiClient.post('/quiz/generate', { ...body, async: true })).data,
      getStatus: getBackgroundJobStatus,
    });
    // Same { success, data } envelope as generateTopicQuiz — unwrap it.
    return (payload?.data ?? payload) as ComprehensiveQuizGenerationResponse;
  },
};

// Course API Methods
export interface RoadmapTopic {
  id: string;
  title: string;
  subtopics?: string[];
}

export interface CourseRoadmapResponse {
  subject: string;
  topics: RoadmapTopic[];
}

export const courseApi = {
  /**
   * Generate an AI learning roadmap (ordered topic list) for a subject.
   *
   * Used by the post-signup onboarding storyline to preview the learner's
   * personalized plan before the paywall. Backend: POST /course/roadmap
   * (authenticated via the shared apiClient interceptor).
   *
   * The response is normalized so callers never have to defend against a
   * malformed payload — a failure should be treated as non-fatal (render a
   * neutral fallback plan and still allow course creation).
   */
  generateRoadmap: async (
    subject: string,
    level?: string
  ): Promise<CourseRoadmapResponse> => {
    const response = await apiClient.post('/course/roadmap', { subject, level });
    const data = response.data || {};

    const topics: RoadmapTopic[] = Array.isArray(data.topics)
      ? data.topics.map((t: any, index: number) => ({
          id: t && t.id != null ? String(t.id) : `topic-${index + 1}`,
          title:
            t && typeof t.title === 'string' && t.title.trim().length > 0
              ? t.title
              : `Topic ${index + 1}`,
          subtopics:
            t && Array.isArray(t.subtopics)
              ? t.subtopics
                  .map((s: any) =>
                    // Backend returns subtopics as `{ title }` objects (and
                    // sometimes plain strings); extract a clean title either way
                    // so we never render "[object Object]".
                    typeof s === 'string'
                      ? s.trim()
                      : s && typeof s === 'object' && typeof s.title === 'string'
                        ? s.title.trim()
                        : ''
                  )
                  .filter((s: string) => s.length > 0)
              : undefined,
        }))
      : [];

    return {
      subject:
        typeof data.subject === 'string' && data.subject.trim().length > 0
          ? data.subject
          : subject,
      topics,
    };
  },
};

/**
 * Server-side course bookmarks (BUG-035 — they follow the user across
 * devices, unlike the local quiz bookmark collections).
 *
 * Backend: PUT/DELETE/GET /course/:id/bookmark + GET /course/bookmarks
 * (authenticated via the shared apiClient interceptor).
 */
export const courseBookmarkApi = {
  /** Bookmark a course. Idempotent on the backend. */
  add: async (courseId: string): Promise<{ success: boolean; bookmarked: boolean; message?: string }> => {
    const response = await apiClient.put(`/course/${courseId}/bookmark`);
    return response.data;
  },

  /** Remove a bookmark. Idempotent on the backend. */
  remove: async (courseId: string): Promise<{ success: boolean; bookmarked: boolean; message?: string }> => {
    const response = await apiClient.delete(`/course/${courseId}/bookmark`);
    return response.data;
  },

  /**
   * Toggle a bookmark to the desired state. `shouldBeBookmarked` is the state
   * the CALLER JUST RENDERED (the optimistic flip), so an optimistic UI passes
   * its new state and this fires the matching add/remove.
   */
  toggle: async (courseId: string, shouldBeBookmarked: boolean) =>
    shouldBeBookmarked
      ? courseBookmarkApi.add(courseId)
      : courseBookmarkApi.remove(courseId),

  /** Bookmark status for one course. */
  status: async (courseId: string): Promise<{ success: boolean; bookmarked: boolean }> => {
    const response = await apiClient.get(`/course/${courseId}/bookmark`);
    return response.data;
  },

  /** All of the user's bookmarked courses (small payload — no content blobs). */
  list: async (): Promise<{
    success: boolean;
    bookmarks?: Array<{
      bookmarkedAt: string;
      course: {
        id: string;
        title: string;
        description?: string;
        mainTopic: string;
        subtopic: string;
        contentType?: string;
        difficulty?: string;
        progress: number;
        completed: boolean;
        videoId?: string | null;
        createdAt: Date;
        updatedAt: Date;
      };
    }>;
    count?: number;
  }> => {
    const response = await apiClient.get('/course/bookmarks');
    return response.data;
  },
};

// Assignment Types
export interface Assignment {
  id: string;
  userId: string;
  userEmail: string;
  courseId: string;
  courseName: string;
  courseSubject: string;
  courseDifficulty?: string;
  subtopicName?: string;
  title: string;
  description: string;
  instructions: string;
  submissionType: 'text' | 'file' | 'mixed';
  maxWords?: number;
  fileTypes?: string;
  generatedUsing: string;
  aiPrompt?: string;
  createdAt: string;
  dueDate: string;
  emailSentAt?: string;
  reminder3DaysAt?: string;
  reminder1DayAt?: string;
  reminderDueAt?: string;
  status: 'pending' | 'sent' | 'submitted' | 'grading' | 'graded' | 'assigned' | 'in_progress' | 'passed' | 'failed' | 'overdue' | 'expired';
  assignmentType?: string;
  reason?: string;
  difficulty?: string;
  estimatedMinutes?: number;
  learningObjective?: string;
  conceptIds?: string[];
  submission?: AssignmentSubmission;
  grade?: AssignmentGrade;
}

export interface AssignmentSubmission {
  id: string;
  assignmentId: string;
  userId: string;
  userEmail: string;
  submissionType: 'text' | 'file' | 'mixed';
  textContent?: string;
  fileUrl?: string;
  fileName?: string;
  fileSize?: number;
  submittedAt: string;
  gradedAt?: string;
  status: 'submitted' | 'grading' | 'graded' | 'late';
  grade?: AssignmentGrade;
}

export interface AssignmentGrade {
  id: string;
  assignmentId: string;
  submissionId: string;
  score: number;
  maxScore: number;
  accuracy: number;
  strengths: string[];
  improvements: string[];
  detailedFeedback: string;
  aiSuggestions: string[];
  whereWentWrong: string[];
  correctAnswer?: string;
  gradedUsing: string;
  gradingDuration?: number;
  aiTokensUsed?: number;
  recommendedResources?: any[];
  gradedAt: string;
}

export interface SubmitAssignmentRequest {
  assignmentId: string;
  submissionType: 'text' | 'file';
  textContent?: string;
  fileUrl?: string;
  fileName?: string;
  fileSize?: number;
  answers?: Array<{ questionId: string; answer: string }>;
}

export interface AssignmentQuestion {
  id: string;
  type: 'mcq' | 'true_false' | 'numeric' | 'short_answer' | 'essay';
  prompt: string;
  options?: string[];
  points: number;
  difficulty?: string;
  explanation?: string;
  order: number;
}

/** Reading-comprehension passages (IELTS-style) — the texts questions cite. */
export interface ReadingPassage {
  title: string;
  text: string;
}

export interface AssignmentQuestionResult {
  questionId: string;
  correct?: boolean | null;
  earnedPoints: number;
  possiblePoints: number;
  gradingMethod: string;
  studentAnswer?: string;
}

export interface AssignmentListResponse {
  success: boolean;
  assignments: Assignment[];
}

export interface AssignmentDetailResponse {
  success: boolean;
  assignment: Assignment;
}

export interface AssignmentResultsResponse {
  success: boolean;
  assignment: Assignment;
  submission: AssignmentSubmission;
  grade: AssignmentGrade;
}

// Assignment API Methods
export const assignmentApi = {
  /**
   * Get all assignments for the current user
   */
  getAssignments: async (): Promise<AssignmentListResponse> => {
    const response = await apiClient.get('/assignments');
    return response.data;
  },

  /**
   * Get a single assignment by ID
   */
  getAssignmentQuestions: async (id: string): Promise<{ success: boolean; questions: AssignmentQuestion[]; readingPassages?: ReadingPassage[] }> => {
    const response = await apiClient.get(`/assignments/${id}/questions`);
    return response.data;
  },

  getAssignment: async (id: string): Promise<AssignmentDetailResponse> => {
    const response = await apiClient.get(`/assignments/${id}`);
    return response.data;
  },

  /**
   * Submit an assignment
   */
  submitAssignment: async (id: string, data: SubmitAssignmentRequest): Promise<{
    success: boolean;
    message: string;
    submissionId: string;
  }> => {
    // Ensure assignmentId is included in the body for backend validation
    const submissionData = {
      ...data,
      assignmentId: id,
    };

    const response = await apiClient.post(`/assignments/${id}/submit`, submissionData);
    return response.data;
  },

  /**
   * Get assignment results/grades
   */
  getResults: async (id: string): Promise<AssignmentResultsResponse> => {
    const response = await apiClient.get(`/assignments/${id}/results`);
    return response.data;
  },
};

// Export default client for direct usage if needed
export default apiClient;