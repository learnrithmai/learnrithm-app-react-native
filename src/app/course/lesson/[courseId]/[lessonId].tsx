/**
 * Course Lesson Page
 *
 * Elegant video player integration with editorial learning aesthetic.
 * Sophisticated typography, refined spacing, and purposeful design.
 */

import React, { useState, useMemo, useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView, Dimensions, Alert, Modal } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { VideoView, useVideoPlayer } from 'expo-video';
import { getCourseData, getLesson } from '@/constants/courseData';
import * as Haptics from 'expo-haptics';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Colors, Typography, Spacing, BorderRadius, Shadows } from '@/styles/theme';
import { quizApi } from '@/lib/api/client';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

const VIDEO_HEIGHT = 240;

export default function CourseLessonScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { courseId, lessonId, lessonData: lessonDataParam } = useLocalSearchParams();

  const [lesson, setLesson] = useState<any | null>(null);
  const [course, setCourse] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);

  // Parse lesson data from query parameters or fetch from course
  useEffect(() => {
    const loadLessonData = async () => {
      try {
        setLoading(true);

        // Try to get lesson data from URL parameters
        if (lessonDataParam) {
          try {
            const decodedLessonData = JSON.parse(decodeURIComponent(lessonDataParam as string));
            setLesson(decodedLessonData);

            // Fetch course data to get context
            const courseResponse = await quizApi.getCourse(courseId as string);

            if (courseResponse.success && courseResponse.course) {
              setCourse(courseResponse.course);
            }
          } catch {
            console.error('Failed to parse lesson data from URL');
          }
        } else {
          // Fallback: try to fetch course data and find lesson
          const courseResponse = await quizApi.getCourse(courseId as string);

          if (courseResponse.success && courseResponse.course) {
            const fetchedCourse = courseResponse.course;
            setCourse(fetchedCourse);

            // Try to find lesson in course content
            let foundLesson = null;
            if (fetchedCourse.content) {
              try {
                let contentData = fetchedCourse.content;
                if (typeof contentData === 'string') {
                  contentData = JSON.parse(contentData);
                }

                if (contentData && typeof contentData === 'object') {
                  // Search for lesson in various content structures
                  if (contentData.sections && Array.isArray(contentData.sections)) {
                    foundLesson = contentData.sections.find((section: any) => section.title && (section.title.includes(lessonId) || section.title === lessonId));
                  } else if (contentData.topics && Array.isArray(contentData.topics)) {
                    foundLesson = contentData.topics.find((topic: any) => topic.title && (topic.title.includes(lessonId) || topic.title === lessonId));
                  } else if (Array.isArray(contentData)) {
                    foundLesson = contentData.find((item: any) => item.title && (item.title.includes(lessonId) || item.title === lessonId));
                  }
                }
              } catch {
                console.error('Failed to parse course content');
              }
            }
          }
        }
      } catch (error) {
        console.error('Error loading lesson:', error);
        Alert.alert('Error', 'Failed to load lesson data');
      } finally {
        setLoading(false);
      }
    };

    loadLessonData();
  }, [courseId, lessonId, lessonDataParam]);

  const player = useVideoPlayer(lesson?.videoUrl || '', (player) => {
    player.loop = false;
    // Auto-play only when lesson data is loaded
    if (lesson) {
      player.play();
    }
  });

  const [showModuleSheet, setShowModuleSheet] = useState(false);
  const [expandedModules, setExpandedModules] = useState<Set<string>>(new Set());
  const [playbackSpeed, setPlaybackSpeed] = useState(1.0);

  // Monitor video playback and save progress
  useEffect(() => {
    const subscription = player.addListener('playbackStatusUpdate', handlePlaybackStatusUpdate);
    return () => subscription.remove();
  }, [player]);

  const handlePlaybackStatusUpdate = () => {
    const currentTime = player.currentTime;
    const duration = player.duration;
    if (duration > 0) {
      saveProgress(currentTime / duration);
    }
  };

  const saveProgress = async (progress: number) => {
    try {
      await AsyncStorage.setItem(
        `lesson_progress_${courseId}_${lessonId}`,
        JSON.stringify({ progress, timestamp: Date.now() })
      );
    } catch (error) {
      console.error('Error saving progress:', error);
    }
  };

  const handleTogglePlayPause = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (player.playing) {
      player.pause();
    } else {
      player.play();
    }
  };

  const handleSkip = (seconds: number) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const newPosition = Math.max(0, player.currentTime + seconds);
    player.currentTime = newPosition;
  };

  const handleSpeedToggle = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const speeds = [0.5, 0.75, 1.0, 1.25, 1.5, 2.0];
    const currentIndex = speeds.indexOf(playbackSpeed);
    const nextIndex = (currentIndex + 1) % speeds.length;
    const newSpeed = speeds[nextIndex];
    setPlaybackSpeed(newSpeed);
    player.playbackSpeed = newSpeed;
  };

  const handleQuiz = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    if (lesson?.quiz) {
      router.push(`/course/quiz/${lesson.quiz.id}`);
    } else {
      Alert.alert('No Quiz Available', 'This lesson does not have a quiz.');
    }
  };

  const handleTogglePip = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    Alert.alert('Fullscreen', 'Tap the fullscreen icon in the video player for fullscreen mode.');
  };

  const handleModulePress = (moduleId: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setExpandedModules((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(moduleId)) {
        newSet.delete(moduleId);
      } else {
        newSet.add(moduleId);
      }
      return newSet;
    });
  };

  const handleLessonSelect = (selectedLessonId: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setShowModuleSheet(false);
    router.push(`/course/lesson/${courseId}/${selectedLessonId}`);
  };

  const formatTime = (seconds: number) => {
    const minutes = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${minutes}:${secs.toString().padStart(2, '0')}`;
  };

  const handleDownload = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.push(`/course/download/${courseId}`);
  };

  const handleNextLesson = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    if (!course) return;

    let foundCurrent = false;
    for (const module of course.modules) {
      for (const lesson of module.lessons) {
        if (lesson.id === lessonId) {
          foundCurrent = true;
          continue;
        }
        if (foundCurrent) {
          router.push(`/course/lesson/${courseId}/${lesson.id}`);
          return;
        }
      }
    }

    Alert.alert('Course Complete', 'You have completed all lessons in this course!');
    router.push(`/course/detail/${courseId}`);
  };

  const handlePreviousLesson = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    if (!course) return;

    // Find all lessons in order
    const allLessons: Array<{ lesson: any; moduleId: string }> = [];
    for (const module of course.modules) {
      for (const lesson of module.lessons) {
        allLessons.push({ lesson, moduleId: module.id });
      }
    }

    // Find current lesson index
    const currentIndex = allLessons.findIndex((item) => item.lesson.id === lessonId);

    // Go to previous lesson if exists
    if (currentIndex > 0) {
      const previousLesson = allLessons[currentIndex - 1];
      router.push(`/course/lesson/${courseId}/${previousLesson.lesson.id}`);
    } else {
      // If no previous lesson, go to course detail
      router.push(`/course/detail/${courseId}`);
    }
  };

  if (!lesson || !course) {
    return (
      <View style={[styles.screen, { paddingTop: insets.top }]}>
        <Text style={styles.errorText}>Lesson not found</Text>
      </View>
    );
  }

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => router.replace('/courses')}
          activeOpacity={0.8}
        >
          <Ionicons name="chevron-back" size={24} color={Colors.primary} />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle} numberOfLines={1}>{course?.title || 'Course'}</Text>
          <Text style={styles.headerSubtitle} numberOfLines={1}>{lesson?.title || 'Lesson'}</Text>
        </View>
        <TouchableOpacity
          style={styles.headerButton}
          onPress={() => setShowModuleSheet(true)}
          activeOpacity={0.8}
        >
          <Ionicons name="list" size={24} color={Colors.primary} />
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.scrollView} contentContainerStyle={{ paddingBottom: insets.bottom + 100 }}>
        {/* Video Player */}
        <View style={styles.videoContainer}>
          <VideoView
            style={styles.video}
            player={player}
            allowsPictureInPicture
            nativeControls
            fullscreenOptions={{
              autoEnterFullscreen: false,
            }}
          />

          {/* Progress Bar */}
          <View style={styles.progressBarContainer}>
            <View style={styles.progressBar}>
              <View
                style={[
                  styles.progressBarFill,
                  {
                    width: `${(player.currentTime / player.duration) * 100}%`
                  }
                ]}
              />
            </View>
            <Text style={styles.progressTime}>
              {formatTime(player.currentTime)} / {formatTime(player.duration)}
            </Text>
          </View>
        </View>

        {/* Lesson Content */}
        <View style={styles.contentContainer}>
          {/* Lesson Header */}
          <View style={styles.lessonHeader}>
            <View style={styles.lessonMeta}>
              <View style={styles.durationBadge}>
                <Ionicons name="time-outline" size={14} color={Colors.primary} />
                <Text style={styles.durationText}>{lesson.duration}</Text>
              </View>
            </View>
            <Text style={styles.lessonTitle}>{lesson.title}</Text>
            <Text style={styles.lessonDescription}>{lesson.description}</Text>
          </View>

          {/* Lesson Content */}
          <View style={styles.contentSection}>
            <Text style={styles.sectionTitle}>Lesson Content</Text>
            <Text style={styles.textContent}>{lesson.content}</Text>
          </View>

          {/* Key Takeaways */}
          {lesson.keyTakeaways && lesson.keyTakeaways.length > 0 && (
            <View style={styles.takeawaysSection}>
              <Text style={styles.sectionTitle}>Key Takeaways</Text>
              <View style={styles.takeawaysCard}>
                {lesson.keyTakeaways.map((takeaway, index) => (
                  <View key={index} style={styles.takeawayItem}>
                    <View style={styles.takeawayDot} />
                    <Text style={styles.takeawayText}>{takeaway}</Text>
                  </View>
                ))}
              </View>
            </View>
          )}

          {/* Related Resources */}
          {lesson.relatedResources && lesson.relatedResources.length > 0 && (
            <View style={styles.resourcesSection}>
              <Text style={styles.sectionTitle}>Related Resources</Text>
              {lesson.relatedResources.map((resource, index) => (
                <TouchableOpacity
                  key={index}
                  style={styles.resourceItem}
                  activeOpacity={0.7}
                >
                  <Ionicons name="link" size={20} color={Colors.secondary} />
                  <View style={styles.resourceInfo}>
                    <Text style={styles.resourceTitle}>{resource.title}</Text>
                  </View>
                  <Ionicons name="open-outline" size={20} color={Colors.primary} />
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>
      </ScrollView>

      {/* Bottom Navigation Bar */}
      <View style={[styles.bottomBar, { paddingBottom: insets.bottom }]}>
        <TouchableOpacity
          style={styles.iconButtonSmall}
          onPress={handlePreviousLesson}
          activeOpacity={0.8}
        >
          <Ionicons name="chevron-back" size={20} color={Colors.primary} />
        </TouchableOpacity>

        <View style={styles.actionButtonsContainer}>
          {lesson?.quiz && (
            <TouchableOpacity
              style={styles.compactQuizButton}
              onPress={handleQuiz}
              activeOpacity={0.8}
            >
              <Ionicons name="document-text" size={16} color={Colors.background.secondary} />
              <Text style={styles.compactButtonText}>Quiz</Text>
            </TouchableOpacity>
          )}

          <TouchableOpacity
            style={styles.compactNextButton}
            onPress={handleNextLesson}
            activeOpacity={0.8}
          >
            <Text style={styles.compactButtonText}>Next</Text>
            <Ionicons name="chevron-forward" size={16} color={Colors.background.secondary} />
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          style={styles.iconButtonSmall}
          onPress={handleDownload}
          activeOpacity={0.8}
        >
          <Ionicons name="download-outline" size={20} color={Colors.primary} />
        </TouchableOpacity>
      </View>

      {/* Module Navigation Sheet */}
      <Modal
        visible={showModuleSheet}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowModuleSheet(false)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setShowModuleSheet(false)}
        >
          <TouchableOpacity
            style={styles.moduleSheet}
            activeOpacity={1}
            onPress={(e) => e.stopPropagation()}
          >
            {/* Sheet Header */}
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Course Modules</Text>
              <TouchableOpacity
                style={styles.closeButton}
                onPress={() => setShowModuleSheet(false)}
                activeOpacity={0.8}
              >
                <Ionicons name="close" size={24} color={Colors.primary} />
              </TouchableOpacity>
            </View>

            {/* Modules List */}
            <ScrollView style={styles.modulesList} contentContainerStyle={{ paddingBottom: insets.bottom + 20 }}>
              {course?.modules && course.modules.length > 0 ? (
                course.modules.map((module, moduleIndex) => {
                  const isExpanded = expandedModules.has(module.id);
                  const completedLessons = module.lessons?.filter((l) => l.completed).length || 0;
                  const moduleProgress = Math.round((completedLessons / (module.lessons?.length || 1)) * 100);

                  return (
                    <View key={module.id} style={styles.sheetModuleCard}>
                      <TouchableOpacity
                        style={styles.sheetModuleHeader}
                        onPress={() => handleModulePress(module.id)}
                        activeOpacity={0.7}
                      >
                      <View style={styles.sheetModuleLeft}>
                        <View style={styles.sheetModuleIcon}>
                          <Ionicons name={isExpanded ? 'chevron-down' : 'chevron-forward'} size={20} color={Colors.primary} />
                        </View>
                        <View style={styles.sheetModuleInfo}>
                          <Text style={styles.sheetModuleTitle}>{module.title}</Text>
                          <Text style={styles.sheetModuleSubtext}>{module.lessons.length} lessons • {module.duration}</Text>
                        </View>
                      </View>
                      <View style={styles.sheetModuleProgress}>
                        <Text style={styles.sheetProgressText}>{moduleProgress}%</Text>
                      </View>
                    </TouchableOpacity>

                    {isExpanded && module.lessons && (
                      <View style={styles.sheetLessonsList}>
                        {module.lessons.map((lesson) => {
                          const isCurrentLesson = lesson.id === lessonId;
                          const isCompleted = lesson.completed;

                          return (
                            <TouchableOpacity
                              key={lesson.id}
                              style={[
                                styles.sheetLessonItem,
                                isCurrentLesson && styles.sheetLessonItemCurrent,
                              ]}
                              onPress={() => handleLessonSelect(lesson.id)}
                              activeOpacity={0.7}
                            >
                              <View style={styles.sheetLessonLeft}>
                                {isCompleted ? (
                                  <View style={[styles.sheetLessonStatus, styles.sheetLessonStatusCompleted]}>
                                    <Ionicons name="checkmark" size={14} color={Colors.background.secondary} />
                                  </View>
                                ) : isCurrentLesson ? (
                                  <View style={[styles.sheetLessonStatus, styles.sheetLessonStatusCurrent]}>
                                    <Ionicons name="play" size={10} color={Colors.background.secondary} />
                                  </View>
                                ) : (
                                  <View style={styles.sheetLessonStatus} />
                                )}
                                <View style={styles.sheetLessonInfo}>
                                  <Text style={[styles.sheetLessonTitle, isCurrentLesson && styles.sheetLessonTitleCurrent]}>
                                    {lesson.title}
                                  </Text>
                                  <Text style={styles.sheetLessonDuration}>{lesson.duration}</Text>
                                </View>
                              </View>
                              {lesson.quiz && (
                                <View style={styles.sheetQuizIndicator}>
                                  <Ionicons name="document-text" size={14} color={Colors.background.secondary} />
                                </View>
                              )}
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                    )}
                  </View>
                );
              })
              ) : (
                <View style={styles.emptyModules}>
                  <Text style={styles.emptyModulesText}>No modules available</Text>
                </View>
              )}
            </ScrollView>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.background.primary,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.ui.border,
    backgroundColor: Colors.background.secondary,
  },
  backButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.primaryLight,
    borderRadius: BorderRadius.pill,
  },
  headerCenter: {
    flex: 1,
    alignItems: 'center',
    marginHorizontal: Spacing.md,
  },
  headerTitle: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    fontWeight: '700',
    color: Colors.text.primary,
    textAlign: 'center',
  },
  headerSubtitle: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    fontWeight: '500',
    color: Colors.text.secondary,
    marginTop: 2,
  },
  headerButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.primaryLight,
    borderRadius: BorderRadius.pill,
  },
  scrollView: {
    flex: 1,
  },
  videoContainer: {
    position: 'relative',
    backgroundColor: Colors.background.dark,
  },
  video: {
    width: SCREEN_WIDTH,
    height: VIDEO_HEIGHT,
  },
  progressBarContainer: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    backgroundColor: 'rgba(26, 26, 26, 0.8)',
  },
  progressBar: {
    height: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: Colors.secondary,
  },
  progressTime: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    fontWeight: '600',
    color: Colors.background.secondary,
    textAlign: 'center',
    marginTop: 4,
  },
  contentContainer: {
    padding: Spacing.lg,
  },
  lessonHeader: {
    marginBottom: Spacing.lg,
  },
  lessonMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  durationBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.primaryLight,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 6,
    borderRadius: BorderRadius.pill,
    marginRight: Spacing.sm,
  },
  durationText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    fontWeight: '500',
    color: Colors.primary,
    marginLeft: 4,
  },
  quizBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.primary,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 6,
    borderRadius: BorderRadius.pill,
  },
  quizBadgeText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    fontWeight: '600',
    color: Colors.background.secondary,
    marginLeft: 4,
  },
  lessonTitle: {
    ...Typography.display,
    fontSize: Typography.display.fontSize.title,
    color: Colors.text.primary,
    marginBottom: Spacing.sm,
    lineHeight: Typography.display.fontSize.title * 1.2,
  },
  lessonDescription: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    color: Colors.text.secondary,
    lineHeight: Typography.body.fontSize.regular * 1.5,
  },
  contentSection: {
    marginBottom: Spacing.lg,
  },
  sectionTitle: {
    ...Typography.display,
    fontSize: Typography.display.fontSize.subtitle,
    color: Colors.text.primary,
    marginBottom: Spacing.md,
  },
  textContent: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    color: Colors.text.primary,
    lineHeight: Typography.body.fontSize.regular * 1.6,
  },
  prominentQuizButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.primary,
    borderRadius: BorderRadius.xl,
    padding: Spacing.lg,
    marginBottom: Spacing.xl,
    ...Shadows.large,
  },
  prominentQuizIcon: {
    backgroundColor: 'rgba(255,255,255,0.15)',
    width: 56,
    height: 56,
    borderRadius: BorderRadius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  prominentQuizTextContainer: {
    flex: 1,
    marginLeft: Spacing.md,
  },
  prominentQuizButtonText: {
    ...Typography.display,
    fontSize: Typography.display.fontSize.title,
    color: Colors.background.secondary,
    marginBottom: 4,
  },
  prominentQuizButtonSubtext: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    color: Colors.background.secondary,
    opacity: 0.9,
  },
  takeawaysSection: {
    marginBottom: Spacing.lg,
  },
  takeawaysCard: {
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    ...Shadows.small,
  },
  takeawayItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: Spacing.sm,
  },
  takeawayDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.secondary,
    marginRight: 12,
    marginTop: 6,
  },
  takeawayText: {
    flex: 1,
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    color: Colors.text.primary,
    lineHeight: Typography.body.fontSize.regular * 1.5,
  },
  resourcesSection: {
    marginBottom: Spacing.lg,
  },
  resourceItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    marginBottom: Spacing.sm,
    ...Shadows.small,
  },
  resourceInfo: {
    flex: 1,
    marginLeft: Spacing.sm,
  },
  resourceTitle: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    fontWeight: '500',
    color: Colors.text.primary,
  },
  bottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    backgroundColor: Colors.background.secondary,
    borderTopWidth: 1,
    borderTopColor: Colors.ui.border,
  },
  navButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.primaryLight,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.md,
  },
  navButtonText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    fontWeight: '600',
    color: Colors.primary,
    marginLeft: Spacing.xs,
  },
  mainActionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.primary,
    borderRadius: BorderRadius.md,
    paddingVertical: Spacing.md,
    ...Shadows.medium,
  },
  mainActionButtonText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.large,
    fontWeight: '700',
    color: Colors.background.secondary,
    marginRight: Spacing.xs,
  },
  mainActionButtonFull: {
    flex: 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.primary,
    borderRadius: BorderRadius.md,
    paddingVertical: Spacing.md,
    ...Shadows.medium,
  },
  quizButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.warning,
    borderRadius: BorderRadius.md,
    paddingVertical: Spacing.md,
    ...Shadows.medium,
  },
  quizButtonText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    fontWeight: '600',
    color: Colors.background.secondary,
    marginLeft: Spacing.xs,
  },
  iconButton: {
    width: 52,
    height: 52,
    borderRadius: BorderRadius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.primaryLight,
  },
  errorText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    color: Colors.text.secondary,
    textAlign: 'center',
    marginTop: Spacing.xl,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  moduleSheet: {
    backgroundColor: Colors.background.secondary,
    borderTopLeftRadius: BorderRadius.xl,
    borderTopRightRadius: BorderRadius.xl,
    height: '70%',
    maxHeight: '80%',
    minHeight: '50%',
    ...Shadows.large,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: Spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: Colors.ui.border,
  },
  sheetTitle: {
    ...Typography.display,
    fontSize: Typography.display.fontSize.title,
    color: Colors.text.primary,
  },
  closeButton: {
    width: 36,
    height: 36,
    borderRadius: BorderRadius.pill,
    backgroundColor: Colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modulesList: {
    flex: 1,
    paddingHorizontal: Spacing.md,
  },
  emptyModules: {
    padding: Spacing.xl,
    alignItems: 'center',
  },
  emptyModulesText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    color: Colors.text.secondary,
  },
  sheetModuleCard: {
    marginBottom: Spacing.md,
    backgroundColor: Colors.primaryLight,
    borderRadius: BorderRadius.lg,
    overflow: 'hidden',
  },
  sheetModuleHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.md,
  },
  sheetModuleLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  sheetModuleIcon: {
    marginRight: Spacing.sm,
  },
  sheetModuleInfo: {
    flex: 1,
  },
  sheetModuleTitle: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    fontWeight: '600',
    color: Colors.text.primary,
    marginBottom: 4,
  },
  sheetModuleSubtext: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    color: Colors.text.secondary,
  },
  sheetModuleProgress: {
    backgroundColor: Colors.secondary,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 6,
    borderRadius: BorderRadius.pill,
  },
  sheetProgressText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    fontWeight: '700',
    color: Colors.background.secondary,
  },
  sheetLessonsList: {
    paddingHorizontal: Spacing.sm,
    paddingBottom: Spacing.sm,
  },
  sheetLessonItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.sm,
    borderRadius: BorderRadius.md,
    marginBottom: Spacing.sm,
    backgroundColor: Colors.background.secondary,
  },
  sheetLessonItemCurrent: {
    backgroundColor: Colors.primaryLight,
    borderWidth: 2,
    borderColor: Colors.primary,
  },
  sheetLessonLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  sheetLessonStatus: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: Colors.ui.border,
    marginRight: Spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetLessonStatusCompleted: {
    backgroundColor: Colors.secondary,
  },
  sheetLessonStatusCurrent: {
    backgroundColor: Colors.primary,
  },
  sheetLessonInfo: {
    flex: 1,
  },
  sheetLessonTitle: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    fontWeight: '500',
    color: Colors.text.primary,
    marginBottom: 4,
  },
  sheetLessonTitleCurrent: {
    color: Colors.primary,
    fontWeight: '600',
  },
  sheetLessonDuration: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    color: Colors.text.secondary,
  },
  sheetQuizIndicator: {
    backgroundColor: Colors.secondary,
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconButtonSmall: {
    width: 40,
    height: 40,
    borderRadius: BorderRadius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.primaryLight,
  },
  actionButtonsContainer: {
    flex: 1,
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  compactQuizButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.warning,
    borderRadius: BorderRadius.md,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.sm,
    ...Shadows.small,
  },
  compactNextButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.primary,
    borderRadius: BorderRadius.md,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.sm,
    ...Shadows.medium,
  },
  compactButtonText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    fontWeight: '600',
    color: Colors.background.secondary,
    marginHorizontal: Spacing.xs,
  },
});