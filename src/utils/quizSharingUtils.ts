/**
 * Quiz Sharing Utilities
 *
 * Utility functions for generating shareable content from quiz results,
 * formatting for different platforms, and creating export formats
 */

import { QuizShareData, ShareContent, SharePlatform, ResultImageConfig, ExportOptions, QuizExportData } from '@/types/quizSharing';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';

// ============================================================================
// SHARE TEXT GENERATION
// ============================================================================

/**
 * Generate shareable text based on style and data
 */
export function generateShareText(data: QuizShareData, style: 'basic' | 'detailed' | 'celebration' = 'basic'): string {
  const { quizTitle, score, totalQuestions, percentage, timeTaken, topics, analysis, streak, level } = data;

  const timeFormatted = formatTime(timeTaken);
  const scoreDisplay = `${score}/${totalQuestions}`;

  switch (style) {
    case 'celebration':
      return generateCelebrationText(data, scoreDisplay, timeFormatted);

    case 'detailed':
      return generateDetailedText(data, scoreDisplay, timeFormatted, topics, analysis);

    case 'basic':
    default:
      return `🎯 ${quizTitle}\n✅ Score: ${scoreDisplay} (${percentage}%)\n⏱️ Time: ${timeFormatted}`;
  }
}

/**
 * Generate celebration-style text with emojis
 */
function generateCelebrationText(data: QuizShareData, scoreDisplay: string, timeFormatted: string): string {
  const { quizTitle, percentage, streak, level } = data;

  let text = `🎉 Just completed: ${quizTitle}!\n`;
  text += `🏆 Score: ${scoreDisplay} (${percentage}%)\n`;
  text += `⏱️ Time: ${timeFormatted}\n`;

  if (streak && streak > 0) {
    text += `🔥 Streak: ${streak} quizzes\n`;
  }

  if (level) {
    text += `⭐ Level ${level}\n`;
  }

  text += `\nKeep learning with Learnrithm! 📚`;

  return text;
}

/**
 * Generate detailed text with all information
 */
function generateDetailedText(
  data: QuizShareData,
  scoreDisplay: string,
  timeFormatted: string,
  topics?: string[],
  analysis?: any
): string {
  const { quizTitle, percentage, accuracy, streak } = data;

  let text = `📚 ${quizTitle}\n`;
  text += `━━━━━━━━━━━━━━━━━━\n`;
  text += `📊 Score: ${scoreDisplay} (${percentage}%)\n`;
  text += `⏱️ Time: ${timeFormatted}\n`;

  if (accuracy) {
    text += `🎯 Accuracy: ${accuracy}%\n`;
  }

  if (streak && streak > 0) {
    text += `🔥 Streak: ${streak} quizzes\n`;
  }

  if (topics && topics.length > 0) {
    text += `\n📝 Topics:\n`;
    topics.forEach((topic, index) => {
      text += `  ${index + 1}. ${topic}\n`;
    });
  }

  if (analysis) {
    if (analysis.strengths && analysis.strengths.length > 0) {
      text += `\n💪 Strengths:\n`;
      analysis.strengths.forEach((strength: string, index: number) => {
        text += `  ${index + 1}. ${strength}\n`;
      });
    }

    if (analysis.improvements && analysis.improvements.length > 0) {
      text += `\n📈 Areas to improve:\n`;
      analysis.improvements.forEach((improvement: string, index: number) => {
        text += `  ${index + 1}. ${improvement}\n`;
      });
    }
  }

  return text;
}

// ============================================================================
// SHARE DATA GENERATION
// ============================================================================

/**
 * Generate share data object
 */
export function generateShareData(
  data: QuizShareData,
  format: 'text' | 'image' | 'json' = 'text',
  includeUrl: boolean = false
): ShareContent {
  const content: ShareContent = {
    format,
  };

  switch (format) {
    case 'text':
      content.text = generateShareText(data, 'detailed');
      if (includeUrl && data.resultUrl) {
        content.text += `\n\nView results: ${data.resultUrl}`;
      }
      break;

    case 'json':
      content.data = data;
      break;

    case 'image':
      // Image generation is handled separately
      content.imageUrl = undefined;
      break;
  }

  return content;
}

// ============================================================================
// PLATFORM-SPECIFIC FORMATTING
// ============================================================================

/**
 * Format content for Twitter (280 character limit)
 */
export function formatForTwitter(data: QuizShareData): string {
  const { quizTitle, score, totalQuestions, percentage, resultUrl } = data;

  let text = `🎯 ${truncateText(quizTitle, 50)}\n`;
  text += `Score: ${score}/${totalQuestions} (${percentage}%)\n`;
  text += `#learnrithm #quiz #learning`;

  if (resultUrl && text.length + resultUrl.length + 1 <= 280) {
    text += `\n${resultUrl}`;
  }

  return truncateText(text, 280);
}

/**
 * Format content for Facebook
 */
export function formatForFacebook(data: QuizShareData): string {
  const { quizTitle, score, totalQuestions, percentage, timeTaken, topics, resultUrl } = data;

  let text = `📚 Just completed: ${quizTitle}\n\n`;
  text += `📊 My Results:\n`;
  text += `✅ Score: ${score}/${totalQuestions} (${percentage}%)\n`;
  text += `⏱️ Time: ${formatTime(timeTaken)}\n`;

  if (topics && topics.length > 0) {
    text += `\n📝 Topics covered: ${topics.join(', ')}\n`;
  }

  text += `\nKeep learning with Learnrithm! 📚✨`;

  if (resultUrl) {
    text += `\n\n${resultUrl}`;
  }

  return text;
}

/**
 * Format content for LinkedIn
 */
export function formatForLinkedIn(data: QuizShareData): string {
  const { quizTitle, score, totalQuestions, percentage, topics, resultUrl } = data;

  let text = `🎯 Professional Development Update\n\n`;
  text += `I just completed ${quizTitle} on Learnrithm!\n\n`;
  text += `📊 Results:\n`;
  text += `• Score: ${score}/${totalQuestions} (${percentage}%)\n`;

  if (topics && topics.length > 0) {
    text += `• Topics: ${topics.join(', ')}\n`;
  }

  text += `\nContinuous learning is key to professional growth. 📈`;

  if (resultUrl) {
    text += `\n\n${resultUrl}`;
  }

  return text;
}

/**
 * Format content for WhatsApp
 */
export function formatForWhatsApp(data: QuizShareData): string {
  const { quizTitle, score, totalQuestions, percentage, timeTaken, resultUrl } = data;

  let text = `📱 *Learnrithm Quiz Result*\n\n`;
  text += `🎯 *${quizTitle}*\n`;
  text += `✅ *Score:* ${score}/${totalQuestions} (${percentage}%)\n`;
  text += `⏱️ *Time:* ${formatTime(timeTaken)}\n`;
  text += `💯 *Accuracy:* ${percentage}%\n\n`;

  if (resultUrl) {
    text += `🔗 View full results: ${resultUrl}\n`;
  }

  return text;
}

// ============================================================================
// UTILITY FUNCTIONS
// ============================================================================

/**
 * Truncate text to specified length with ellipsis
 */
export function truncateText(text: string, maxLength: number): string {
  if (!text || text.length <= maxLength) {
    return text;
  }

  return text.substring(0, maxLength - 3) + '...';
}

/**
 * Format time in seconds to readable format
 */
export function formatTime(seconds: number): string {
  if (seconds < 60) {
    return `${seconds}s`;
  }

  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;

  if (minutes >= 60) {
    const hours = Math.floor(minutes / 60);
    const remainingMinutes = minutes % 60;
    return `${hours}h ${remainingMinutes}m`;
  }

  return remainingSeconds > 0
    ? `${minutes}m ${remainingSeconds}s`
    : `${minutes}m`;
}

// ============================================================================
// IMAGE GENERATION
// ============================================================================

/**
 * Generate image configuration for result image
 */
export function generateShareImage(style: 'minimal' | 'detailed' | 'celebration' = 'detailed'): ResultImageConfig {
  const baseConfig: ResultImageConfig = {
    width: 1080,
    height: 1080,
    backgroundColor: '#0E5F9F',
    textColor: '#FFFFFF',
    accentColor: '#22C55E',
    showLogo: true,
    showApp: true,
    showStats: false,
    showAnalysis: false,
    style
  };

  switch (style) {
    case 'minimal':
      return {
        ...baseConfig,
        showStats: false,
        showAnalysis: false,
        backgroundColor: '#0E5F9F'
      };

    case 'detailed':
      return {
        ...baseConfig,
        showStats: true,
        showAnalysis: true,
        backgroundColor: '#0E5F9F'
      };

    case 'celebration':
      return {
        ...baseConfig,
        showStats: true,
        showAnalysis: false,
        backgroundColor: '#1A1A1A',
        accentColor: '#FFD700'
      };

    default:
      return baseConfig;
  }
}

// ============================================================================
// EXPORT FUNCTIONS
// ============================================================================

/**
 * Generate CSV from quiz result
 */
export function generateResultCsv(result: any): string {
  const headers = ['Quiz ID', 'Score', 'Percentage', 'Time Taken', 'Completed At'];

  let csv = headers.join(',') + '\n';

  const row = [
    escapeCSV(result.quizId),
    result.score,
    result.percentage,
    result.timeTaken,
    result.completedAt
  ];

  csv += row.join(',') + '\n';

  return csv;
}

/**
 * Escape CSV values
 */
function escapeCSV(value: any): string {
  const stringValue = String(value);
  if (stringValue.includes(',') || stringValue.includes('"') || stringValue.includes('\n')) {
    return `"${stringValue.replace(/"/g, '""')}"`;
  }
  return stringValue;
}

/**
 * Generate JSON from quiz result
 */
export function generateResultJson(result: any): string {
  return JSON.stringify(result, null, 2);
}

/**
 * Export quiz result to specified format
 */
export async function exportQuizResult(
  result: any,
  format: 'json' | 'csv' = 'json',
  options?: ExportOptions
): Promise<QuizExportData> {
  const timestamp = new Date().getTime();
  const filename = `quiz_result_${timestamp}.${format}`;
  const mimeType = format === 'json' ? 'application/json' : 'text/csv';

  let data: string;

  switch (format) {
    case 'csv':
      data = generateResultCsv(result);
      break;

    case 'json':
    default:
      data = generateResultJson(result);
      break;
  }

  return {
    format,
    data,
    filename,
    mimeType
  };
}

/**
 * Share quiz result via native sharing
 */
export async function shareQuizResult(
  data: QuizShareData,
  platform: SharePlatform = 'native'
): Promise<{ success: boolean; completed: boolean; error?: string }> {
  try {
    let shareContent: string;

    switch (platform) {
      case 'twitter':
        shareContent = formatForTwitter(data);
        break;

      case 'facebook':
        shareContent = formatForFacebook(data);
        break;

      case 'linkedin':
        shareContent = formatForLinkedIn(data);
        break;

      case 'whatsapp':
        shareContent = formatForWhatsApp(data);
        break;

      case 'telegram':
        shareContent = formatForWhatsApp(data); // Use same format as WhatsApp
        break;

      case 'copy':
        // Copy to clipboard
        shareContent = generateShareText(data, 'detailed');
        // Note: Clipboard copy would be handled by the component
        return { success: true, completed: true };

      case 'native':
      default:
        shareContent = generateShareText(data, 'detailed');
        break;
    }

    // For native sharing, we would use React Native's Share API here
    // This is a placeholder for the actual implementation
    return { success: true, completed: false };

  } catch (error) {
    return {
      success: false,
      completed: false,
      error: error instanceof Error ? error.message : 'Unknown error'
    };
  }
}

/**
 * Save exported file and trigger sharing
 */
export async function saveAndShareExport(exportData: QuizExportData): Promise<void> {
  const fileUri = FileSystem.documentDirectory + exportData.filename;

  await FileSystem.writeAsStringAsync(fileUri, exportData.data);

  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(fileUri, {
      mimeType: exportData.mimeType,
      dialogTitle: 'Export Quiz Result'
    });
  }
}