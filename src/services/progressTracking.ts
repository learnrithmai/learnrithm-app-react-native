/**
 * Progress Tracking Service
 *
 * Comprehensive progress tracking for quiz-interleaved learning.
 * Manages topic completion, quiz status, and overall course progress.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { quizApi } from '@/lib/api/client';
import { quizErrorHandler } from '@/utils/quizErrorHandler';
// Funnel instrumentation (BUG-012): the lesson screens call this service to
// record completion, so the service is the allowed chokepoint for the
// `module_completed` event — the screens themselves are owned by another
// agent this sprint. Imported lazily at fire time (not statically): a static
// import would pull the native Firebase Analytics module into every flow that
// merely imports progressTracking.

// Storage keys
const STORAGE_KEYS = {
  COURSE_PROGRESS: 'course_progress_',
  TOPIC_PROGRESS: 'topic_progress_',
  QUIZ_STATUS: 'quiz_status_',
  OVERALL_PROGRESS: 'overall_progress_',
};

// Topic status types
export type TopicStatus = 'pending' | 'in_progress' | 'completed' | 'locked';

// Quiz status types
export type QuizStatus = 'not_started' | 'in_progress' | 'passed' | 'failed';

// Interface for topic progress
export interface TopicProgress {
  id: string;
  courseId: string;
  title: string;
  order: number;
  status: TopicStatus;
  hasQuiz: boolean;
  quizRequired: boolean;
  quizStatus?: QuizStatus;
  quizScore?: number;
  quizAttempts?: number;
  lessonCompleted: boolean;
  startedAt?: string;
  completedAt?: string;
  lastAccessedAt?: string;
}

// Interface for quiz completion record
export interface QuizCompletionRecord {
  quizId: string;
  topicId: string;
  courseId: string;
  score: number;
  passed: boolean;
  completedAt: string;
  attempts: number;
}

// Interface for overall course progress
export interface CourseProgress {
  courseId: string;
  totalTopics: number;
  completedTopics: number;
  completedQuizzes: number;
  overallProgress: number; // 0-100
  currentTopicId?: string;
  lastUpdated: string;
  isFinalQuizAvailable?: boolean;
  isCourseCompleted?: boolean;
  certificateEligible?: boolean;
}

// Interface for progress update
export interface ProgressUpdate {
  topicId: string;
  courseId: string;
  status?: TopicStatus;
  lessonCompleted?: boolean;
  quizStatus?: QuizStatus;
  quizScore?: number;
  quizPassed?: boolean;
}

/**
 * Progress Tracking Service Class
 */
class ProgressTrackingService {
  /**
   * Get all topics for a course with progress
   */
  async getCourseTopics(courseId: string): Promise<TopicProgress[]> {
    try {
      const response = await quizApi.getCourseTopics(courseId);

      if (response?.success && Array.isArray(response?.topics)) {
        // Get local progress data
        const localProgress = await this.getLocalCourseProgress(courseId);

        // Merge API data with local progress
        const topicsWithProgress = response.topics.map((topic: any) => {
          const localTopicProgress = localProgress?.find(
            (p: TopicProgress) => p?.id === topic?.id
          );

          return {
            id: topic?.id ?? '',
            courseId: courseId,
            title: topic?.title ?? 'Untitled Topic',
            order: topic?.order ?? 0,
            status: localTopicProgress?.status || topic?.status || 'pending',
            hasQuiz: topic?.hasQuiz || false,
            quizRequired: topic?.quizRequired !== undefined ? topic.quizRequired : topic?.hasQuiz,
            quizStatus: localTopicProgress?.quizStatus || (topic?.hasQuiz ? 'not_started' : undefined),
            quizScore: localTopicProgress?.quizScore ?? topic?.quizScore,
            quizAttempts: localTopicProgress?.quizAttempts ?? 0,
            lessonCompleted: localTopicProgress?.lessonCompleted || topic?.lessonCompleted || false,
            startedAt: localTopicProgress?.startedAt,
            completedAt: localTopicProgress?.completedAt,
            lastAccessedAt: localTopicProgress?.lastAccessedAt,
          } as TopicProgress;
        });

        // Sort by order
        return topicsWithProgress.sort((a, b) => (a?.order ?? 0) - (b?.order ?? 0));
      }

      return [];
    } catch (error) {
      console.error('Error getting course topics:', error);

      // Use comprehensive error handling
      const parsedError = quizErrorHandler.parseError(error, {
        operation: 'getCourseTopics',
        courseId,
      });

      // Log error but don't throw - use fallback to local storage
      console.warn('Using local fallback for course topics:', parsedError?.userMessage ?? 'Unknown error');

      // Fallback to local storage
      return await this.getLocalCourseProgress(courseId);
    }
  }

  /**
   * Get local course progress from AsyncStorage
   */
  async getLocalCourseProgress(courseId: string): Promise<TopicProgress[]> {
    try {
      const data = await AsyncStorage.getItem(STORAGE_KEYS.COURSE_PROGRESS + courseId);
      if (!data) return [];

      const parsed = JSON.parse(data);
      return Array.isArray(parsed) ? parsed : [];
    } catch (error) {
      console.error('Error getting local course progress:', error);
      return [];
    }
  }

  /**
   * Save course progress to AsyncStorage
   */
  async saveCourseProgress(courseId: string, topics: TopicProgress[]): Promise<void> {
    try {
      await AsyncStorage.setItem(
        STORAGE_KEYS.COURSE_PROGRESS + courseId,
        JSON.stringify(topics)
      );
    } catch (error) {
      const parsedError = quizErrorHandler.parseError(error, {
        operation: 'saveCourseProgress',
        courseId,
        topicCount: topics.length,
      });

      // Log progress sync errors but don't throw
      console.warn('Failed to save progress locally:', parsedError.userMessage);
    }
  }

  /**
   * Update topic progress
   */
  async updateTopicProgress(update: ProgressUpdate): Promise<TopicProgress | null> {
    try {
      const { topicId, courseId } = update;

      // Get current progress
      const topics = await this.getCourseTopics(courseId);
      const topicIndex = topics.findIndex((t) => t.id === topicId);

      if (topicIndex === -1) {
        console.error('Topic not found:', topicId);
        return null;
      }

      // Update topic
      const topic = topics[topicIndex];
      const now = new Date().toISOString();

      // Pre-mutation state: used below so `module_completed` fires only on the
      // actual pending/in-progress → completed TRANSITION, never on repeat
      // (idempotent) completion calls for an already-completed topic.
      const wasCompleted = topic.status === 'completed';

      if (update.status !== undefined) {
        topic.status = update.status;
      }

      if (update.lessonCompleted !== undefined) {
        topic.lessonCompleted = update.lessonCompleted;

        // Mark as in_progress if lesson is started
        if (update.lessonCompleted && !topic.startedAt) {
          topic.startedAt = now;
          topic.status = 'in_progress';
        }

        // Mark as completed if lesson is done and quiz is not required
        if (update.lessonCompleted && !topic.quizRequired) {
          topic.status = 'completed';
          topic.completedAt = now;
        }

        // If lesson is completed and quiz is required but already passed, mark as completed
        if (update.lessonCompleted && topic.quizRequired && topic.quizStatus === 'passed') {
          topic.status = 'completed';
          topic.completedAt = now;
        }
      }

      if (update.quizStatus !== undefined) {
        topic.quizStatus = update.quizStatus;
        topic.quizAttempts = (topic.quizAttempts || 0) + 1;

        if (update.quizStatus === 'passed') {
          topic.status = 'completed';
          topic.completedAt = now;
        }
      }

      if (update.quizScore !== undefined) {
        topic.quizScore = update.quizScore;
      }

      if (update.quizPassed !== undefined) {
        // Update quiz status based on passed flag
        if (update.quizPassed) {
          topic.quizStatus = 'passed';
          topic.status = 'completed';
          topic.completedAt = now;
        }
      }

      topic.lastAccessedAt = now;

      // Save updated progress
      topics[topicIndex] = topic;
      await this.saveCourseProgress(courseId, topics);

      // Funnel event (BUG-012): fire `module_completed` exactly once, on the
      // first transition of this topic to completed — regardless of which path
      // completed it (lesson finished without quiz, quiz passed, quiz score).
      // Best-effort: import + call failures are swallowed so instrumentation
      // can never break progress tracking.
      if (!wasCompleted && topic.status === 'completed') {
        import('@/services/analytics')
          .then(({ logModuleCompleted }) =>
            logModuleCompleted({
              moduleId: topic.id,
              courseId,
              moduleTitle: topic.title,
            })
          )
          .catch(() => {});
      }

      // Update overall progress
      await this.updateOverallProgress(courseId);

      return topic;
    } catch (error) {
      console.error('Error updating topic progress:', error);
      return null;
    }
  }

  /**
   * Mark lesson as completed
   */
  async completeLesson(topicId: string, courseId: string): Promise<void> {
    await this.updateTopicProgress({
      topicId,
      courseId,
      lessonCompleted: true,
    });
  }

  /**
   * Mark quiz as passed
   */
  async completeQuiz(
    topicId: string,
    courseId: string,
    score: number,
    passed: boolean
  ): Promise<void> {
    await this.updateTopicProgress({
      topicId,
      courseId,
      quizStatus: passed ? 'passed' : 'failed',
      quizScore: score,
      quizPassed: passed,
    });
  }

  /**
   * Get overall course progress
   */
  async getOverallProgress(courseId: string): Promise<CourseProgress | null> {
    try {
      // Check cache first
      const cached = await AsyncStorage.getItem(STORAGE_KEYS.OVERALL_PROGRESS + courseId);
      if (cached) {
        const parsed = JSON.parse(cached);
        // Check if cache is recent (within 5 minutes)
        const cacheAge = Date.now() - new Date(parsed.lastUpdated).getTime();
        if (cacheAge < 5 * 60 * 1000) {
          return parsed;
        }
      }

      // Calculate fresh progress
      const topics = await this.getCourseTopics(courseId);
      return await this.calculateOverallProgress(courseId, topics);
    } catch (error) {
      console.error('Error getting overall progress:', error);
      return null;
    }
  }

  /**
   * Calculate overall course progress from topics
   */
  private async calculateOverallProgress(
    courseId: string,
    topics: TopicProgress[]
  ): Promise<CourseProgress> {
    const totalTopics = topics.length;
    const completedTopics = topics.filter((t) => t.status === 'completed').length;
    const completedQuizzes = topics.filter(
      (t) => t.quizStatus === 'passed' && t.hasQuiz
    ).length;

    // Calculate progress percentage
    // Each topic contributes equally: completed lesson (50%) + passed quiz (50%)
    let totalProgress = 0;
    topics.forEach((topic) => {
      let topicProgress = 0;

      // Lesson completion contributes 50%
      if (topic.lessonCompleted || topic.status === 'completed') {
        topicProgress += 50;
      }

      // Quiz completion contributes 50% (if quiz is required)
      if (topic.hasQuiz && topic.quizRequired) {
        if (topic.quizStatus === 'passed') {
          topicProgress += 50;
        }
      } else if (!topic.hasQuiz) {
        // No quiz required, full credit for lesson completion
        if (topic.lessonCompleted || topic.status === 'completed') {
          topicProgress = 100;
        }
      }

      totalProgress += topicProgress;
    });

    const overallProgress = totalTopics > 0 ? Math.round(totalProgress / totalTopics) : 0;

    // Find current topic (first in-progress or pending topic)
    const currentTopic = topics.find(
      (t) => t.status === 'in_progress' || t.status === 'pending'
    );

    // Check if final quiz is available and course completion status
    const allTopicsCompleted = completedTopics >= totalTopics;
    const isFinalQuizCompleted = await this.isFinalQuizCompleted(courseId);

    const progress: CourseProgress = {
      courseId,
      totalTopics,
      completedTopics,
      completedQuizzes,
      overallProgress,
      currentTopicId: currentTopic?.id,
      lastUpdated: new Date().toISOString(),
      isFinalQuizAvailable: allTopicsCompleted && !isFinalQuizCompleted,
      isCourseCompleted: allTopicsCompleted && isFinalQuizCompleted,
      certificateEligible: allTopicsCompleted && isFinalQuizCompleted,
    };

    // Cache the result
    AsyncStorage.setItem(
      STORAGE_KEYS.OVERALL_PROGRESS + courseId,
      JSON.stringify(progress)
    ).catch((err) => console.error('Error caching progress:', err));

    return progress;
  }

  /**
   * Update overall course progress
   */
  async updateOverallProgress(courseId: string): Promise<void> {
    const topics = await this.getCourseTopics(courseId);
    await this.calculateOverallProgress(courseId, topics);
  }

  /**
   * Get current topic for a course
   */
  async getCurrentTopic(courseId: string): Promise<TopicProgress | null> {
    try {
      const topics = await this.getCourseTopics(courseId);

      // Find first in-progress topic
      const inProgress = topics.find((t) => t.status === 'in_progress');
      if (inProgress) {
        return inProgress;
      }

      // Find first pending topic
      const pending = topics.find((t) => t.status === 'pending');
      if (pending) {
        return pending;
      }

      // Return last completed topic if all are done
      const completed = topics.filter((t) => t.status === 'completed');
      if (completed.length > 0) {
        return completed[completed.length - 1];
      }

      return topics[0] || null;
    } catch (error) {
      console.error('Error getting current topic:', error);
      return null;
    }
  }

  /**
   * Get next topic in sequence
   */
  async getNextTopic(courseId: string, currentTopicId: string): Promise<TopicProgress | null> {
    try {
      const topics = await this.getCourseTopics(courseId);
      const currentIndex = topics.findIndex((t) => t.id === currentTopicId);

      if (currentIndex !== -1 && currentIndex < topics.length - 1) {
        return topics[currentIndex + 1];
      }

      return null;
    } catch (error) {
      console.error('Error getting next topic:', error);
      return null;
    }
  }

  /**
   * Check if current topic is the final topic
   */
  async isFinalTopic(courseId: string, topicId: string): Promise<boolean> {
    try {
      const topics = await this.getCourseTopics(courseId);
      const currentIndex = topics.findIndex((t) => t.id === topicId);

      // Check if this is the last topic
      if (currentIndex === -1) {
        return false;
      }

      return currentIndex === topics.length - 1;
    } catch (error) {
      console.error('Error checking if final topic:', error);
      return false;
    }
  }

  /**
   * Check if final comprehensive quiz should be triggered
   */
  async shouldTriggerFinalQuiz(courseId: string): Promise<boolean> {
    try {
      const progress = await this.getOverallProgress(courseId);

      if (!progress) {
        return false;
      }

      // If there are no topics, don't trigger
      if (progress.totalTopics === 0) {
        console.log('[ProgressTracking] No topics found, not triggering final quiz');
        return false;
      }

      // Check if all topics are completed but final quiz not taken
      const allTopicsCompleted = progress.completedTopics >= progress.totalTopics;
      const finalQuizCompleted = await this.isFinalQuizCompleted(courseId);

      // Only trigger if there are actual topics and all are completed
      const shouldTrigger = allTopicsCompleted && !finalQuizCompleted;
      console.log('[ProgressTracking] Final quiz trigger check:', {
        courseId,
        totalTopics: progress.totalTopics,
        completedTopics: progress.completedTopics,
        allTopicsCompleted,
        finalQuizCompleted,
        shouldTrigger
      });

      return shouldTrigger;
    } catch (error) {
      console.error('Error checking final quiz trigger:', error);
      return false;
    }
  }

  /**
   * Check if final quiz is completed
   */
  async isFinalQuizCompleted(courseId: string): Promise<boolean> {
    try {
      const data = await AsyncStorage.getItem(`final_quiz_completed_${courseId}`);
      return data === 'true';
    } catch (error) {
      console.error('Error checking final quiz completion:', error);
      return false;
    }
  }

  /**
   * Mark final quiz as completed
   */
  async markFinalQuizCompleted(
    courseId: string,
    score: number,
    passed: boolean
  ): Promise<void> {
    try {
      await AsyncStorage.setItem(`final_quiz_completed_${courseId}`, 'true');
      await AsyncStorage.setItem(
        `final_quiz_score_${courseId}`,
        JSON.stringify({ score, passed, completedAt: new Date().toISOString() })
      );

      // Update course completion status
      await this.updateCourseCompletionStatus(courseId, passed);
    } catch (error) {
      console.error('Error marking final quiz completed:', error);
    }
  }

  /**
   * Update course completion status
   */
  async updateCourseCompletionStatus(
    courseId: string,
    isCompleted: boolean
  ): Promise<void> {
    try {
      await AsyncStorage.setItem(
        `course_completed_${courseId}`,
        JSON.stringify({
          completed: isCompleted,
          completedAt: new Date().toISOString(),
        })
      );

      // Recalculate overall progress to update completion status
      await this.updateOverallProgress(courseId);
    } catch (error) {
      console.error('Error updating course completion status:', error);
    }
  }

  /**
   * Get final quiz results
   */
  async getFinalQuizResults(courseId: string): Promise<{
    score: number;
    passed: boolean;
    completedAt: string;
  } | null> {
    try {
      const data = await AsyncStorage.getItem(`final_quiz_score_${courseId}`);
      return data ? JSON.parse(data) : null;
    } catch (error) {
      console.error('Error getting final quiz results:', error);
      return null;
    }
  }

  /**
   * Check if user is eligible for certificate
   */
  async isCertificateEligible(courseId: string): Promise<boolean> {
    try {
      const completionData = await AsyncStorage.getItem(`course_completed_${courseId}`);
      if (!completionData) {
        return false;
      }

      const completion = JSON.parse(completionData);
      return completion.completed === true;
    } catch (error) {
      console.error('Error checking certificate eligibility:', error);
      return false;
    }
  }

  /**
   * Get comprehensive quiz data for all topics
   */
  async getComprehensiveQuizData(courseId: string): Promise<{
    topics: TopicProgress[];
    totalQuestions: number;
    questionsPerTopic: number;
  } | null> {
    try {
      const topics = await this.getCourseTopics(courseId);
      const topicsWithQuizzes = topics.filter(t => t.hasQuiz && t.quizRequired);

      if (topicsWithQuizzes.length === 0) {
        return null;
      }

      return {
        topics: topicsWithQuizzes,
        totalQuestions: topicsWithQuizzes.length * 5, // 5 questions per topic
        questionsPerTopic: 5,
      };
    } catch (error) {
      console.error('Error getting comprehensive quiz data:', error);
      return null;
    }
  }

  /**
   * Check if topic is accessible (previous topics completed)
   */
  async isTopicAccessible(courseId: string, topicId: string): Promise<boolean> {
    try {
      const topics = await this.getCourseTopics(courseId);
      const topicIndex = topics.findIndex((t) => t.id === topicId);

      if (topicIndex === 0) {
        return true; // First topic is always accessible
      }

      if (topicIndex === -1) {
        return false;
      }

      // Check if all previous topics are completed
      const previousTopics = topics.slice(0, topicIndex);
      return previousTopics.every((t) => t.status === 'completed');
    } catch (error) {
      console.error('Error checking topic accessibility:', error);
      return false;
    }
  }

  /**
   * Reset course progress (for testing or restart)
   */
  async resetCourseProgress(courseId: string): Promise<void> {
    try {
      await AsyncStorage.multiRemove([
        STORAGE_KEYS.COURSE_PROGRESS + courseId,
        STORAGE_KEYS.OVERALL_PROGRESS + courseId,
      ]);
    } catch (error) {
      console.error('Error resetting course progress:', error);
    }
  }

  /**
   * Get quiz completion history
   */
  async getQuizHistory(topicId: string): Promise<QuizCompletionRecord[]> {
    try {
      const data = await AsyncStorage.getItem(STORAGE_KEYS.QUIZ_STATUS + topicId);
      return data ? JSON.parse(data) : [];
    } catch (error) {
      console.error('Error getting quiz history:', error);
      return [];
    }
  }

  /**
   * Save quiz completion record
   */
  async saveQuizRecord(record: QuizCompletionRecord): Promise<void> {
    try {
      const history = await this.getQuizHistory(record.topicId);
      history.push(record);

      await AsyncStorage.setItem(
        STORAGE_KEYS.QUIZ_STATUS + record.topicId,
        JSON.stringify(history)
      );
    } catch (error) {
      console.error('Error saving quiz record:', error);
    }
  }
}

// Export singleton instance
export const progressTracking = new ProgressTrackingService();

// Export for React hooks
export default progressTracking;
