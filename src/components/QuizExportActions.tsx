/**
 * Quiz Export Actions Component
 *
 * Provides export functionality for quiz results including:
 * - PDF export with comprehensive report
 * - CSV export for data analysis
 * - Certificate generation for completion
 * - Email sharing functionality
 * - Comprehensive error handling
 */

import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
  Modal,
  ScrollView,
  Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import {
  Colors,
  Typography,
  Spacing,
  BorderRadius,
} from '@/styles/theme';
import { quizResultExportUtils } from '@/utils/export/quizResultExportUtils';
import { QuizResultExportData, QuizExportOptions, ExportProgress } from '@/types/quizResultExport';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

interface QuizExportActionsProps {
  quizData: QuizResultExportData;
  onExportStart?: (method: string) => void;
  onExportComplete?: (result: any) => void;
  onExportError?: (error: string) => void;
  disabled?: boolean;
}

interface ExportOption {
  id: string;
  title: string;
  description: string;
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
  method: 'pdf' | 'csv' | 'certificate';
}

const EXPORT_OPTIONS: ExportOption[] = [
  {
    id: 'pdf',
    title: 'Export as PDF',
    description: 'Generate a comprehensive PDF report with detailed analysis',
    icon: 'document-text-outline',
    color: Colors.primary,
    method: 'pdf',
  },
  {
    id: 'csv',
    title: 'Export as CSV',
    description: 'Download results as CSV for data analysis',
    icon: 'grid-outline',
    color: Colors.secondary,
    method: 'csv',
  },
  {
    id: 'certificate',
    title: 'Download Certificate',
    description: 'Generate a certificate of completion',
    icon: 'medal-outline',
    color: Colors.warning,
    method: 'certificate',
  },
];

export const QuizExportActions: React.FC<QuizExportActionsProps> = ({
  quizData,
  onExportStart,
  onExportComplete,
  onExportError,
  disabled = false,
}) => {
  const [isExportModalVisible, setIsExportModalVisible] = useState(false);
  const [exportProgress, setExportProgress] = useState<ExportProgress | null>(null);
  const [isExporting, setIsExporting] = useState(false);

  const handleExportStart = (method: string) => {
    setExportProgress({
      step: 'preparing',
      percentage: 0,
      message: 'Preparing export...',
    });
    setIsExporting(true);
    onExportStart?.(method);
  };

  const handleExportProgress = (step: ExportProgress['step'], percentage: number, message?: string) => {
    setExportProgress({ step, percentage, message });
  };

  const handleExportSuccess = (result: any) => {
    setExportProgress({
      step: 'completed',
      percentage: 100,
      message: 'Export completed successfully!',
    });

    setTimeout(() => {
      setIsExporting(false);
      setIsExportModalVisible(false);
      setExportProgress(null);
      onExportComplete?.(result);

      Alert.alert(
        'Export Successful',
        result.method === 'certificate'
          ? 'Your certificate has been generated and saved!'
          : 'Your quiz results have been exported successfully!',
        [{ text: 'OK', onPress: () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success) }]
      );
    }, 1500);
  };

  const handleExportError = (error: string) => {
    setExportProgress({
      step: 'error',
      percentage: 0,
      message: 'Export failed: ' + error,
    });

    setTimeout(() => {
      setIsExporting(false);
      setExportProgress(null);
      onExportError?.(error);

      Alert.alert(
        'Export Failed',
        `There was an error exporting your results: ${error}`,
        [
          {
            text: 'OK',
            onPress: () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error)
          },
          { text: 'Retry', onPress: () => setIsExportModalVisible(false) }
        ]
      );
    }, 2000);
  };

  const exportToPDF = async () => {
    handleExportStart('pdf');
    try {
      handleExportProgress('generating', 30, 'Generating PDF content...');

      const options: QuizExportOptions = {
        includeQuestions: true,
        includeStatistics: true,
        includeTimestamp: true,
        includeUserInfo: true,
      };

      await new Promise(resolve => setTimeout(resolve, 500)); // Simulate processing
      handleExportProgress('saving', 70, 'Saving PDF file...');

      const result = await quizResultExportUtils.exportToPDF(quizData, options);

      if (result.success) {
        handleExportSuccess(result);
      } else {
        handleExportError(result.error || 'Unknown error');
      }
    } catch (error: any) {
      handleExportError(error.message || 'PDF export failed');
    }
  };

  const exportToCSV = async () => {
    handleExportStart('csv');
    try {
      handleExportProgress('generating', 30, 'Generating CSV data...');

      const options: QuizExportOptions = {
        includeQuestions: true,
        includeStatistics: true,
      };

      await new Promise(resolve => setTimeout(resolve, 500)); // Simulate processing
      handleExportProgress('saving', 70, 'Saving CSV file...');

      const result = await quizResultExportUtils.exportToCSV(quizData, options);

      if (result.success) {
        handleExportSuccess(result);
      } else {
        handleExportError(result.error || 'Unknown error');
      }
    } catch (error: any) {
      handleExportError(error.message || 'CSV export failed');
    }
  };

  const exportCertificate = async () => {
    handleExportStart('certificate');
    try {
      handleExportProgress('generating', 30, 'Generating certificate...');

      const certificateData = quizResultExportUtils.prepareCertificateData(quizData);

      await new Promise(resolve => setTimeout(resolve, 500)); // Simulate processing
      handleExportProgress('saving', 70, 'Saving certificate...');

      const result = await quizResultExportUtils.exportCertificate(certificateData);

      if (result.success) {
        handleExportSuccess(result);
      } else {
        handleExportError(result.error || 'Unknown error');
      }
    } catch (error: any) {
      handleExportError(error.message || 'Certificate export failed');
    }
  };

  const handleExportOptionPress = (option: ExportOption) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    switch (option.method) {
      case 'pdf':
        exportToPDF();
        break;
      case 'csv':
        exportToCSV();
        break;
      case 'certificate':
        exportCertificate();
        break;
    }
  };

  const renderProgressModal = () => (
    <Modal
      visible={isExporting}
      transparent
      animationType="fade"
      statusBarTranslucent
    >
      <View style={styles.progressModalOverlay}>
        <View style={styles.progressModalContent}>
          <ActivityIndicator size="large" color={Colors.primary} />
          <Text style={styles.progressTitle}>
            {exportProgress?.step === 'preparing' && 'Preparing Export...'}
            {exportProgress?.step === 'generating' && 'Generating File...'}
            {exportProgress?.step === 'saving' && 'Saving File...'}
            {exportProgress?.step === 'completed' && 'Completed!'}
            {exportProgress?.step === 'error' && 'Error'}
          </Text>
          <Text style={styles.progressMessage}>
            {exportProgress?.message}
          </Text>

          {exportProgress && exportProgress.step !== 'completed' && exportProgress.step !== 'error' && (
            <View style={styles.progressBarContainer}>
              <View style={[styles.progressBarFill, { width: `${exportProgress.percentage}%` }]} />
            </View>
          )}
        </View>
      </View>
    </Modal>
  );

  const renderExportModal = () => (
    <Modal
      visible={isExportModalVisible}
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={() => setIsExportModalVisible(false)}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Export Results</Text>
            <TouchableOpacity
              style={styles.closeButton}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                setIsExportModalVisible(false);
              }}
              activeOpacity={0.8}
            >
              <Ionicons name="close" size={24} color={Colors.text.secondary} />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.modalBody} showsVerticalScrollIndicator={false}>
            <Text style={styles.modalDescription}>
              Choose how you'd like to export your quiz results:
            </Text>

            <View style={styles.exportOptionsContainer}>
              {EXPORT_OPTIONS.map((option) => (
                <TouchableOpacity
                  key={option.id}
                  style={styles.exportOptionCard}
                  onPress={() => handleExportOptionPress(option)}
                  activeOpacity={0.7}
                  disabled={disabled}
                >
                  <View style={[styles.exportOptionIcon, { backgroundColor: `${option.color}15` }]}>
                    <Ionicons name={option.icon} size={32} color={option.color} />
                  </View>

                  <View style={styles.exportOptionDetails}>
                    <Text style={styles.exportOptionTitle}>{option.title}</Text>
                    <Text style={styles.exportOptionDescription}>{option.description}</Text>
                  </View>

                  <Ionicons name="chevron-forward" size={20} color={Colors.text.tertiary} />
                </TouchableOpacity>
              ))}
            </View>

            <View style={styles.infoBox}>
              <Ionicons name="information-circle-outline" size={20} color={Colors.primary} />
              <Text style={styles.infoBoxText}>
                All exports include your quiz results, performance statistics, and detailed question analysis.
              </Text>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );

  return (
    <>
      <TouchableOpacity
        style={[styles.exportButton, disabled && styles.exportButtonDisabled]}
        onPress={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
          setIsExportModalVisible(true);
        }}
        activeOpacity={0.8}
        disabled={disabled}
      >
        <Ionicons name="download-outline" size={18} color={disabled ? Colors.text.tertiary : Colors.primary} />
        <Text style={[styles.exportButtonText, disabled && styles.exportButtonTextDisabled]}>
          Export
        </Text>
      </TouchableOpacity>

      {renderExportModal()}
      {renderProgressModal()}
    </>
  );
};

const styles = StyleSheet.create({
  exportButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.primary,
    borderRadius: BorderRadius.pill,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.lg,
    gap: Spacing.xs,
    minHeight: 50,
  },
  exportButtonDisabled: {
    backgroundColor: Colors.background.tertiary,
    opacity: 0.6,
  },
  exportButtonText: {
    fontFamily: 'DMSans_500Medium',
    fontSize: 14,
    color: Colors.background.secondary,
    fontWeight: '500',
  },
  exportButtonTextDisabled: {
    color: Colors.text.tertiary,
  },

  // Modal styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: Colors.background.secondary,
    borderTopLeftRadius: BorderRadius.xl,
    borderTopRightRadius: BorderRadius.xl,
    maxHeight: '80%',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: Spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: Colors.ui.border,
  },
  modalTitle: {
    fontFamily: 'DMSans_700Bold',
    fontSize: 20,
    color: Colors.text.primary,
  },
  closeButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.background.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBody: {
    padding: Spacing.lg,
  },
  modalDescription: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 16,
    color: Colors.text.secondary,
    marginBottom: Spacing.lg,
    lineHeight: 22,
  },

  // Export options
  exportOptionsContainer: {
    gap: Spacing.md,
    marginBottom: Spacing.lg,
  },
  exportOptionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.background.primary,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    gap: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.ui.border,
  },
  exportOptionIcon: {
    width: 56,
    height: 56,
    borderRadius: BorderRadius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  exportOptionDetails: {
    flex: 1,
    gap: 4,
  },
  exportOptionTitle: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 16,
    color: Colors.text.primary,
    fontWeight: '600',
  },
  exportOptionDescription: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    color: Colors.text.secondary,
    lineHeight: 18,
  },

  // Info box
  infoBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
    backgroundColor: `${Colors.primary}10`,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: `${Colors.primary}30`,
  },
  infoBoxText: {
    flex: 1,
    fontFamily: 'DMSans_400Regular',
    fontSize: 13,
    color: Colors.text.secondary,
    lineHeight: 18,
  },

  // Progress modal
  progressModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.xl,
  },
  progressModalContent: {
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.xl,
    padding: Spacing.xl,
    width: '100%',
    maxWidth: 340,
    alignItems: 'center',
  },
  progressTitle: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 18,
    color: Colors.text.primary,
    marginTop: Spacing.md,
    marginBottom: Spacing.xs,
    textAlign: 'center',
  },
  progressMessage: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    color: Colors.text.secondary,
    textAlign: 'center',
    marginBottom: Spacing.md,
  },
  progressBarContainer: {
    width: '100%',
    height: 8,
    backgroundColor: Colors.background.tertiary,
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: Colors.primary,
    borderRadius: 4,
  },
});

export default QuizExportActions;