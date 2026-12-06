/**
 * Course Detail Page - Editorial Learning Aesthetic
 *
 * Sophisticated magazine-inspired learning experience with
 * elegant typography, refined spacing, and purposeful design.
 */

import React, { useState, useEffect, useMemo } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView, Dimensions, Alert, Share, ActivityIndicator } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { quizApi, courseBookmarkApi } from '@/lib/api/client';
import * as Haptics from 'expo-haptics';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Colors, Typography, Spacing, BorderRadius, Shadows } from '@/styles/theme';
import { useAuth } from '@/context/AuthContext';
import { logCourseEvent, ANALYTICS_PARAMS } from '@/services/analytics';
import { CourseProgressIndicator, Topic } from '@/components/CourseProgressIndicator';
import { progressTracking, CourseProgress as CourseProgressType } from '@/services/progressTracking';
import { TheoryStorageService } from '@/services/theoryStorageService';
import FinalQuizTrigger from '@/components/FinalQuizTrigger';
import CourseCompletionModal from '@/components/CourseCompletionModal';
import CachedCourseThumbnail from '@/components/CachedCourseThumbnail';
import AppButton from '@/components/AppButton';
import Mascot from '@/components/mascot/Mascot';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

type TabType = 'overview' | 'syllabus';

export default function CourseDetailScreen() {
  const router = useRouter();
  const { isPro } = useAuth();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams();

  const [course, setCourse] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<TabType>('overview');
  const [expandedModules, setExpandedModules] = useState<Set<string>>(new Set());
  const [courseTopics, setCourseTopics] = useState<Topic[]>([]);
  const [topicsLoading, setTopicsLoading] = useState(false);
  const [quizResults, setQuizResults] = useState<any>([]);
  const [overallCourseProgress, setOverallCourseProgress] = useState<CourseProgressType | null>(null);

  // Final quiz handling
  const [showFinalQuizTrigger, setShowFinalQuizTrigger] = useState(false);
  const [showCompletionModal, setShowCompletionModal] = useState(false);

  // BUG-035: server-side bookmark state (follows the user across devices)
  const [bookmarked, setBookmarked] = useState(false);
  const [bookmarkBusy, setBookmarkBusy] = useState(false);

  useEffect(() => {
    const fetchCourse = async () => {
      try {
        setLoading(true);
        const response = await quizApi.getCourse(id as string);
        if (response.success && response.course) {
          setCourse(response.course);

          // Log course opened event
          logCourseEvent('COURSE_OPENED', {
            [ANALYTICS_PARAMS.COURSE_ID]: response.course.id,
            [ANALYTICS_PARAMS.SUBJECT]: response.course.mainTopic || response.course.title || 'Unknown',
          }).catch(console.error);

          // Fetch course topics after course is loaded
          await fetchCourseTopics(response.course.id);
          await fetchCourseQuizResults(response.course.id);

          // Check for final quiz availability
          await checkFinalQuizStatus(response.course.id);
        } else {
          console.error('Course fetch failed:', response);
          setError('Course not found');
        }
      } catch (err) {
        console.error('Error fetching course:', err);
        setError('Failed to load course');
      } finally {
        setLoading(false);
      }
    };

    fetchCourse();
  }, [id]);

  // BUG-035: load the server-side bookmark state for this course. Fails soft —
  // an error just leaves the button in its default (not-bookmarked) state.
  useEffect(() => {
    if (!id || typeof id !== 'string') return;
    let cancelled = false;
    courseBookmarkApi
      .status(id)
      .then((res) => {
        if (!cancelled && res.success) setBookmarked(!!res.bookmarked);
      })
      .catch((err) => console.warn('[Course] Failed to load bookmark status:', err));
    return () => {
      cancelled = true;
    };
  }, [id]);

  // BUG-035: optimistic bookmark toggle — flip the icon immediately, fire the
  // request, revert + alert if the server rejects it.
  const handleToggleBookmark = async () => {
    if (!course?.id || bookmarkBusy) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const next = !bookmarked;
    setBookmarked(next);
    setBookmarkBusy(true);
    try {
      const res = await courseBookmarkApi.toggle(course.id, next);
      if (!res.success) throw new Error(res.message || 'Bookmark request failed');
      setBookmarked(res.bookmarked);
    } catch (err) {
      setBookmarked(!next); // revert the optimistic flip
      console.error('[Course] Bookmark toggle failed:', err);
      Alert.alert(
        'Bookmark',
        next
          ? 'Could not save this course. Please try again.'
          : 'Could not remove this course from your saved list. Please try again.'
      );
    } finally {
      setBookmarkBusy(false);
    }
  };

  // Cleanup theories when course is exited
  useEffect(() => {
    return () => {
      if (course?.id) {
        TheoryStorageService.clearCourse(course.id).catch(error => {
          console.warn('[Course] Failed to cleanup theories:', error);
        });
      }
    };
  }, [course?.id]);

  const fetchCourseTopics = async (courseId: string) => {
    setTopicsLoading(true);
    try {
      // Use progress tracking service to get topics with progress
      const topics = await progressTracking.getCourseTopics(courseId);

      const formattedTopics = topics.map((topic, index) => ({
        id: topic.id,
        title: topic.title,
        order: topic.order,
        status: topic.status,
        hasQuiz: topic.hasQuiz,
        quizCompleted: topic.quizStatus === 'passed',
        quizScore: topic.quizScore,
        quizStatus: topic.quizStatus,
        quizRequired: topic.quizRequired,
        lessonCompleted: topic.lessonCompleted,
        isFinalTopic: index === topics.length - 1,
      }));

      setCourseTopics(formattedTopics);

      // Store theories locally for quiz generation
      await TheoryStorageService.storeTheories(courseId, topics)
        .catch(error => console.warn('[Course] Failed to store theories:', error));

      // Get overall progress
      const progress = await progressTracking.getOverallProgress(courseId);
      setOverallCourseProgress(progress);

      // Fetch quiz results for display
      await fetchCourseQuizResults(courseId);
    } catch (error) {
      console.error('Failed to load course topics:', error);
    } finally {
      setTopicsLoading(false);
    }
  };

  const fetchCourseQuizResults = async (courseId: string) => {
    try {
      const response = await quizApi.getCourseQuizResults(courseId);
      if (response.success && response.results) {
        setQuizResults(response.results);
      }
    } catch (error) {
      console.error('Failed to load quiz results:', error);
    }
  };

  // Check for final quiz availability and course completion
  const checkFinalQuizStatus = async (courseId: string) => {
    try {
      // Check if final quiz should be triggered
      const shouldTrigger = await progressTracking.shouldTriggerFinalQuiz(courseId);

      if (shouldTrigger) {
        setShowFinalQuizTrigger(true);
      }

      // Check if course is completed
      const isCourseCompleted = await progressTracking.isFinalQuizCompleted(courseId);
      const certificateEligible = await progressTracking.isCertificateEligible(courseId);

      if (certificateEligible) {
        // Show completion modal if appropriate
        setShowCompletionModal(true);
      }
    } catch (error) {
      console.error('Error checking final quiz status:', error);
    }
  };

  // Parse course content to extract modules/lessons
  const parsedModules = useMemo(() => {
    if (!course?.content) {
      return [];
    }

    try {
      const content = JSON.parse(course.content);

      // Normalize every content shape the apps save: { sections: [...] }
      // (mobile save shape), a bare [ { title, subtopics } ] array (web save
      // shape), or a { [mainTopic]: [ {...} ] } map (legacy web). Only
      // `sections` was recognized before, so web-created courses rendered no
      // Course Content — and the Start Learning button (disabled when
      // parsedModules is empty) was dead for them.
      let sections: any[] | null = null;
      if (content.sections && Array.isArray(content.sections)) {
        sections = content.sections;
      } else if (Array.isArray(content)) {
        sections = content;
      } else if (content && typeof content === 'object') {
        const firstArray = Object.values(content).find((v: any) => Array.isArray(v));
        if (firstArray) sections = firstArray as any[];
      }

      if (sections) {
        const modules = sections.map((section: any, index: number) => ({
          id: `module-${index}`,
          title: section.title || `Module ${index + 1}`,
          description: '',
          duration: '',
          completed: false,
          lessons: (section.subtopics || []).map((sub: any, subIndex: number) => ({
            id: `lesson-${index}-${subIndex}`,
            title: sub.title || `Lesson ${subIndex + 1}`,
            description: '',
            videoUrl: sub.youtube ? `https://www.youtube.com/embed/${sub.youtube}` : '',
            youtubeVideoId: sub.youtube || '',
            duration: '',
            content: sub.theory || '',
            keyTakeaways: [],
            relatedResources: [],
            completed: sub.done || false,
          }))
        }));

        return modules;
      }
    } catch (err) {
      console.error('Error parsing course content:', err);
    }

    return [];
  }, [course]);

  const handleStartLearning = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const modules = parsedModules.length > 0 ? parsedModules : course?.modules || [];
    let lessonToOpen = null;

    for (const module of modules) {
      const incompleteLesson = module.lessons.find((l: any) => !l.completed);
      if (incompleteLesson) {
        lessonToOpen = incompleteLesson;
        break;
      }
    }

    if (!lessonToOpen && modules.length > 0 && modules[0].lessons.length > 0) {
      lessonToOpen = modules[0].lessons[0];
    }


    if (lessonToOpen && course?.id) {
      // Store lesson data with courseId in AsyncStorage
      const lessonDataWithCourse = { ...lessonToOpen, courseId: course.id };
      AsyncStorage.setItem('currentLessonData', JSON.stringify(lessonDataWithCourse));
      const navigationPath = `/course/lesson`;
      router.push(navigationPath);
    } else {
      console.error('Cannot navigate to lesson:', { lessonToOpen, courseId: course?.id, hasCourse: !!course, hasModules: !!modules });
      Alert.alert('Error', 'Unable to start learning. Course data may be incomplete.');
    }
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

    // Find the lesson data to pass as parameter
    const modules = parsedModules.length > 0 ? parsedModules : course?.modules || [];
    let lessonData = null;

    for (const module of modules) {
      const lesson = module.lessons.find((l: any) => l.id === lessonId);
      if (lesson) {
        lessonData = lesson;
        break;
      }
    }

    if (lessonData && course?.id) {
      // Store lesson data with courseId in AsyncStorage
      const lessonDataWithCourse = { ...lessonData, courseId: course.id };
      AsyncStorage.setItem('currentLessonData', JSON.stringify(lessonDataWithCourse));
      router.push(`/course/lesson`);
    } else {
      console.error('Cannot navigate to lesson:', { lessonId, courseId: course?.id, lessonData });
      Alert.alert('Error', 'Unable to open lesson. Course data may be incomplete.');
    }
  };

  const handleDownload = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (course?.id) {
      router.push(`/course/download/${course.id}`);
    } else {
      console.error('Cannot navigate to download: course ID is missing');
      Alert.alert('Error', 'Unable to download course. Course data may be incomplete.');
    }
  };

  const handleShare = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    try {
      // The share must point at the PUBLIC web page (app.learnrithm.com/
      // course/share/{publicId}) — that's the URL recipients without the
      // app can open. The old hard-coded learnrithm.com/course/{id} link
      // 404s. Ensure the course is public + has a publicId first.
      let publicId = course.publicId ?? null;
      if (!publicId) {
        const shareResponse = await quizApi.toggleCourseShare(course.id, true);
        if (shareResponse.success && shareResponse.course?.publicId) {
          publicId = shareResponse.course.publicId;
        }
      }

      const shareUrl = publicId
        ? `https://app.learnrithm.com/course/share/${publicId}`
        : null;

      await Share.share({
        message: `Check out this course: ${course.title}\n\n${course.description || ''}${shareUrl ? `\n\n${shareUrl}` : ''}`,
        ...(shareUrl ? { url: shareUrl } : {}),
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

  const renderSyllabus = () => {
    const modules = parsedModules.length > 0 ? parsedModules : course?.modules || [];
    return (
      <View style={styles.tabContent}>
        <View style={styles.syllabusHeader}>
          <Text style={styles.sectionHeading}>Course Content</Text>
          <Text style={styles.subheading}>
            {modules.length} modules • {modules.reduce((acc: number, m: any) => acc + m.lessons.length, 0)} lessons
          </Text>
        </View>

        {/* Quiz Progress Overview */}
        {courseTopics.length > 0 && (
          <View style={styles.quizProgressOverview}>
            <Text style={styles.quizProgressTitle}>Quiz Progress</Text>
            <CourseProgressIndicator
              courseId={course?.id}
              topics={courseTopics}
              horizontal={true}
              compact={true}
              showLabels={true}
            />
          </View>
        )}

        {modules.map((module: any, moduleIndex: number) => {
          const isExpanded = expandedModules.has(module.id);
          const completedLessons = module.lessons.filter((l: any) => l.completed).length;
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
                  {module.lessons.map((lesson: any, lessonIndex: number) => {
                    const isCurrent = !lesson.completed && moduleIndex === 0 && lessonIndex === 0;

                    // Find matching topic for quiz status
                    const matchingTopic = courseTopics.find(t =>
                      t.title.toLowerCase().includes(lesson.title.toLowerCase()) ||
                      lesson.title.toLowerCase().includes(t.title.toLowerCase())
                    );
                    const hasQuiz = matchingTopic?.hasQuiz || lesson.quiz;
                    const quizCompleted = matchingTopic?.quizCompleted;
                    const quizScore = matchingTopic?.quizScore;
                    const quizStatus = matchingTopic?.quizStatus;
                    const quizRequired = matchingTopic?.quizRequired;
                    const isFinalTopic = matchingTopic?.isFinalTopic;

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

                        {/* Enhanced Quiz Indicator with Status */}
                        {hasQuiz && (
                          <View style={styles.lessonQuizSection}>
                            {quizCompleted ? (
                              <View style={styles.quizCompletedIndicator}>
                                <Ionicons name="checkmark-circle" size={18} color={Colors.secondary} />
                                <Text style={styles.quizScoreText}>{quizScore || 0}%</Text>
                              </View>
                            ) : quizStatus === 'failed' ? (
                              <View style={styles.quizFailedIndicator}>
                                <Ionicons name="close-circle" size={18} color={Colors.error} />
                                <Text style={styles.quizRetryText}>Retry</Text>
                              </View>
                            ) : quizRequired ? (
                              <View style={styles.quizPendingIndicator}>
                                <Ionicons name="radio-button-off" size={18} color={Colors.warning} />
                                <Text style={styles.quizPendingText}>Required</Text>
                              </View>
                            ) : (
                              <View style={styles.quizOptionalIndicator}>
                                <Ionicons name="radio-button-off" size={18} color={Colors.text.tertiary} />
                                <Text style={styles.quizOptionalText}>Optional</Text>
                              </View>
                            )}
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
  };

  if (loading) {
    return (
      <View style={[styles.screen, { paddingTop: insets.top, justifyContent: 'center', alignItems: 'center' }]}>
        <Mascot mood="think" size={120} />
        <Text style={styles.loadingText}>Loading course...</Text>
      </View>
    );
  }

  if (error || !course) {
    return (
      <View style={[styles.screen, { paddingTop: insets.top, justifyContent: 'center', alignItems: 'center', padding: 20 }]}>
        <Ionicons name="alert-circle" size={48} color={Colors.error} />
        <Text style={styles.errorTitle}>{error || 'Course not found'}</Text>
        <AppButton
          title="Back to Courses"
          onPress={() => router.replace('/courses')}
          style={styles.errorButton}
        />
      </View>
    );
  }

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => {
            try {
              router.back();
            } catch (error) {
              console.error('Navigation error:', error);
              router.replace('/courses'); // Fallback to courses page
            }
          }}
          activeOpacity={0.7}
        >
          <Ionicons name="chevron-back" size={24} color={Colors.primary} />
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
          {course.thumbnail ? (
            <>
              <CachedCourseThumbnail
                uri={course.thumbnail}
                width={SCREEN_WIDTH}
                height={220}
                borderRadius={0}
                lazyLoad={true}
                quality={85}
                accessibilityLabel={`Course thumbnail for ${course.title}`}
              />
              <View style={styles.heroOverlay}>
                <View style={styles.playButton}>
                  <Ionicons name="play" size={32} color="#FFFFFF" />
                </View>
              </View>
            </>
          ) : (
            // No cover image: the mascot on brand blue instead of a grey box.
            <View style={styles.heroPlain}>
              <Mascot mood="wave" size={150} />
            </View>
          )}
        </TouchableOpacity>

        {/* Course Title Section */}
        <View style={styles.titleSection}>
          <View style={styles.titleRow}>
            <Text style={styles.courseTitle}>{course.title}</Text>
            <View style={styles.titleActions}>
              {isPro ? (
                // Pro user: show their status, never nag them to upgrade
                // (BUG-022 parity with the dashboard header).
                <View style={styles.proBadge} testID="course-detail-pro-badge">
                  <View style={styles.upgradeButtonContent}>
                    <Ionicons name="diamond" size={12} color={Colors.primary} />
                    <Text style={styles.proBadgeText}>Pro</Text>
                  </View>
                </View>
              ) : (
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
              )}
              <TouchableOpacity
                style={styles.bookmarkButton}
                activeOpacity={0.7}
                onPress={handleToggleBookmark}
                disabled={bookmarkBusy}
                testID="course-detail-bookmark-button"
                accessibilityRole="button"
                accessibilityLabel={bookmarked ? 'Remove bookmark' : 'Bookmark this course'}
              >
                <Ionicons
                  name={bookmarked ? 'bookmark' : 'bookmark-outline'}
                  size={24}
                  color={Colors.primary}
                />
              </TouchableOpacity>
            </View>
          </View>

          {/* Course Progress Indicator */}
          {courseTopics.length > 0 && !topicsLoading && (
            <View style={styles.topicProgressSection}>
              <Text style={styles.topicProgressLabel}>Learning Path</Text>
              <CourseProgressIndicator
                courseId={course?.id}
                topics={courseTopics}
                horizontal={true}
                compact={false}
                showLabels={true}
              />
            </View>
          )}

          {/* Progress */}
          <View style={styles.progressSection}>
            <Text style={styles.progressLabel}>Your Progress</Text>
            <View style={styles.progressBarContainer}>
              <View style={styles.progressBar}>
                <View style={[styles.progressBarFill, { width: `${overallCourseProgress?.overallProgress || course.progress || 0}%` }]} />
              </View>
              <Text style={styles.progressText}>
                {overallCourseProgress?.overallProgress || course.progress || 0}% complete
              </Text>
            </View>

            {/* Detailed Progress Stats */}
            {overallCourseProgress && (
              <View style={styles.progressStats}>
                <View style={styles.progressStat}>
                  <Text style={styles.progressStatNumber}>{overallCourseProgress.totalTopics}</Text>
                  <Text style={styles.progressStatLabel}>Topics</Text>
                </View>
                <View style={styles.progressStatDivider} />
                <View style={styles.progressStat}>
                  <Text style={styles.progressStatNumber}>
                    {/* /user/course/:id/quiz-results returns results as an
                        object keyed by quizType ({ topic: [...], general: [...] }),
                        not an array — sum the groups for the true count. */}
                    {Object.values(quizResults || {}).reduce(
                      (n: number, list: any) => n + (Array.isArray(list) ? list.length : 0),
                      0
                    )}
                  </Text>
                  <Text style={styles.progressStatLabel}>Quizzes</Text>
                </View>
              </View>
            )}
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
        <AppButton
          title="Start Learning"
          testID="course-detail-start"
          onPress={handleStartLearning}
          disabled={loading || !course?.id || parsedModules.length === 0}
          fill
        />
        {/* HIDDEN: the Download button led to a screen that only SIMULATES
            downloads (hardcoded sizes, setTimeout progress — nothing is
            fetched or stored). Hidden from the UI until real offline support
            ships; the handler and /course/download/[courseId] screen are
            kept intact for that future work.
        <TouchableOpacity
          style={styles.downloadButton}
          onPress={handleDownload}
          activeOpacity={0.8}
          disabled={loading}
        >
          <Ionicons name="download-outline" size={20} color={Colors.primary} />
          <Text style={styles.downloadButtonText}>Download</Text>
        </TouchableOpacity>
        */}
      </View>

      {/* Final Quiz Trigger Modal */}
      <FinalQuizTrigger
        courseId={course?.id || ''}
        visible={showFinalQuizTrigger}
        autoTrigger={true}
      />

      {/* Course Completion Modal */}
      {course?.id && (
        <CourseCompletionModal
          visible={showCompletionModal}
          courseId={course.id}
          onClose={() => setShowCompletionModal(false)}
        />
      )}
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
  closeButton: {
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
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  playButton: {
    width: 72,
    height: 68,
    borderRadius: 36,
    backgroundColor: Colors.primary,
    borderBottomWidth: 6,
    borderBottomColor: Colors.primaryDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroPlain: {
    flex: 1,
    backgroundColor: Colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'flex-end',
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
    fontFamily: 'Syne_400Regular',
    fontSize: 10,
    color: '#D97706',
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  proBadge: {
    height: 36,
    borderRadius: 18,
    backgroundColor: '#EDF6FC',
    borderWidth: 2,
    borderColor: Colors.ui.border,
    paddingHorizontal: Spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  proBadgeText: {
    fontFamily: 'Syne_400Regular',
    fontSize: 10,
    color: Colors.primary,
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
  progressStats: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  progressStat: {
    flex: 1,
    alignItems: 'center',
  },
  progressStatNumber: {
    ...Typography.display,
    fontSize: Typography.display.fontSize.title,
    fontWeight: '700',
    color: Colors.primary,
  },
  progressStatLabel: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    color: Colors.text.secondary,
    marginTop: Spacing.xs,
  },
  progressStatDivider: {
    width: 1,
    height: 30,
    backgroundColor: Colors.ui.divider,
    marginHorizontal: Spacing.md,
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
  lessonQuizSection: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  quizCompletedIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.secondaryLight || '#FEF3E7',
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.md,
    gap: Spacing.xs,
  },
  quizPendingIndicator: {
    backgroundColor: Colors.ui.border,
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quizScoreText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    fontWeight: '700',
    color: Colors.secondary,
  },
  quizRetryText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    fontWeight: '600',
    color: Colors.error,
  },
  quizPendingText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small - 1,
    fontWeight: '600',
    color: Colors.warning,
  },
  quizOptionalText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small - 1,
    fontWeight: '500',
    color: Colors.text.tertiary,
  },
  quizFailedIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.errorLight || '#FEE2E2',
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.md,
    gap: Spacing.xs,
  },
  quizOptionalIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.ui.border,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.md,
    gap: Spacing.xs,
  },
  topicProgressSection: {
    marginTop: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  topicProgressLabel: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    fontWeight: '600',
    color: Colors.text.secondary,
    marginBottom: Spacing.sm,
  },
  quizProgressOverview: {
    marginBottom: Spacing.lg,
    paddingVertical: Spacing.sm,
  },
  quizProgressTitle: {
    ...Typography.display,
    fontSize: Typography.display.fontSize.subtitle,
    color: Colors.text.primary,
    marginBottom: Spacing.sm,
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
  loadingText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.large,
    color: Colors.text.primary,
    marginTop: Spacing.md,
  },
  errorTitle: {
    ...Typography.display,
    fontSize: Typography.display.fontSize.title,
    color: Colors.text.primary,
    marginTop: Spacing.md,
    textAlign: 'center',
  },
  errorButton: {
    paddingHorizontal: Spacing.xl,
    marginTop: Spacing.xl,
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