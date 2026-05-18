/**
 * AI Generation Types
 *
 * Types for AI-powered course generation and job management
 */

// Job status types
export type JobStatusType = 'pending' | 'processing' | 'completed' | 'failed';

/**
 * Request to generate a course using AI
 */
export interface AICourseGenerationRequest {
  courseName: string;
  description?: string;
  educationLevel: string;
  difficulty?: string;
  language?: string;
  numberOfTopics?: number;
  focusAreas?: string[];
  country?: string;
  schoolName?: string;
  curriculum?: string;
  learningMaterials?: string;
  selectedTopics?: SelectedTopic[];
}

/**
 * A topic selected for course generation
 */
export interface SelectedTopic {
  id: string;
  name: string;
  subtopics: string[];
}

/**
 * Response from AI course generation request
 */
export interface AICourseGenerationResponse {
  jobId: string;
  status: JobStatusType;
  message: string;
}

/**
 * Job status for tracking AI generation progress
 */
export interface JobStatus {
  id: string;
  status: JobStatusType;
  progress: number;
  result?: any;
  error?: string;
  createdAt: string;
  updatedAt: string;
}

/**
 * Course metadata from AI generation
 */
export interface CourseMetadata {
  courseName: string;
  description: string;
  educationLevel: string;
  difficulty: string;
}

/**
 * Complete generated course structure
 */
export interface GeneratedCourse {
  topics: GeneratedTopic[];
  metadata: CourseMetadata;
}

/**
 * A generated topic with its subtopics
 */
export interface GeneratedTopic {
  title: string;
  subtopics: GeneratedSubtopic[];
}

/**
 * A generated subtopic with content
 */
export interface GeneratedSubtopic {
  title: string;
  theory: string;
  youtube: string;
  image: string;
  done: boolean;
}
