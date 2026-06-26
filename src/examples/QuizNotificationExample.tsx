/**
 * Quiz Notification Integration Example
 *
 * This example demonstrates how to integrate the enhanced notification system
 * with a real quiz component. It shows all the key integration points and
 * best practices for handling quiz events.
 */

import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, Alert, StyleSheet } from 'react-native';
import { useQuizEventNotifications } from '@/services/quizEventNotificationIntegration';
import { useAuth } from '@/context/AuthContext';

/**
 * Example Quiz Component with Notification Integration
 */
export const QuizNotificationExample: React.FC = () => {
  const { user } = useAuth();
  const {
    initialize,
    handleQuizStarted,
    handleQuizCompleted,
    handleQuizCreated,
    handleLeaderboardUpdate,
    handleWeeklyChallengeCreated,
    isReady,
  } = useQuizEventNotifications();

  const [isInitialized, setIsInitialized] = useState(false);
  const [currentQuiz, setCurrentQuiz] = useState<any>(null);

  // Initialize notification system when component mounts
  useEffect(() => {
    const initNotifications = async () => {
      try {
        await initialize();
        setIsInitialized(true);
        console.log('[QuizExample] Notification system initialized');
      } catch (error) {
        console.error('[QuizExample] Failed to initialize notifications:', error);
      }
    };

    initNotifications();
  }, [initialize]);

  /**
   * Example: Create a new quiz
   */
  const handleCreateQuiz = async () => {
    if (!isReady()) {
      Alert.alert('Error', 'Notification system not ready');
      return;
    }

    const quizData = {
      quizId: `quiz-${Date.now()}`,
      quizTitle: 'Advanced Mathematics',
      quizType: 'topic' as const,
      creatorId: user?.id || 'unknown',
      deadline: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 1 week
      isWeeklyChallenge: false,
    };

    try {
      await handleQuizCreated(quizData);
      setCurrentQuiz(quizData);
      Alert.alert('Success', 'Quiz created and notifications scheduled!');
    } catch (error) {
      Alert.alert('Error', 'Failed to create quiz');
      console.error('[QuizExample] Quiz creation failed:', error);
    }
  };

  /**
   * Example: Start a quiz
   */
  const handleStartQuiz = async () => {
    if (!currentQuiz || !isReady()) {
      Alert.alert('Error', 'No quiz available or system not ready');
      return;
    }

    try {
      await handleQuizStarted({
        quizId: currentQuiz.quizId,
        quizTitle: currentQuiz.quizTitle,
        userId: user?.id || 'unknown',
        isFirstQuiz: false, // Set to true for user's first quiz
        deadline: currentQuiz.deadline,
      });

      Alert.alert('Quiz Started', 'Good luck with your quiz!');
      // Navigate to quiz screen here
    } catch (error) {
      Alert.alert('Error', 'Failed to start quiz');
      console.error('[QuizExample] Quiz start failed:', error);
    }
  };

  /**
   * Example: Complete a quiz with excellent results
   */
  const handleCompleteQuizExcellent = async () => {
    if (!currentQuiz || !isReady()) {
      Alert.alert('Error', 'No quiz available or system not ready');
      return;
    }

    try {
      // Simulate quiz completion with excellent results
      await handleQuizCompleted({
        quizId: currentQuiz.quizId,
        quizTitle: currentQuiz.quizTitle,
        userId: user?.id || 'unknown',
        score: 95,
        accuracy: 92,
        streak: 7, // User has a 7-day streak
        completionTime: 300000, // 5 minutes
        leaderboardPosition: 5, // Moved up in leaderboard
        previousLeaderboardPosition: 10,
        newMilestones: ['Week Warrior', 'Perfect Score'], // New achievements
      });

      Alert.alert(
        'Excellent Work!',
        'You scored 95%! Notifications sent for leaderboard update and achievements.'
      );
    } catch (error) {
      Alert.alert('Error', 'Failed to complete quiz');
      console.error('[QuizExample] Quiz completion failed:', error);
    }
  };

  /**
   * Example: Complete a quiz with average results
   */
  const handleCompleteQuizAverage = async () => {
    if (!currentQuiz || !isReady()) {
      Alert.alert('Error', 'No quiz available or system not ready');
      return;
    }

    try {
      await handleQuizCompleted({
        quizId: currentQuiz.quizId,
        quizTitle: currentQuiz.quizTitle,
        userId: user?.id || 'unknown',
        score: 72,
        accuracy: 68,
        streak: 3,
        completionTime: 420000, // 7 minutes
      });

      Alert.alert('Quiz Complete', 'You scored 72%. Keep practicing!');
    } catch (error) {
      Alert.alert('Error', 'Failed to complete quiz');
      console.error('[QuizExample] Quiz completion failed:', error);
    }
  };

  /**
   * Example: Create a weekly challenge
   */
  const handleCreateWeeklyChallenge = async () => {
    if (!isReady()) {
      Alert.alert('Error', 'Notification system not ready');
      return;
    }

    try {
      await handleWeeklyChallengeCreated({
        challengeId: `weekly-${Date.now()}`,
        challengeTitle: 'Algebra Mastery Week',
        availableFrom: new Date(),
        deadline: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        difficulty: 'medium',
      });

      Alert.alert('Success', 'Weekly challenge created and notifications scheduled!');
    } catch (error) {
      Alert.alert('Error', 'Failed to create weekly challenge');
      console.error('[QuizExample] Weekly challenge creation failed:', error);
    }
  };

  /**
   * Example: Simulate leaderboard update
   */
  const handleLeaderboardUpdate = async () => {
    if (!isReady()) {
      Alert.alert('Error', 'Notification system not ready');
      return;
    }

    try {
      await handleLeaderboardUpdate({
        userId: user?.id || 'unknown',
        currentPosition: 3, // User moved up to 3rd place
        previousPosition: 8, // Was in 8th place
        leaderboardType: 'weekly',
      });

      Alert.alert('Leaderboard Updated', 'You moved from 8th to 3rd place!');
    } catch (error) {
      Alert.alert('Error', 'Failed to update leaderboard');
      console.error('[QuizExample] Leaderboard update failed:', error);
    }
  };

  /**
   * Example: Test notification preferences
   */
  const handleTestPreferences = async () => {
    try {
      const { getNotificationPreferences } = await import('@/services/oneSignalIntegration');
      const prefs = await getNotificationPreferences();

      Alert.alert(
        'Current Preferences',
        JSON.stringify(prefs, null, 2),
        [
          { text: 'OK' },
          {
            text: 'Customize',
            onPress: () => {
              // Navigate to settings
              console.log('Navigate to notification preferences');
            },
          },
        ]
      );
    } catch (error) {
      Alert.alert('Error', 'Failed to get preferences');
    }
  };

  if (!isInitialized) {
    return (
      <View style={styles.container}>
        <Text style={styles.loadingText}>Initializing notification system...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Quiz Notification Integration Example</Text>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Quiz Creation</Text>
        <TouchableOpacity style={styles.button} onPress={handleCreateQuiz}>
          <Text style={styles.buttonText}>Create New Quiz</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.button} onPress={handleCreateWeeklyChallenge}>
          <Text style={styles.buttonText}>Create Weekly Challenge</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Quiz Actions</Text>
        <TouchableOpacity
          style={[styles.button, !currentQuiz && styles.buttonDisabled]}
          onPress={handleStartQuiz}
          disabled={!currentQuiz}
        >
          <Text style={styles.buttonText}>Start Quiz</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.button, !currentQuiz && styles.buttonDisabled]}
          onPress={handleCompleteQuizExcellent}
          disabled={!currentQuiz}
        >
          <Text style={styles.buttonText}>Complete (Excellent)</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.button, !currentQuiz && styles.buttonDisabled]}
          onPress={handleCompleteQuizAverage}
          disabled={!currentQuiz}
        >
          <Text style={styles.buttonText}>Complete (Average)</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Leaderboard</Text>
        <TouchableOpacity style={styles.button} onPress={handleLeaderboardUpdate}>
          <Text style={styles.buttonText}>Simulate Leaderboard Update</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Preferences</Text>
        <TouchableOpacity style={styles.button} onPress={handleTestPreferences}>
          <Text style={styles.buttonText}>View Current Preferences</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.infoSection}>
        <Text style={styles.infoTitle}>Current Quiz:</Text>
        <Text style={styles.infoText}>
          {currentQuiz ? currentQuiz.quizTitle : 'No quiz created yet'}
        </Text>
        {currentQuiz && (
          <>
            <Text style={styles.infoTitle}>Deadline:</Text>
            <Text style={styles.infoText}>
              {new Date(currentQuiz.deadline).toLocaleString()}
            </Text>
          </>
        )}
      </View>

      <View style={styles.tipSection}>
        <Text style={styles.tipTitle}>Tips:</Text>
        <Text style={styles.tipText}>
          • Create a quiz first to see the full integration
        </Text>
        <Text style={styles.tipText}>
          • Try completing with different scores to see different notifications
        </Text>
        <Text style={styles.tipText}>
          • Check notification settings to customize preferences
        </Text>
        <Text style={styles.tipText}>
          • Monitor console logs to see notification system activity
        </Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 20,
    backgroundColor: '#f5f5f5',
  },
  loadingText: {
    fontSize: 16,
    textAlign: 'center',
    marginTop: 50,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 20,
    textAlign: 'center',
  },
  section: {
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 10,
  },
  button: {
    backgroundColor: '#007AFF',
    padding: 15,
    borderRadius: 8,
    marginBottom: 10,
    alignItems: 'center',
  },
  buttonDisabled: {
    backgroundColor: '#ccc',
  },
  buttonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  infoSection: {
    backgroundColor: '#f0f0f0',
    padding: 15,
    borderRadius: 8,
    marginBottom: 20,
  },
  infoTitle: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 5,
  },
  infoText: {
    fontSize: 14,
    marginBottom: 5,
  },
  tipSection: {
    backgroundColor: '#e3f2fd',
    padding: 15,
    borderRadius: 8,
  },
  tipTitle: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 5,
  },
  tipText: {
    fontSize: 13,
    marginBottom: 3,
  },
});

/**
 * Usage Instructions:
 *
 * 1. Import the component:
 *    import { QuizNotificationExample } from '@/examples/QuizNotificationExample';
 *
 * 2. Add to your app navigation or use directly:
 *    <QuizNotificationExample />
 *
 * 3. Test the various notification flows:
 *    - Create a quiz
 *    - Start the quiz
 *    - Complete with different scores
 *    - Create weekly challenges
 *    - Update leaderboard
 *
 * 4. Check the notification center/scheduled notifications
 * 5. Monitor console logs for detailed activity
 * 6. Test with different notification preferences
 */