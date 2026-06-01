import React, { useState, useEffect, useMemo } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, Linking, Platform, Modal } from 'react-native';
import { BlurView } from 'expo-blur';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { WebView } from 'react-native-webview';
import { Ionicons } from '@expo/vector-icons';
import Animated, { FadeIn, SlideInDown, SlideOutDown } from 'react-native-reanimated';
import { Colors, Typography, Spacing, BorderRadius, Shadows } from '@/styles/theme';
import { quizApi } from '@/lib/api/client';
import { useAuth } from '@/context/AuthContext';
import MarkdownMathRenderer from '@/components/MarkdownMathRenderer';
import { MarkdownMathErrorBoundary } from '@/components/MarkdownMathErrorBoundary';

export default function CourseLessonScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { isPro } = useAuth();

  const [lesson, setLesson] = useState<any | null>(null);
  const [course, setCourse] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [videoError, setVideoError] = useState<string | null>(null);
  const [courseModules, setCourseModules] = useState<any[]>([]);
  const [currentModuleIndex, setCurrentModuleIndex] = useState<number>(-1);
  const [currentLessonIndex, setCurrentLessonIndex] = useState<number>(-1);
  const [nextLesson, setNextLesson] = useState<any | null>(null);
  const [previousLesson, setPreviousLesson] = useState<any | null>(null);
  const [generatingQuiz, setGeneratingQuiz] = useState<boolean>(false);
  const [showBottomSheet, setShowBottomSheet] = useState<boolean>(false);
  const [expandedTopics, setExpandedTopics] = useState<Set<string>>(new Set());
  const [showPremiumModal, setShowPremiumModal] = useState(false);

  useEffect(() => {
    const loadData = async () => {
      try {
        setLoading(true);
        const storedLessonData = await AsyncStorage.getItem('currentLessonData');
        if (storedLessonData) {
          const lessonData = JSON.parse(storedLessonData);
          setLesson(lessonData);
          console.log('Loaded lesson from AsyncStorage:', lessonData.title);
          console.log('YouTube Video ID:', lessonData.youtubeVideoId);
          console.log('Video URL:', lessonData.videoUrl);

          // Load course data if courseId exists
          if (lessonData.courseId) {
            const courseResponse = await quizApi.getCourse(lessonData.courseId);
            if (courseResponse.success && courseResponse.course) {
              setCourse(courseResponse.course);

              // Parse course content to get modules
              try {
                const content = JSON.parse(courseResponse.course.content);
                if (content.sections && Array.isArray(content.sections)) {
                  const modules = content.sections.map((section: any, index: number) => ({
                    id: `module-${index}`,
                    title: section.title || `Module ${index + 1}`,
                    lessons: (section.subtopics || []).map((sub: any, subIndex: number) => ({
                      id: `lesson-${index}-${subIndex}`,
                      title: sub.title || `Lesson ${subIndex + 1}`,
                      description: sub.theory || '',
                      videoUrl: sub.youtube ? `https://www.youtube.com/embed/${sub.youtube}` : '',
                      youtubeVideoId: sub.youtube || '',
                      duration: '',
                      content: sub.theory || '',
                      keyTakeaways: [],
                      relatedResources: [],
                      completed: sub.done || false,
                    }))
                  }));

                  setCourseModules(modules);

                  // Find current lesson position and next/previous lessons
                  let foundCurrent = false;
                  let nextLessonData = null;
                  let previousLessonData = null;

                  for (let moduleIndex = 0; moduleIndex < modules.length; moduleIndex++) {
                    for (let lessonIndex = 0; lessonIndex < modules[moduleIndex].lessons.length; lessonIndex++) {
                      const currentLesson = modules[moduleIndex].lessons[lessonIndex];

                      if (currentLesson.id === lessonData.id) {
                        setCurrentModuleIndex(moduleIndex);
                        setCurrentLessonIndex(lessonIndex);
                        foundCurrent = true;

                        // Find previous lesson
                        if (lessonIndex > 0) {
                          previousLessonData = modules[moduleIndex].lessons[lessonIndex - 1];
                        } else if (moduleIndex > 0 && modules[moduleIndex - 1].lessons.length > 0) {
                          previousLessonData = modules[moduleIndex - 1].lessons[modules[moduleIndex - 1].lessons.length - 1];
                        }

                        // Find next lesson
                        if (lessonIndex + 1 < modules[moduleIndex].lessons.length) {
                          nextLessonData = modules[moduleIndex].lessons[lessonIndex + 1];
                        } else if (moduleIndex + 1 < modules.length) {
                          nextLessonData = modules[moduleIndex + 1].lessons[0];
                        }

                        setNextLesson(nextLessonData);
                        setPreviousLesson(previousLessonData);
                        break;
                      }
                    }
                    if (foundCurrent) break;
                  }
                }
              } catch (err) {
                console.error('Error parsing course content:', err);
              }
            }
          }
        } else {
          console.error('No lesson data found in AsyncStorage');
        }
      } catch (error) {
        console.error('Error loading lesson data:', error);
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, []);

  // Auto-expand the topic containing the current lesson when bottom sheet opens
  useEffect(() => {
    if (showBottomSheet && lesson?.id && courseModules.length > 0) {
      const currentTopic = courseModules.find((topic) =>
        topic.lessons.some((l: any) => l.id === lesson.id)
      );
      if (currentTopic) {
        setExpandedTopics(new Set([currentTopic.id]));
      }
    }
  }, [showBottomSheet, lesson?.id, courseModules]);

  const handleNextLesson = async () => {
    if (nextLesson && lesson?.courseId) {
      const nextLessonData = { ...nextLesson, courseId: lesson.courseId };
      await AsyncStorage.setItem('currentLessonData', JSON.stringify(nextLessonData));
      router.replace('/course/lesson');
    }
  };

  const handlePreviousLesson = async () => {
    if (previousLesson && lesson?.courseId) {
      const previousLessonData = { ...previousLesson, courseId: lesson.courseId };
      await AsyncStorage.setItem('currentLessonData', JSON.stringify(previousLessonData));
      router.replace('/course/lesson');
    }
  };

  const handleTakeQuiz = async () => {
    if (lesson?.title) {
      try {
        setGeneratingQuiz(true);
        console.log('Generating quiz for:', lesson.title);

        // Generate quiz based on current subtopic
        const quizResponse = await quizApi.generateQuiz({
          topic: lesson.title,
          difficulty: 'medium',
          numberOfQuestions: 5,
          educationLevel: 'undergraduate',
          language: 'english',
          subtopics: []
        });

        console.log('Quiz response:', quizResponse);

        // Validate response data
        if (!quizResponse || typeof quizResponse !== 'object') {
          throw new Error('Invalid response from server');
        }

        // Check for error response
        if (quizResponse.error) {
          throw new Error(quizResponse.details || quizResponse.error);
        }

        // The backend returns parsed JSON directly
        const generatedQuestions = quizResponse.questions || [];

        if (generatedQuestions.length === 0) {
          throw new Error('No questions were generated');
        }

        // Create a quiz object with the generated questions
        const soloQuizId = `quiz-${Date.now()}`;
        const quizData = {
          id: soloQuizId,
          title: lesson.title,
          topic: lesson.title,
          questions: generatedQuestions,
          createdAt: new Date().toISOString(),
          questionCount: generatedQuestions.length,
          timeLimit: null,
        };

        console.log('Quiz data created:', quizData);

        // Store the quiz data using the same format as quiz index page
        await AsyncStorage.setItem(`solo-quiz-${soloQuizId}`, JSON.stringify(quizData));
        console.log('Quiz data stored with key:', `solo-quiz-${soloQuizId}`);

        // Navigate to quiz page with the same format as quiz index page
        setTimeout(() => {
          router.push(`/quiz/${soloQuizId}?mode=solo&questionCount=${generatedQuestions.length}`);
        }, 100);
      } catch (error: any) {
        console.error('Error generating quiz:', error);
        alert('Failed to generate quiz: ' + (error.message || 'Please try again.'));
      } finally {
        setGeneratingQuiz(false);
      }
    }
  };

  const handleLessonSelect = async (selectedLesson: any) => {
    if (selectedLesson && lesson?.courseId) {
      const selectedLessonData = { ...selectedLesson, courseId: lesson.courseId };
      await AsyncStorage.setItem('currentLessonData', JSON.stringify(selectedLessonData));
      setShowBottomSheet(false);
      router.replace('/course/lesson');
    }
  };

  const toggleTopic = (topicId: string) => {
    const newExpandedTopics = new Set(expandedTopics);
    if (newExpandedTopics.has(topicId)) {
      newExpandedTopics.delete(topicId);
    } else {
      newExpandedTopics.add(topicId);
    }
    setExpandedTopics(newExpandedTopics);
  };

  // Determine video rendering behavior based on learning materials and pro status
  const shouldShowVideo = useMemo(() => {
    if (!lesson?.youtubeVideoId) return false;

    // Get learning materials type from course metadata
    const learningMaterials = course?.metadata?.learningMaterials;

    // If text-only, never show videos
    if (learningMaterials === 'text') return false;

    // If video+text, show only if pro user
    if (learningMaterials === 'video-text') {
      return isPro; // Only show videos for pro users
    }

    // Default: show video if it exists (backward compatibility)
    return true;
  }, [lesson?.youtubeVideoId, course?.metadata?.learningMaterials, isPro]);

  const handleUpgradeToPro = () => {
    setShowPremiumModal(false);
    router.push('/pricing');
  };


  if (loading) {
    return (
      <View style={[styles.screen, { paddingTop: insets.top, justifyContent: 'center', alignItems: 'center' }]}>
        <Text>Loading lesson...</Text>
      </View>
    );
  }

  if (!lesson) {
    return (
      <View style={[styles.screen, { paddingTop: insets.top, justifyContent: 'center', alignItems: 'center', padding: 20 }]}>
        <Text>No lesson data found</Text>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => {
            try {
              router.back();
            } catch (error) {
              console.error('Navigation error:', error);
              router.replace('/dashboard');
            }
          }}
        >
          <Text style={styles.backButtonText}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.headerBackButton}
          onPress={() => {
            try {
              router.back();
            } catch (error) {
              console.error('Navigation error:', error);
              if (lesson?.courseId) {
                router.replace(`/course/detail/${lesson.courseId}`);
              } else {
                router.replace('/dashboard');
              }
            }
          }}
        >
          <Text style={styles.headerBackText}>←</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle} numberOfLines={1}>
          {course?.title || 'Course'}
        </Text>
      </View>

      <ScrollView style={styles.scrollView} contentContainerStyle={{ paddingBottom: insets.bottom + 100 }} stickyHeaderIndices={shouldShowVideo ? [0] : []}>
        {/* YouTube Video Player - Only show if conditions met */}
        {lesson?.youtubeVideoId && course?.metadata?.learningMaterials === 'video-text' && (
          <View style={styles.stickyVideoContainer}>
            {!isPro ? (
              // Blurred video for free users with upgrade prompt
              <TouchableOpacity
                style={styles.blurredVideoContainer}
                activeOpacity={1}
                onPress={() => setShowPremiumModal(true)}
              >
                {/* Video thumbnail background - very dimmed */}
                <View style={styles.videoThumbnailPlaceholder}>
                  <Ionicons name="play-circle" size={80} color="rgba(255, 255, 255, 0.2)" />
                </View>

                {/* Strong blur overlay */}
                <View style={styles.blurOverlay}>
                  <View style={styles.upgradePrompt}>
                    <Ionicons name="diamond" size={48} color="#FF9600" />
                    <Text style={styles.upgradePromptTitle}>Premium Video</Text>
                    <Text style={styles.upgradePromptText}>Upgrade to Pro to unlock enhanced video learning</Text>
                    <View style={styles.upgradePromptButton}>
                      <Text style={styles.upgradePromptButtonText}>Upgrade Now</Text>
                    </View>
                  </View>
                </View>
              </TouchableOpacity>
            ) : videoError ? (
              // Video error state for pro users
              <View style={styles.videoErrorContainer}>
                <Text style={styles.videoErrorText}>Unable to play video in-app</Text>
                <TouchableOpacity
                  style={styles.fallbackButton}
                  onPress={() => {
                    const youtubeUrl = `https://www.youtube.com/watch?v=${lesson.youtubeVideoId}`;
                    Linking.openURL(youtubeUrl);
                  }}
                >
                  <Text style={styles.fallbackButtonText}>📺 Open in YouTube App</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.retryButton}
                  onPress={() => setVideoError(null)}
                >
                  <Text style={styles.retryButtonText}>Retry In-App Player</Text>
                </TouchableOpacity>
              </View>
            ) : (
              // Normal video playback for pro users
              <WebView
                style={styles.webView}
                source={{
                  uri: `https://www.youtube.com/embed/${lesson.youtubeVideoId}?rel=0&modestbranding=1&playsinline=1&autoplay=1&controls=1&showinfo=1&iv_load_policy=3&hl=en`,
                  headers: {
                    'Referer': 'com.learnrithm.learnrithmai'
                  }
                }}
                allowsFullscreenVideo={true}
                javaScriptEnabled={true}
                domStorageEnabled={true}
                mediaPlaybackRequiresUserAction={false}
                allowsInlineMediaPlayback={true}
                scalesPageToFit={true}
                bounces={false}
                onError={(syntheticEvent) => {
                  console.error('WebView error:', syntheticEvent.nativeEvent);
                  setVideoError('Unable to load video. The video may not be available for embedding.');
                }}
                onLoad={() => {
                  console.log('YouTube video loaded successfully');
                  setVideoError(null);
                }}
                onHttpError={(syntheticEvent) => {
                  console.error('HTTP error:', syntheticEvent.nativeEvent);
                  setVideoError('Video not available or embed restricted.');
                }}
                injectedJavaScript={`
                  window.addEventListener('error', function(e) {
                    console.error('YouTube embed error:', e);
                  });
                  window.addEventListener('onError', function(e) {
                    console.error('YouTube player error:', e);
                  });
                `}
              />
            )}
          </View>
        )}


        {/* Lesson Content */}
        <View style={styles.contentContainer}>
          <Text style={styles.lessonTitle}>{lesson.title}</Text>
          <Text style={styles.lessonDescription}>{lesson.description}</Text>

          <View style={styles.contentSection}>
            <MarkdownMathErrorBoundary>
              <MarkdownMathRenderer content={lesson.content || ''} />
            </MarkdownMathErrorBoundary>
          </View>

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

          {lesson.relatedResources && lesson.relatedResources.length > 0 && (
            <View style={styles.resourcesSection}>
              <Text style={styles.sectionTitle}>Related Resources</Text>
              {lesson.relatedResources.map((resource, index) => (
                <View key={index} style={styles.resourceItem}>
                  <Text style={styles.resourceTitle}>{resource.title}</Text>
                </View>
              ))}
            </View>
          )}
        </View>
      </ScrollView>

      {/* Sticky Navigation Bar */}
      <View style={[styles.stickyNavigationBar, { paddingBottom: insets.bottom }]}>
        <TouchableOpacity
          style={[styles.navButton, !previousLesson && styles.navButtonDisabled]}
          onPress={handlePreviousLesson}
          disabled={!previousLesson}
        >
          <Text style={[styles.navButtonText, !previousLesson && styles.navButtonTextDisabled]}>
            ← Previous
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.quizButton, generatingQuiz && styles.quizButtonDisabled]}
          onPress={handleTakeQuiz}
          disabled={generatingQuiz}
        >
          <Text style={styles.quizButtonText}>
            {generatingQuiz ? 'Generating...' : 'Take Quiz'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.navButton, !nextLesson && styles.navButtonDisabled]}
          onPress={handleNextLesson}
          disabled={!nextLesson}
        >
          <Text style={[styles.navButtonText, !nextLesson && styles.navButtonTextDisabled]}>
            Next →
          </Text>
        </TouchableOpacity>
      </View>

      {/* Bottom Sheet Modal */}
      <Modal
        visible={showBottomSheet}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setShowBottomSheet(false)}
      >
        <TouchableOpacity
          style={styles.bottomSheetOverlay}
          activeOpacity={1}
          onPress={() => setShowBottomSheet(false)}
        >
          <Animated.View
            entering={SlideInDown}
            exiting={SlideOutDown}
            style={[styles.bottomSheetContent, { paddingBottom: insets.bottom + Spacing.lg }]}
          >
            <View style={styles.bottomSheetHandle} />

            <View style={styles.bottomSheetHeader}>
              <Text style={styles.bottomSheetTitle}>Topics</Text>
              <TouchableOpacity onPress={() => setShowBottomSheet(false)}>
                <Ionicons name="close" size={24} color={Colors.text.secondary} />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.bottomSheetScroll} showsVerticalScrollIndicator={false}>
              {courseModules.map((topic, topicIndex) => {
                const isExpanded = expandedTopics.has(topic.id);
                const hasCurrentSubtopic = topic.lessons.some((l: any) => l.id === lesson?.id);

                return (
                  <View key={topic.id} style={styles.topicContainer}>
                    <TouchableOpacity
                      style={[
                        styles.topicHeader,
                        hasCurrentSubtopic && styles.currentTopicHeader
                      ]}
                      onPress={() => toggleTopic(topic.id)}
                    >
                      <View style={styles.topicHeaderLeft}>
                        <Ionicons
                          name={isExpanded ? "chevron-down" : "chevron-forward"}
                          size={20}
                          color={hasCurrentSubtopic ? Colors.primary : Colors.text.primary}
                          style={styles.topicChevron}
                        />
                        <Text style={[
                          styles.topicTitle,
                          hasCurrentSubtopic && styles.currentTopicTitle
                        ]}>
                          {topic.title}
                        </Text>
                      </View>
                      <View style={styles.topicHeaderRight}>
                        {hasCurrentSubtopic && (
                          <View style={styles.currentTopicBadge}>
                            <Text style={styles.currentTopicBadgeText}>In Progress</Text>
                          </View>
                        )}
                        <Text style={[
                          styles.topicProgress,
                          hasCurrentSubtopic && styles.currentTopicProgress
                        ]}>
                          {topic.lessons.filter((l: any) => l.completed).length}/{topic.lessons.length}
                        </Text>
                      </View>
                    </TouchableOpacity>

                    {isExpanded && (
                      <View style={styles.subtopicsContainer}>
                        {topic.lessons.map((subtopic: any, subtopicIndex: number) => {
                          const isCurrentSubtopic = subtopic.id === lesson?.id;
                          return (
                            <TouchableOpacity
                              key={subtopic.id}
                              style={[
                                styles.subtopicItem,
                                isCurrentSubtopic && styles.currentSubtopicItem
                              ]}
                              onPress={() => handleLessonSelect(subtopic)}
                            >
                              <View style={styles.subtopicIndicator}>
                                {subtopic.completed ? (
                                  <Ionicons name="checkmark-circle" size={20} color={Colors.secondary} />
                                ) : isCurrentSubtopic ? (
                                  <Ionicons name="ellipse" size={20} color={Colors.primary} />
                                ) : (
                                  <Ionicons name="ellipse-outline" size={20} color={Colors.text.tertiary} />
                                )}
                              </View>
                              <View style={styles.subtopicContent}>
                                <Text
                                  style={[
                                    styles.subtopicItemTitle,
                                    isCurrentSubtopic && styles.currentSubtopicTitle
                                  ]}
                                  numberOfLines={2}
                                >
                                  {subtopic.title}
                                </Text>
                                {isCurrentSubtopic && (
                                  <Text style={styles.currentSubtopicBadge}>Current</Text>
                                )}
                              </View>
                              {isCurrentSubtopic && (
                                <Ionicons name="chevron-forward" size={20} color={Colors.primary} />
                              )}
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                    )}
                  </View>
                );
              })}
            </ScrollView>
          </Animated.View>
        </TouchableOpacity>
      </Modal>

      {/* Premium Upgrade Modal */}
      <Modal
        visible={showPremiumModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowPremiumModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalIconContainer}>
              <Ionicons name="diamond" size={48} color="#FF9600" />
            </View>
            <Text style={styles.modalTitle}>Premium Video Content</Text>
            <Text style={styles.modalMessage}>
              Video lessons are available for Pro users. Upgrade to get enhanced learning with video content and personalized recommendations.
            </Text>
            <TouchableOpacity
              style={styles.upgradeModalButton}
              onPress={handleUpgradeToPro}
            >
              <Text style={styles.upgradeModalButtonText}>Upgrade to Pro</Text>
              <Ionicons name="arrow-forward" size={20} color={Colors.background.secondary} />
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.cancelModalButton}
              onPress={() => setShowPremiumModal(false)}
            >
              <Text style={styles.cancelModalButtonText}>Maybe Later</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.ui.border,
    backgroundColor: Colors.background.secondary,
  },
  headerBackButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.primaryLight,
    borderRadius: 20,
  },
  headerBackText: {
    fontSize: 20,
    color: Colors.primary,
    fontWeight: '600',
  },
  headerTitle: {
    flex: 1,
    textAlign: 'center',
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    fontWeight: '600',
    color: Colors.text.primary,
    marginHorizontal: 10,
  },
  scrollView: {
    flex: 1,
  },
  contentContainer: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.lg,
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
    fontSize: Typography.body.fontSize.large,
    color: Colors.text.secondary,
    marginBottom: Spacing.xl,
    lineHeight: Typography.body.fontSize.large * 1.5,
  },
  contentSection: {
    marginBottom: Spacing.xl,
  },
  sectionTitle: {
    ...Typography.display,
    fontSize: Typography.display.fontSize.subtitle,
    color: Colors.text.primary,
    marginBottom: Spacing.lg,
    marginTop: Spacing.xl,
    fontWeight: '700',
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
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    marginBottom: Spacing.sm,
    ...Shadows.small,
  },
  resourceTitle: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    fontWeight: '600',
    color: Colors.text.primary,
    lineHeight: Typography.body.fontSize.regular * 1.5,
  },
  backButton: {
    backgroundColor: Colors.primary,
    borderRadius: BorderRadius.md,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.xl,
    marginTop: Spacing.xl,
  },
  backButtonText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.large,
    fontWeight: '700',
    color: Colors.background.secondary,
  },
  videoContainer: {
    backgroundColor: Colors.background.dark,
    marginHorizontal: -Spacing.lg,
    marginBottom: Spacing.lg,
    borderRadius: BorderRadius.md,
    overflow: 'hidden',
  },
  stickyVideoContainer: {
    backgroundColor: '#000',
    marginHorizontal: 0,
    marginBottom: Spacing.lg,
    borderRadius: 0,
    overflow: 'hidden',
    zIndex: 10,
    width: '100%',
  },
  webView: {
    width: '100%',
    height: 240,
  },
  videoErrorContainer: {
    height: 240,
    backgroundColor: Colors.background.dark,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.md,
  },
  videoErrorText: {
    color: Colors.text.secondary,
    fontSize: 14,
    textAlign: 'center',
    marginBottom: Spacing.md,
  },
  fallbackButton: {
    backgroundColor: Colors.primary,
    borderRadius: BorderRadius.md,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.xl,
    marginBottom: Spacing.sm,
  },
  fallbackButtonText: {
    color: Colors.background.secondary,
    fontSize: 14,
    fontWeight: '600',
  },
  retryButton: {
    backgroundColor: Colors.ui.divider,
    borderRadius: BorderRadius.md,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
  },
  retryButtonText: {
    color: Colors.text.primary,
    fontSize: 14,
    fontWeight: '600',
  },
  nextButton: {
    backgroundColor: Colors.primary,
    borderRadius: BorderRadius.md,
    paddingVertical: Spacing.lg,
    paddingHorizontal: Spacing.xl,
    marginTop: Spacing.xl,
    alignItems: 'center',
    ...Shadows.md,
  },
  nextButtonText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.large,
    fontWeight: '700',
    color: Colors.background.secondary,
  },
  stickyNavigationBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: Colors.background.secondary,
    borderTopWidth: 1,
    borderTopColor: Colors.ui.border,
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.md,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    ...Shadows.lg,
  },
  navButton: {
    backgroundColor: Colors.primary,
    borderRadius: BorderRadius.md,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.lg,
    flex: 1,
    marginHorizontal: Spacing.xs,
    alignItems: 'center',
  },
  navButtonDisabled: {
    backgroundColor: Colors.ui.divider,
  },
  navButtonText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    fontWeight: '600',
    color: Colors.background.secondary,
  },
  navButtonTextDisabled: {
    color: Colors.text.tertiary,
  },
  quizButton: {
    backgroundColor: Colors.secondary,
    borderRadius: BorderRadius.md,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.lg,
    flex: 1.2,
    marginHorizontal: Spacing.xs,
    alignItems: 'center',
    ...Shadows.sm,
  },
  quizButtonDisabled: {
    opacity: 0.6,
  },
  quizButtonText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    fontWeight: '600',
    color: Colors.background.secondary,
  },
  bottomSheetOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  bottomSheetContent: {
    backgroundColor: Colors.background.secondary,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '70%',
    ...Shadows.lg,
  },
  bottomSheetHandle: {
    width: 40,
    height: 4,
    backgroundColor: Colors.ui.divider,
    borderRadius: 2,
    alignSelf: 'center',
    marginTop: Spacing.sm,
    marginBottom: Spacing.md,
  },
  bottomSheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.ui.border,
  },
  bottomSheetTitle: {
    ...Typography.display,
    fontSize: Typography.display.fontSize.subtitle,
    fontWeight: '700',
    color: Colors.text.primary,
  },
  bottomSheetScroll: {
    flex: 1,
    padding: Spacing.lg,
  },
  topicContainer: {
    marginBottom: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.ui.border,
    paddingBottom: Spacing.md,
  },
  topicHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
    borderRadius: BorderRadius.md,
  },
  currentTopicHeader: {
    backgroundColor: Colors.primaryLight + '15',
  },
  topicHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  topicChevron: {
    marginRight: Spacing.sm,
  },
  topicTitle: {
    ...Typography.display,
    fontSize: Typography.body.fontSize.large,
    fontWeight: '600',
    color: Colors.text.primary,
    flex: 1,
  },
  currentTopicTitle: {
    color: Colors.primary,
    fontWeight: '700',
  },
  topicHeaderRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  currentTopicBadge: {
    backgroundColor: Colors.primaryLight + '30',
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
    borderRadius: 6,
    marginRight: Spacing.sm,
  },
  currentTopicBadgeText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    fontWeight: '600',
    color: Colors.primary,
  },
  topicProgress: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    fontWeight: '600',
    color: Colors.text.secondary,
    backgroundColor: Colors.ui.divider,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
    borderRadius: 10,
  },
  currentTopicProgress: {
    color: Colors.primary,
    backgroundColor: Colors.primaryLight + '20',
  },
  subtopicsContainer: {
    marginLeft: Spacing.lg,
    marginTop: Spacing.sm,
  },
  subtopicItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.md,
    marginBottom: Spacing.sm,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.background.secondary,
  },
  currentSubtopicItem: {
    backgroundColor: Colors.primaryLight + '20',
    borderWidth: 1,
    borderColor: Colors.primary,
  },
  subtopicIndicator: {
    marginRight: Spacing.md,
  },
  subtopicContent: {
    flex: 1,
  },
  subtopicItemTitle: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    fontWeight: '500',
    color: Colors.text.primary,
    marginBottom: 2,
  },
  currentSubtopicTitle: {
    fontWeight: '700',
    color: Colors.primary,
  },
  currentSubtopicBadge: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    fontWeight: '600',
    color: Colors.primary,
  },
  // Blurred video styles for premium feature
  blurredVideoContainer: {
    position: 'relative',
    backgroundColor: '#000',
    marginHorizontal: 0,
    marginBottom: Spacing.lg,
    borderRadius: 0,
    overflow: 'hidden',
    zIndex: 10,
    width: '100%',
    height: 240,
  },
  videoThumbnailPlaceholder: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#1a1a1a',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 1,
  },
  blurOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.95)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10,
  },
  upgradePrompt: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.lg,
  },
  upgradePromptTitle: {
    ...Typography.display,
    fontSize: Typography.display.fontSize.title,
    fontWeight: '700',
    color: Colors.background.secondary,
    marginTop: Spacing.md,
    marginBottom: Spacing.sm,
    textAlign: 'center',
  },
  upgradePromptText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    color: Colors.background.secondary + 'CC',
    textAlign: 'center',
    marginBottom: Spacing.lg,
    lineHeight: Typography.body.fontSize.regular * 1.4,
  },
  upgradePromptButton: {
    backgroundColor: '#FF9600',
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.md,
    ...Shadows.medium,
  },
  upgradePromptButtonText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.large,
    fontWeight: '700',
    color: Colors.background.secondary,
  },
  // Modal styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.lg,
  },
  modalContent: {
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.lg,
    padding: Spacing.xl,
    width: '100%',
    maxWidth: 400,
    alignItems: 'center',
    ...Shadows.large,
  },
  modalIconContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#FF9600' + '20',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  modalTitle: {
    ...Typography.display,
    fontSize: Typography.display.fontSize.title,
    fontWeight: '700',
    color: Colors.text.primary,
    marginBottom: Spacing.sm,
    textAlign: 'center',
  },
  modalMessage: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    color: Colors.text.secondary,
    textAlign: 'center',
    marginBottom: Spacing.lg,
    lineHeight: Typography.body.fontSize.regular * 1.5,
  },
  upgradeModalButton: {
    backgroundColor: '#FF9600',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.xl,
    borderRadius: BorderRadius.md,
    marginBottom: Spacing.sm,
    width: '100%',
    gap: Spacing.sm,
  },
  upgradeModalButtonText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.large,
    fontWeight: '700',
    color: Colors.background.secondary,
  },
  cancelModalButton: {
    paddingVertical: Spacing.sm,
  },
  cancelModalButtonText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    color: Colors.text.secondary,
  },
});