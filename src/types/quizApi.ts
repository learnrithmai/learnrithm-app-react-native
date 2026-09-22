/**
 * TypeScript interfaces for Quiz API responses
 *
 * This file contains all the TypeScript interfaces for quiz API responses,
 * request payloads, and related types used throughout the application.
 */

/**
 * Response from getNextStep API call
 * Represents the next step in the learning flow for a topic
 */
export interface NextStepResponse {
  success: boolean;
  action?: 'quiz' | 'next' | 'complete' | 'course_complete';
  nextTopicId?: string;
  nextTopicTitle?: string;
  nextTopicContent?: string;
  /** The lesson the quiz actually covers (the one just completed). */
  quizTopicId?: string;
  quizTopicTitle?: string;
  quizTopicContent?: string;
  step?: {
    type: 'lesson' | 'quiz' | 'video' | 'activity' | 'complete';
    title: string;
    description?: string;
    content?: string;
    topicId?: string;
    courseId?: string;
    videoId?: string;
    metadata?: Record<string, any>;
  };
  completedTopics?: string[];
  progress?: {
    completed: number;
    total: number;
    percentage: number;
  };
  quizRequired?: boolean;
  quizPassed?: boolean;
  quizConfig?: {
    numberOfQuestions: number;
    difficulty: string;
    topicId: string;
  };
}

/**
 * Response from completeTopic API call
 * Represents the result of marking a topic as completed
 */
export interface TopicCompletionResponse {
  success: boolean;
  message?: string;
  topicId: string;
  courseId?: string;
  nextStep?: NextStepResponse['step'];
  progress?: {
    completedTopics: number;
    totalTopics: number;
    percentage: number;
  };
}

/**
 * Response from generateTopicQuiz API call
 * Represents the result of generating a quiz for a specific topic
 */
export interface QuizGenerationResponse {
  success: boolean;
  quizId?: string;
  questions: QuizQuestion[];
  metadata: {
    topicId: string;
    quizType: 'topic' | 'comprehensive';
    numberOfQuestions: number;
    difficulty?: string;
    topicsCovered: string[];
    estimatedTime?: number;
  };
}

/**
 * Response from generateComprehensiveQuiz API call
 * Represents the result of generating a comprehensive quiz covering multiple topics
 */
export interface ComprehensiveQuizGenerationResponse {
  success: boolean;
  quizId?: string;
  questions: QuizQuestion[];
  metadata: {
    topicIds: string[];
    quizType: 'comprehensive';
    numberOfQuestions: number;
    difficulty?: string;
    topicsCovered: string[];
    estimatedTime?: number;
  };
}

/**
 * Individual quiz question structure
 */
export interface QuizQuestion {
  id: string | number;
  question: string;
  options: string[];
  correctAnswer: string | number;
  explanation?: string;
  explanationVideo?: string;
  difficulty?: 'easy' | 'medium' | 'hard';
  topic?: string;
  points?: number;
  type?: 'multiple-choice' | 'true-false' | 'fill-blank';
  metadata?: Record<string, any>;
}

/**
 * Onboarding sample question returned by GET /quiz/onboarding-sample.
 * Unlike QuizQuestion, this always carries `subject` and a numeric
 * `correctAnswer` index (0-based) matching the backend payload shape
 * { id, subject, question, options[], correctAnswer, explanation, difficulty }.
 */
export interface OnboardingSampleQuestion {
  id: string | number;
  subject: string;
  question: string;
  options: string[];
  correctAnswer: number;
  explanation: string;
  difficulty?: string;
  /**
   * Optional YouTube video reference for the explanation. Sourced via the
   * backend youtubeService. May be a raw video ID or a full YouTube URL —
   * QuestionExplanationModal normalizes it via its own getVideoId() helper.
   */
  explanationVideo?: string;
}

/**
 * Response from uploadDocument API call
 * Represents the result of uploading and processing a document
 */
export interface DocumentUploadResponse {
  success: boolean;
  text?: string;
  filename?: string;
  fileSize?: number;
  pageCount?: number;
  extractedText?: string;
  error?: string;
}

/**
 * Response from getResults API call
 * Represents quiz results for the current user
 */
export interface QuizResultsResponse {
  success: boolean;
  results: QuizResult[];
  totalResults?: number;
}

/**
 * Individual quiz result
 */
export interface QuizResult {
  id: string;
  topic: string;
  score: number;
  totalQuestions: number;
  accuracy: number;
  timeSpent?: number;
  completedAt: string;
  quizType?: 'topic' | 'comprehensive' | 'solo';
  courseId?: string;
  topicId?: string;
}

/**
 * Response from saveResult API call
 * Represents the result of saving a quiz result
 */
export interface SaveQuizResultResponse {
  success: boolean;
  resultId?: string;
  message?: string;
  savedQuiz?: {
    id: string;
    topic: string;
    score: number;
    totalQuestions: number;
    accuracy: number;
    timeSpent?: number;
    completedAt: string;
  };
}

// ─── Adaptive learning engine responses ─────────────────────────────────────

/** Evidence-based end-of-course report (GET /course/:id/report). */
export interface CourseReportResponse {
  success: boolean;
  cached?: boolean;
  report?: CourseReport;
}

export interface CourseReport {
  generatedAt: string;
  courseGoal?: string;
  headline: string;
  journey: string;
  learnedWell: Array<{ concept: string; evidence: string }>;
  improved: Array<{ concept: string; evidence: string }>;
  shouldReview: Array<{ concept: string; evidence: string }>;
  strongestArea?: string;
  biggestChallenge?: string;
  quizPerformance?: { firstScore?: number; latestScore?: number; count: number };
  recommendations: Array<{ concept: string; reviewInDays: number; reason: string }>;
  evidenceNote?: string;
}

/** Micro-lesson remediation (POST /course/adaptive/remediation). */
export interface AdaptiveRemediationResponse {
  success: boolean;
  message?: string;
  remediation?: {
    conceptId: string;
    conceptTitle: string;
    reason: string;
    reasonDetail: string;
    payload: {
      title: string;
      explanation: string;
      workedExample: string;
      practiceQuestions: Array<{
        question: string;
        options: string[];
        correctAnswer: string;
        explanation: string;
      }>;
      estimatedMinutes: number;
    };
  };
}

/** Next-step recommendation (GET /course/adaptive/next-recommendation). */
export interface NextRecommendationResponse {
  success: boolean;
  action: 'CONTINUE' | 'REVIEW' | 'RETEACH' | 'PRACTICE' | 'CHALLENGE';
  reason: string;
  mastery: { mastery: number; attempts: number; trend?: string | null; confidence: number } | null;
}

/**
 * Request payload for saveResult API call
 */
export interface SaveQuizResultRequest {
  topic: string;
  score: number;
  totalQuestions: number;
  timeSpent?: number;
  questions: QuizQuestion[];
  analysis?: QuizAnalysis;
}

/**
 * Quiz analysis from AI
 */
export interface QuizAnalysis {
  strengths: string[];
  weaknesses: string[];
  recommendations: string[];
  suggestedTopics?: string[];
  performanceScore?: number;
}

/**
 * Response from generatePersonalizedCourse API call
 */
export interface PersonalizedCourseResponse {
  success: boolean;
  courseId?: string;
  course?: {
    id: string;
    title: string;
    description: string;
    mainTopic: string;
    subtopics: string[];
    difficulty: string;
    estimatedDuration: number;
    lessons?: Lesson[];
  };
  message?: string;
}

/**
 * Response from generateProgressiveCourse API call
 */
export interface ProgressiveCourseResponse {
  success: boolean;
  courseId?: string;
  course?: {
    id: string;
    title: string;
    description: string;
    mainTopic: string;
    subtopics: string[];
    difficulty: string;
    adaptiveContent: boolean;
    lessons?: Lesson[];
  };
  message?: string;
}

/**
 * Lesson structure within a course
 */
export interface Lesson {
  id: string;
  title: string;
  content: string;
  topicId?: string;
  order: number;
  difficulty?: string;
  videoId?: string;
  activities?: Activity[];
}

/**
 * Activity within a lesson
 */
export interface Activity {
  id: string;
  type: 'quiz' | 'exercise' | 'reading' | 'video';
  title: string;
  content?: string;
  completed?: boolean;
}

/**
 * Response from analyzeQuizResults API call
 */
export interface QuizAnalysisResponse {
  success: boolean;
  analysis: QuizAnalysis;
  recommendations?: string[];
  suggestedNextSteps?: string[];
}

/**
 * Request payload for analyzeQuizResults API call
 */
export interface QuizAnalysisRequest {
  topic: string;
  score: number;
  totalQuestions: number;
  answeredQuestions: {
    question: string;
    userAnswer: string;
    correctAnswer: string;
    isCorrect: boolean;
  }[];
}

/**
 * Response from getCourseTopics API call
 */
export interface CourseTopicsResponse {
  success: boolean;
  topics: CourseTopic[];
  courseId?: string;
  courseTitle?: string;
}

/**
 * Individual topic within a course
 */
export interface CourseTopic {
  id: string;
  title: string;
  description?: string;
  order: number;
  completed: boolean;
  lessonCount?: number;
  quizCount?: number;
  difficulty?: string;
  estimatedDuration?: number;
}

/**
 * Response from getCourseQuizResults API call
 */
export interface CourseQuizResultsResponse {
  success: boolean;
  results: QuizResult[];
  courseId: string;
  courseTitle?: string;
  averageScore?: number;
  totalQuizzes?: number;
}

/**
 * Request payload for generateQuiz API call (general quiz generation)
 */
export interface GenerateQuizRequest {
  topic: string;
  numberOfQuestions: number;
  difficulty?: 'easy' | 'medium' | 'hard';
  educationLevel?: string;
  language?: string;
  subtopics?: string[];
  quizType?: 'topic' | 'comprehensive' | 'solo';
}

/**
 * Response from generateQuiz API call (general)
 */
export interface GenerateQuizResponse {
  success: boolean;
  questions: QuizQuestion[];
  metadata: {
    topic: string;
    numberOfQuestions: number;
    difficulty?: string;
    estimatedTime?: number;
  };
}

/**
 * Subject entry on an exam-bank catalog exam (GET /exams).
 */
export interface ExamBankSubject {
  id: string;
  name: string;
}

/**
 * One exam in the public exam-bank catalog (GET /exams).
 * `questionCount` is the number of real ingested past questions available
 * for that exam; `years` lists the years with at least one question.
 */
export interface ExamBankCatalogEntry {
  slug: string;
  name: string;
  category: string;
  region: string | null;
  subjects: ExamBankSubject[];
  years: string[];
  questionCount: number;
}

/**
 * Request payload for POST /quiz/generate-from-bank — builds a quiz from
 * real past-exam questions instead of AI generation.
 */
export interface GenerateFromBankRequest {
  examSlug: string;
  subjectId?: string;
  year?: string;
  questionCount?: number;
  shuffle?: boolean;
}

/**
 * A single question emitted by the exam bank. Same canonical contract as AI
 * generation ({ question, options, correctAnswer, explanation }) minus the
 * client-only fields; `correctAnswer` is always the verbatim option TEXT and
 * `options` can hold 4–6 entries.
 */
export interface BankQuizQuestion {
  question: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
}

/**
 * Response from POST /quiz/generate-from-bank. On failure (`success: false`,
 * e.g. the HTTP 404 "no questions match this filter" case) `message` carries
 * the reason.
 */
export interface GenerateFromBankResponse {
  success: boolean;
  message?: string;
  data: {
    topic: string;
    difficulty: string;
    estimatedTimeMinutes: number;
    questions: BankQuizQuestion[];
    meta: {
      examSlug: string;
      subjectId: string | null;
      year: string | null;
    };
  };
}

/**
 * Request payload for generatePersonalizedCourse API call
 */
export interface GeneratePersonalizedCourseRequest {
  quizResultId?: string;
  topic: string;
  failedQuestions: QuizQuestion[];
  educationLevel?: string;
}

/**
 * Request payload for generateProgressiveCourse API call
 */
export interface GenerateProgressiveCourseRequest {
  topic: string;
  failedQuestions: QuizQuestion[];
  educationLevel?: string;
}
