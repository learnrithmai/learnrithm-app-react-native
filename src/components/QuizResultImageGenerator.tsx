/**
 * QuizResultImageGenerator Component
 *
 * Component for generating visual result images from quiz data
 * that can be shared on social media platforms
 */

import React, { useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Platform
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { captureRef } from 'expo-capture';
import * as FileSystem from 'expo-file-system';
import * as MediaLibrary from 'expo-media-library';
import * as Sharing from 'expo-sharing';
import { Colors, Spacing, BorderRadius, Typography } from '@/styles/theme';
import { QuizShareData } from '@/types/quizSharing';
import { formatTime } from '@/utils/quizSharingUtils';
import { logQuizEvent, ANALYTICS_PARAMS } from '@/services/analytics';

// ============================================================================
// TYPES
// ============================================================================

interface QuizResultImageGeneratorProps {
  shareData: QuizShareData;
  style?: 'minimal' | 'detailed' | 'celebration';
  customColors?: {
    backgroundColor?: string;
    textColor?: string;
    accentColor?: string;
  };
  showLogo?: boolean;
  showApp?: boolean;
  dimensions?: {
    width: number;
    height: number;
  };
  onGenerate?: (imageUri: string) => void;
  onGenerateComplete?: (imageData: { uri: string; width: number; height: number }) => void;
  onError?: (error: Error) => void;
}

interface ImageDimensions {
  width: number;
  height: number;
}

// ============================================================================
// DEFAULT CONFIG
// ============================================================================

const DEFAULT_DIMENSIONS: ImageDimensions = {
  width: 1080,
  height: 1080
};

const STYLE_CONFIGS = {
  minimal: {
    backgroundColor: '#0E5F9F',
    textColor: '#FFFFFF',
    accentColor: '#22C55E',
    showStats: false,
    showAnalysis: false
  },
  detailed: {
    backgroundColor: '#0E5F9F',
    textColor: '#FFFFFF',
    accentColor: '#22C55E',
    showStats: true,
    showAnalysis: true
  },
  celebration: {
    backgroundColor: '#1A1A1A',
    textColor: '#FFFFFF',
    accentColor: '#FFD700',
    showStats: true,
    showAnalysis: false
  }
};

// ============================================================================
// MAIN COMPONENT
// ============================================================================

export const QuizResultImageGenerator: React.FC<QuizResultImageGeneratorProps> = ({
  shareData,
  style = 'detailed',
  customColors,
  showLogo = true,
  showApp = true,
  dimensions = DEFAULT_DIMENSIONS,
  onGenerate,
  onGenerateComplete,
  onError
}) => {
  const canvasRef = useRef<View>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatedUri, setGeneratedUri] = useState<string | null>(null);

  const config = STYLE_CONFIGS[style];
  const backgroundColor = customColors?.backgroundColor || config.backgroundColor;
  const textColor = customColors?.textColor || config.textColor;
  const accentColor = customColors?.accentColor || config.accentColor;

  const handleGenerate = async () => {
    if (isGenerating) return;

    try {
      setIsGenerating(true);

      // Log analytics
      await logQuizEvent('QUIZ_IMAGE_GENERATED', {
        [ANALYTICS_PARAMS.IMAGE_STYLE]: style,
        [ANALYTICS_PARAMS.SHARE_FORMAT]: 'image',
      });

      // Capture the canvas as an image
      const uri = await captureRef(canvasRef, {
        format: 'png',
        quality: 1,
        width: dimensions.width,
        height: dimensions.height
      });

      setGeneratedUri(uri);
      onGenerate?.(uri);

      // Save to media library if on mobile
      if (Platform.OS !== 'web') {
        try {
          const asset = await MediaLibrary.createAssetAsync(uri);
          onGenerateComplete?.({
            uri: asset.localUri,
            width: dimensions.width,
            height: dimensions.height
          });

          // Automatically share the image
          if (await Sharing.isAvailableAsync()) {
            await Sharing.shareAsync(asset.localUri, {
              mimeType: 'image/png',
              dialogTitle: 'Share Quiz Result'
            });
          }
        } catch (mediaError) {
          console.warn('Failed to save to media library:', mediaError);
          onGenerateComplete?.({
            uri,
            width: dimensions.width,
            height: dimensions.height
          });
        }
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to generate image';
      console.error('Image generation error:', error);
      onError?.(new Error(errorMessage));
    } finally {
      setIsGenerating(false);
    }
  };

  const renderMinimalContent = () => (
    <>
      {showApp && (
        <Text style={styles.appName}>Learnrithm</Text>
      )}

      <Text style={[styles.quizTitle, { color: textColor }]}>
        {shareData.quizTitle}
      </Text>

      <View style={styles.scoreContainer}>
        <Text style={[styles.score, { color: textColor }]}>
          {shareData.score}/{shareData.totalQuestions}
        </Text>
        <Text style={[styles.percentage, { color: accentColor }]}>
          {shareData.percentage}%
        </Text>
      </View>

      <Text style={[styles.timeText, { color: textColor }]}>
        {formatTime(shareData.timeTaken)}
      </Text>
    </>
  );

  const renderDetailedContent = () => (
    <>
      {showApp && (
        <Text style={styles.appName}>Learnrithm</Text>
      )}

      <Text style={[styles.quizTitle, { color: textColor }]}>
        {shareData.quizTitle}
      </Text>

      <View style={styles.scoreContainer}>
        <Text style={[styles.score, { color: textColor }]}>
          {shareData.score}/{shareData.totalQuestions}
        </Text>
        <Text style={[styles.percentage, { color: accentColor }]}>
          {shareData.percentage}%
        </Text>
      </View>

      <View style={styles.statsContainer}>
        <View style={styles.statItem}>
          <Ionicons name="time-outline" size={20} color={textColor} />
          <Text style={[styles.statText, { color: textColor }]}>
            {formatTime(shareData.timeTaken)}
          </Text>
        </View>

        {shareData.streak && shareData.streak > 0 && (
          <View style={styles.statItem}>
            <Ionicons name="flame" size={20} color={accentColor} />
            <Text style={[styles.statText, { color: textColor }]}>
              {shareData.streak} streak
            </Text>
          </View>
        )}
      </View>

      {shareData.topics && shareData.topics.length > 0 && (
        <View style={styles.topicsContainer}>
          {shareData.topics.map((topic, index) => (
            <View
              key={index}
              style={[styles.topicBadge, { backgroundColor: accentColor + '30' }]}
            >
              <Text style={[styles.topicText, { color: textColor }]}>
                {topic}
              </Text>
            </View>
          ))}
        </View>
      )}

      {shareData.analysis && config.showAnalysis && (
        <View style={styles.analysisContainer}>
          {shareData.analysis.strengths && shareData.analysis.strengths.length > 0 && (
            <View style={styles.analysisSection}>
              <Text style={[styles.analysisTitle, { color: textColor }]}>
                Strengths
              </Text>
              {shareData.analysis.strengths.map((strength, index) => (
                <Text key={index} style={[styles.analysisItem, { color: textColor }]}>
                  • {strength}
                </Text>
              ))}
            </View>
          )}
        </View>
      )}
    </>
  );

  const renderCelebrationContent = () => (
    <>
      <Text style={styles.celebrationEmoji}>🎉</Text>

      {showApp && (
        <Text style={styles.appName}>Learnrithm</Text>
      )}

      <Text style={[styles.quizTitle, { color: textColor }]}>
        {shareData.quizTitle}
      </Text>

      <View style={styles.celebrationScoreContainer}>
        <Text style={[styles.celebrationScore, { color: accentColor }]}>
          {shareData.percentage}%
        </Text>
        <Text style={[styles.celebrationScoreLabel, { color: textColor }]}>
          SCORE
        </Text>
      </View>

      <View style={styles.celebrationStats}>
        <View style={styles.celebrationStatItem}>
          <Ionicons name="checkmark-circle" size={24} color={accentColor} />
          <Text style={[styles.celebrationStatText, { color: textColor }]}>
            {shareData.score} correct
          </Text>
        </View>

        <View style={styles.celebrationStatItem}>
          <Ionicons name="time" size={24} color={textColor} />
          <Text style={[styles.celebrationStatText, { color: textColor }]}>
            {formatTime(shareData.timeTaken)}
          </Text>
        </View>
      </View>

      {shareData.level && (
        <View style={styles.levelBadge}>
          <Text style={styles.levelEmoji}>⭐</Text>
          <Text style={[styles.levelText, { color: textColor }]}>
            Level {shareData.level}
          </Text>
        </View>
      )}
    </>
  );

  const renderContent = () => {
    switch (style) {
      case 'minimal':
        return renderMinimalContent();
      case 'celebration':
        return renderCelebrationContent();
      case 'detailed':
      default:
        return renderDetailedContent();
    }
  };

  return (
    <View style={styles.container} testID="image-generator">
      {/* Canvas for image generation */}
      <View
        ref={canvasRef}
        testID="result-image-canvas"
        style={[
          styles.canvas,
          {
            width: dimensions.width,
            height: dimensions.height,
            backgroundColor
          }
        ]}
      >
        <View style={styles.canvasContent}>
          {renderContent()}
        </View>

        {showLogo && (
          <View style={styles.logoContainer}>
            <Text style={[styles.logoText, { color: textColor }]}>
              Learnrithm
            </Text>
          </View>
        )}
      </View>

      {/* Generate button */}
      <TouchableOpacity
        style={[styles.generateButton, { backgroundColor: accentColor }]}
        onPress={handleGenerate}
        disabled={isGenerating}
      >
        {isGenerating ? (
          <ActivityIndicator
            testID="loading-indicator"
            size="small"
            color="#FFFFFF"
          />
        ) : (
          <Text style={styles.generateButtonText}>
            {generatedUri ? 'Regenerate Image' : 'Generate Image'}
          </Text>
        )}
      </TouchableOpacity>

      {generatedUri && (
        <View style={styles.successMessage}>
          <Ionicons name="checkmark-circle" size={20} color="#22C55E" />
          <Text style={styles.successText}>
            Image saved successfully!
          </Text>
        </View>
      )}
    </View>
  );
};

// ============================================================================
// STYLES
// ============================================================================

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    padding: Spacing.md,
  },
  canvas: {
    borderRadius: BorderRadius.lg,
    overflow: 'hidden',
    marginBottom: Spacing.md,
  },
  canvasContent: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.xl,
  },
  appName: {
    fontSize: 24,
    fontWeight: Typography.weights.bold,
    color: '#FFFFFF',
    marginBottom: Spacing.lg,
    letterSpacing: 1,
  },
  quizTitle: {
    fontSize: 32,
    fontWeight: Typography.weights.bold,
    textAlign: 'center',
    marginBottom: Spacing.lg,
  },
  scoreContainer: {
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  score: {
    fontSize: 64,
    fontWeight: Typography.weights.bold,
  },
  percentage: {
    fontSize: 36,
    fontWeight: Typography.weights.semibold,
  },
  timeText: {
    fontSize: 18,
    marginTop: Spacing.md,
  },
  statsContainer: {
    flexDirection: 'row',
    gap: Spacing.lg,
    marginTop: Spacing.lg,
  },
  statItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  statText: {
    fontSize: 16,
    fontWeight: Typography.weights.medium,
  },
  topicsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
    marginTop: Spacing.lg,
    justifyContent: 'center',
  },
  topicBadge: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.md,
  },
  topicText: {
    fontSize: 14,
    fontWeight: Typography.weights.semibold,
  },
  analysisContainer: {
    marginTop: Spacing.lg,
    paddingHorizontal: Spacing.lg,
  },
  analysisSection: {
    marginBottom: Spacing.md,
  },
  analysisTitle: {
    fontSize: 16,
    fontWeight: Typography.weights.bold,
    marginBottom: Spacing.xs,
  },
  analysisItem: {
    fontSize: 14,
    marginBottom: Spacing.xs,
  },
  celebrationEmoji: {
    fontSize: 64,
    marginBottom: Spacing.md,
  },
  celebrationScoreContainer: {
    alignItems: 'center',
    marginBottom: Spacing.xl,
  },
  celebrationScore: {
    fontSize: 72,
    fontWeight: Typography.weights.bold,
  },
  celebrationScoreLabel: {
    fontSize: 18,
    fontWeight: Typography.weights.semibold,
    marginTop: Spacing.xs,
  },
  celebrationStats: {
    flexDirection: 'row',
    gap: Spacing.xl,
    marginTop: Spacing.lg,
  },
  celebrationStatItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  celebrationStatText: {
    fontSize: 16,
    fontWeight: Typography.weights.medium,
  },
  levelBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginTop: Spacing.lg,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    backgroundColor: 'rgba(255, 215, 0, 0.2)',
    borderRadius: BorderRadius.md,
  },
  levelEmoji: {
    fontSize: 20,
  },
  levelText: {
    fontSize: 16,
    fontWeight: Typography.weights.semibold,
  },
  logoContainer: {
    position: 'absolute',
    bottom: Spacing.lg,
    right: Spacing.lg,
  },
  logoText: {
    fontSize: 14,
    fontWeight: Typography.weights.semibold,
    opacity: 0.7,
  },
  generateButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.md,
    minWidth: 200,
  },
  generateButtonText: {
    color: '#FFFFFF',
    fontSize: Typography.sizes.md,
    fontWeight: Typography.weights.semibold,
  },
  successMessage: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginTop: Spacing.md,
  },
  successText: {
    color: '#22C55E',
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.medium,
  },
});