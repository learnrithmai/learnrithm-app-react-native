/**
 * Download Management Page
 *
 * Manage offline course downloads with progress indicators,
 * storage usage display, and delete functionality.
 */

import React, { useState, useEffect, useMemo } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView, Alert } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as FileSystem from 'expo-file-system';
import { getCourseData } from '@/constants/courseData';
import * as Haptics from 'expo-haptics';

// Coursera-inspired color palette
const COURSERA_BLUE = '#0056D2';
const COURSERA_TEAL = '#00A698';
const COURSERA_RED = '#EF4444';

interface DownloadItem {
  id: string;
  title: string;
  type: 'video' | 'content';
  size: string;
  progress: number;
  status: 'downloading' | 'completed' | 'failed' | 'not-started';
  uri?: string;
}

export default function DownloadScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { courseId } = useLocalSearchParams();

  const course = useMemo(() => getCourseData(courseId as string), [courseId]);

  const [downloadItems, setDownloadItems] = useState<DownloadItem[]>([]);
  const [storageUsage, setStorageUsage] = useState({ used: 0, total: 1024 * 1024 * 1024 }); // 1GB default
  const [isDownloading, setIsDownloading] = useState(false);
  const [autoDownload, setAutoDownload] = useState(false);

  // Initialize download items from course data
  useEffect(() => {
    const items: DownloadItem[] = [];
    let totalSize = 0;

    course.modules.forEach((module) => {
      module.lessons.forEach((lesson) => {
        // Video item
        items.push({
          id: `video-${lesson.id}`,
          title: lesson.title,
          type: 'video',
          size: '15.0 MB',
          progress: 0,
          status: 'not-started',
        });
        totalSize += 15.0 * 1024 * 1024;

        // Content item
        items.push({
          id: `content-${lesson.id}`,
          title: `${lesson.title} - Content`,
          type: 'content',
          size: '0.5 MB',
          progress: 0,
          status: 'not-started',
        });
        totalSize += 0.5 * 1024 * 1024;
      });
    });

    setDownloadItems(items);
    setStorageUsage((prev) => ({ ...prev, total: totalSize }));
  }, [course]);

  const handleDownloadAll = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    if (isDownloading) return;

    setIsDownloading(true);

    // Simulate download process for all items
    for (let i = 0; i < downloadItems.length; i++) {
      setDownloadItems((prev) => {
        const updated = [...prev];
        updated[i] = { ...updated[i], status: 'downloading' as const };
        return updated;
      });

      // Simulate download progress
      for (let progress = 0; progress <= 100; progress += 10) {
        await new Promise(resolve => setTimeout(resolve, 100));
        setDownloadItems((prev) => {
          const updated = [...prev];
          updated[i] = { ...updated[i], progress };
          return updated;
        });
      }

      setDownloadItems((prev) => {
        const updated = [...prev];
        updated[i] = { ...updated[i], status: 'completed' as const };
        return updated;
      });
    }

    setIsDownloading(false);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  };

  const handleDeleteItem = (itemId: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    Alert.alert(
      'Delete Downloaded Content',
      'Are you sure you want to delete this item? You will need to download it again to access offline.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            setDownloadItems((prev) =>
              prev.map((item) =>
                item.id === itemId ? { ...item, status: 'not-started' as const, progress: 0 } : item
              )
            );
          },
        },
      ]
    );
  };

  const handleDeleteAll = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    Alert.alert(
      'Delete All Downloads',
      'Are you sure you want to delete all downloaded content? You will need to download it again to access offline.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete All',
          style: 'destructive',
          onPress: () => {
            setDownloadItems((prev) =>
              prev.map((item) => ({ ...item, status: 'not-started' as const, progress: 0 }))
            );
          },
        },
      ]
    );
  };

  const handleBack = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    try {
      router.back();
    } catch (error) {
      console.error('Navigation error:', error);
      router.replace('/courses'); // Fallback to courses page
    }
  };

  const completedDownloads = downloadItems.filter((item) => item.status === 'completed').length;
  const totalDownloads = downloadItems.length;
  const overallProgress = Math.round((completedDownloads / totalDownloads) * 100);

  const formatBytes = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + ' ' + sizes[i];
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={handleBack}
          activeOpacity={0.7}
        >
          <Ionicons name="chevron-back" size={24} color={COURSERA_BLUE} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Download Course</Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView style={styles.scrollView} contentContainerStyle={{ paddingBottom: insets.bottom + 80 }}>
        {/* Course Info */}
        <View style={styles.courseInfo}>
          <Text style={styles.courseTitle}>{course.title}</Text>
          <Text style={styles.courseDescription}>Download this course for offline access. Watch videos and read content without an internet connection.</Text>
        </View>

        {/* Storage Info */}
        <View style={styles.storageCard}>
          <View style={styles.storageHeader}>
            <Ionicons name="cloud-download-outline" size={24} color={COURSERA_BLUE} />
            <Text style={styles.storageTitle}>Storage Used</Text>
          </View>
          <View style={styles.storageProgress}>
            <View style={styles.storageBar}>
              <View
                style={[
                  styles.storageBarFill,
                  { width: `${overallProgress}%` },
                ]}
              />
            </View>
            <Text style={styles.storageText}>
              {formatBytes(storageUsage.used)} / {formatBytes(storageUsage.total)}
            </Text>
          </View>
        </View>

        {/* Download Stats */}
        <View style={styles.statsContainer}>
          <View style={styles.statItem}>
            <Text style={styles.statNumber}>{completedDownloads}</Text>
            <Text style={styles.statLabel}>Downloaded</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <Text style={styles.statNumber}>{totalDownloads}</Text>
            <Text style={styles.statLabel}>Total Items</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <Text style={[styles.statNumber, { color: overallProgress === 100 ? COURSERA_TEAL : '#636363' }]}>
              {overallProgress}%
            </Text>
            <Text style={styles.statLabel}>Complete</Text>
          </View>
        </View>

        {/* Auto Download Toggle */}
        <View style={styles.toggleCard}>
          <View style={styles.toggleInfo}>
            <Text style={styles.toggleTitle}>Auto-Download</Text>
            <Text style={styles.toggleDescription}>Automatically download new lessons as they become available</Text>
          </View>
          <TouchableOpacity
            style={[styles.toggleButton, autoDownload && styles.toggleButtonActive]}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              setAutoDownload(!autoDownload);
            }}
            activeOpacity={0.7}
          >
            <View style={[styles.toggleDot, autoDownload && styles.toggleDotActive]} />
          </TouchableOpacity>
        </View>

        {/* Action Buttons */}
        {overallProgress < 100 && (
          <TouchableOpacity
            style={[styles.downloadAllButton, { backgroundColor: COURSERA_BLUE }]}
            onPress={handleDownloadAll}
            activeOpacity={0.8}
            disabled={isDownloading}
          >
            <Ionicons name={isDownloading ? 'time' : 'download-outline'} size={20} color="#FFFFFF" />
            <Text style={styles.downloadAllButtonText}>
              {isDownloading ? 'Downloading...' : 'Download All'}
            </Text>
          </TouchableOpacity>
        )}

        {/* Download List */}
        <Text style={styles.sectionTitle}>Downloads</Text>

        {downloadItems.map((item, index) => (
          <View key={item.id} style={styles.downloadItem}>
            <View style={styles.downloadLeft}>
              <View style={[styles.downloadIcon, { backgroundColor: item.type === 'video' ? '#E3F2FD' : '#F5F5F5' }]}>
                <Ionicons
                  name={item.type === 'video' ? 'play-circle' : 'document-text'}
                  size={20}
                  color={item.type === 'video' ? COURSERA_BLUE : '#636363'}
                />
              </View>
              <View style={styles.downloadInfo}>
                <Text style={styles.downloadTitle}>{item.title}</Text>
                <Text style={styles.downloadMeta}>{item.size} • {item.type === 'video' ? 'Video' : 'Content'}</Text>
              </View>
            </View>

            {item.status === 'not-started' && (
              <TouchableOpacity
                style={styles.downloadItemButton}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  // Simulate single item download
                  const items = [...downloadItems];
                  items[index] = { ...items[index], status: 'downloading' as const };
                  setDownloadItems(items);

                  // Simulate progress
                  let progress = 0;
                  const interval = setInterval(() => {
                    progress += 20;
                    const updated = [...downloadItems];
                    updated[index] = { ...updated[index], progress };
                    setDownloadItems(updated);

                    if (progress >= 100) {
                      clearInterval(interval);
                      const final = [...downloadItems];
                      final[index] = { ...final[index], status: 'completed' as const };
                      setDownloadItems(final);
                    }
                  }, 500);
                }}
                activeOpacity={0.7}
                disabled={isDownloading}
              >
                <Ionicons name="cloud-download-outline" size={20} color={COURSERA_BLUE} />
              </TouchableOpacity>
            )}

            {item.status === 'completed' && (
              <TouchableOpacity
                style={styles.deleteButton}
                onPress={() => handleDeleteItem(item.id)}
                activeOpacity={0.7}
              >
                <Ionicons name="trash-outline" size={20} color={COURSERA_RED} />
              </TouchableOpacity>
            )}

            {item.status === 'downloading' && (
              <View style={styles.downloadingIndicator}>
                <Ionicons name="time" size={20} color={COURSERA_BLUE} />
              </View>
            )}
          </View>
        ))}

        {/* Delete All Button */}
        {completedDownloads > 0 && (
          <TouchableOpacity
            style={styles.deleteAllButton}
            onPress={handleDeleteAll}
            activeOpacity={0.7}
          >
            <Ionicons name="trash-outline" size={20} color={COURSERA_RED} />
            <Text style={styles.deleteAllButtonText}>Delete All Downloads</Text>
          </TouchableOpacity>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#FFFFFF' },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#E0E0E0' },
  backButton: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { flex: 1, textAlign: 'center', fontFamily: 'System', fontWeight: '600', fontSize: 16, color: '#1F1F1F', marginHorizontal: 40 },
  headerSpacer: { width: 40 },
  scrollView: { flex: 1 },
  courseInfo: { padding: 16, borderBottomWidth: 1, borderBottomColor: '#E0E0E0' },
  courseTitle: { fontFamily: 'System', fontWeight: '700', fontSize: 20, color: '#1F1F1F', marginBottom: 8 },
  courseDescription: { fontFamily: 'System', fontWeight: '400', fontSize: 14, color: '#636363', lineHeight: 20 },
  storageCard: { padding: 16, borderBottomWidth: 1, borderBottomColor: '#E0E0E0' },
  storageHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  storageTitle: { flex: 1, fontFamily: 'System', fontWeight: '600', fontSize: 14, color: '#1F1F1F', marginLeft: 12 },
  storageProgress: { alignItems: 'center' },
  storageBar: { width: '100%', height: 8, backgroundColor: '#E0E0E0', borderRadius: 4, overflow: 'hidden', marginBottom: 8 },
  storageBarFill: { height: '100%', backgroundColor: COURSERA_BLUE },
  storageText: { fontFamily: 'System', fontWeight: '500', fontSize: 12, color: '#636363' },
  statsContainer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', padding: 16, borderBottomWidth: 1, borderBottomColor: '#E0E0E0' },
  statItem: { alignItems: 'center' },
  statNumber: { fontFamily: 'System', fontWeight: '700', fontSize: 24, color: '#1F1F1F' },
  statLabel: { fontFamily: 'System', fontWeight: '400', fontSize: 12, color: '#636363', marginTop: 4 },
  statDivider: { width: 1, height: 40, backgroundColor: '#E0E0E0' },
  toggleCard: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 16, borderBottomWidth: 1, borderBottomColor: '#E0E0E0' },
  toggleInfo: { flex: 1 },
  toggleTitle: { fontFamily: 'System', fontWeight: '600', fontSize: 16, color: '#1F1F1F', marginBottom: 4 },
  toggleDescription: { fontFamily: 'System', fontWeight: '400', fontSize: 12, color: '#636363' },
  toggleButton: { width: 52, height: 32, borderRadius: 16, backgroundColor: '#E0E0E0', padding: 4, alignItems: 'center', justifyContent: 'flex-start' },
  toggleButtonActive: { backgroundColor: COURSERA_TEAL },
  toggleDot: { width: 24, height: 24, borderRadius: 12, backgroundColor: '#FFFFFF', shadowColor: 'rgba(0, 0, 0, 0.1)', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 1, shadowRadius: 2, elevation: 2 },
  toggleDotActive: { backgroundColor: '#FFFFFF', transform: [{ translateX: 20 }] },
  sectionTitle: { fontFamily: 'System', fontWeight: '700', fontSize: 18, color: '#1F1F1F', marginTop: 16, marginBottom: 12, paddingHorizontal: 16 },
  downloadAllButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', borderRadius: 8, marginHorizontal: 16, paddingVertical: 14 },
  downloadAllButtonText: { fontFamily: 'System', fontWeight: '600', fontSize: 16, color: '#FFFFFF', marginLeft: 8 },
  downloadItem: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: '#F0F0F0' },
  downloadLeft: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  downloadIcon: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  downloadInfo: { flex: 1 },
  downloadTitle: { fontFamily: 'System', fontWeight: '500', fontSize: 14, color: '#1F1F1F', marginBottom: 4 },
  downloadMeta: { fontFamily: 'System', fontWeight: '400', fontSize: 12, color: '#636363' },
  downloadItemButton: { padding: 8 },
  deleteButton: { padding: 8 },
  downloadingIndicator: { padding: 8 },
  deleteAllButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginHorizontal: 16, marginBottom: 16, paddingVertical: 14 },
  deleteAllButtonText: { fontFamily: 'System', fontWeight: '500', fontSize: 14, color: COURSERA_RED, marginLeft: 8 },
});
