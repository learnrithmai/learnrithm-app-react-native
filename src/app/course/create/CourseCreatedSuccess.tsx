import React, { useState, useEffect, useRef, useMemo } from 'react';
import { View, Text, StyleSheet, Alert, ActivityIndicator, TouchableOpacity, Platform } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useCourseCreation } from '../../../context/CourseCreationContext';
import { AIGenerationProgress } from '../../../components/AIGenerationProgress';
import { aiApi, describeGenerationError, DescribedGenerationError } from '../../../lib/api/aiApi';
import { AICourseGenerationRequest, GeneratedCourse, GeneratedTopic } from '../../../types/ai';
import { quizApi } from '../../../lib/api/client';
import { jobStorageKey, loadPersistedJob, persistJob, clearPersistedJob } from '../../../lib/api/backgroundJobs';
import { logCourseEvent, ANALYTICS_PARAMS, PARAM_VALUES } from '../../../services/analytics';
import { FirstActionTracker } from '@/components/FirstActionTracker';
import RefreshAdBank from '@/components/RefreshAdBank';
import { onboardingAdMessages, useOnboardingChat } from '@/lib/ads/onboardingChat';
import { AD_ZONES } from '@/components/chatAdHtml';
import AppButton from '@/components/AppButton';
import { type TpcMessage } from '@/components/ChatAdBanner';
import { useAuth } from '@/context/AuthContext';
import { checkAndSendUsageWarning } from '@/services/usageLimitNotifications';
import { showInAppNotice } from '@/services/inAppNotice';
import {
  startCourseProgress,
  updateCourseProgress,
  completeCourseProgress,
  failCourseProgress,
  cancelCourseProgress,
} from '@/lib/widgets/progressActivity';
import { haptic } from '@/lib/haptics';


export default function CourseCreatedSuccess() {
  // The course-setup chat with Kito is this wait screen's ad context.
  const courseChat = useOnboardingChat('course');
  const courseChatAdMessages = useMemo(() => onboardingAdMessages(courseChat), [courseChat]);
  const router = useRouter();
  const params = useLocalSearchParams();
  const { state } = useCourseCreation();
  const { usageStats, isPro } = useAuth();

  const [showProgress, setShowProgress] = useState(true);
  const [generatedCourse, setGeneratedCourse] = useState<GeneratedCourse | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Typed error classification (BUG-013/004): drives the honest copy and the
  // retry affordance below instead of one generic "generation failed" card.
  const [describedError, setDescribedError] = useState<DescribedGenerationError | null>(null);
  const [retryCountdown, setRetryCountdown] = useState<number | null>(null);
  const [jobId, setJobId] = useState<string | null>(null); // Store jobId in component state
  const [isInitializing, setIsInitializing] = useState(false); // Prevent duplicate initialization
  const [isRetrying, setIsRetrying] = useState(false); // A manual "Try Again" is in flight
  const retryInFlightRef = useRef(false); // synchronous double-tap guard (state lags a render)
  const [createdCourseId, setCreatedCourseId] = useState<string | null>(null); // Store the actual course ID
  const [initializationFailed, setInitializationFailed] = useState(false); // Prevent retries after errors
  // AsyncStorage key of the running course job, so a re-mount after the app
  // was killed resumes polling that job instead of starting a second one.
  const courseJobKeyRef = useRef<string | null>(null);
  // Job the Live Activity (iOS) / progress notification (Android) tracks.
  const progressJobRef = useRef<string | null>(null);

  // Start the Lock Screen / Dynamic Island activity (or Android ongoing
  // notification) as soon as there is a job to follow. No-op without native support.
  useEffect(() => {
    if (!jobId || !showProgress) return;
    progressJobRef.current = jobId;
    startCourseProgress(jobId, state.courseSubject).catch(() => {});
  }, [jobId, showProgress, state.courseSubject]);

  // Leaving the screen mid-build: iOS keeps the activity (the backend can
  // finish it by push); Android drops the ongoing notice so it can't go stale.
  useEffect(() => () => {
    const pending = progressJobRef.current;
    if (pending && Platform.OS === 'android') cancelCourseProgress(pending).catch(() => {});
  }, []);

  const handleProgressUpdate = (percent: number, statusText: string) => {
    if (progressJobRef.current) {
      updateCourseProgress(progressJobRef.current, { percent, statusText }).catch(() => {});
    }
  };

  // 429 Retry-After countdown — the Try Again button stays disabled until
  // the server's window elapses, so "retry" never fires straight into
  // another 429 (BUG-018-class honest surfaces).
  useEffect(() => {
    if (retryCountdown === null) return;
    if (retryCountdown <= 0) {
      setRetryCountdown(null);
      return;
    }
    const timer = setTimeout(() => setRetryCountdown((s) => (s === null ? null : s - 1)), 1000);
    return () => clearTimeout(timer);
  }, [retryCountdown]);

  const trackCourseCreation = async (courseId: string, courseData: GeneratedCourse) => {
    try {
      // Track course creation with detailed parameters
      // Calculate total lessons from sections
      let lessonCount = 0;
      if (courseData?.topics && Array.isArray(courseData.topics)) {
        lessonCount = courseData.topics.reduce((total: number, section: any) => {
          return total + (section.subtopics?.length || 0);
        }, 0);
      }

      await logCourseEvent('COURSE_GENERATION_COMPLETED', {
        [ANALYTICS_PARAMS.COURSE_ID]: courseId,
        [ANALYTICS_PARAMS.COURSE_SUBJECT]: courseData?.metadata?.courseName || state.courseSubject,
        [ANALYTICS_PARAMS.LESSON_COUNT]: lessonCount,
        education_level: courseData?.metadata?.educationLevel || state.educationLevel,
        difficulty_level: courseData?.metadata?.difficulty || state.difficultyLevel,
        is_first_action: true,
      });

      // Send course creation notification
      await sendCourseCreationNotification(courseId, courseData);
    } catch (error) {
      console.warn('[CourseCreatedSuccess] Failed to track course creation analytics:', error);
    }
  };

  // "Course ready" is shown in-app — the student is already looking at the app.
  // When the app is closed, the server pushes {type:"course", courseId} instead.
  const sendCourseCreationNotification = async (courseId: string, courseData: GeneratedCourse) => {
    try {
      const courseName = courseData?.metadata?.courseName || state.courseSubject || 'Your course';
      let lessonCount = 0;
      if (courseData?.topics && Array.isArray(courseData.topics)) {
        lessonCount = courseData.topics.reduce((total: number, section: any) => {
          return total + (section.subtopics?.length || 0);
        }, 0);
      }
      showInAppNotice({
        title: 'Your course is ready',
        body: lessonCount > 0 ? `${courseName} - ${lessonCount} lessons` : courseName,
        route: courseId ? `/course/detail/${courseId}` : undefined,
        kind: 'course_creation',
      });
    } catch (error) {
      console.error('[CourseCreatedSuccess] Failed to show course notice:', error);
    }
  };

  /**
   * Normalize the generation job result to a flat topics array.
   * The adaptive engine returns { success, data: { [mainTopic]: topics },
   * mainTopic, ... } — no `topics` key — while the legacy pipeline returned
   * { topics: [...] }. createCourseWithAIContent already handles both
   * shapes when saving; this mirrors that logic for everything that just
   * needs the topics (notification lesson count, analytics, success screen)
   * so they don't silently compute "0 lessons" for adaptive courses.
   */
  const extractTopics = (r: any): GeneratedTopic[] => {
    if (Array.isArray(r?.topics)) return r.topics;
    const data = r?.data;
    if (data && typeof data === 'object') {
      const mainTopic = r.mainTopic || r.metadata?.courseName;
      if (mainTopic && Array.isArray(data[mainTopic])) return data[mainTopic];
      if (Array.isArray(data)) return data;
      const firstKey = Object.keys(data).find((key) => Array.isArray(data[key]));
      if (firstKey) return data[firstKey];
    }
    return [];
  };

  const handleAIGenerationComplete = async (result: GeneratedCourse) => {
    if (courseJobKeyRef.current) clearPersistedJob(courseJobKeyRef.current);
    try {
      // Transform result to ensure proper structure for display
      const transformedResult: GeneratedCourse = {
        topics: extractTopics(result),
        metadata: result.metadata || {
          courseName: (result as any).mainTopic || state.courseSubject || 'My Course',
          description: (result as any).description || 'AI-generated course',
          educationLevel: (result as any).educationLevel || state.educationLevel,
          difficulty: (result as any).difficulty || state.difficultyLevel || 'Intermediate'
        }
      };

      setGeneratedCourse(transformedResult);
      setShowProgress(false);
      setDescribedError(null);
      setRetryCountdown(null);

      // Create the course in the database with AI-generated content
      const courseId = await createCourseWithAIContent(result);

      // Track course creation with detailed parameters
      if (courseId) {
        await trackCourseCreation(courseId, transformedResult);
      }

      // Check and send usage limit warning notification for course creation
      await checkAndSendUsageWarning(usageStats, 'course');

      // Flip the Live Activity / progress notification to "ready".
      if (progressJobRef.current) {
        completeCourseProgress(progressJobRef.current, courseId).catch(() => {});
        progressJobRef.current = null;
      }

      // Navigate to course details using the actual course ID
      if (courseId) {
        haptic.success();
        router.push(`/course/detail/${courseId}`);
      } else {
        console.error('No course ID available for navigation');
        setError('Course created but unable to navigate. Please try again.');
        setShowProgress(false);
      }
    } catch (error) {
      console.error('Error creating course with AI content:', error);
      // Generation succeeded but persisting the course failed — log through
      // the same funnel with the create_course phase (set below overrides
      // the raw error message with the friendlier one).
      handleAIGenerationError(error as Error, PARAM_VALUES.FAILURE_PHASE.CREATE_COURSE);
      setError('Failed to create course. Please try again.');
      setShowProgress(false);
    }
  };

  const handleAIGenerationError = (error: Error, phase: string) => {
    // A failed job must not be resumed by Try Again — forget it.
    if (courseJobKeyRef.current) clearPersistedJob(courseJobKeyRef.current);
    if (progressJobRef.current) {
      failCourseProgress(progressJobRef.current).catch(() => {});
      progressJobRef.current = null;
    }
    console.error('AI generation error:', error);
    haptic.error();
    // Classify against the typed backend contract (429 + Retry-After,
    // retryable 502, 409 duplicate, 403 quota) and surface the specific,
    // honest message + retry affordance for what actually happened. The
    // client-side limit check throws the plain 'Course limit reached'
    // sentinel — map it onto the same quota surface as the server's 403.
    const described: DescribedGenerationError = error.message === 'Course limit reached'
      ? {
          kind: 'quota',
          message: "You've reached your free course limit. Upgrade to Pro for unlimited courses.",
          retryable: false,
          retryAfterSeconds: null,
        }
      : describeGenerationError(error);
    setDescribedError(described);
    setRetryCountdown(described.retryAfterSeconds ?? null);
    setError(described.message || 'Failed to generate course content. Please try again.');
    setShowProgress(false);

    // aiApi's throwWithDiagnostics attaches the parsed error code + HTTP
    // status to the thrown Error — log them so course_generation_failed
    // tells us WHY it failed, not just the human-readable message. The
    // phase tells us WHERE: initiate (the generateCourse call), job_failed
    // (the AI backend job failed), or create_course (generation succeeded
    // but saving the course failed).
    const err = error as Error & { code?: string; httpStatus?: number };
    logCourseEvent('COURSE_GENERATION_FAILED', {
      [ANALYTICS_PARAMS.ERROR_TYPE]: error.message || 'Unknown error',
      [ANALYTICS_PARAMS.ERROR_CODE]: err.code || 'unknown',
      [ANALYTICS_PARAMS.HTTP_STATUS]: err.httpStatus ?? 0,
      [ANALYTICS_PARAMS.FAILURE_PHASE]: phase,
    }).catch(console.error);
  };

  /**
   * Inline "Try Again" — restarts generation in place.
   *
   * All wizard inputs live in CourseCreationContext, which is NOT reset on
   * error (reset() only runs on the wizard entry screen), so replaying
   * startAIGeneration() rebuilds the exact same request. This replaces the
   * old Alert that bounced the user back through the wizard.
   */
  const handleRetryGeneration = async () => {
    if (isInitializing || isRetrying || retryInFlightRef.current) return;
    retryInFlightRef.current = true; // synchronous guard — isRetrying alone
    // leaves a one-render window where a rapid double-tap fires twice.
    setIsRetrying(true);
    setError(null);
    setDescribedError(null);
    setRetryCountdown(null);
    setShowProgress(true);
    setInitializationFailed(false);
    setJobId(null); // drop the dead job so AIGenerationProgress stops polling it

    try {
      const newJobId = await startAIGeneration();

      if (!newJobId) {
        throw new Error('Failed to get job ID from response');
      }
      setJobId(newJobId);
    } catch (retryError) {
      // Re-arm the mount-effect guard so the auto-init effect doesn't fire
      // a second job on top of this failure.
      setInitializationFailed(true);
      handleAIGenerationError(retryError as Error, PARAM_VALUES.FAILURE_PHASE.INITIATE);
    } finally {
      retryInFlightRef.current = false;
      setIsRetrying(false);
    }
  };

  const handleCancelGeneration = () => {
    if (progressJobRef.current) {
      cancelCourseProgress(progressJobRef.current).catch(() => {});
      progressJobRef.current = null;
    }
    haptic.tap();
    setShowProgress(false);
    router.back();
  };

  const createCourseWithAIContent = async (aiResult: GeneratedCourse): Promise<string | null> => {
    try {

      // Handle different response structures from backend
      let topics: GeneratedTopic[] = [];
      let courseName = state.courseSubject || 'My Course';
      // Prefer the backend's real AI-generated description (the adaptive
      // engine's personalized courseGoal for this learner) over any template.
      let description =
        (aiResult as any).description
        || (aiResult as any).adaptive?.courseGoal
        || (aiResult as any).metadata?.description
        || '';

      // Check if result matches the expected GeneratedCourse structure
      if (aiResult.topics && Array.isArray(aiResult.topics)) {
        topics = aiResult.topics;
        if (aiResult.metadata?.courseName) {
          courseName = aiResult.metadata.courseName;
        }
        if (!description && aiResult.metadata?.description) {
          description = aiResult.metadata.description;
        }
      }
      // Handle backend response structure with data object
      else if ((aiResult as any).data) {
        const data = (aiResult as any).data;
        const mainTopic = (aiResult as any).mainTopic || aiResult.metadata?.courseName || state.courseSubject;

        // Extract topics from data object (could be nested under mainTopic)
        if (data[mainTopic]) {
          topics = data[mainTopic];
        } else if (Array.isArray(data)) {
          topics = data;
        } else if (Object.keys(data).length > 0) {
          // Get first array in the data object
          const firstKey = Object.keys(data).find(key => Array.isArray(data[key]));
          if (firstKey) {
            topics = data[firstKey];
          }
        }

        // Use mainTopic as course name if available
        if (mainTopic) {
          courseName = mainTopic;
        }
      }


      if (topics.length === 0) {
        throw new Error('No topics found in AI-generated content');
      }

      // Last-resort fallback only if the backend somehow sent no goal — still
      // per-course, never the old generic "AI-generated course" template.
      if (!description) {
        description = `A personalized ${state.difficultyLevel?.toLowerCase() || 'intermediate'} course on ${courseName}, built around your selected focus areas.`;
      }

      // Transform AI-generated content into course format
      const courseData = {
        title: courseName,
        description: description,
        mainTopic: state.courseSubject || 'General',
        subtopic: topics[0]?.title || 'Introduction',
        difficulty: state.difficultyLevel || 'Intermediate',
        educationLevel: state.educationLevel || 'High School',
        content: JSON.stringify({
          sections: topics.map((topic: any) => ({
            title: topic.title || topic.order || `Section ${topic.order || 1}`,
            subtopics: (topic.subtopics || []).map((sub: any) => ({
              title: sub.title || sub.name || 'Subtopic',
              theory: sub.theory || '',
              youtube: sub.youtube || '',
              image: sub.image || '',
              done: sub.done || false
            }))
          }))
        }),
        selectedSubtopics: JSON.stringify(topics),
        metadata: {
          courseName: courseName,
          description: description,
          mainTopic: state.courseSubject,
          focusAreas: state.focusAreas,
          country: state.country?.name,
          schoolName: state.schoolName,
          curriculum: state.curriculum,
          learningMaterials: state.learningMaterials,
          educationLevel: state.educationLevel,
          difficulty: state.difficultyLevel
        }
      };

      const response = await quizApi.createCourse(courseData);

      // Store the actual course ID for navigation
      if (response.course?.id) {
        setCreatedCourseId(response.course.id);
        // Firebase course_created funnel event (BUG-012) — fire-and-forget
        void import('@/services/analytics')
          .then(({ logCourseCreated }) => logCourseCreated({ courseId: response.course.id }))
          .catch(() => {});
        return response.course.id; // Return the course ID for immediate use
      }

      return null;
    } catch (error) {
      console.error('Error creating course:', error);
      throw error;
    }
  };

  const startAIGeneration = async () => {
    try {
      // Check course generation limit BEFORE starting AI generation
      if (!isPro && usageStats && usageStats.remainingCourses <= 0) {
        // Go straight to the paywall (highest-intent moment). Replace so
        // dismissing the paywall doesn't return to this dead-end screen.
        router.replace({ pathname: '/pricing', params: { trigger: 'limit_reached', limit: 'course' } });
        throw new Error('Course limit reached');
      }

      // Map frontend field names to backend expected field names
      const request: AICourseGenerationRequest = {
        courseName: state.courseSubject || 'My Course', // For topics API
        description: `Course focused on ${state.focusAreas.join(', ')}`,
        educationLevel: state.educationLevel || 'High School',
        difficulty: state.difficultyLevel || 'Intermediate',
        language: 'English',
        numberOfTopics: 5,
        focusAreas: state.focusAreas,
        country: state.country?.name,
        schoolName: state.schoolName,
        curriculum: state.curriculum,
        learningMaterials: state.learningMaterials,
        selectedTopics: state.selectedSubtopics // Add selected subtopics
      };

      // But for the course generation API, we need to use different field names
      // The backend expects: course, subtopic, educationLevel, etc.
      const hasUserSelections = state.selectedSubtopics && state.selectedSubtopics.length > 0;

      const courseGenerationRequest: any = {
        course: state.courseSubject || 'My Course', // Backend expects 'course' not 'courseName'
        subtopic: hasUserSelections
          ? state.selectedSubtopics.map(t => t.name).join(', ') // Use selected topic names
          : state.focusAreas.join(', '), // Fallback to focus areas
        educationLevel: state.educationLevel || 'High School',
        // Difficulty (Step 4 selection) now reaches the adaptive engine — it
        // drives planner target level, vocabulary, and pacing.
        selectedLevel: state.difficultyLevel || 'Intermediate',
        language: 'English',
        // Only include topicCount if user didn't make selections
        ...(hasUserSelections ? {} : { topicCount: 5 }),
        learningMaterials: state.learningMaterials,
        // The learner's scanned notes, when they added some in Step 8.
        ...(state.notesContent ? { documentContent: state.notesContent } : {}),
        country: state.country?.name,
        school: state.schoolName, // Backend expects 'school' not 'schoolName'
        curriculum: state.curriculum,
        selectedTopics: hasUserSelections ? state.selectedSubtopics : undefined
      };

      // Log course generation initiated event
      await logCourseEvent('COURSE_GENERATION_INITIATED', {
        [ANALYTICS_PARAMS.SUBJECT]: state.courseSubject || 'Unknown',
      });

      const jobKey = jobStorageKey('course', courseGenerationRequest);
      courseJobKeyRef.current = jobKey;
      const persisted = await loadPersistedJob(jobKey);
      if (persisted) {
        // Same course is already generating (app was closed mid-generation):
        // resume polling it — never fire a second generation.
        return persisted.jobId;
      }

      const response = await aiApi.generateCourse(courseGenerationRequest);
      // Backend returns { success: true, jobId: "...", message: "..." }
      if (response.jobId) await persistJob(jobKey, response.jobId);
      return response.jobId;
    } catch (error) {
      console.error('Error starting AI generation:', error);
      throw error;
    }
  };

  // Start AI generation when component mounts
  useEffect(() => {

    // Prevent duplicate initialization and retry after errors. isRetrying
    // keeps the auto-init path quiet while handleRetryGeneration drives a
    // manual restart (it resets jobId/initializationFailed itself).
    if (isInitializing || isRetrying || jobId || initializationFailed) {
      return;
    }

    const initializeGeneration = async () => {
      try {
        setIsInitializing(true);

        const generatedJobId = await startAIGeneration();

        if (generatedJobId) {
          setJobId(generatedJobId); // Store the jobId in component state
        } else {
          console.error('Job ID is null/undefined!');
          throw new Error('Failed to get job ID from response');
        }
      } catch (error) {
        console.error('AI generation initialization failed:', error);
        setInitializationFailed(true); // Prevent retries
        handleAIGenerationError(error as Error, PARAM_VALUES.FAILURE_PHASE.INITIATE);
      } finally {
        setIsInitializing(false);
      }
    };

    initializeGeneration();

    return () => {
      // Cleanup if component unmounts
      if (jobId) {
        aiApi.cancelJob(jobId).catch(console.error);
      }
    };
  }, [isInitializing, isRetrying, jobId, initializationFailed]);

  if (error) {
    // Inline error card — replaces the AIGenerationProgress component that
    // was on screen when generation failed. Retry restarts in place; the
    // wizard state survives, so no re-entry needed.
    //
    // Typed surfaces (BUG-013/018): the copy and the retry affordance come
    // from describeGenerationError — 429 shows a real countdown before
    // retry unlocks, retryable 502 says the AI is busy (and retry is the
    // affordance), 403 quota offers the upgrade path, and only genuinely
    // permanent failures skip the retry promise.
    const isRateLimited = describedError?.kind === 'rate_limited';
    const retryDisabled = isRetrying || (isRateLimited && retryCountdown !== null && retryCountdown > 0);
    const retryTitle = isRateLimited && retryCountdown !== null && retryCountdown > 0
      ? `Wait ${retryCountdown}s`
      : 'Try Again';

    return (
      <View style={styles.container}>
        <View style={styles.errorWrap}>
          <View style={styles.errorCard}>
            <Text style={styles.errorTitle}>
              {describedError?.kind === 'quota' ? 'Course Limit Reached' : 'Generation Failed'}
            </Text>
            <Text style={styles.errorMessage}>{error}</Text>
            {describedError?.kind === 'quota' ? (
              <AppButton
                title="Upgrade to Pro"
                onPress={() => router.push('/pricing')}
                accessibilityLabel="Upgrade for unlimited courses"
              />
            ) : (
              <AppButton
                title={retryTitle}
                onPress={handleRetryGeneration}
                loading={isRetrying}
                disabled={retryDisabled}
                accessibilityLabel="Try generating the course again"
              />
            )}
            <TouchableOpacity
              style={styles.errorLink}
              onPress={() => {
                haptic.tap();
                router.push('/dashboard');
              }}
              disabled={isRetrying}
              activeOpacity={0.6}
              accessibilityRole="button"
              accessibilityLabel="Back to dashboard"
            >
              <Text style={styles.errorLinkText}>Back to dashboard</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Ads render in the create/ layout AdDock (two banners below the
            Stack) — no in-screen slot here or this screen would show three. */}
      </View>
    );
  }

  if (!showProgress && generatedCourse) {
    // Handle different data structures for display
    const courseName = generatedCourse.metadata?.courseName ||
                     (generatedCourse as any).mainTopic ||
                     state.courseSubject ||
                     'Your Course';

    // Calculate total lessons from sections (not topics)
    const lessonsCount = generatedCourse.topics?.reduce((total: number, section: any) => {
      return total + (section.subtopics?.length || 0);
    }, 0) || 0;

    return (
      <FirstActionTracker
        actionType="course"
        actionId={createdCourseId || undefined}
        triggerWhen={!!createdCourseId}
        onSuccess={() => {
          console.log('[CourseCreatedSuccess] First course creation tracked');
        }}
      >
        <View style={styles.successContainer}>
          <Text style={styles.successTitle}>Course Created Successfully!</Text>
          <Text style={styles.successMessage}>
            Your AI-generated course &quot;{courseName}&quot; is ready.
          </Text>
          <Text style={styles.topicCount}>
            {lessonsCount} lessons generated
          </Text>
        </View>
      </FirstActionTracker>
    );
  }

  return (
    <View style={styles.container}>
      {showProgress && jobId ? (
        <AIGenerationProgress
          jobId={jobId}
          onComplete={handleAIGenerationComplete}
          onError={(error) => handleAIGenerationError(error, PARAM_VALUES.FAILURE_PHASE.JOB_FAILED)}
          onCancel={handleCancelGeneration}
          onProgressUpdate={handleProgressUpdate}
        />
      ) : (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#4F46E5" />
          <Text style={styles.loadingText}>Initializing AI generation...</Text>
        </View>
      )}

      {/* Dwell-time bank — the generation wait runs minutes, so these two
          slots re-auction on a staggered 30s rotation. Sits below the
          progress card (never covers the Cancel button) and unmounts when
          the course is ready; the layout AdDock still renders below it. */}
      <RefreshAdBank zone={AD_ZONES.course}
        messages={courseChatAdMessages}
        omitEmptyMessages
        context={
          state.courseSubject
            ? `user is waiting for their ${state.courseSubject} course to generate`
            : 'user is waiting for their new course to generate'
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F9FAFB',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 20,
    fontSize: 16,
    color: '#6B7280',
  },
  successContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  successTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#10B981',
    marginBottom: 10,
  },
  successMessage: {
    fontSize: 16,
    color: '#1F2937',
    textAlign: 'center',
    marginBottom: 20,
  },
  topicCount: {
    fontSize: 14,
    color: '#6B7280',
  },
  errorWrap: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  errorCard: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: '#FEF2F2', // red-tinted card
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
  },
  errorTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#DC2626',
    marginBottom: 10,
    textAlign: 'center',
  },
  errorMessage: {
    fontSize: 15,
    color: '#991B1B',
    textAlign: 'center',
    marginBottom: 20,
    lineHeight: 21,
  },
  errorLink: {
    marginTop: 16,
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  errorLinkText: {
    fontSize: 14,
    color: '#6B7280',
    textDecorationLine: 'underline',
  },
});
