// AI Generation Types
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

export interface SelectedTopic {
  id: string;
  name: string;
  subtopics: string[];
}

export interface AICourseGenerationResponse {
  jobId: string;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  message: string;
}

export interface JobProgress {
  currentStepName: string;
  percentage: number;
  step: number;
  totalSteps: number;
}

export interface JobStatus {
  id: string;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  progress: number | JobProgress;
  result?: any;
  error?: string;
  createdAt: string;
  updatedAt: string;
}

export interface GeneratedCourse {
  topics: GeneratedTopic[];
  metadata: {
    courseName: string;
    description: string;
    educationLevel: string;
    difficulty: string;
  };
}

export interface GeneratedTopic {
  title: string;
  subtopics: GeneratedSubtopic[];
}

export interface GeneratedSubtopic {
  title: string;
  theory: string;
  youtube: string;
  image: string;
  done: boolean;
}
