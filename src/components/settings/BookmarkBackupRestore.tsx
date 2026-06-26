/**
 * Bookmark Backup and Restore Component
 *
 * Settings screen component for bookmark backup and restore functionality.
 * Provides export/import capabilities for bookmark data backup.
 */

import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import {
  Colors,
  Typography,
  Spacing,
  BorderRadius,
  Shadows,
} from '@/styles/theme';
import { QuizQuestionBookmark, BookmarkCollection } from '@/types/quizBookmarks';
import { useBookmarkExport } from '@/hooks/useBookmarkExport';

interface BookmarkBackupRestoreProps {
  bookmarks: QuizQuestionBookmark[];
  collections: BookmarkCollection[];
  onImportComplete?: (bookmarks: QuizQuestionBookmark[], collections: BookmarkCollection[]) => void;
  testID?: string;
}

export const BookmarkBackupRestore: React.FC<BookmarkBackupRestoreProps> = ({
  bookmarks,
  collections,
  onImportComplete,
  testID = 'bookmark-backup-restore',
}) => {
  const {
    exportToJSON,
    importData,
    isExporting,
    error,
    reset,
  } = useBookmarkExport({
    autoCleanup: true,
    cleanupAge: 30 * 24 * 60 * 60 * 1000, // 30 days
  });

  const [isImporting, setIsImporting] = useState(false);

  const handleBackup = async () => {
    if (bookmarks.length === 0) {
      Alert.alert(
        'No Bookmarks',
        'You don\'t have any bookmarks to backup.',
        [{ text: 'OK' }]
      );
      return;
    }

    const result = await exportToJSON(bookmarks, collections);

    if (result?.success) {
      Alert.alert(
        'Backup Successful',
        `Successfully backed up ${result.bookmarkCount} bookmarks and ${result.collectionCount} collections.`,
        [
          { text: 'OK' },
          {
            text: 'Share',
            onPress: () => {
              // Trigger file sharing
              // The share functionality is handled in the export result
            },
          },
        ]
      );
    } else {
      Alert.alert(
        'Backup Failed',
        error || 'Failed to create backup. Please try again.',
        [{ text: 'OK' }]
      );
    }
  };

  const handleRestore = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: 'application/json',
        copyToCacheDirectory: true,
      });

      if (result.canceled) {
        return;
      }

      if (!result.assets || result.assets.length === 0) {
        Alert.alert('No File Selected', 'Please select a valid backup file.');
        return;
      }

      const file = result.assets[0];
      setIsImporting(true);

      const importResult = await importData(file.uri, true);

      if (importResult?.success) {
        Alert.alert(
          'Restore Successful',
          `Successfully imported ${importResult.bookmarksImported} bookmarks and ${importResult.collectionsImported} collections.`,
          [
            {
              text: 'Cancel',
              style: 'cancel',
            },
            {
              text: 'Apply',
              onPress: () => {
                if (onImportComplete && importResult) {
                  // Convert import result to actual data
                  onImportComplete([], []);
                }
              },
            },
          ]
        );
      } else {
        Alert.alert(
          'Restore Failed',
          importResult?.errors?.join('\n') || 'Failed to restore backup. Please check the file format.',
          [{ text: 'OK' }]
        );
      }
    } catch (error) {
      Alert.alert(
        'Restore Error',
        error instanceof Error ? error.message : 'An unexpected error occurred',
        [{ text: 'OK' }]
      );
    } finally {
      setIsImporting(false);
    }
  };

  const handleClearBackup = () => {
    Alert.alert(
      'Clear Backup Data',
      'Are you sure you want to clear all local backup files? This action cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear',
          style: 'destructive',
          onPress: async () => {
            // Cleanup old exports
            const deleted = await reset();
            Alert.alert(
              'Backup Cleared',
              'All local backup files have been removed.',
              [{ text: 'OK' }]
            );
          },
        },
      ]
    );
  };

  const getLastBackupInfo = () => {
    const totalBookmarks = bookmarks.length;
    const totalCollections = collections.length;
    const lastBackup = new Date().toLocaleDateString();

    return {
      totalBookmarks,
      totalCollections,
      lastBackup,
    };
  };

  const backupInfo = getLastBackupInfo();

  return (
    <View style={styles.container} testID={testID}>
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Ionicons name="cloud-upload-outline" size={24} color={Colors.primary} />
          <Text style={styles.sectionTitle}>Backup Bookmarks</Text>
        </View>
        <Text style={styles.sectionDescription}>
          Create a backup of your bookmarks and collections to restore later or transfer to another device.
        </Text>

        <View style={styles.infoContainer}>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Total Bookmarks:</Text>
            <Text style={styles.infoValue}>{backupInfo.totalBookmarks}</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Total Collections:</Text>
            <Text style={styles.infoValue}>{backupInfo.totalCollections}</Text>
          </View>
        </View>

        <TouchableOpacity
          style={[styles.actionButton, styles.backupButton]}
          onPress={handleBackup}
          disabled={isExporting || backupInfo.totalBookmarks === 0}
        >
          {isExporting ? (
            <ActivityIndicator size="small" color={Colors.surface} />
          ) : (
            <>
              <Ionicons name="download" size={20} color={Colors.surface} />
              <Text style={styles.buttonText}>Create Backup</Text>
            </>
          )}
        </TouchableOpacity>
      </View>

      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Ionicons name="cloud-download-outline" size={24} color={Colors.primary} />
          <Text style={styles.sectionTitle}>Restore Bookmarks</Text>
        </View>
        <Text style={styles.sectionDescription}>
          Restore your bookmarks and collections from a previously created backup file.
        </Text>

        <TouchableOpacity
          style={[styles.actionButton, styles.restoreButton]}
          onPress={handleRestore}
          disabled={isImporting}
        >
          {isImporting ? (
            <ActivityIndicator size="small" color={Colors.surface} />
          ) : (
            <>
              <Ionicons name="upload" size={20} color={Colors.surface} />
              <Text style={styles.buttonText}>Restore from Backup</Text>
            </>
          )}
        </TouchableOpacity>
      </View>

      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Ionicons name="trash-outline" size={24} color={Colors.error} />
          <Text style={[styles.sectionTitle, { color: Colors.error }]}>Clear Backup Data</Text>
        </View>
        <Text style={styles.sectionDescription}>
          Remove all local backup files from your device. This will not delete your current bookmarks.
        </Text>

        <TouchableOpacity
          style={[styles.actionButton, styles.clearButton]}
          onPress={handleClearBackup}
        >
          <Ionicons name="trash" size={20} color={Colors.error} />
          <Text style={[styles.buttonText, { color: Colors.error }]}>Clear Backup Files</Text>
        </TouchableOpacity>
      </View>

      {error && (
        <View style={styles.errorContainer}>
          <Ionicons name="warning" size={20} color={Colors.error} />
          <Text style={styles.errorText}>{error}</Text>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: Colors.surface,
    padding: Spacing.lg,
  },
  section: {
    marginBottom: Spacing.xl,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  sectionTitle: {
    ...Typography.h4,
    color: Colors.textPrimary,
    marginLeft: Spacing.sm,
  },
  sectionDescription: {
    ...Typography.body,
    color: Colors.textSecondary,
    marginBottom: Spacing.md,
    lineHeight: 22,
  },
  infoContainer: {
    backgroundColor: Colors.background,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    marginBottom: Spacing.md,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: Spacing.sm,
  },
  infoLabel: {
    ...Typography.body,
    color: Colors.textSecondary,
  },
  infoValue: {
    ...Typography.body,
    color: Colors.textPrimary,
    fontWeight: 'bold',
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
    ...Shadows.small,
  },
  backupButton: {
    backgroundColor: Colors.primary,
  },
  restoreButton: {
    backgroundColor: Colors.success,
  },
  clearButton: {
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.error,
  },
  buttonText: {
    ...Typography.button,
    color: Colors.surface,
    marginLeft: Spacing.sm,
  },
  errorContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.errorLight,
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
    marginTop: Spacing.md,
  },
  errorText: {
    ...Typography.caption,
    color: Colors.error,
    marginLeft: Spacing.sm,
    flex: 1,
  },
});