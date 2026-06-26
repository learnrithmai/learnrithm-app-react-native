/**
 * Quiz Export Button Component
 *
 * Provides export functionality for quiz results including:
 * - PDF export
 * - Certificate generation
 * - Email results
 * - Print functionality
 */

import React, { useState } from 'react';
import {
  View,
  TouchableOpacity,
  Text,
  StyleSheet,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { Colors, Typography, Spacing, BorderRadius, Shadows } from '@/styles/theme';
import { quizResultExportUtils } from '@/utils/export/quizResultExportUtils';
import {
  QuizResultExportData,
  QuizCertificateData,
  QuizExportResult,
} from '@/types/quizResultExport';

interface QuizExportButtonProps {
  quizData: any;
  variant?: 'primary' | 'secondary' | 'minimal';
  size?: 'small' | 'medium' | 'large';
  disabled?: boolean;
  onExportStart?: () => void;
  onExportComplete?: (result: QuizExportResult) => void;
  onExportError?: (error: string) => void;
}

type ExportOption = 'pdf' | 'certificate' | 'csv' | 'json' | 'email';

export const QuizExportButton: React.FC<QuizExportButtonProps> = ({
  quizData,
  variant = 'primary',
  size = 'medium',
  disabled = false,
  onExportStart,
  onExportComplete,
  onExportError,
}) => {
  const [isExporting, setIsExporting] = useState(false);
  const [currentAction, setCurrentAction] = useState<ExportOption | null>(null);

  const showExportOptions = () => {
    Alert.alert(
      'Export Quiz Results',
      'Choose an export option:',
      [
        {
          text: 'PDF Report',
          onPress: () => handleExport('pdf'),
          style: 'default',
        },
        {
          text: 'CSV Spreadsheet',
          onPress: () => handleExport('csv'),
          style: 'default',
        },
        {
          text: 'JSON Data',
          onPress: () => handleExport('json'),
          style: 'default',
        },
        {
          text: 'Certificate',
          onPress: () => handleExport('certificate'),
          style: 'default',
        },
        {
          text: 'Email Report',
          onPress: () => handleExport('email'),
          style: 'default',
        },
        {
          text: 'Cancel',
          style: 'cancel',
        },
      ],
      { cancelable: true }
    );
  };

  const handleExport = async (option: ExportOption) => {
    try {
      setIsExporting(true);
      setCurrentAction(option);
      onExportStart?.();

      let result: QuizExportResult;

      switch (option) {
        case 'pdf':
          const exportData = quizResultExportUtils.prepareExportData(quizData);
          result = await quizResultExportUtils.exportToPDF(exportData);
          break;

        case 'csv':
          const csvData = quizResultExportUtils.prepareExportData(quizData);
          result = await quizResultExportUtils.exportToCSV(csvData);
          break;

        case 'json':
          const jsonData = quizResultExportUtils.prepareExportData(quizData);
          result = await quizResultExportUtils.exportToJSON(jsonData);
          break;

        case 'certificate':
          const certificateData = quizResultExportUtils.prepareCertificateData(quizData);
          result = await quizResultExportUtils.exportCertificate(certificateData);
          break;

        case 'email':
          const emailData = quizResultExportUtils.prepareExportData(quizData);
          const emailContent = quizResultExportUtils.generateEmailContent(emailData, {
            includeQuestions: true,
            includeStatistics: true,
            includeUserInfo: true,
          });

          const fullEmailText = `Subject: ${emailContent.subject}\n\n${emailContent.body}`;

          // Copy to clipboard
          await Clipboard.setStringAsync(fullEmailText);

          // Show confirmation with copy option
          Alert.alert(
            'Email Report Generated',
            'Email content has been copied to your clipboard! You can now paste it into your email client.',
            [
              {
                text: 'Copy Again',
                onPress: async () => {
                  await Clipboard.setStringAsync(fullEmailText);
                  Alert.alert('Success', 'Email content copied again!');
                },
              },
              {
                text: 'OK',
                style: 'default',
              },
            ]
          );
          result = {
            success: true,
            method: 'email',
          };
          break;

        default:
          throw new Error('Invalid export option');
      }

      if (result.success) {
        Alert.alert(
          'Export Successful',
          option === 'email'
            ? 'Email report content has been generated!'
            : `Your ${option === 'certificate' ? 'certificate' : option === 'json' ? 'JSON data' : 'PDF report'} has been ${
                 option === 'certificate' ? 'created' : 'exported'
               } successfully!`,
          [{ text: 'OK', style: 'default' }]
        );
        onExportComplete?.(result);
      } else {
        throw new Error(result.error || 'Export failed');
      }
    } catch (error: any) {
      const errorMessage = error.message || 'Failed to export quiz results';
      Alert.alert('Export Failed', errorMessage, [{ text: 'OK', style: 'default' }]);
      onExportError?.(errorMessage);
    } finally {
      setIsExporting(false);
      setCurrentAction(null);
    }
  };

  const getButtonStyle = () => {
    const baseStyle = [styles.button];

    if (variant === 'primary') {
      baseStyle.push(styles.primaryButton);
    } else if (variant === 'secondary') {
      baseStyle.push(styles.secondaryButton);
    } else {
      baseStyle.push(styles.minimalButton);
    }

    if (disabled || isExporting) {
      baseStyle.push(styles.disabledButton);
    }

    switch (size) {
      case 'small':
        baseStyle.push(styles.smallButton);
        break;
      case 'large':
        baseStyle.push(styles.largeButton);
        break;
      default:
        baseStyle.push(styles.mediumButton);
    }

    return baseStyle;
  };

  const getTextStyle = () => {
    const textStyle = [styles.text];

    if (variant === 'primary' || variant === 'secondary') {
      textStyle.push(styles.primaryText);
    } else {
      textStyle.push(styles.minimalText);
    }

    switch (size) {
      case 'small':
        textStyle.push(styles.smallText);
        break;
      case 'large':
        textStyle.push(styles.largeText);
        break;
      default:
        textStyle.push(styles.mediumText);
    }

    return textStyle;
  };

  const getExportLabel = () => {
    if (!isExporting) return 'Export';

    switch (currentAction) {
      case 'pdf':
        return 'Creating PDF...';
      case 'csv':
        return 'Creating CSV...';
      case 'json':
        return 'Creating JSON...';
      case 'certificate':
        return 'Creating Certificate...';
      case 'email':
        return 'Generating Email...';
      default:
        return 'Exporting...';
    }
  };

  return (
    <TouchableOpacity
      style={getButtonStyle()}
      onPress={showExportOptions}
      disabled={disabled || isExporting}
      activeOpacity={0.7}
      accessibilityLabel="Export quiz results"
      accessibilityHint="Opens export options for PDF, certificate, or email"
    >
      {isExporting ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="small" color={variant === 'minimal' ? Colors.primary : Colors.background.secondary} />
          <Text style={getTextStyle()}>{getExportLabel()}</Text>
        </View>
      ) : (
        <View style={styles.contentContainer}>
          <Ionicons
            name="download-outline"
            size={size === 'small' ? 16 : size === 'large' ? 24 : 20}
            color={variant === 'minimal' ? Colors.primary : Colors.background.secondary}
          />
          <Text style={getTextStyle()}>Export</Text>
        </View>
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: BorderRadius.md,
    ...Shadows.medium,
  },

  // Primary variant
  primaryButton: {
    backgroundColor: Colors.primary,
  },

  // Secondary variant
  secondaryButton: {
    backgroundColor: Colors.primary,
    borderWidth: 2,
    borderColor: Colors.primary,
  },

  // Minimal variant
  minimalButton: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: Colors.primary,
    ...Shadows.small,
  },

  // Disabled state
  disabledButton: {
    opacity: 0.5,
    backgroundColor: Colors.ui.disabled,
  },

  // Size variants
  smallButton: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    gap: Spacing.xs,
    minHeight: 32,
  },

  mediumButton: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    gap: Spacing.sm,
    minHeight: 40,
  },

  largeButton: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    gap: Spacing.md,
    minHeight: 48,
  },

  // Content layout
  contentContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },

  loadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },

  // Text styles
  text: {
    fontWeight: '600',
  },

  primaryText: {
    color: Colors.background.secondary,
  },

  minimalText: {
    color: Colors.primary,
  },

  // Size-based text styles
  smallText: {
    fontSize: Typography.body.fontSize.small,
  },

  mediumText: {
    fontSize: Typography.body.fontSize.regular,
  },

  largeText: {
    fontSize: Typography.body.fontSize.large,
  },
});