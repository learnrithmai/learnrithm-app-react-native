/**
 * Quiz Result Export Types
 *
 * Comprehensive types for exporting quiz results to PDF, email, and certificates
 */

export interface QuizResultExportData {
  // Basic quiz information
  quizId: string;
  quizTitle: string;
  quizType: 'topic' | 'comprehensive';
  topicName?: string;
  courseName: string;
  courseId: string;

  // Score information
  score: number;
  totalQuestions: number;
  accuracy: number;
  percentage: number;

  // Time information
  timeSpent?: number;
  timeSpentFormatted?: string;

  // Date information
  completedAt: string;
  completedAtFormatted?: string;

  // User information
  userName?: string;
  userEmail?: string;
  userId?: string;

  // Detailed questions breakdown (optional for detailed reports)
  questions?: QuizQuestionExport[];
  statistics?: QuizStatisticsExport;
}

export interface QuizQuestionExport {
  id: string;
  questionNumber: number;
  question: string;
  userAnswer: string;
  correctAnswer: string;
  isCorrect: boolean;
  explanation?: string;
  difficulty?: 'easy' | 'medium' | 'hard';
  timeSpent?: number;
}

export interface QuizStatisticsExport {
  totalQuestions: number;
  correctAnswers: number;
  incorrectAnswers: number;
  skippedAnswers?: number;
  averageTimePerQuestion?: number;
  accuracyByDifficulty?: {
    easy?: number;
    medium?: number;
    hard?: number;
  };
}

export interface QuizExportOptions {
  includeQuestions?: boolean;
  includeStatistics?: boolean;
  includeTimestamp?: boolean;
  includeUserInfo?: boolean;
  includeCertificate?: boolean;
  format?: 'pdf' | 'html' | 'csv' | 'json';
}

export interface QuizExportResult {
  success: boolean;
  uri?: string;
  error?: string;
  method?: 'pdf' | 'email' | 'certificate' | 'csv' | 'json';
}

export interface QuizCertificateData {
  userName: string;
  courseName: string;
  quizTitle: string;
  score: number;
  totalQuestions: number;
  percentage: number;
  completedAt: string;
  certificateId: string;
}

export interface QuizEmailReportOptions {
  recipients: string[];
  subject?: string;
  message?: string;
  includeCertificate?: boolean;
  includeDetailedResults?: boolean;
}

export interface PDFTemplateOptions {
  pageSize?: 'a4' | 'letter';
  orientation?: 'portrait' | 'landscape';
  margins?: {
    top?: number;
    bottom?: number;
    left?: number;
    right?: number;
  };
  header?: {
    enabled?: boolean;
    text?: string;
  };
  footer?: {
    enabled?: boolean;
    text?: string;
  };
}

export interface ExportProgress {
  step: 'preparing' | 'generating' | 'saving' | 'completed' | 'error';
  percentage: number;
  message?: string;
}