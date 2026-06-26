/**
 * Bookmark Export Modal Component
 *
 * Provides a UI for exporting bookmarks with various options.
 * Supports JSON, CSV, and PDF formats with configurable export settings.
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  Modal,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Alert,
  Switch,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  Colors,
  Typography,
  Spacing,
  BorderRadius,
  Shadows,
} from '@/styles/theme';
import {
  BookmarkExportFormat,
  BookmarkExportOptions,
  ExportProgress,
} from '@/types/bookmarkExport';
import {
  QuizQuestionBookmark,
  BookmarkCollection,
} from '@/types/quizBookmarks';
import {
  exportBookmarks,
  shareExportFile,
  deleteExportFile,
  generateExportPreview,
  cleanupOldExports,
  exportCollectionsBatch,
} from '@/utils/bookmarkExport';

interface BookmarkExportModalProps {
  visible: boolean;
  onClose: () => void;
  bookmarks: QuizQuestionBookmark[];
  collections: BookmarkCollection[];
  onExportComplete?: (result: any) => void;
}

export const BookmarkExportModal: React.FC<BookmarkExportModalProps> = ({
  visible,
  onClose,
  bookmarks,
  collections,
  onExportComplete,
}) => {
  const [selectedFormat, setSelectedFormat] = useState<BookmarkExportFormat>('json');
  const [includeCollections, setIncludeCollections] = useState(true);
  const [includeNotes, setIncludeNotes] = useState(true);
  const [includeTags, setIncludeTags] = useState(true);
  const [includeAnswers, setIncludeAnswers] = useState(true);
  const [groupByTopic, setGroupByTopic] = useState(true);
  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState<ExportProgress | null>(null);
  const [exportResult, setExportResult] = useState<any>(null);
  const [showPreview, setShowPreview] = useState(false);
  const [previewData, setPreviewData] = useState<any>(null);
  const [selectedTopics, setSelectedTopics] = useState<string[]>([]);
  const [selectedDifficulties, setSelectedDifficulties] = useState<string[]>([]);

  // Generate preview when options change
  useEffect(() => {
    if (visible && bookmarks.length > 0) {
      generatePreview();
    }
  }, [selectedFormat, includeCollections, includeNotes, includeTags, selectedTopics, selectedDifficulties, visible]);

  const generatePreview = () => {
    const options: BookmarkExportOptions = {
      format: selectedFormat,
      includeCollections,
      includeNotes,
      includeTags,
      filterOptions: {
        topics: selectedTopics.length > 0 ? selectedTopics : undefined,
        difficulties: selectedDifficulties.length > 0 ? selectedDifficulties : undefined,
      },
    };

    const preview = generateExportPreview(bookmarks, collections, options);
    setPreviewData(preview);
  };

  const handleExport = async () => {
    if (bookmarks.length === 0) {
      Alert.alert('No Bookmarks', 'You don\'t have any bookmarks to export.');
      return;
    }

    setIsExporting(true);
    setExportResult(null);

    const options: BookmarkExportOptions = {
      format: selectedFormat,
      includeCollections,
      includeNotes,
      includeTags,
      filterOptions: {
        topics: selectedTopics.length > 0 ? selectedTopics : undefined,
        difficulties: selectedDifficulties.length > 0 ? selectedDifficulties : undefined,
      },
    };

    try {
      const result = await exportBookmarks(
        bookmarks,
        collections,
        options,
        (progress) => {
          setExportProgress(progress);
        }
      );

      setExportResult(result);

      if (result.success) {
        Alert.alert(
          'Export Successful',
          `Successfully exported ${result.bookmarkCount} bookmarks to ${result.fileName}`,
          [
            {
              text: 'OK',
              onPress: () => {
                onExportComplete?.(result);
                setIsExporting(false);
                setExportProgress(null);
              },
            },
            {
              text: 'Share',
              onPress: () => handleShareFile(result.filePath),
            },
          ]
        );
      } else {
        Alert.alert(
          'Export Failed',
          result.error || 'An unknown error occurred during export',
          [
            {
              text: 'OK',
              onPress: () => {
                setIsExporting(false);
                setExportProgress(null);
              },
            },
          ]
        );
      }
    } catch (error) {
      Alert.alert(
        'Export Error',
        error instanceof Error ? error.message : 'An unknown error occurred',
        [
          {
            text: 'OK',
            onPress: () => {
              setIsExporting(false);
              setExportProgress(null);
            },
          },
        ]
      );
    }
  };

  const handleShareFile = async (filePath: string) => {
    try {
      await shareExportFile(filePath);
    } catch (error) {
      Alert.alert(
        'Share Failed',
        error instanceof Error ? error.message : 'Failed to share file',
        [{ text: 'OK' }]
      );
    }
  };

  const handleBatchExport = async () => {
    if (collections.length === 0) {
      Alert.alert('No Collections', 'You don\'t have any collections to export.');
      return;
    }

    setIsExporting(true);
    setExportResult(null);

    const options: BookmarkExportOptions = {
      format: selectedFormat,
      includeCollections: true,
      includeNotes,
      includeTags,
    };

    try {
      const results = await exportCollectionsBatch(
        bookmarks,
        collections,
        options,
        (progress) => {
          setExportProgress(progress);
        }
      );

      const successful = results.filter(r => r.success).length;
      const failed = results.filter(r => !r.success).length;

      Alert.alert(
        'Batch Export Complete',
        `Successfully exported ${successful} files${failed > 0 ? `, ${failed} failed` : ''}`,
        [
          {
            text: 'OK',
            onPress: () => {
              onExportComplete?.(results);
              setIsExporting(false);
              setExportProgress(null);
            },
          },
        ]
      );
    } catch (error) {
      Alert.alert(
        'Batch Export Error',
        error instanceof Error ? error.message : 'An unknown error occurred',
        [
          {
            text: 'OK',
            onPress: () => {
              setIsExporting(false);
              setExportProgress(null);
            },
          },
        ]
      );
    }
  };

  const handleCleanup = async () => {
    Alert.alert(
      'Cleanup Old Exports',
      'This will delete export files older than 7 days. Continue?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Cleanup',
          style: 'destructive',
          onPress: async () => {
            const deleted = await cleanupOldExports();
            Alert.alert(
              'Cleanup Complete',
              `Deleted ${deleted} old export file(s)`,
              [{ text: 'OK' }]
            );
          },
        },
      ]
    );
  };

  const toggleTopic = (topic: string) => {
    setSelectedTopics(prev =>
      prev.includes(topic)
        ? prev.filter(t => t !== topic)
        : [...prev, topic]
    );
  };

  const toggleDifficulty = (difficulty: string) => {
    setSelectedDifficulties(prev =>
      prev.includes(difficulty)
        ? prev.filter(d => d !== difficulty)
        : [...prev, difficulty]
    );
  };

  const uniqueTopics = Array.from(new Set(bookmarks.map(b => b.topic).filter(Boolean) as string[])).sort();
  const uniqueDifficulties = Array.from(new Set(bookmarks.map(b => b.difficulty))).sort();

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true}
      onRequestClose={onClose}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          {/* Header */}
          <View style={styles.header}>
            <Text style={styles.headerTitle}>Export Bookmarks</Text>
            <TouchableOpacity onPress={onClose} style={styles.closeButton}>
              <Ionicons name="close" size={24} color={Colors.textPrimary} />
            </TouchableOpacity>
          </View>

          {/* Content */}
          <ScrollView style={styles.content}>
            {/* Preview Section */}
            {previewData && (
              <View style={styles.previewSection}>
                <TouchableOpacity
                  onPress={() => setShowPreview(!showPreview)}
                  style={styles.previewHeader}
                >
                  <Text style={styles.previewTitle}>Export Preview</Text>
                  <Ionicons
                    name={showPreview ? 'chevron-up' : 'chevron-down'}
                    size={20}
                    color={Colors.primary}
                  />
                </TouchableOpacity>

                {showPreview && (
                  <View style={styles.previewContent}>
                    <View style={styles.previewRow}>
                      <Text style={styles.previewLabel}>Total Questions:</Text>
                      <Text style={styles.previewValue}>{previewData.totalBookmarks}</Text>
                    </View>
                    <View style={styles.previewRow}>
                      <Text style={styles.previewLabel}>Total Collections:</Text>
                      <Text style={styles.previewValue}>{previewData.totalCollections}</Text>
                    </View>
                    <View style={styles.previewRow}>
                      <Text style={styles.previewLabel}>Est. File Size:</Text>
                      <Text style={styles.previewValue}>
                        {(previewData.estimatedFileSize / 1024).toFixed(2)} KB
                      </Text>
                    </View>
                    <View style={styles.previewRow}>
                      <Text style={styles.previewLabel}>Topics:</Text>
                      <Text style={styles.previewValue}>
                        {previewData.topics.slice(0, 3).join(', ')}
                        {previewData.topics.length > 3 && '...'}
                      </Text>
                    </View>
                  </View>
                )}
              </View>
            )}

            {/* Format Selection */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Export Format</Text>
              <View style={styles.formatButtons}>
                {(['json', 'csv', 'pdf'] as BookmarkExportFormat[]).map(format => (
                  <TouchableOpacity
                    key={format}
                    style={[
                      styles.formatButton,
                      selectedFormat === format && styles.formatButtonActive,
                    ]}
                    onPress={() => setSelectedFormat(format)}
                  >
                    <Ionicons
                      name={
                        format === 'json' ? 'code' :
                        format === 'csv' ? 'grid' : 'document'
                      }
                      size={24}
                      color={selectedFormat === format ? Colors.surface : Colors.primary}
                    />
                    <Text
                      style={[
                        styles.formatButtonText,
                        selectedFormat === format && styles.formatButtonTextActive,
                      ]}
                    >
                      {format.toUpperCase()}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
              <Text style={styles.formatDescription}>
                {selectedFormat === 'json' && 'Full data backup with import capability'}
                {selectedFormat === 'csv' && 'Spreadsheet-compatible format'}
                {selectedFormat === 'pdf' && 'Printable document format'}
              </Text>
            </View>

            {/* Export Options */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Export Options</Text>

              <View style={styles.optionRow}>
                <View style={styles.optionInfo}>
                  <Text style={styles.optionLabel}>Include Collections</Text>
                  <Text style={styles.optionDescription}>Export collection organization</Text>
                </View>
                <Switch
                  value={includeCollections}
                  onValueChange={setIncludeCollections}
                  trackColor={{ false: Colors.border, true: Colors.primaryLight }}
                  thumbColor={includeCollections ? Colors.primary : Colors.surface}
                />
              </View>

              <View style={styles.optionRow}>
                <View style={styles.optionInfo}>
                  <Text style={styles.optionLabel}>Include Notes</Text>
                  <Text style={styles.optionDescription}>Export your personal notes</Text>
                </View>
                <Switch
                  value={includeNotes}
                  onValueChange={setIncludeNotes}
                  trackColor={{ false: Colors.border, true: Colors.primaryLight }}
                  thumbColor={includeNotes ? Colors.primary : Colors.surface}
                />
              </View>

              <View style={styles.optionRow}>
                <View style={styles.optionInfo}>
                  <Text style={styles.optionLabel}>Include Tags</Text>
                  <Text style={styles.optionDescription}>Export bookmark tags</Text>
                </View>
                <Switch
                  value={includeTags}
                  onValueChange={setIncludeTags}
                  trackColor={{ false: Colors.border, true: Colors.primaryLight }}
                  thumbColor={includeTags ? Colors.primary : Colors.surface}
                />
              </View>

              {selectedFormat === 'pdf' && (
                <View style={styles.optionRow}>
                  <View style={styles.optionInfo}>
                    <Text style={styles.optionLabel}>Group by Topic</Text>
                    <Text style={styles.optionDescription}>Organize questions by topic</Text>
                  </View>
                  <Switch
                    value={groupByTopic}
                    onValueChange={setGroupByTopic}
                    trackColor={{ false: Colors.border, true: Colors.primaryLight }}
                    thumbColor={groupByTopic ? Colors.primary : Colors.surface}
                  />
                </View>
              )}

              {selectedFormat === 'pdf' && (
                <View style={styles.optionRow}>
                  <View style={styles.optionInfo}>
                    <Text style={styles.optionLabel}>Include Answers</Text>
                    <Text style={styles.optionDescription}>Show correct answers</Text>
                  </View>
                  <Switch
                    value={includeAnswers}
                    onValueChange={setIncludeAnswers}
                    trackColor={{ false: Colors.border, true: Colors.primaryLight }}
                    thumbColor={includeAnswers ? Colors.primary : Colors.surface}
                  />
                </View>
              )}
            </View>

            {/* Filter by Topic */}
            {uniqueTopics.length > 0 && (
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Filter by Topic</Text>
                <View style={styles.filterChips}>
                  {uniqueTopics.map(topic => (
                    <TouchableOpacity
                      key={topic}
                      style={[
                        styles.filterChip,
                        selectedTopics.includes(topic) && styles.filterChipActive,
                      ]}
                      onPress={() => toggleTopic(topic)}
                    >
                      <Text
                        style={[
                          styles.filterChipText,
                          selectedTopics.includes(topic) && styles.filterChipTextActive,
                        ]}
                      >
                        {topic}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            )}

            {/* Filter by Difficulty */}
            {uniqueDifficulties.length > 0 && (
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Filter by Difficulty</Text>
                <View style={styles.filterChips}>
                  {uniqueDifficulties.map(difficulty => (
                    <TouchableOpacity
                      key={difficulty}
                      style={[
                        styles.filterChip,
                        selectedDifficulties.includes(difficulty) && styles.filterChipActive,
                      ]}
                      onPress={() => toggleDifficulty(difficulty)}
                    >
                      <Text
                        style={[
                          styles.filterChipText,
                          selectedDifficulties.includes(difficulty) && styles.filterChipTextActive,
                        ]}
                      >
                        {difficulty}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            )}

            {/* Advanced Options */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Advanced</Text>

              {collections.length > 1 && (
                <TouchableOpacity
                  style={styles.advancedButton}
                  onPress={handleBatchExport}
                  disabled={isExporting}
                >
                  <Ionicons name="layers" size={20} color={Colors.primary} />
                  <Text style={styles.advancedButtonText}>Export Collections Separately</Text>
                </TouchableOpacity>
              )}

              <TouchableOpacity
                style={styles.advancedButton}
                onPress={handleCleanup}
              >
                <Ionicons name="trash" size={20} color={Colors.error} />
                <Text style={[styles.advancedButtonText, { color: Colors.error }]}>
                  Cleanup Old Exports
                </Text>
              </TouchableOpacity>
            </View>
          </ScrollView>

          {/* Progress Indicator */}
          {isExporting && exportProgress && (
            <View style={styles.progressSection}>
              <ActivityIndicator size="small" color={Colors.primary} />
              <Text style={styles.progressText}>{exportProgress.message}</Text>
              <Text style={styles.progressDetails}>
                {exportProgress.current} / {exportProgress.total}
              </Text>
            </View>
          )}

          {/* Footer */}
          <View style={styles.footer}>
            <TouchableOpacity
              style={[styles.footerButton, styles.footerButtonSecondary]}
              onPress={onClose}
              disabled={isExporting}
            >
              <Text style={styles.footerButtonTextSecondary}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.footerButton, styles.footerButtonPrimary]}
              onPress={handleExport}
              disabled={isExporting}
            >
              {isExporting ? (
                <ActivityIndicator size="small" color={Colors.surface} />
              ) : (
                <Text style={styles.footerButtonTextPrimary}>Export</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    width: '90%',
    maxHeight: '80%',
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.lg,
    ...Shadows.large,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: Spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  headerTitle: {
    ...Typography.h3,
    color: Colors.textPrimary,
  },
  closeButton: {
    padding: Spacing.sm,
  },
  content: {
    flex: 1,
    padding: Spacing.lg,
  },
  previewSection: {
    backgroundColor: Colors.background,
    borderRadius: BorderRadius.md,
    marginBottom: Spacing.lg,
  },
  previewHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: Spacing.md,
  },
  previewTitle: {
    ...Typography.h4,
    color: Colors.textPrimary,
  },
  previewContent: {
    paddingHorizontal: Spacing.md,
    paddingBottom: Spacing.md,
  },
  previewRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: Spacing.sm,
  },
  previewLabel: {
    ...Typography.body,
    color: Colors.textSecondary,
  },
  previewValue: {
    ...Typography.body,
    color: Colors.textPrimary,
    fontWeight: 'bold',
  },
  section: {
    marginBottom: Spacing.lg,
  },
  sectionTitle: {
    ...Typography.h4,
    color: Colors.textPrimary,
    marginBottom: Spacing.md,
  },
  formatButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: Spacing.sm,
  },
  formatButton: {
    flex: 1,
    flexDirection: 'column',
    alignItems: 'center',
    padding: Spacing.md,
    backgroundColor: Colors.background,
    borderRadius: BorderRadius.md,
    marginHorizontal: Spacing.xs,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  formatButtonActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primaryDark,
  },
  formatButtonText: {
    ...Typography.caption,
    color: Colors.textPrimary,
    marginTop: Spacing.sm,
  },
  formatButtonTextActive: {
    color: Colors.surface,
    fontWeight: 'bold',
  },
  formatDescription: {
    ...Typography.caption,
    color: Colors.textSecondary,
    textAlign: 'center',
  },
  optionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  optionInfo: {
    flex: 1,
  },
  optionLabel: {
    ...Typography.body,
    color: Colors.textPrimary,
    fontWeight: '500',
  },
  optionDescription: {
    ...Typography.caption,
    color: Colors.textSecondary,
  },
  filterChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginHorizontal: -Spacing.xs,
  },
  filterChip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.border,
    marginHorizontal: Spacing.xs,
    marginVertical: Spacing.xs,
  },
  filterChipActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  filterChipText: {
    ...Typography.caption,
    color: Colors.textSecondary,
  },
  filterChipTextActive: {
    color: Colors.surface,
    fontWeight: 'bold',
  },
  advancedButton: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.md,
    backgroundColor: Colors.background,
    borderRadius: BorderRadius.md,
    marginBottom: Spacing.sm,
  },
  advancedButtonText: {
    ...Typography.body,
    color: Colors.primary,
    marginLeft: Spacing.sm,
  },
  progressSection: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  progressText: {
    ...Typography.body,
    color: Colors.textPrimary,
    marginLeft: Spacing.sm,
  },
  progressDetails: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginLeft: Spacing.sm,
  },
  footer: {
    flexDirection: 'row',
    padding: Spacing.lg,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  footerButton: {
    flex: 1,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.md,
    alignItems: 'center',
    marginHorizontal: Spacing.xs,
  },
  footerButtonSecondary: {
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  footerButtonPrimary: {
    backgroundColor: Colors.primary,
  },
  footerButtonTextSecondary: {
    ...Typography.button,
    color: Colors.textPrimary,
  },
  footerButtonTextPrimary: {
    ...Typography.button,
    color: Colors.surface,
  },
});