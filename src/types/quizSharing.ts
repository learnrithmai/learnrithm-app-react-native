/**
 * Quiz Sharing Types
 *
 * Types and interfaces for quiz result sharing functionality
 * including social media sharing, result images, and export formats
 */

// ============================================================================
// SHARE CONTENT TYPES
// ============================================================================

export type SharePlatform = 'twitter' | 'facebook' | 'linkedin' | 'whatsapp' | 'telegram' | 'copy' | 'native';

export type ShareFormat = 'text' | 'image' | 'json' | 'csv';

export interface ShareContent {
  format: ShareFormat;
  text?: string;
  imageUrl?: string;
  data?: any;
}

// ============================================================================
// SHARE OPTIONS
// ============================================================================

export interface ShareOptions {
  platform?: SharePlatform;
  format?: ShareFormat;
  includeAnalysis?: boolean;
  includeQuestions?: boolean;
  includeTimestamp?: boolean;
  truncateForSocial?: boolean;
}

export interface ShareResult {
  success: boolean;
  platform?: SharePlatform;
  completed: boolean;
  method?: string;
  error?: string;
}

// ============================================================================
// QUIZ RESULT SHARE DATA
// ============================================================================

export interface QuizShareData {
  quizTitle: string;
  score: number;
  totalQuestions: number;
  percentage: number;
  timeTaken: number;
  completedAt: string;
  accuracy?: number;
  streak?: number;
  level?: number;
  topics?: string[];
  analysis?: {
    strengths?: string[];
    improvements?: string[];
    suggestions?: string[];
  };
  resultUrl?: string;
  appUrl?: string;
}

// ============================================================================
// IMAGE GENERATION TYPES
// ============================================================================

export interface ResultImageConfig {
  width: number;
  height: number;
  backgroundColor: string;
  textColor: string;
  accentColor: string;
  showLogo: boolean;
  showApp: boolean;
  showStats: boolean;
  showAnalysis: boolean;
  style: 'minimal' | 'detailed' | 'celebration';
}

export interface GeneratedImage {
  uri: string;
  width: number;
  height: number;
  format: 'png' | 'jpg';
}

// ============================================================================
// EXPORT TYPES
// ============================================================================

export interface QuizExportData {
  format: 'json' | 'csv';
  data: any;
  filename: string;
  mimeType: string;
}

export interface ExportOptions {
  format: 'json' | 'csv';
  includeAnswers?: boolean;
  includeExplanations?: boolean;
  includeAnalysis?: boolean;
  includeQuestions?: boolean;
}

// ============================================================================
// SHARING STATE
// ============================================================================

export interface SharingState {
  isSharing: boolean;
  shareProgress: number;
  currentPlatform: SharePlatform | null;
  error: string | null;
}

export interface SharingCallbacks {
  onShareStart?: (platform: SharePlatform) => void;
  onShareComplete?: (result: ShareResult) => void;
  onShareError?: (error: string) => void;
  onImageGenerateStart?: () => void;
  onImageGenerateComplete?: (image: GeneratedImage) => void;
}