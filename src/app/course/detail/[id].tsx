/**
 * Course Detail Page - Editorial Learning Aesthetic
 *
 * Sophisticated magazine-inspired learning experience with
 * elegant typography, refined spacing, and purposeful design.
 */

import React, { useState, useMemo } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView, Image, Dimensions, Alert, Share } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getCourseData } from '@/constants/courseData';
import * as Haptics from 'expo-haptics';
import { Colors, Typography, Spacing, BorderRadius, Shadows } from '@/styles/theme';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

type TabType = 'overview' | 'syllabus';

export default function CourseDetailScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams();

  const course = useMemo(() => getCourseData(id as string), [id]);
  const [activeTab, setActiveTab] = useState<TabType>('overview');
  const [expandedModules, setExpandedModules] = useState<Set<string>>(new Set());

  const handleStartLearning = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    for (const module of course.modules) {
      const incompleteLesson = module.lessons.find((l) => !l.completed);
      if (incompleteLesson) {
        router.push(`/course/lesson/${course.id}/${incompleteLesson.id}`);
        return;
      }
    }
    router.push(`/course/lesson/${course.id}/${course.modules[0].lessons[0].id}`);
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

  const handleLessonPress = (lessonId: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.push(`/course/lesson/${course.id}/${lessonId}`);
  };

  const handleDownload = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.push(`/course/download/${course.id}`);
  };

  const handleShare = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    try {
      await Share.share({
        message: `Check out this course: ${course.title}\n\n${course.description}`,
        url: `https://learnrithm.com/course/${course.id}`,
      });
    } catch (error) {
      Alert.alert('Share Failed', 'Unable to share this course. Please try again.');
    }
  };

  const handleUpgradeToPro = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    router.push('/pricing');
  };

  const renderStars = (rating: number) => {
    const stars = [];
    for (let i = 1; i <= 5; i++) {
      if (i <= rating) {
        stars.push(<Ionicons key={i} name="star" size={16} color={Colors.warning} />);
      } else {
        stars.push(<Ionicons key={i} name="star-outline" size={16} color={Colors.warning} />);
      }
    }
    return stars;
  };

  const renderProgressRing = (progress: number, size: number = 48) => {
    const radius = size / 2 - 4;
    const circumference = radius * 2 * Math.PI;
    const strokeDashoffset = circumference - (progress / 100) * circumference;

    return (
      <View style={[styles.progressRingContainer, { width: size, height: size }]}>
        <View style={[styles.progressRingBg, { width: size, height: size, borderRadius: size / 2 }]} />
        <View
          style={[
            styles.progressRingFill,
            {
              width: size,
              height: size,
              borderRadius: size / 2,
              transform: [{ rotate: '-90deg' }],
            },
          ]}
        >
          <View
            style={[
              styles.progressRingProgress,
              {
                width: size,
                height: size,
                borderRadius: size / 2,
                borderWidth: 4,
                borderColor: Colors.secondary,
              },
            ]}
          />
        </View>
        <View style={[styles.progressRingInner, { width: size - 12, height: size - 12, borderRadius: (size - 12) / 2 }]}>
          <Text style={[styles.progressRingText, { fontSize: size / 4 }]}>{progress}%</Text>
        </View>
      </View>
    );
  };

  const renderOverview = () => (
    <View style={styles.tabContent}>
      <Text style={styles.sectionHeading}>About This Course</Text>
      <Text style={styles.description}>{course.description}</Text>
    </View>
  );

  const renderSyllabus = () => (
    <View style={styles.tabContent}>
      <View style={styles.syllabusHeader}>
        <Text style={styles.sectionHeading}>Course Content</Text>
        <Text style={styles.subheading}>
          {course.modules.length} modules • {course.modules.reduce((acc, m) => acc + m.lessons.length, 0)} lessons
        </Text>
      </View>

      {course.modules.map((module, moduleIndex) => {
        const isExpanded = expandedModules.has(module.id);
        const completedLessons = module.lessons.filter((l) => l.completed).length;
        const moduleProgress = Math.round((completedLessons / module.lessons.length) * 100);

        return (
          <View key={module.id} style={styles.moduleCard}>
            <TouchableOpacity
              style={styles.moduleHeader}
              onPress={() => handleModulePress(module.id)}
              activeOpacity={0.7}
            >
              <View style={styles.moduleLeft}>
                <View style={styles.moduleIconContainer}>
                  <Ionicons name={isExpanded ? 'chevron-down' : 'chevron-forward'} size={20} color={Colors.primary} />
                </View>
                <View style={styles.moduleInfo}>
                  <Text style={styles.moduleTitle}>{module.title}</Text>
                  <Text style={styles.moduleSubtext}>{module.lessons.length} lessons • {module.duration}</Text>
                </View>
              </View>
              <View style={styles.moduleProgress}>
                {renderProgressRing(moduleProgress, 40)}
              </View>
            </TouchableOpacity>

            {isExpanded && (
              <View style={styles.lessonsList}>
                {module.lessons.map((lesson, lessonIndex) => {
                  const isCurrent = !lesson.completed && moduleIndex === 0 && lessonIndex === 0;

                  return (
                    <TouchableOpacity
                      key={lesson.id}
                      style={[
                        styles.lessonItem,
                        isCurrent && styles.lessonItemCurrent,
                      ]}
                      onPress={() => handleLessonPress(lesson.id)}
                      activeOpacity={0.8}
                    >
                      <View style={styles.lessonLeft}>
                        {lesson.completed ? (
                          <View style={[styles.lessonStatus, styles.lessonStatusCompleted]}>
                            <Ionicons name="checkmark" size={14} color={Colors.background.secondary} />
                          </View>
                        ) : isCurrent ? (
                          <View style={[styles.lessonStatus, styles.lessonStatusCurrent]}>
                            <Ionicons name="play" size={10} color={Colors.background.secondary} />
                          </View>
                        ) : (
                          <View style={styles.lessonStatus} />
                        )}
                        <View style={styles.lessonInfo}>
                          <Text style={styles.lessonTitle}>{lesson.title}</Text>
                          <Text style={styles.lessonDuration}>{lesson.duration}</Text>
                        </View>
                      </View>
                      {lesson.quiz && (
                        <View style={styles.quizIndicator}>
                          <Ionicons name="document-text" size={16} color={Colors.background.secondary} />
                        </View>
                      )}
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}
          </View>
        );
      })}
    </View>
  );

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => router.replace('/courses')}
          activeOpacity={0.7}
        >
          <Ionicons name="chevron-back" size={24} color={Colors.primary} />
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.closeButton}
          onPress={() => router.replace('/courses')}
          activeOpacity={0.6}
          accessibilityLabel="Close"
          accessibilityRole="button"
        >
          <Ionicons name="close" size={24} color={Colors.text.primary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle} numberOfLines={1}>Course</Text>
        <TouchableOpacity style={styles.shareButton} onPress={handleShare} activeOpacity={0.7}>
          <Ionicons name="share-outline" size={24} color={Colors.primary} />
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.scrollView} contentContainerStyle={{ paddingBottom: insets.bottom + 80 }}>
        {/* Hero Section */}
        <TouchableOpacity
          style={styles.heroSection}
          onPress={handleStartLearning}
          activeOpacity={0.9}
        >
          <Image source={{ uri: course.thumbnail }} style={styles.heroImage} />
          <View style={styles.heroOverlay}>
            <View style={styles.playButton}>
              <Ionicons name="play" size={32} color={Colors.background.secondary} />
            </View>
          </View>
        </TouchableOpacity>

        {/* Course Title Section */}
        <View style={styles.titleSection}>
          <View style={styles.titleRow}>
            <Text style={styles.courseTitle}>{course.title}</Text>
            <View style={styles.titleActions}>
              <TouchableOpacity
                style={styles.upgradeButton}
                onPress={handleUpgradeToPro}
                activeOpacity={0.9}
              >
                <View style={styles.upgradeButtonContent}>
                  <Ionicons name="diamond" size={14} color={Colors.secondary} />
                  <Text style={styles.upgradeButtonText}>Go Pro</Text>
                </View>
              </TouchableOpacity>
              <TouchableOpacity style={styles.bookmarkButton} activeOpacity={0.7}>
                <Ionicons name="bookmark-outline" size={24} color={Colors.primary} />
              </TouchableOpacity>
            </View>
          </View>


          {/* Progress */}
          <View style={styles.progressSection}>
            <Text style={styles.progressLabel}>Your Progress</Text>
            <View style={styles.progressBarContainer}>
              <View style={styles.progressBar}>
                <View style={[styles.progressBarFill, { width: `${course.progress}%` }]} />
              </View>
              <Text style={styles.progressText}>{course.progress}% complete</Text>
            </View>
          </View>
        </View>

        {/* Tabs */}
        <View style={styles.tabsContainer}>
          {(['overview', 'syllabus'] as TabType[]).map((tab) => (
            <TouchableOpacity
              key={tab}
              style={[styles.tab, activeTab === tab && styles.tabActive]}
              onPress={() => setActiveTab(tab)}
              activeOpacity={0.7}
            >
              <Text style={[styles.tabText, activeTab === tab && styles.tabTextActive]}>
                {tab.charAt(0).toUpperCase() + tab.slice(1)}
              </Text>
              {activeTab === tab && <View style={styles.tabIndicator} />}
            </TouchableOpacity>
          ))}
        </View>

        {/* Tab Content */}
        {activeTab === 'overview' && renderOverview()}
        {activeTab === 'syllabus' && renderSyllabus()}
      </ScrollView>

      {/* Bottom Action Bar */}
      <View style={[styles.bottomBar, { paddingBottom: insets.bottom }]}>
        <TouchableOpacity
          style={styles.continueButton}
          onPress={handleStartLearning}
          activeOpacity={0.8}
        >
          <Ionicons name="play-circle" size={24} color={Colors.background.secondary} />
          <Text style={styles.continueButtonText}>Start Learning</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.downloadButton}
          onPress={handleDownload}
          activeOpacity={0.8}
        >
          <Ionicons name="download-outline" size={20} color={Colors.primary} />
          <Text style={styles.downloadButtonText}>Download</Text>
        </TouchableOpacity>
      </View>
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
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    flex: 1,
    textAlign: 'center',
    ...Typography.display,
    fontSize: Typography.display.fontSize.subtitle,
    color: Colors.text.primary,
    marginHorizontal: 40,
  },
  shareButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollView: {
    flex: 1,
  },
  heroSection: {
    width: SCREEN_WIDTH,
    height: 220,
    position: 'relative',
  },
  heroImage: {
    width: '100%',
    height: '100%',
  },
  heroOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  playButton: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: Colors.background.secondary,
    alignItems: 'center',
    justifyContent: 'center',
    ...Shadows.large,
  },
  titleSection: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.lg,
    backgroundColor: Colors.background.secondary,
    marginBottom: Spacing.xs,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: Spacing.md,
  },
  courseTitle: {
    flex: 1,
    ...Typography.display,
    fontSize: Typography.display.fontSize.hero,
    color: Colors.text.primary,
    marginRight: Spacing.sm,
    lineHeight: Typography.display.fontSize.hero * 1.1,
  },
  titleActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  upgradeButton: {
    height: 36,
    borderRadius: 18,
    backgroundColor: '#FEF3E7',
    borderColor: '#FED7AA',
    borderWidth: 2,
    paddingHorizontal: Spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: 'rgba(245, 158, 11, 0.2)',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 1,
    shadowRadius: 4,
    elevation: 3,
  },
  upgradeButtonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  upgradeButtonText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 10,
    color: '#D97706',
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  bookmarkButton: {
    padding: Spacing.xs,
  },
  ratingSection: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  ratingStars: {
    flexDirection: 'row',
    marginRight: Spacing.sm,
  },
  ratingText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    fontWeight: '600',
    color: Colors.text.primary,
    marginRight: Spacing.sm,
  },
  ratingDividerSmall: {
    fontSize: Typography.body.fontSize.regular,
    color: Colors.text.tertiary,
    marginRight: Spacing.sm,
  },
  enrolledText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    color: Colors.text.secondary,
  },
  progressSection: {
    marginTop: Spacing.md,
  },
  progressLabel: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    fontWeight: '600',
    color: Colors.text.secondary,
    marginBottom: Spacing.xs,
  },
  progressBarContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  progressBar: {
    flex: 1,
    height: 8,
    backgroundColor: Colors.ui.divider,
    borderRadius: BorderRadius.pill,
    overflow: 'hidden',
    marginRight: Spacing.sm,
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: Colors.secondary,
  },
  progressText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    fontWeight: '600',
    color: Colors.secondary,
  },
  tabsContainer: {
    flexDirection: 'row',
    backgroundColor: Colors.background.secondary,
    borderBottomWidth: 1,
    borderBottomColor: Colors.ui.border,
  },
  tab: {
    flex: 1,
    paddingVertical: Spacing.md,
    alignItems: 'center',
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabActive: {
    borderBottomColor: Colors.primary,
  },
  tabText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    fontWeight: '500',
    color: Colors.text.secondary,
  },
  tabTextActive: {
    color: Colors.primary,
    fontWeight: '600',
  },
  tabIndicator: {
    marginTop: 4,
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.primary,
  },
  tabContent: {
    padding: Spacing.lg,
  },
  sectionHeading: {
    ...Typography.display,
    fontSize: Typography.display.fontSize.title,
    color: Colors.text.primary,
    marginBottom: Spacing.md,
  },
  subheading: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    color: Colors.text.secondary,
    marginBottom: Spacing.lg,
  },
  description: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    color: Colors.text.primary,
    lineHeight: Typography.body.fontSize.regular * 1.6,
    marginBottom: Spacing.lg,
  },
  instructorCard: {
    flexDirection: 'row',
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    marginBottom: Spacing.lg,
    ...Shadows.small,
  },
  instructorPhoto: {
    width: 64,
    height: 64,
    borderRadius: 32,
    marginRight: Spacing.md,
  },
  instructorInfo: {
    flex: 1,
  },
  instructorName: {
    ...Typography.display,
    fontSize: Typography.display.fontSize.subtitle,
    color: Colors.text.primary,
    marginBottom: Spacing.xs,
  },
  instructorTitle: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    color: Colors.primary,
    fontWeight: '500',
    marginBottom: Spacing.xs,
  },
  instructorBio: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    color: Colors.text.secondary,
    lineHeight: Typography.body.fontSize.small * 1.4,
  },
  infoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.md,
    marginBottom: Spacing.lg,
  },
  infoCard: {
    flex: 1,
    minWidth: '45%',
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
    ...Shadows.small,
  },
  infoLabel: {
    ...Typography.display,
    fontSize: Typography.display.fontSize.title,
    color: Colors.text.primary,
    marginTop: Spacing.sm,
  },
  infoSublabel: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    color: Colors.text.secondary,
    marginTop: Spacing.xs,
  },
  syllabusHeader: {
    marginBottom: Spacing.md,
  },
  moduleCard: {
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.lg,
    marginBottom: Spacing.md,
    overflow: 'hidden',
    ...Shadows.small,
  },
  moduleHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.md,
  },
  moduleLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  moduleIconContainer: {
    marginRight: Spacing.sm,
  },
  moduleInfo: {
    flex: 1,
  },
  moduleTitle: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    fontWeight: '600',
    color: Colors.text.primary,
    marginBottom: Spacing.xs,
  },
  moduleSubtext: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    color: Colors.text.secondary,
  },
  moduleProgress: {
    marginRight: Spacing.xs,
  },
  lessonsList: {
    paddingHorizontal: Spacing.sm,
    paddingBottom: Spacing.sm,
  },
  lessonItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.sm,
    borderRadius: BorderRadius.md,
    marginBottom: Spacing.sm,
    backgroundColor: Colors.background.primary,
  },
  lessonItemCurrent: {
    backgroundColor: Colors.primaryLight,
    borderWidth: 2,
    borderColor: Colors.primary,
  },
  lessonLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  lessonStatus: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: Colors.ui.border,
    marginRight: Spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lessonStatusCompleted: {
    backgroundColor: Colors.secondary,
  },
  lessonStatusCurrent: {
    backgroundColor: Colors.primary,
  },
  lessonInfo: {
    flex: 1,
  },
  lessonTitle: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    fontWeight: '500',
    color: Colors.text.primary,
    marginBottom: Spacing.xs,
  },
  lessonDuration: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    color: Colors.text.secondary,
  },
  quizIndicator: {
    backgroundColor: Colors.secondary,
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottomBar: {
    flexDirection: 'row',
    gap: Spacing.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
    backgroundColor: Colors.background.secondary,
    borderTopWidth: 1,
    borderTopColor: Colors.ui.border,
  },
  continueButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.primary,
    borderRadius: BorderRadius.md,
    paddingVertical: Spacing.md,
    ...Shadows.medium,
  },
  continueButtonText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.large,
    fontWeight: '700',
    color: Colors.background.secondary,
    marginLeft: Spacing.sm,
  },
  downloadButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.primaryLight,
    borderRadius: BorderRadius.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  downloadButtonText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    fontWeight: '600',
    color: Colors.primary,
    marginLeft: Spacing.xs,
  },
  progressRingContainer: {
    position: 'relative',
  },
  progressRingBg: {
    backgroundColor: Colors.ui.divider,
    position: 'absolute',
  },
  progressRingFill: {
    position: 'absolute',
    overflow: 'hidden',
  },
  progressRingProgress: {
    borderRadius: 9999,
    backgroundColor: 'transparent',
    borderWidth: 4,
    borderColor: Colors.secondary,
  },
  progressRingInner: {
    position: 'absolute',
    backgroundColor: Colors.background.secondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressRingText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    fontWeight: '700',
    color: Colors.text.primary,
  },
});