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
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Sentry from '@sentry/react-native';

// Extended type for request config with metadata
interface ExtendedAxiosRequestConfig extends InternalAxiosRequestConfig {
  metadata?: {
    transaction?: any;
    startTime?: number;
  };
}

// API Configuration
export const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:5000/api/v2';
const API_TIMEOUT = 90000; // 90 seconds - increased for AI operations that can take 30-60s

// Storage key for access token
const ACCESS_TOKEN_KEY = 'auth_access_token';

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
const createApiClient = (): AxiosInstance => {
  const client = axios.create({
    baseURL: API_BASE_URL,
    timeout: API_TIMEOUT,
    headers: {
      'Content-Type': 'application/json',
    },
  });

  // Log API configuration for debugging
  console.log('[API Client] Configuration:', {
    baseURL: API_BASE_URL,
    timeout: API_TIMEOUT,
    isDevelopment: typeof __DEV__ !== 'undefined' ? __DEV__ : false,
  });

  // Request interceptor - add auth token
  client.interceptors.request.use(
    async (config: ExtendedAxiosRequestConfig) => {
      try {
        // Create Sentry transaction for API call
        const transaction = Sentry.startTransaction({
          op: 'http.client',
          name: `${config.method?.toUpperCase() || 'GET'} ${config.url}`,
        });

        // Store transaction in config for response handler
        config.metadata = {
          ...config.metadata,
          transaction,
          startTime: Date.now(),
        };

        // Skip token for auth endpoints
        if (config.url?.includes('/auth/')) {
          return config;
        }

        // Get stored access token
        const token = await AsyncStorage.getItem(ACCESS_TOKEN_KEY);

        if (token) {
          config.headers.Authorization = `Bearer ${token}`;
          console.log('🔑 [API Client] Adding auth token to request:', config.url);
        } else {
          console.warn('⚠️  [API Client] No auth token found for request:', config.url);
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
        console.error('❌ [API Client] Error adding auth token to request:', error);
      }

      return config;
    },
    (error) => {
      // Capture request setup errors in Sentry
      Sentry.captureException(error);
      return Promise.reject(error);
    }
  );

  // Response interceptor - handle auth errors and Sentry tracking
  client.interceptors.response.use(
    (response) => {
      const extendedConfig = response.config as ExtendedAxiosRequestConfig;
      const transaction = extendedConfig.metadata?.transaction;
      const startTime = extendedConfig.metadata?.startTime;
      const duration = startTime ? Date.now() - startTime : 0;

      // Finish transaction with success status
      if (transaction) {
        transaction.setTag('http.status_code', response.status);
        transaction.setData('http.response_size', JSON.stringify(response.data)?.length || 0);
        transaction.setStatus('ok');
        transaction.finish();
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
      const extendedConfig = error.config as ExtendedAxiosRequestConfig | undefined;
      const transaction = extendedConfig?.metadata?.transaction;
      const startTime = extendedConfig?.metadata?.startTime;
      const duration = startTime ? Date.now() - startTime : 0;

      // Finish transaction with error status
      if (transaction) {
        transaction.setStatus('internal_error');
        transaction.setTag('http.status_code', error.response?.status);
        transaction.setData('http.error', error.message);
        transaction.finish();
      }

      if (error.response) {
        // Server responded with error status
        const status = error.response.status;
        const data = error.response.data as any;

        switch (status) {
          case 400:
            // Bad Request - often due to validation errors, log but don't be too noisy
            console.warn('Bad Request:', data?.error || error.message);
            break;
          case 401:
            // Check if this is an AI service error (don't logout for AI API issues)
            const url = error.config?.url || '';
            const isAIError = url.includes('/ai/') || url.includes('/openai/');

            if (isAIError) {
              // Don't logout for AI service errors - let the caller handle it
              console.error('AI Service Error:', data?.error || 'AI service authentication failed');
            } else {
              console.error('Unauthorized:', data?.error || 'Authentication required');
              // Clear auth data and force logout
              try {
                await AsyncStorage.multiRemove([
                  'auth_access_token',
                  'auth_refresh_token',
                  'auth_user_data',
                  'auth_token_expires',
                ]);
                // Call global auth error handler if available
                if (typeof global !== 'undefined' && (global as any).handleAuthError) {
                  (global as any).handleAuthError();
                }
              } catch (clearError) {
                console.error('Error clearing auth data on 401:', clearError);
              }
            }
            break;
          case 403:
            console.warn('Forbidden:', data?.error || 'Access denied');
            break;
          case 404:
            console.warn('Not Found:', data?.error || 'Resource not found');
            break;
          case 409:
            console.warn('Conflict:', data?.error || 'Resource conflict');
            break;
          case 410:
            console.warn('Gone:', data?.error || 'Resource no longer available');
            break;
          default:
            console.warn('API Error:', data?.error || error.message);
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
        console.error('Network Error:', 'No response from server');

        Sentry.captureException(error, {
          contexts: {
            http: {
              url: error.config?.url,
              method: error.config?.method,
              error: 'No response from server',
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
        console.error('Request Error:', error.message);

        Sentry.captureException(error, {
          contexts: {
            http: {
              error: error.message,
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

  return client;
};

// Create API client instance
const apiClient = createApiClient();

// Quiz API Methods
export const quizApi = {
  /**
   * Get all quiz sessions for the current user
   */
  getSessions: async (): Promise<{ success: boolean; sessions: QuizSession[] }> => {
    const response = await apiClient.get('/quiz/sessions');
    return response.data;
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
    // Filter out null/undefined values to avoid backend validation errors
    const cleanData = Object.fromEntries(
      Object.entries(data).filter(([_, value]) => value !== null && value !== undefined)
    );

    const response = await apiClient.post('/quiz/sessions', cleanData);
    return response.data;
  },

  /**
   * Get session metadata for joining (public endpoint)
   */
  joinSession: async (sessionCode: string): Promise<{
    success: boolean;
    metadata: QuizMetadata;
  }> => {
    const response = await apiClient.get(`/quiz/join/${sessionCode}`);
    return response.data;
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
    const response = await apiClient.post(`/quiz/session/${sessionCode}/start`);
    return response.data;
  },

  /**
   * Submit quiz answers
   */
  submitSession: async (sessionCode: string, data: SubmitQuizRequest): Promise<{
    success: boolean;
    result: QuizSubmitResult;
  }> => {
    const response = await apiClient.post(`/quiz/session/${sessionCode}/submit`, data);
    return response.data;
  },

  /**
   * Get leaderboard for a session (creator only)
   */
  getLeaderboard: async (sessionCode: string): Promise<LeaderboardResponse> => {
    const response = await apiClient.get(`/quiz/session/${sessionCode}/leaderboard`);
    return response.data;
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
  uploadDocument: async (file: any): Promise<any> => {
    const formData = new FormData();
    formData.append('document', {
      uri: file.uri,
      name: file.name,
      type: file.mimeType || 'application/pdf',
    } as any);

    const response = await apiClient.post('/quiz/upload-document', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  },

  /**
   * Get quiz results for current user
   */
  getResults: async (): Promise<any> => {
    const response = await apiClient.get('/quiz/results');
    return response.data;
  },

  /**
   * Save quiz result (solo quiz)
   */
  saveResult: async (data: {
    topic: string;
    score: number;
    totalQuestions: number;
    timeSpent?: number;
    questions: any[];
    analysis?: any;
  }): Promise<any> => {
    const response = await apiClient.post('/quiz/save-result', data);
    return response.data;
  },

  /**
   * Generate quiz questions using AI
   */
  generateQuiz: async (data: {
    topic: string;
    numberOfQuestions: number;
    difficulty?: string;
    educationLevel?: string;
    language?: string;
    subtopics?: string[];
  }): Promise<any> => {
    const response = await apiClient.post('/ai/generate-quiz', data);
    return response.data;
  },

  /**
   * Generate personalized course from quiz results
   */
  generatePersonalizedCourse: async (data: {
    quizResultId?: string;
    topic: string;
    failedQuestions: any[];
    educationLevel?: string;
  }): Promise<any> => {
    const response = await apiClient.post('/quiz/generate-personalized-course', data);
    return response.data;
  },

  /**
   * Generate progressive course mid-quiz
   */
  generateProgressiveCourse: async (data: {
    topic: string;
    failedQuestions: any[];
    educationLevel?: string;
  }): Promise<any> => {
    const response = await apiClient.post('/quiz/generate-progressive-course', data);
    return response.data;
  },

  /**
   * Analyze quiz results with AI
   */
  analyzeQuizResults: async (data: {
    topic: string;
    score: number;
    totalQuestions: number;
    answeredQuestions: {
      question: string;
      userAnswer: string;
      correctAnswer: string;
      isCorrect: boolean;
    }[];
  }): Promise<any> => {
    const response = await apiClient.post('/ai/analyze-quiz-results', data);
    return response;
  },

  /**
   * Get user progress statistics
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
  status: 'pending' | 'sent' | 'submitted' | 'graded' | 'expired';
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