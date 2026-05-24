import axios from 'axios';
import { API_BASE_URL } from './client';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  AICourseGenerationRequest,
  AICourseGenerationResponse,
  JobStatus,
  GeneratedCourse
} from '../../types/ai';
import { parseApiError, shouldRetry, getRetryDelay } from '../../utils/errorHandler';

// Get authentication token
const getAuthToken = async (): Promise<string | null> => {
  try {
    return await AsyncStorage.getItem('auth_access_token');
  } catch (error) {
    console.error('Error getting auth token:', error);
    return null;
  }
};

// Create axios instance for AI API
const aiApiInstance = axios.create({
  baseURL: API_BASE_URL,
  timeout: 120000, // 2 minutes for AI operations
});

// Request interceptor to add auth token
aiApiInstance.interceptors.request.use(
  async (config) => {
    const token = await getAuthToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor for error handling
aiApiInstance.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response) {
      // Server responded with error status
      console.error('AI API Error:', error.response.data);
      throw new Error(error.response.data.message || error.response.data.error || 'AI generation failed');
    } else if (error.request) {
      // Request made but no response
      console.error('AI API Network Error:', error.message);
      throw new Error('Network error during AI generation');
    } else {
      // Error in request setup
      console.error('AI API Request Error:', error.message);
      throw new Error('Failed to initiate AI generation');
    }
  }
);

export const aiApi = {
  // Generate course using AI
  generateCourse: async (data: any, retries = 3): Promise<AICourseGenerationResponse> => {
    console.log('AI API: generateCourse called with data:', data);
    let lastError: any;

    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        const response = await aiApiInstance.post('/ai/generate-course', data);
        console.log(`AI API: generateCourse attempt ${attempt + 1} response:`, response.data);
        return response.data;
      } catch (error) {
        lastError = error;
        const appError = parseApiError(error);

        console.error(`Course generation attempt ${attempt + 1} failed:`, appError);

        if (attempt < retries && shouldRetry(appError, attempt)) {
          const delay = getRetryDelay(attempt);
          console.log(`Retrying in ${delay}ms...`);
          await new Promise(resolve => setTimeout(resolve, delay));
        } else {
          throw new Error(appError.message);
        }
      }
    }

    throw lastError;
  },

  // Generate topics only
  generateTopics: async (data: Partial<AICourseGenerationRequest>): Promise<any> => {
    try {
      const response = await aiApiInstance.post('/ai/generate-topics', data);
      return response.data;
    } catch (error) {
      console.error('Topics generation error:', error);
      throw error;
    }
  },

  // Check job status
  getJobStatus: async (jobId: string): Promise<JobStatus> => {
    try {
      console.log(`AI API: getJobStatus called for jobId:`, jobId);
      const response = await aiApiInstance.get(`/ai/jobs/${jobId}`);
      console.log(`AI API: getJobStatus response:`, JSON.stringify(response.data, null, 2));

      // Check if response has the expected structure
      if (!response.data) {
        throw new Error('Empty response from job status API');
      }

      // Log the structure to help debugging
      console.log('Job status structure:', {
        id: response.data.id,
        status: response.data.status,
        hasProgress: !!response.data.progress,
        progressType: typeof response.data.progress,
        hasResult: !!response.data.result,
        hasError: !!response.data.error
      });

      return response.data;
    } catch (error) {
      console.error('Job status check error:', error);
      throw error;
    }
  },

  // Get generated course result
  getCourseResult: async (jobId: string): Promise<GeneratedCourse> => {
    try {
      console.log(`AI API: getCourseResult called for jobId:`, jobId);
      const response = await aiApiInstance.get(`/ai/jobs/${jobId}/result`);
      console.log(`AI API: getCourseResult response:`, JSON.stringify(response.data, null, 2));

      if (!response.data) {
        throw new Error('Empty response from course result API');
      }

      return response.data;
    } catch (error: any) {
      console.error('Course result fetch error:', error);

      // Log more details about the error
      if (error.response) {
        console.error('Error response status:', error.response.status);
        console.error('Error response data:', error.response.data);
      } else if (error.request) {
        console.error('Error request made but no response received');
      } else {
        console.error('Error message:', error.message);
      }

      throw error;
    }
  },

  // Cancel job
  cancelJob: async (jobId: string): Promise<void> => {
    try {
      await aiApiInstance.delete(`/ai/jobs/${jobId}`);
    } catch (error) {
      console.error('Job cancellation error:', error);
      throw error;
    }
  }
};
