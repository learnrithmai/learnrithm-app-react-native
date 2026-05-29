import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, Alert, ActivityIndicator } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useCourseCreation } from '../../../context/CourseCreationContext';
import { AIGenerationProgress } from '../../../components/AIGenerationProgress';
import { aiApi } from '../../../lib/api/aiApi';
import { AICourseGenerationRequest, GeneratedCourse, GeneratedTopic } from '../../../types/ai';
import { quizApi } from '../../../lib/api/client';
import { logCourseEvent, ANALYTICS_PARAMS } from '../../../services/analytics';

export default function CourseCreatedSuccess() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const { state } = useCourseCreation();

  const [showProgress, setShowProgress] = useState(true);
  const [generatedCourse, setGeneratedCourse] = useState<GeneratedCourse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [jobId, setJobId] = useState<string | null>(null); // Store jobId in component state
  const [isInitializing, setIsInitializing] = useState(false); // Prevent duplicate initialization
  const [createdCourseId, setCreatedCourseId] = useState<string | null>(null); // Store the actual course ID

  const handleAIGenerationComplete = async (result: GeneratedCourse) => {
    console.log('AI Generation Complete! Result:', result);
    try {
      // Transform result to ensure proper structure for display
      const transformedResult: GeneratedCourse = {
        topics: result.topics || [],
        metadata: result.metadata || {
          courseName: (result as any).mainTopic || state.courseSubject || 'My Course',
          description: (result as any).description || 'AI-generated course',
          educationLevel: (result as any).educationLevel || state.educationLevel,
          difficulty: (result as any).difficulty || state.difficultyLevel || 'Intermediate'
        }
      };

      console.log('Transformed result for display:', transformedResult);
      setGeneratedCourse(transformedResult);
      setShowProgress(false);

      // Create the course in the database with AI-generated content
      const courseId = await createCourseWithAIContent(result);

      // Log course generation completed event
      if (courseId) {
        await logCourseEvent('COURSE_GENERATION_COMPLETED', {
          [ANALYTICS_PARAMS.COURSE_ID]: courseId,
          [ANALYTICS_PARAMS.LESSON_COUNT]: transformedResult.topics?.length || 0,
        });
      }

      // Navigate to course details using the actual course ID
      const courseId = await createCourseWithAIContent(result);

      // Navigate to course details using the actual course ID
      if (courseId) {
        console.log('Navigating to course details with ID:', courseId);
        router.push(`/course/detail/${courseId}`);
      } else {
        console.error('No course ID available for navigation');
        setError('Course created but unable to navigate. Please try again.');
        setShowProgress(false);
      }
    } catch (error) {
      console.error('Error creating course with AI content:', error);
      setError('Failed to create course. Please try again.');
      setShowProgress(false);
    }
  };

  const handleAIGenerationError = (error: Error) => {
    console.error('AI generation error:', error);
    setError(error.message);
    setShowProgress(false);

    // Log course generation failed event
    logCourseEvent('COURSE_GENERATION_FAILED', {
      [ANALYTICS_PARAMS.ERROR_TYPE]: error.message || 'Unknown error',
    }).catch(console.error);

    Alert.alert(
      'Generation Failed',
      error.message || 'Failed to generate course content. Please try again.',
      [
        { text: 'Try Again', onPress: () => router.back() },
        { text: 'Cancel', onPress: () => router.push('/(tabs)') }
      ]
    );
  };

  const handleCancelGeneration = () => {
    setShowProgress(false);
    router.back();
  };

  const createCourseWithAIContent = async (aiResult: GeneratedCourse): Promise<string | null> => {
    try {
      console.log('Creating course with AI result:', aiResult);

      // Handle different response structures from backend
      let topics: GeneratedTopic[] = [];
      let courseName = state.courseSubject || 'My Course';
      let description = `AI-generated course focused on ${state.focusAreas.join(', ')}`;

      // Check if result matches the expected GeneratedCourse structure
      if (aiResult.topics && Array.isArray(aiResult.topics)) {
        topics = aiResult.topics;
        if (aiResult.metadata?.courseName) {
          courseName = aiResult.metadata.courseName;
        }
        if (aiResult.metadata?.description) {
          description = aiResult.metadata.description;
        }
      }
      // Handle backend response structure with data object
      else if ((aiResult as any).data) {
        console.log('Processing backend data structure:', (aiResult as any).data);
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

      console.log('Extracted topics:', topics);
      console.log('Course name:', courseName);
      console.log('Number of topics:', topics.length);

      if (topics.length === 0) {
        throw new Error('No topics found in AI-generated content');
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

      console.log('Creating course with data:', courseData);
      const response = await quizApi.createCourse(courseData);
      console.log('Course created successfully:', response);

      // Store the actual course ID for navigation
      if (response.course?.id) {
        setCreatedCourseId(response.course.id);
        console.log('Stored course ID:', response.course.id);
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
        language: 'English',
        // Only include topicCount if user didn't make selections
        ...(hasUserSelections ? {} : { topicCount: 5 }),
        learningMaterials: state.learningMaterials,
        country: state.country?.name,
        school: state.schoolName, // Backend expects 'school' not 'schoolName'
        curriculum: state.curriculum,
        selectedTopics: hasUserSelections ? state.selectedSubtopics : undefined
      };

      // Log course generation initiated event
      await logCourseEvent('COURSE_GENERATION_INITIATED', {
        [ANALYTICS_PARAMS.SUBJECT]: state.courseSubject || 'Unknown',
      });

      const response = await aiApi.generateCourse(courseGenerationRequest);
      console.log('AI Course Generation Response:', response);
      console.log('Job ID from response:', response.jobId);
      // Backend returns { success: true, jobId: "...", message: "..." }
      return response.jobId || response.jobId;
    } catch (error) {
      console.error('Error starting AI generation:', error);
      throw error;
    }
  };

  // Start AI generation when component mounts
  useEffect(() => {
    console.log('CourseCreatedSuccess component mounted');

    // Prevent duplicate initialization
    if (isInitializing || jobId) {
      console.log('Already initializing or job exists, skipping...');
      return;
    }

    const initializeGeneration = async () => {
      try {
        setIsInitializing(true);
        console.log('Starting AI generation initialization...');
        console.log('Current state:', {
          courseSubject: state.courseSubject,
          focusAreas: state.focusAreas,
          selectedSubtopics: state.selectedSubtopics,
          educationLevel: state.educationLevel
        });

        const generatedJobId = await startAIGeneration();
        console.log('Generated Job ID:', generatedJobId);
        console.log('Generated Job ID type:', typeof generatedJobId);

        if (generatedJobId) {
          setJobId(generatedJobId); // Store the jobId in component state
          console.log('Job ID set in state:', generatedJobId);
        } else {
          console.error('Job ID is null/undefined!');
          throw new Error('Failed to get job ID from response');
        }
      } catch (error) {
        console.error('AI generation initialization failed:', error);
        handleAIGenerationError(error as Error);
      } finally {
        setIsInitializing(false);
      }
    };

    initializeGeneration();

    return () => {
      console.log('CourseCreatedSuccess component unmounting');
      // Cleanup if component unmounts
      if (jobId) {
        console.log('Cancelling job on unmount:', jobId);
        aiApi.cancelJob(jobId).catch(console.error);
      }
    };
  }, [isInitializing, jobId]);

  if (error) {
    return (
      <View style={styles.errorContainer}>
        <Text style={styles.errorTitle}>Generation Failed</Text>
        <Text style={styles.errorMessage}>{error}</Text>
      </View>
    );
  }

  if (!showProgress && generatedCourse) {
    // Handle different data structures for display
    const courseName = generatedCourse.metadata?.courseName ||
                     (generatedCourse as any).mainTopic ||
                     state.courseSubject ||
                     'Your Course';
    const topicsCount = generatedCourse.topics?.length || 0;

    return (
      <View style={styles.successContainer}>
        <Text style={styles.successTitle}>Course Created Successfully!</Text>
        <Text style={styles.successMessage}>
          Your AI-generated course &quot;{courseName}&quot; is ready.
        </Text>
        <Text style={styles.topicCount}>
          {topicsCount} topics generated
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {showProgress && jobId ? (
        <AIGenerationProgress
          jobId={jobId}
          onComplete={handleAIGenerationComplete}
          onError={handleAIGenerationError}
          onCancel={handleCancelGeneration}
        />
      ) : (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#4F46E5" />
          <Text style={styles.loadingText}>Initializing AI generation...</Text>
        </View>
      )}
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
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  errorTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#DC2626',
    marginBottom: 10,
  },
  errorMessage: {
    fontSize: 16,
    color: '#1F2937',
    textAlign: 'center',
  },
});
