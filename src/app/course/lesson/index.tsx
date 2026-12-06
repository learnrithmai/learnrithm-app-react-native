import React, { useState, useEffect, useMemo, useRef } from 'react';
import Mascot from '@/components/mascot/Mascot';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, Linking, Modal, Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { WebView } from 'react-native-webview';
import { Ionicons } from '@expo/vector-icons';
import Animated, {
  FadeIn,
  SlideInDown,
  SlideOutDown,
  FadeInUp,
  Easing
} from 'react-native-reanimated';
import { Colors, Typography, Spacing, BorderRadius, Shadows } from '@/styles/theme';
import { quizApi } from '@/lib/api/client';
import { useAuth } from '@/context/AuthContext';
import { NextStepResponse } from '@/types/quizApi';
import { MarkdownMathRenderer } from '@/components/MarkdownMathRenderer';
import { MarkdownMathErrorBoundary } from '@/components/MarkdownMathErrorBoundary';
import { QuizModal } from '@/components/QuizModal';
import { progressTracking, TopicProgress } from '@/services/progressTracking';
import { TheoryStorageService } from '@/services/theoryStorageService';
import { useProgressTracking } from '@/hooks/useProgressTracking';
import FinalQuizTrigger from '@/components/FinalQuizTrigger';
import CourseCompletionModal from '@/components/CourseCompletionModal';
import AppButton from '@/components/AppButton';
import QuizStreakTracker from '@/components/quiz/QuizStreakTracker';
import RefreshAdBank from '@/components/RefreshAdBank';
import { type TpcMessage } from '@/components/ChatAdBanner';
import TutorCTACard from '@/components/TutorCTACard';
import { useStreakTracker } from '@/hooks/useStreakTracker';

const LESSON_AD_MESSAGES: TpcMessage[] = [{ role: 'user', content: 'Learnrithm study app' }];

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
  const [topics, setTopics] = useState<any[]>([]); // Store real topics from API
  const [generatingQuiz, setGeneratingQuiz] = useState<boolean>(false);
  const [showBottomSheet, setShowBottomSheet] = useState<boolean>(false);
  const [expandedTopics, setExpandedTopics] = useState<Set<string>>(new Set());
  const [showPremiumModal, setShowPremiumModal] = useState(false);
  const [nextStep, setNextStep] = useState<NextStepResponse | null>(null);
  const [showQuizModal, setShowQuizModal] = useState(false);
  /** Set when a checkpoint quiz finished and the next lesson is ready to open.
   *  Shows an explicit "Continue" button instead of a silent auto-jump. */
  const [pendingNextLesson, setPendingNextLesson] = useState<{ id: string; title: string; content: string; youtubeVideoId?: string; videoUrl?: string } | null>(null);
  const [loadingNextStep, setLoadingNextStep] = useState(false);
  const [completionStatus, setCompletionStatus] = useState<'idle' | 'completing' | 'completed' | 'error'>('idle');
  const [completionError, setCompletionError] = useState<string | null>(null);
  /** Synchronous rapid-tap lock: state (`loadingNextStep`) re-renders a frame
   *  late, so two fast taps could double-run the completion flow. */
  const nextStepInFlightRef = useRef(false);

  // Final quiz handling
  const [showFinalQuizTrigger, setShowFinalQuizTrigger] = useState(false);
  const [showCompletionModal, setShowCompletionModal] = useState(false);
  const [topicsError, setTopicsError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);

  // Progress tracking hook
  const {
    topics: topicProgress,
    courseProgress,
    refreshProgress,
  } = useProgressTracking({
    courseId: course?.id,
    autoLoad: true,
  });

  // Streak tracker hook for quiz streak tracking
  const {
    streakState,
    freezeInventory,
    processAnswer: processStreakAnswer,
    activateFreeze,
    resetStreak,
    getCurrentStreak,
  } = useStreakTracker(true);

  useEffect(() => {
    const initializeLessonProgress = async (courseId: string) => {
      try {
        // The hook will handle loading progress data
        if (lesson?.id) {
          // Mark lesson as started
          await progressTracking.updateTopicProgress({
            topicId: lesson.id,
            courseId: courseId,
            status: 'in_progress',
          });
        }
      } catch (error) {
        console.error('Error loading progress data:', error);
      }
    };

    const loadData = async () => {
      try {
        setLoading(true);
        const storedLessonData = await AsyncStorage.getItem('currentLessonData');
        if (storedLessonData) {
          const lessonData = JSON.parse(storedLessonData);
          setLesson(lessonData);

          // Load course data if courseId exists
          if (lessonData.courseId) {
            const courseResponse = await quizApi.getCourse(lessonData.courseId);
            if (courseResponse.success && courseResponse.course) {
              setCourse(courseResponse.course);

              // Load progress tracking data
              await initializeLessonProgress(lessonData.courseId);

              // Load topics from API with enhanced error handling
              try {
                console.log('[Lesson] Fetching topics for course:', lessonData.courseId);
                const topicsResponse = await quizApi.getCourseTopics(lessonData.courseId);

                console.log('[Lesson] Topics API response:', topicsResponse.success);
                console.log('[Lesson] Looking for lesson with ID:', lessonData.id);

                if (topicsResponse.success && Array.isArray(topicsResponse.topics)) {
                  console.log('[Lesson] Found', topicsResponse.topics.length, 'topics from', (topicsResponse as any).source || 'unknown source');
                  setTopics(topicsResponse.topics);
                  setTopicsError(null); // Clear any previous errors
                  setRetryCount(0); // Reset retry counter on success

                  // Group topics by module for display (works for both computed and database topics)
                  const modulesMap = new Map<number, any[]>();

                  topicsResponse.topics.forEach((topic: any) => {
                    if (!modulesMap.has(topic.moduleIndex)) {
                      modulesMap.set(topic.moduleIndex, []);
                    }
                    modulesMap.get(topic.moduleIndex)!.push(topic);
                  });

                  const modules = Array.from(modulesMap.entries()).map(([moduleIndex, moduleTopics]: [number, any[]]) => ({
                    id: `module-${moduleIndex}`,
                    title: `Module ${moduleIndex + 1}`,
                    lessons: moduleTopics.sort((a, b) => a.lessonIndex - b.lessonIndex).map((topic) => ({
                      id: topic.id, // Works for both virtual (computed) and real (database) topic IDs
                      title: topic.title,
                      description: '',
                      videoUrl: topic.youtubeVideoId ? `https://www.youtube.com/embed/${topic.youtubeVideoId}` : '',
                      youtubeVideoId: topic.youtubeVideoId || '',
                      duration: '',
                      content: topic.theory || '',
                      keyTakeaways: [],
                      relatedResources: [],
                      completed: topic.lessonCompleted || false,
                      moduleIndex: topic.moduleIndex,
                      lessonIndex: topic.lessonIndex,
                      isComputed: topic.isComputed || false // Flag for debugging
                    }))
                  }));

                  setCourseModules(modules);

                  // Find current lesson position and next/previous lessons using real topic ID
                  let foundCurrent = false;
                  let nextLessonData = null;
                  let previousLessonData = null;

                  for (let moduleIndex = 0; moduleIndex < modules.length; moduleIndex++) {
                    for (let lessonIndex = 0; lessonIndex < modules[moduleIndex].lessons.length; lessonIndex++) {
                      const currentLesson = modules[moduleIndex].lessons[lessonIndex];

                      if (currentLesson.id === lessonData.id) {
                        console.log('[Lesson] Found current lesson:', currentLesson.id);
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
                        console.log('[Lesson] Next lesson:', nextLessonData?.id, 'Previous:', previousLessonData?.id);
                        break;
                      }
                    }
                    if (foundCurrent) break;
                  }

                  if (!foundCurrent) {
                    console.error('[Lesson] Could not find lesson with ID:', lessonData.id);
                    console.log('[Lesson] Available lesson IDs:', modules.flatMap(m => m.lessons.map(l => l.id)));
                  }
                } else {
                  console.warn('[Lesson] No topics returned from API or success is false');
                  // Enhanced error handling with more specific messages
                  if ((topicsResponse as any).message) {
                    console.log('[Lesson] API message:', (topicsResponse as any).message);
                    setTopicsError((topicsResponse as any).message);
                  } else {
                    setTopicsError('Unable to load course topics. Please try again.');
                  }
                }
              } catch (err) {
                console.error('[Lesson] Error loading topics from API:', err);

                // Better error handling to distinguish between different types of failures
                if (err && typeof err === 'object' && 'response' in err) {
                  const axiosError = err as any;
                  const status = axiosError.response?.status;
                  const errorMessage = axiosError.response?.data?.message || axiosError.message;

                  console.error('[Lesson] API Error Details:', { status, errorMessage, courseId: lessonData.courseId });

                  if (status === 404) {
                    const message = errorMessage.toLowerCase();

                    // Enhanced handling for 404 responses
                    if (message.includes('no topics found') || message.includes('still being generated') || message.includes('may still be generating')) {
                      console.warn('[Lesson] Topics not found - course may still be generating');

                      // Set a default state for when no topics exist yet
                      setNextLesson(null);
                      setPreviousLesson(null);
                      setCourseModules([]);

                      // Only auto-retry if this seems like a temporary generation issue
                      if (retryCount < 2) {
                        console.log(`[Lesson] Retrying topics load in 5 seconds... (attempt ${retryCount + 1}/2)`);

                        // Show retry message with better UX
                        setTopicsError(`Course topics may still be generating... Retrying in 5 seconds (attempt ${retryCount + 1}/2)`);

                        setTimeout(() => {
                          setRetryCount(retryCount + 1);
                          setTopicsError(null); // Clear error before retry
                          // Reload the entire data to retry
                          loadData();
                        }, 5000);
                      } else {
                        console.error('[Lesson] Max retries reached for topics loading');
                        setTopicsError('Course topics are taking longer than expected to generate. You can continue reading the theory content, and navigation will become available once topics are ready.');
                      }
                    } else {
                      // 404 but for a different reason (course not found, etc.)
                      console.error('[Lesson] Course or access issue - different type of 404');
                      setTopicsError('Unable to access course topics. This might be a permissions issue.');
                    }
                  } else if (status === 403) {
                    console.error('[Lesson] Permission denied accessing course topics');
                    setTopicsError('You don\'t have permission to access this course.');
                  } else if (status === 401) {
                    console.error('[Lesson] Authentication failed for topics API');
                    setTopicsError('Session expired. Please log in again.');
                  } else {
                    // Other HTTP errors
                    console.error('[Lesson] Unexpected error status:', status);
                    setTopicsError('Failed to load course topics. Please try again.');
                  }
                } else if (err instanceof Error) {
                  // Network errors or other exceptions
                  console.error('[Lesson] Network or parsing error:', err.message);
                  setTopicsError('Network error loading topics. Please check your connection.');
                } else {
                  // Unknown error type
                  console.error('[Lesson] Unknown error type:', err);
                  setTopicsError('Failed to load course topics. Please try again.');
                }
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
  }, [lesson?.id]); // eslint-disable-line react-hooks/exhaustive-deps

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

  // Check if current lesson is the final topic and if final quiz is available
  useEffect(() => {
    const checkFinalTopicStatus = async () => {
      if (!lesson?.id || !course?.id) return;

      try {
        // Check if this is the final topic
        const isFinal = await progressTracking.isFinalTopic(course.id, lesson.id);

        // Check if final quiz should be triggered
        const shouldTrigger = await progressTracking.shouldTriggerFinalQuiz(course.id);

        // Show final quiz trigger if all topics are completed
        if (shouldTrigger) {
          setShowFinalQuizTrigger(true);
        }

        // Check if course is completed and show completion modal
        const isCourseCompleted = await progressTracking.isFinalQuizCompleted(course.id);
        if (isCourseCompleted && isFinal) {
          setShowCompletionModal(true);
        }
      } catch (error) {
        console.error('Error checking final topic status:', error);
      }
    };

    checkFinalTopicStatus();
  }, [lesson?.id, course?.id, courseProgress]);

  // Open the live AI tutor for this lesson. No Pro check — credits are the
  // only gate (enforced server-side); the tutor screen handles zero balance
  // with the buy-credits sheet.
  const handleOpenTutor = () => {
    router.push('/course/tutor');
  };

  const handleNextLesson = async () => {
    if (!lesson?.id) return;

    // Guard: this lesson's checkpoint quiz already passed → the "Completed"
    // button must NOT re-run the next-step flow (that would reopen the quiz).
    // Route to the course detail page (lesson selection) instead.
    // quizStatus is the authoritative signal; the lessonCompleted fallback
    // covers re-entry where the API marks the lesson done but quizStatus
    // hasn't hydrated yet (computed-topic courses don't return quizStatus).
    const currentProgress = topicProgress.find(t => t.id === lesson.id);
    const quizAlreadyPassed =
      currentProgress?.quizStatus === 'passed' ||
      (currentProgress?.lessonCompleted === true &&
        currentProgress?.quizRequired !== true);
    if (quizAlreadyPassed || currentProgress?.status === 'completed') {
      if (lesson.courseId) {
        router.push(`/course/detail/${lesson.courseId}`);
      } else {
        router.back();
      }
      return;
    }

    if (nextStepInFlightRef.current) return;
    nextStepInFlightRef.current = true;

    try {
      setLoadingNextStep(true);
      setCompletionStatus('completing');
      setCompletionError(null);

      // First, call the next-step API to determine what to do next.
      // courseId is REQUIRED — omitting it 400s and the fallback below skips
      // the checkpoint quiz entirely.
      const response = await quizApi.getNextStep(lesson.id, lesson.courseId);

      // Check if next lesson requires a quiz
      if (response && response.action === 'quiz') {
        // Mark current lesson as completed
        if (lesson.courseId) {
          await progressTracking.completeLesson(lesson.id, lesson.courseId);
          await quizApi.completeTopic(lesson.id, lesson.courseId);
        }

        setCompletionStatus('completed');

        // Store the next step data for quiz completion
        setNextStep(response);
        // Show the quiz modal
        setShowQuizModal(true);
        setCompletionStatus('idle');
        return;
      }

      // No quiz required - mark lesson as completed and navigate
      if (lesson.courseId) {
        await progressTracking.completeLesson(lesson.id, lesson.courseId);
        await quizApi.completeTopic(lesson.id, lesson.courseId);
      }

      setCompletionStatus('completed');

      // Check if this was the final topic
      const isFinal = await progressTracking.isFinalTopic(lesson.courseId, lesson.id);

      if (isFinal) {
        // This is the final topic - check if final quiz should be triggered
        const shouldTriggerFinalQuiz = await progressTracking.shouldTriggerFinalQuiz(lesson.courseId);

        if (shouldTriggerFinalQuiz) {
          // Show final quiz trigger
          setShowFinalQuizTrigger(true);
          return;
        }
      }

      // Navigate directly to next topic
      if (response && response.nextTopicId) {
        // Enrich the API's title+content payload with the video id from the
        // locally loaded topics list — without this, lessons entered via the
        // Next button lose their YouTube video (text-only rendering).
        const nextFromTopics = courseModules
          .flatMap(m => m.lessons)
          .find(l => l.id === response.nextTopicId);
        const nextLessonData = {
          id: response.nextTopicId,
          courseId: lesson.courseId,
          title: response.nextTopicTitle || 'Next Lesson',
          content: response.nextTopicContent || '',
          youtubeVideoId: nextFromTopics?.youtubeVideoId || '',
          videoUrl: nextFromTopics?.videoUrl || '',
        };
        await AsyncStorage.setItem('currentLessonData', JSON.stringify(nextLessonData));
        router.replace('/course/lesson');
      } else {
        // No more lessons - course complete. Exit to the course detail page
        // (lesson picker) instead of leaving a dead-end lesson screen where
        // Next silently does nothing (BUG-006: "stuck after finishing a
        // module"). refreshProgress also re-syncs the hook's topic state so
        // the completed-lesson guard above is accurate on re-entry.
        console.log('[Lesson] Course completed - no more lessons');
        await refreshProgress();
        if (lesson.courseId) {
          router.replace(`/course/detail/${lesson.courseId}`);
        }
      }
    } catch (error) {
      console.error('Error getting next step:', error);
      setCompletionStatus('error');
      setCompletionError(error instanceof Error ? error.message : 'Failed to complete lesson');

      // Fallback to original behavior on error
      if (nextLesson && lesson?.courseId) {
        const nextLessonData = { ...nextLesson, courseId: lesson.courseId };
        await AsyncStorage.setItem('currentLessonData', JSON.stringify(nextLessonData));
        router.replace('/course/lesson');
      }
    } finally {
      setLoadingNextStep(false);
      nextStepInFlightRef.current = false;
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
    if (lesson?.id) {
      try {
        setGeneratingQuiz(true);

        // Get stored theory content for quiz generation
        const storedTheory = await TheoryStorageService.getTheory(course?.id || '', lesson.id);
        const theoryContent = storedTheory || lesson?.content || lesson?.theory || '';

        console.log('[Quiz] Using theory content for quiz generation, length:', theoryContent.length);
        console.log('[Quiz] Source:', storedTheory ? 'Local storage' : 'Current lesson');

        // Generate quiz using v2 API endpoint for topic quiz with theory content
        const quizResponse = await quizApi.generateTopicQuiz(lesson.id, theoryContent);

        // Validate response data
        if (!quizResponse || typeof quizResponse !== 'object') {
          throw new Error('Invalid response from server');
        }

        // Check for error response
        if ((quizResponse as any).error) {
          throw new Error((quizResponse as any).details || (quizResponse as any).error);
        }

        // The v2 API returns the quiz data structure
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
          lessonId: lesson.id,
          courseId: lesson.courseId,
        };

        // Store the quiz data using the same format as quiz index page
        await AsyncStorage.setItem(`solo-quiz-${soloQuizId}`, JSON.stringify(quizData));

        // Navigate to quiz page with lesson context for callback
        setTimeout(() => {
          const params = new URLSearchParams();
          params.set('mode', 'solo');
          params.set('questionCount', generatedQuestions.length.toString());
          params.set('lessonId', lesson.id);
          params.set('courseId', lesson.courseId);
          params.set('returnTo', 'lesson');
          params.set('returnWithResults', 'true');

          // Add next topic info if available
          if (nextStep?.nextTopicId) {
            params.set('nextTopicId', nextStep.nextTopicId);
          }

          router.push(`/quiz/${soloQuizId}?${params.toString()}`);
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

  // QuizModal restarts generation whenever its `quizConfig` identity changes.
  // A fresh object literal here re-fired the AI generation call on EVERY
  // lesson-screen re-render while the checkpoint was open (progress refresh,
  // completion-status changes…) — flipping the quiz to a spinner mid-save
  // and re-hitting the flaky generation endpoint. Memoize on the inputs.
  const quizModalConfig = useMemo(() => {
    if (!nextStep) return null;
    return {
      quizType: 'topic' as const,
      // Quiz the lesson JUST COMPLETED (quizTopic*), not the next one.
      // Older backends don't send quizTopicContent — fall back to the
      // current lesson's own theory so the quiz is never on unseen material.
      topicId: nextStep.quizTopicId || lesson?.id || null,
      topicsCovered: [] as string[],
      theoryContent: nextStep.quizTopicContent || lesson?.theory || lesson?.content || '',
    };
  }, [nextStep, lesson?.id, lesson?.theory, lesson?.content]);

  const handleQuizComplete = async (results: any) => {
    if (!lesson?.id || !lesson?.courseId) {
      console.error('Lesson data missing for quiz completion');
      setShowQuizModal(false);
      return;
    }

    try {
      setCompletionStatus('completing');
      setCompletionError(null);

      // Calculate if quiz was passed (70% or higher)
      const score = results.score || 0;
      const passed = score >= 70;
      const totalQuestions = results.totalQuestions || results.answers?.length || 0;
      const correctAnswers = results.correctAnswers || results.answers?.filter((a: any) => a.isCorrect).length || 0;

      console.log('Quiz completed:', { score, passed, correctAnswers, totalQuestions });

      // Process streak tracking for quiz completion
      try {
        // Process each individual answer for accurate streak tracking
        if (results.answers && Array.isArray(results.answers)) {
          for (const answer of results.answers) {
            const isCorrect = answer.isCorrect || false;
            const questionPoints = 10; // Points per individual question

            await processStreakAnswer(isCorrect, questionPoints);
            console.log(`Answer processed - Correct: ${isCorrect}, New streak: ${getCurrentStreak()}`);
          }
        } else {
          // Fallback: process quiz completion as a single event
          const quizPassedForStreak = passed;
          const basePoints = 100; // Base points for completing a quiz

          const streakResult = await processStreakAnswer(quizPassedForStreak, basePoints);
          console.log('Streak updated (fallback):', streakResult);
        }

        // If quiz was failed and no freeze is active, reset streak
        if (!passed && !streakState.freezeActive) {
          await resetStreak();
          console.log('Quiz failed - streak reset');
        }
      } catch (streakError) {
        console.error('Error processing streak:', streakError);
        // Continue anyway - don't block quiz completion due to streak issues
      }

      // Update local progress state with quiz results
      await progressTracking.completeQuiz(
        lesson.id,
        lesson.courseId,
        score,
        passed
      );

      // Re-sync the hook's topic state so the "Completed" button guard (and
      // the topics sheet badges) see quizStatus === 'passed' immediately —
      // without this, topicProgress stays stale until the next screen mount.
      await refreshProgress().catch((refreshError) => {
        console.warn('[Lesson] Progress refresh after quiz failed:', refreshError);
      });

      // Mark lesson as completed on backend
      await progressTracking.completeLesson(lesson.id, lesson.courseId);

      // Call the quiz API to mark topic as completed on backend
      try {
        if (lesson.courseId) {
          await quizApi.completeTopic(lesson.id, lesson.courseId);
        }
      } catch (apiError) {
        console.error('Error marking topic as complete on backend:', apiError);
        // Continue anyway - local progress is already updated
      }

      // (setQuizCompleted was removed — it referenced an undeclared setter and
      // threw at runtime; completion status below drives the UI instead.)
      setCompletionStatus('completed');

      // Hide quiz modal
      setShowQuizModal(false);

      // Show completion animation/status (you could add a success modal here)
      if (passed) {
        console.log('✓ Quiz passed! Topic completed successfully.');
      } else {
        console.log('! Quiz completed but not passed. Score:', score);
      }

      // ── Adaptive branch on a FAILED checkpoint ──
      // The concept didn't stick. Instead of silently advancing, ask the
      // adaptive engine what to do (REVIEW / RETEACH / …) and surface its
      // recommendation. Advisory only: any failure falls through to normal
      // navigation so the lesson flow is never blocked.
      if (!passed) {
        try {
          const subject = (lesson as any).mainTopic || (lesson as any).subject || lesson.title;
          const rec = await quizApi.getNextRecommendation(subject, lesson.title);
          if (rec?.success && (rec.action === 'RETEACH' || rec.action === 'REVIEW')) {
            Alert.alert(
              'Let\'s make this stick',
              rec.reason,
              [{ text: 'Continue', style: 'cancel' }],
            );
            // Fall through to normal navigation below — the alert is advisory.
          }
        } catch {
          /* recommendation is optional enrichment */
        }
      }

      // ── Post-quiz navigation: explicit "Continue" button ──
      // Replaces the old silent 1.5s auto-jump. When a next lesson exists, the
      // learner sees their quiz outcome and taps Continue when ready; when the
      // quiz was the final lesson's, the course-completion flow takes over.
      if (nextStep?.nextTopicId) {
        // The next-step API returns only title+content — enrich with the
        // video id (and any other display fields) from the locally loaded
        // topics list, so the next lesson renders its video.
        const nextFromTopics = courseModules
          .flatMap(m => m.lessons)
          .find(l => l.id === nextStep.nextTopicId);
        setPendingNextLesson({
          id: nextStep.nextTopicId,
          title: nextStep.nextTopicTitle || 'Next Lesson',
          content: nextStep.nextTopicContent || '',
          youtubeVideoId: nextFromTopics?.youtubeVideoId || '',
          videoUrl: nextFromTopics?.videoUrl || '',
        });
      } else {
        console.log('[Lesson] Quiz was the final checkpoint — course completion flow takes over');
      }

    } catch (error) {
      console.error('Error completing quiz:', error);
      setCompletionStatus('error');
      setCompletionError(error instanceof Error ? error.message : 'Failed to complete quiz');

      // Still hide the modal and allow user to continue
      setShowQuizModal(false);

      // Show error alert
      setTimeout(() => {
        alert('There was an error saving your quiz progress. Please try again.');
        // Reset error state after showing alert
        setCompletionStatus('idle');
        setCompletionError(null);
      }, 100);
    }
  };

  /** Open the lesson waiting behind a finished checkpoint quiz (explicit tap). */
  const handleContinueToNextLesson = async () => {
    if (!pendingNextLesson || !lesson?.courseId) return;
    const nextLessonData = { ...pendingNextLesson, courseId: lesson.courseId };
    await AsyncStorage.setItem('currentLessonData', JSON.stringify(nextLessonData));
    setPendingNextLesson(null);
    setNextStep(null);
    router.replace('/course/lesson');
  };

  const handleQuizClose = async (info?: { quizFailedToLoad?: boolean; skipped?: boolean }) => {
    if (!lesson?.id || !lesson?.courseId) {
      setShowQuizModal(false);
      setNextStep(null);
      return;
    }

    try {
      // BUG-026: hardware back, ✕ Close, and skip-exits must ALWAYS leave the
      // modal. The old required-quiz branch alert-blocked every close path
      // for a LOADED checkpoint ("This quiz is required…") — combined with a
      // denying Skip button that trapped learners on the quiz screen with no
      // way back. The product rule is preserved honestly: a required
      // checkpoint still GATES completion — exiting without finishing marks
      // nothing (no completeLesson/completeQuiz), and because nextStep is
      // cleared while the lesson stays incomplete, tapping Next re-runs
      // getNextStep, which re-offers the checkpoint.
      if (info?.quizFailedToLoad) {
        console.log('[Lesson] Checkpoint quiz failed to load — allowing exit');
      } else if (info?.skipped) {
        console.log('[Lesson] Checkpoint exited via Skip — no completion granted');
      } else {
        console.log('[Lesson] Checkpoint closed without completing — no completion granted');
      }

      setShowQuizModal(false);
      setNextStep(null);
      setCompletionStatus('idle');
    } catch (error) {
      console.error('Error handling quiz close:', error);
      setShowQuizModal(false);
      setNextStep(null);
    }
  };

  const handleActivateFreeze = async () => {
    try {
      const result = await activateFreeze();
      console.log('Freeze activated:', result);

      // Optionally provide user feedback
      if (result.success) {
        console.log('✓ Freeze activated successfully!');
      } else {
        console.warn('Freeze activation failed:', result.message);
      }
    } catch (error) {
      console.error('Error activating freeze:', error);
    }
  };


  if (loading) {
    return (
      <View style={[styles.screen, { paddingTop: insets.top, justifyContent: 'center', alignItems: 'center' }]}>
        <Mascot mood="think" size={120} />
        <Text style={{ fontFamily: 'Urbanist_600SemiBold', fontSize: 16, color: Colors.text.primary, marginTop: 12 }}>
          Loading lesson...
        </Text>
      </View>
    );
  }

  if (!lesson) {
    return (
      <View style={[styles.screen, { paddingTop: insets.top, justifyContent: 'center', alignItems: 'center', padding: 20 }]}>
        <Text>No lesson data found</Text>
        <AppButton
          title="Go Back"
          onPress={() => {
            try {
              router.back();
            } catch (error) {
              console.error('Navigation error:', error);
              router.replace('/dashboard');
            }
          }}
          style={styles.backButton}
        />
      </View>
    );
  }

  // Calculate topic sequence
  const calculateTopicSequence = () => {
    if (!courseModules || courseModules.length === 0) return { current: 0, total: 0 };

    let totalLessons = 0;
    let currentLessonPosition = 0;
    let found = false;

    for (let moduleIndex = 0; moduleIndex < courseModules.length; moduleIndex++) {
      const module = courseModules[moduleIndex];
      for (let lessonIndex = 0; lessonIndex < module.lessons.length; lessonIndex++) {
        totalLessons++;
        if (!found && module.lessons[lessonIndex].id === lesson?.id) {
          currentLessonPosition = totalLessons;
          found = true;
        }
      }
    }

    return { current: currentLessonPosition, total: totalLessons };
  };

  const topicSequence = calculateTopicSequence();

  // Get current module and lesson info for breadcrumbs
  const getCurrentModuleInfo = () => {
    if (currentModuleIndex >= 0 && courseModules[currentModuleIndex]) {
      return {
        moduleTitle: courseModules[currentModuleIndex].title,
        lessonIndex: currentLessonIndex,
        totalLessonsInModule: courseModules[currentModuleIndex].lessons.length
      };
    }
    return null;
  };

  const moduleInfo = getCurrentModuleInfo();

  // Check if quiz can be skipped
  const canSkipQuiz = () => {
    const currentTopicProgress = topicProgress.find(t => t.id === lesson?.id);
    const quizIsRequired = currentTopicProgress?.quizRequired || false;
    return !quizIsRequired;
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      {/* Enhanced Header with Breadcrumbs */}
      <Animated.View
        style={styles.headerContainer}
        entering={FadeIn.duration(400)}
      >
        {/* Navigation Breadcrumbs */}
        <View style={styles.enhancedBreadcrumbContainer}>
          <TouchableOpacity
            style={styles.breadcrumbItem}
            onPress={() => router.replace('/courses')}
            activeOpacity={0.7}
          >
            <Ionicons name="home" size={16} color={Colors.text.tertiary} />
            <Text style={styles.breadcrumbText}>Courses</Text>
            <Ionicons name="chevron-forward" size={14} color={Colors.text.tertiary} />
          </TouchableOpacity>

          {course && (
            <TouchableOpacity
              style={styles.breadcrumbItem}
              onPress={() => {
                if (lesson?.courseId) {
                  router.replace(`/course/detail/${lesson.courseId}`);
                }
              }}
              activeOpacity={0.7}
            >
              <Ionicons name="book" size={16} color={Colors.text.tertiary} />
              <Text style={styles.breadcrumbText}>{course.title}</Text>
              <Ionicons name="chevron-forward" size={14} color={Colors.text.tertiary} />
            </TouchableOpacity>
          )}

          {moduleInfo && (
            <Animated.View
              style={styles.breadcrumbItem}
              entering={FadeIn.duration(600).delay(200)}
            >
              <Ionicons name="folder" size={16} color={Colors.primary} />
              <Text style={styles.breadcrumbTextActive}>{moduleInfo.moduleTitle}</Text>
            </Animated.View>
          )}
        </View>

        {/* Main Header */}
        <View style={styles.enhancedHeader}>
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
            activeOpacity={0.8}
          >
            <Ionicons name="arrow-back" size={24} color={Colors.primary} />
          </TouchableOpacity>
          <View style={styles.headerTitleContainer}>
            <Text style={styles.headerTitle} numberOfLines={1}>
              {course?.title || 'Course'}
            </Text>
            {/* Enhanced Topic Sequence Display with Progress */}
            {topicSequence.total > 0 && (
              <Animated.View
                style={styles.enhancedTopicSequenceBadge}
                entering={FadeInUp.duration(500).delay(300)}
              >
                <View style={styles.topicSequenceProgress}>
                  <View style={styles.topicSequenceProgressBar}>
                    <View
                      style={[
                        styles.topicSequenceProgressFill,
                        { width: `${(topicSequence.current / topicSequence.total) * 100}%` }
                      ]}
                    />
                  </View>
                </View>
                <View style={styles.topicSequenceInfo}>
                  <Ionicons name="library" size={14} color={Colors.primary} />
                  <Text style={styles.topicSequenceText}>
                    {topicSequence.current} of {topicSequence.total}
                  </Text>
                </View>
              </Animated.View>
            )}
          </View>
          <TouchableOpacity style={styles.tutorHeaderButton} onPress={handleOpenTutor} activeOpacity={0.8}>
            <Ionicons name="videocam" size={20} color="#16A34A" />
            <View style={styles.tutorHeaderDot} />
          </TouchableOpacity>
        </View>
      </Animated.View>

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
          {lesson.description && (
            <Text style={styles.lessonDescription}>{lesson.description}</Text>
          )}

          {/* AI Teacher CTA — TOP of the lesson so every student sees it.
              Was previously after Key Takeaways at the very bottom, where
              nobody scrolled. First thing under the title = impossible to miss. */}
          <TutorCTACard onPress={handleOpenTutor} />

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

          {/* Ads moved out of the scroll: the RefreshAdBank below (outside the
              ScrollView) is always on screen for the whole lesson read and
              keeps re-auctioning — an end-of-scroll slot only showed once the
              learner finished. */}
        </View>
      </ScrollView>

      {/* Lesson dwell bank — learners spend 10+ minutes reading between
          topics, so these two slots stay fixed between the content and the
          sticky prev/next bar (always visible at any scroll position, never
          covering the nav buttons) and rotate their auctions every 30s for
          the entire visit. */}
      <RefreshAdBank
        messages={LESSON_AD_MESSAGES}
        context={
          lesson?.title
            ? `user is reading a lesson about ${lesson.title}`
            : 'user is reading a lesson'
        }
      />

      {/* Enhanced Sticky Navigation Bar */}
      <Animated.View
        style={[styles.enhancedStickyNavigationBar, { paddingBottom: insets.bottom }]}
        entering={SlideInDown.duration(400).easing(Easing.bezier(0.25, 0.1, 0.25, 1))}
      >
        {/* Prev/Next row — kept in its own row container. The post-quiz
            "Continue" bar below is a full-width sibling; as a row sibling it
            (width:'100%', flexShrink 0) squeezed both flex:1 buttons to zero
            width, hiding Previous/Next entirely (BUG-006). */}
        <View style={styles.navButtonsRow}>
        {/* Previous Button */}
        <Animated.View
          style={[styles.navButtonContainer, { flex: 1 }]}
        >
          <TouchableOpacity
            style={[
              styles.enhancedNavButton,
              !previousLesson && styles.navButtonDisabled,
              previousLesson && styles.previousButtonActive
            ]}
            onPress={handlePreviousLesson}
            disabled={!previousLesson}
            activeOpacity={0.8}
            accessibilityLabel="Go to previous lesson"
            accessibilityHint={!previousLesson ? "No previous lesson available" : "Navigate to the previous lesson in this course"}
            accessibilityRole="button"
            accessibilityState={{ disabled: !previousLesson }}
          >
            <Ionicons
              name="chevron-back"
              size={20}
              color={previousLesson ? Colors.primary : Colors.text.tertiary}
            />
            <Text style={[styles.enhancedNavButtonText, !previousLesson && styles.navButtonTextDisabled]}>
              Previous
            </Text>
          </TouchableOpacity>
        </Animated.View>

        {/* Next Button */}
        <Animated.View
          style={[styles.navButtonContainer, { flex: 1 }]}
        >
          <AppButton
            title={
              loadingNextStep ? 'Completing...' :
              completionStatus === 'completed' ? ((topicProgress.find(t => t.id === lesson?.id)?.quizStatus === 'passed' || topicProgress.find(t => t.id === lesson?.id)?.status === 'completed') && !nextLesson ? 'Back to Course' : 'Completed') :
              completionStatus === 'error' ? 'Error' :
              !nextLesson ? 'Finish' :
              'Next'
            }
            onPress={handleNextLesson}
            disabled={loadingNextStep}
            fill
            accessibilityLabel={loadingNextStep ? "Completing lesson" : completionStatus === 'error' ? "Error completing lesson" : !nextLesson ? "Finish course" : "Go to next lesson"}
            accessibilityHint={
              loadingNextStep ? "Lesson is being marked as complete, please wait" :
              completionStatus === 'error' ? "Failed to complete lesson. Please try again" :
              !nextLesson ? "Complete the final lesson's checkpoint quiz and finish the course" :
              "Mark current lesson as complete and navigate to the next lesson"
            }
          />
        </Animated.View>
        </View>

        {/* Enhanced Completion Status Messages */}
        {completionStatus === 'error' && completionError && (
          <Animated.View
            style={styles.enhancedCompletionErrorContainer}
            entering={FadeInUp.duration(300)}
          >
            <Ionicons name="warning" size={18} color={Colors.warning} />
            <Text style={styles.completionErrorText}>{completionError}</Text>
          </Animated.View>
        )}

        {/* Topics loading error message */}
        {topicsError && (
          <Animated.View
            style={[styles.enhancedCompletionErrorContainer, { backgroundColor: Colors.warningLight + '80' }]}
            entering={FadeInUp.duration(300)}
          >
            <Ionicons name="information-circle" size={18} color={Colors.warning} />
            <Text style={styles.completionErrorText}>{topicsError}</Text>
          </Animated.View>
        )}

        {completionStatus === 'completed' && !pendingNextLesson && (
          <Animated.View
            style={styles.enhancedCompletionSuccessContainer}
            entering={FadeInUp.duration(300)}
          >
            <Ionicons name="checkmark-circle" size={18} color={Colors.secondary} />
            <Text style={styles.completionSuccessText}>Lesson completed!</Text>
          </Animated.View>
        )}

        {/* Post-quiz Continue: explicit navigation to the next lesson */}
        {pendingNextLesson && (
          <Animated.View
            entering={FadeInUp.duration(300)}
            style={styles.postQuizContinueContainer}
          >
            <AppButton
              title={`Continue: ${pendingNextLesson.title}`}
              onPress={handleContinueToNextLesson}
              fill
              accessibilityLabel="Continue to next lesson"
            />
          </Animated.View>
        )}
      </Animated.View>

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

                // Get topic progress data
                const topicProgressData = topicProgress.find((tp: TopicProgress) => tp.id === topic.id);
                const quizCompleted = topicProgressData?.quizStatus === 'passed';
                const quizScore = topicProgressData?.quizScore;
                const hasQuiz = topicProgressData?.hasQuiz;
                const isFinalTopic = topicIndex === courseModules.length - 1;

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
                        {isFinalTopic && topicProgressData?.status === 'completed' && (
                          <View style={styles.finalTopicIndicator}>
                            <Ionicons name="flag" size={14} color={Colors.secondary} />
                          </View>
                        )}
                      </View>
                      <View style={styles.topicHeaderRight}>
                        {hasCurrentSubtopic && (
                          <View style={styles.currentTopicBadge}>
                            <Text style={styles.currentTopicBadgeText}>In Progress</Text>
                          </View>
                        )}
                        {hasQuiz && quizCompleted && (
                          <View style={styles.quizCompletedBadge}>
                            <Ionicons name="checkmark-circle" size={16} color={Colors.secondary} />
                            <Text style={styles.quizScoreText}>{quizScore || 0}%</Text>
                          </View>
                        )}
                        {hasQuiz && !quizCompleted && (
                          <View style={styles.quizPendingBadge}>
                            <Ionicons name="radio-button-off" size={16} color={Colors.warning} />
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
                                  <View style={styles.currentSubtopicIndicator}>
                                    <Ionicons name="ellipse" size={16} color={Colors.background.secondary} />
                                  </View>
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

      {/* Quiz Modal for interleaved flow */}
      <QuizModal
        visible={showQuizModal}
        quizConfig={quizModalConfig}
        onClose={handleQuizClose}
        onComplete={handleQuizComplete}
        canSkip={true}
      />

      {/* Quiz Streak Tracker - shows during quiz */}
      {showQuizModal && (
        <QuizStreakTracker
          streakState={streakState}
          freezeInventory={freezeInventory}
          onActivateFreeze={handleActivateFreeze}
          showAnimation={true}
          compact={false}
        />
      )}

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
    backgroundColor: '#FFFFFF',
  },
  headerContainer: {
    backgroundColor: Colors.background.secondary,
    borderBottomWidth: 1,
    borderBottomColor: Colors.ui.border,
  },
  breadcrumbContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    backgroundColor: Colors.background.secondary,
    minHeight: 32,
  },
  enhancedBreadcrumbContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    backgroundColor: Colors.background.primary,
    minHeight: 40,
    borderRadius: 0,
  },
  breadcrumbItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  breadcrumbText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    color: Colors.text.tertiary,
  },
  breadcrumbTextActive: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    color: Colors.primary,
    fontWeight: '600',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
    backgroundColor: Colors.background.secondary,
  },
  // Enhanced header styles
  enhancedHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
    backgroundColor: Colors.background.secondary,
    shadowColor: Colors.ui.shadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 1,
    shadowRadius: 8,
    elevation: 3,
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
  headerTitleContainer: {
    flex: 1,
    alignItems: 'center',
  },
  tutorHeaderButton: {
    width: 38,
    height: 38,
    borderRadius: BorderRadius.pill,
    backgroundColor: 'rgba(74, 222, 128, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: Spacing.sm,
  },
  // "Online now" dot — signals a live teacher is available, not just a
  // settings icon. Positioned at the top-right of the video-cam button.
  tutorHeaderDot: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#4ADE80',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  headerTitle: {
    textAlign: 'center',
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    fontWeight: '600',
    color: Colors.text.primary,
    marginHorizontal: 10,
  },
  topicSequenceBadge: {
    backgroundColor: Colors.primaryLight,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
    borderRadius: BorderRadius.sm,
    marginTop: 4,
  },
  topicSequenceText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small - 1,
    fontWeight: '600',
    color: Colors.primary,
  },
  // Enhanced topic sequence styles
  enhancedTopicSequenceBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.primaryLight,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.md,
    marginTop: Spacing.xs,
    borderWidth: 1,
    borderColor: Colors.primary + '20',
  },
  topicSequenceProgress: {
    marginRight: Spacing.sm,
  },
  topicSequenceProgressBar: {
    width: 60,
    height: 4,
    backgroundColor: Colors.ui.divider,
    borderRadius: 2,
    overflow: 'hidden',
  },
  topicSequenceProgressFill: {
    height: '100%',
    backgroundColor: Colors.primary,
    borderRadius: 2,
  },
  topicSequenceInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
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
    paddingHorizontal: Spacing.xl,
    marginTop: Spacing.xl,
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
  // Enhanced navigation bar styles — column so the full-width post-quiz
  // "Continue" row stacks UNDER the Prev/Next row instead of squeezing both
  // flex:1 buttons to zero width (BUG-006).
  enhancedStickyNavigationBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: Colors.background.secondary + 'F8',
    borderTopWidth: 1,
    borderTopColor: Colors.ui.border,
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.md,
    flexDirection: 'column',
    ...Shadows.lg,
  },
  navButtonsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  navButtonContainer: {
    alignItems: 'stretch',
  },
  enhancedNavButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.ui.divider,
    borderRadius: BorderRadius.md,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.md,
    gap: Spacing.xs,
    minHeight: 48,
  },
  previousButtonActive: {
    backgroundColor: Colors.primaryLight + '40',
    borderWidth: 1,
    borderColor: Colors.primary + '30',
  },
  enhancedNavButtonText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    fontWeight: '600',
    color: Colors.primary,
  },
  centerActionsContainer: {
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    marginHorizontal: Spacing.sm,
  },
  enhancedQuizButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.secondary,
    borderRadius: BorderRadius.md,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.md,
    gap: Spacing.xs,
    minHeight: 48,
    minWidth: 100,
    ...Shadows.sm,
  },
  enhancedSkipQuizButton: {
    backgroundColor: Colors.warningLight + '60',
    borderRadius: BorderRadius.sm,
    paddingVertical: Spacing.xs,
    paddingHorizontal: Spacing.sm,
    borderWidth: 1,
    borderColor: Colors.warning + '40',
    minWidth: 60,
  },
  enhancedCompletionErrorContainer: {
    position: 'absolute',
    top: -50,
    left: Spacing.md,
    right: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.warningLight + '80',
    padding: Spacing.sm,
    borderRadius: BorderRadius.md,
    gap: Spacing.xs,
    ...Shadows.sm,
  },
  enhancedCompletionSuccessContainer: {
    position: 'absolute',
    top: -50,
    left: Spacing.md,
    right: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.secondaryLight + '80',
    padding: Spacing.sm,
    borderRadius: BorderRadius.md,
    gap: Spacing.xs,
    ...Shadows.sm,
  },
  postQuizContinueContainer: {
    marginTop: Spacing.md,
    width: '100%',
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
    color: Colors.text.tertiary,
    textAlign: 'center',
  },
  completionErrorContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF3E0',
    padding: Spacing.sm,
    borderRadius: BorderRadius.sm,
    marginTop: Spacing.sm,
    gap: Spacing.xs,
  },
  completionErrorText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    color: '#FF9800',
    flex: 1,
  },
  completionSuccessContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#E8F5E9',
    padding: Spacing.sm,
    borderRadius: BorderRadius.sm,
    marginTop: Spacing.sm,
    gap: Spacing.xs,
  },
  completionSuccessText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    color: '#4CAF50',
    flex: 1,
  },
  // Enhanced progress indicator styles
  finalTopicIndicator: {
    marginLeft: Spacing.xs,
  },
  quizCompletedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.secondaryLight || '#D1FAE5',
    paddingHorizontal: Spacing.xs,
    paddingVertical: 2,
    borderRadius: BorderRadius.sm,
    gap: 2,
    marginRight: Spacing.xs,
  },
  quizScoreText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small - 1,
    fontWeight: '700',
    color: Colors.secondary,
  },
  quizPendingBadge: {
    backgroundColor: Colors.warningLight || '#FEF3E7',
    paddingHorizontal: Spacing.xs,
    paddingVertical: 2,
    borderRadius: BorderRadius.sm,
    marginRight: Spacing.xs,
  },
  currentSubtopicIndicator: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Skip quiz button styles
  skipQuizButton: {
    backgroundColor: Colors.warningLight || '#FEF3E7',
    borderRadius: BorderRadius.md,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.warning || '#FF9800',
    minWidth: 80,
  },
  skipQuizButtonText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    fontWeight: '600',
    color: Colors.warning || '#FF9800',
    textAlign: 'center',
  },
});