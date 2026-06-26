/**
 * QuizShareButton Component
 *
 * Component for sharing quiz results across multiple platforms
 * with support for native sharing APIs and clipboard integration
 */

import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Modal,
  ActivityIndicator,
  Platform,
  Share,
  Alert
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { Colors, Spacing, BorderRadius, Typography } from '@/styles/theme';
import { QuizShareData, SharePlatform } from '@/types/quizSharing';
import {
  shareQuizResult,
  formatForTwitter,
  formatForFacebook,
  formatForLinkedIn,
  formatForWhatsApp,
  generateShareText
} from '@/utils/quizSharingUtils';
import { logQuizEvent, ANALYTICS_PARAMS, PARAM_VALUES } from '@/services/analytics';

// ============================================================================
// TYPES
// ============================================================================

interface QuizShareButtonProps {
  shareData: QuizShareData;
  title?: string;
  variant?: 'default' | 'primary' | 'compact' | 'minimal';
  platforms?: SharePlatform[];
  showIcon?: boolean;
  disabled?: boolean;
  onShare?: (platform: SharePlatform) => void;
  onShareComplete?: (result: { success: boolean; platform: SharePlatform }) => void;
  onError?: (error: Error) => void;
  style?: any;
}

interface PlatformOption {
  id: SharePlatform;
  name: string;
  icon: string;
  color: string;
}

// ============================================================================
// PLATFORM DEFINITIONS
// ============================================================================

const PLATFORMS: PlatformOption[] = [
  {
    id: 'twitter',
    name: 'Twitter',
    icon: 'logo-twitter',
    color: '#1DA1F2'
  },
  {
    id: 'facebook',
    name: 'Facebook',
    icon: 'logo-facebook',
    color: '#4267B2'
  },
  {
    id: 'linkedin',
    name: 'LinkedIn',
    icon: 'logo-linkedin',
    color: '#0077B5'
  },
  {
    id: 'whatsapp',
    name: 'WhatsApp',
    icon: 'logo-whatsapp',
    color: '#25D366'
  },
  {
    id: 'telegram',
    name: 'Telegram',
    icon: 'paper-plane-outline',
    color: '#0088cc'
  },
  {
    id: 'copy',
    name: 'Copy',
    icon: 'copy-outline',
    color: '#6B7280'
  }
];

// ============================================================================
// MAIN COMPONENT
// ============================================================================

export const QuizShareButton: React.FC<QuizShareButtonProps> = ({
  shareData,
  title = 'Share',
  variant = 'default',
  platforms,
  showIcon = true,
  disabled = false,
  onShare,
  onShareComplete,
  onError,
  style
}) => {
  const [modalVisible, setModalVisible] = useState(false);
  const [isSharing, setIsSharing] = useState(false);
  const [copiedText, setCopiedText] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const availablePlatforms = platforms
    ? PLATFORMS.filter(p => platforms.includes(p.id))
    : PLATFORMS;

  const handleSharePress = async () => {
    try {
      await Haptics.triggerImpactAsync(Haptics.ImpactFeedbackStyle.Medium);
      setModalVisible(true);
      setError(null);
    } catch (error) {
      console.error('Haptics error:', error);
      setModalVisible(true);
    }
  };

  const handlePlatformSelect = async (platform: SharePlatform) => {
    try {
      setIsSharing(true);
      setError(null);
      setModalVisible(false);

      await Haptics.triggerImpactAsync(Haptics.ImpactFeedbackStyle.Medium);

      // Notify parent component
      onShare?.(platform);

      // Log analytics
      await logQuizEvent('QUIZ_RESULT_SHARED', {
        [ANALYTICS_PARAMS.SHARE_PLATFORM]: platform,
        [ANALYTICS_PARAMS.SHARE_FORMAT]: 'text',
        [ANALYTICS_PARAMS.SCORE]: shareData.score,
        [ANALYTICS_PARAMS.TOTAL_QUESTIONS]: shareData.totalQuestions,
      });

      let shareContent: string;
      let success = false;

      switch (platform) {
        case 'twitter':
          shareContent = formatForTwitter(shareData);
          await Share.share({
            message: shareContent,
            url: shareData.resultUrl || undefined
          });
          success = true;
          break;

        case 'facebook':
          shareContent = formatForFacebook(shareData);
          await Share.share({
            message: shareContent,
            url: shareData.resultUrl || undefined
          });
          success = true;
          break;

        case 'linkedin':
          shareContent = formatForLinkedIn(shareData);
          await Share.share({
            message: shareContent,
            url: shareData.resultUrl || undefined
          });
          success = true;
          break;

        case 'whatsapp':
          shareContent = formatForWhatsApp(shareData);
          await Share.share({
            message: shareContent,
            url: shareData.resultUrl || undefined
          });
          success = true;
          break;

        case 'telegram':
          shareContent = formatForWhatsApp(shareData);
          await Share.share({
            message: shareContent,
            url: shareData.resultUrl || undefined
          });
          success = true;
          break;

        case 'copy':
          shareContent = generateShareText(shareData, 'detailed');
          await Clipboard.setStringAsync(shareContent);
          setCopiedText('Copied!');
          success = true;
          break;

        default:
          shareContent = generateShareText(shareData, 'detailed');
          await Share.share({ message: shareContent });
          success = true;
          break;
      }

      // Clear copied text after 2 seconds
      if (platform === 'copy') {
        setTimeout(() => setCopiedText(null), 2000);
      }

      onShareComplete?.({ success, platform });

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Share failed';
      setError(errorMessage);
      onError?.(error as Error);
      console.error('Share error:', error);
    } finally {
      setIsSharing(false);
    }
  };

  const getButtonStyle = () => {
    switch (variant) {
      case 'primary':
        return styles.primaryButton;
      case 'compact':
        return styles.compactButton;
      case 'minimal':
        return styles.minimalButton;
      default:
        return styles.defaultButton;
    }
  };

  const getButtonTextStyle = () => {
    switch (variant) {
      case 'primary':
        return styles.primaryButtonText;
      case 'compact':
        return styles.compactButtonText;
      case 'minimal':
        return styles.minimalButtonText;
      default:
        return styles.defaultButtonText;
    }
  };

  return (
    <View style={[styles.container, style]}>
      <TouchableOpacity
        testID="quiz-share-button"
        style={[
          getButtonStyle(),
          disabled && styles.disabledButton,
          isSharing && styles.loadingButton
        ]}
        onPress={handleSharePress}
        disabled={disabled || isSharing}
        accessible={true}
        accessibilityLabel="Share quiz results"
        accessibilityHint="Share your quiz results on social media or copy to clipboard"
        accessibilityRole="button"
        accessibilityState={{ disabled: disabled || isSharing }}
      >
        {isSharing ? (
          <ActivityIndicator
            testID="loading-indicator"
            size="small"
            color={variant === 'primary' ? '#FFFFFF' : Colors.primary}
          />
        ) : (
          <>
            {showIcon && (
              <Ionicons
                testID="quiz-share-icon"
                name="share-outline"
                size={variant === 'compact' ? 16 : 20}
                color={variant === 'primary' ? '#FFFFFF' : Colors.primary}
                style={styles.icon}
              />
            )}
            <Text style={getButtonTextStyle()}>
              {copiedText || title}
            </Text>
          </>
        )}
      </TouchableOpacity>

      {/* Platform Selection Modal */}
      <Modal
        visible={modalVisible}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Share Results</Text>
              <TouchableOpacity
                onPress={() => setModalVisible(false)}
                style={styles.closeButton}
              >
                <Ionicons name="close" size={24} color={Colors.text.primary} />
              </TouchableOpacity>
            </View>

            <View style={styles.platformsContainer}>
              {availablePlatforms.map((platform) => (
                <TouchableOpacity
                  key={platform.id}
                  style={styles.platformButton}
                  onPress={() => handlePlatformSelect(platform.id)}
                  accessible={true}
                  accessibilityLabel={`Share on ${platform.name}`}
                  accessibilityRole="button"
                >
                  <View style={[styles.platformIcon, { backgroundColor: platform.color + '20' }]}>
                    <Ionicons
                      name={platform.icon as any}
                      size={24}
                      color={platform.color}
                    />
                  </View>
                  <Text style={styles.platformName}>{platform.name}</Text>
                </TouchableOpacity>
              ))}
            </View>

            {error && (
              <View style={styles.errorContainer}>
                <Ionicons name="alert-circle" size={20} color={Colors.error} />
                <Text style={styles.errorText}>{error}</Text>
              </View>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
};

// ============================================================================
// STYLES
// ============================================================================

const styles = StyleSheet.create({
  container: {
    minWidth: 120,
  },
  icon: {
    marginRight: Spacing.xs,
  },
  defaultButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.background.secondary,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.ui.border,
  },
  defaultButtonText: {
    fontSize: Typography.sizes.md,
    fontWeight: Typography.weights.semibold,
    color: Colors.primary,
  },
  primaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.primary,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.md,
  },
  primaryButtonText: {
    fontSize: Typography.sizes.md,
    fontWeight: Typography.weights.semibold,
    color: '#FFFFFF',
  },
  compactButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.background.secondary,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.sm,
    borderWidth: 1,
    borderColor: Colors.ui.border,
  },
  compactButtonText: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.medium,
    color: Colors.primary,
  },
  minimalButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.xs,
    paddingVertical: Spacing.xs,
  },
  minimalButtonText: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.medium,
    color: Colors.primary,
  },
  disabledButton: {
    opacity: 0.5,
  },
  loadingButton: {
    opacity: 0.7,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: Colors.background.primary,
    borderTopLeftRadius: BorderRadius.xl,
    borderTopRightRadius: BorderRadius.xl,
    paddingTop: Spacing.lg,
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.xl + 20, // Extra padding for bottom safe area
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.lg,
  },
  modalTitle: {
    fontSize: Typography.sizes.lg,
    fontWeight: Typography.weights.bold,
    color: Colors.text.primary,
  },
  closeButton: {
    padding: Spacing.xs,
  },
  platformsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.md,
  },
  platformButton: {
    width: '48%',
    alignItems: 'center',
    paddingVertical: Spacing.lg,
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: Colors.ui.border,
  },
  platformIcon: {
    width: 50,
    height: 50,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.sm,
  },
  platformName: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.medium,
    color: Colors.text.primary,
  },
  errorContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: Spacing.md,
    padding: Spacing.md,
    backgroundColor: Colors.error + '10',
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.error,
  },
  errorText: {
    marginLeft: Spacing.sm,
    fontSize: Typography.sizes.sm,
    color: Colors.error,
    flex: 1,
  },
});