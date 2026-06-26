/**
 * Quiz Progress Context
 *
 * Manages comprehensive learning progress and analytics:
 * - Overall learning statistics and performance metrics
 * - Topic mastery levels and learning trajectories
 * - Quiz performance trends and patterns
 * - Study streaks and engagement metrics
 * - Personalized learning insights and recommendations
 * - Achievement tracking and milestones
 */

import React, { createContext, useContext, useState, useCallback, useEffect, useMemo, ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

// ============================================================================
// TYPES
// ============================================================================

export interface LearningMetrics {
  totalStudyTime: number;
  totalQuizzesCompleted: number;
  totalQuestionsAnswered: number;
  overallAccuracy: number;
  currentStreak: number;
  longestStreak: number;
  lastStudyDate: string | null;
  averageQuizScore: number;
  improvementRate: number; // Percentage improvement over time
}

export interface TopicMastery {
  topicId: string;
  topicName: string;
  courseId: string;
  masteryLevel: 'novice' | 'developing' | 'proficient' | 'advanced' | 'expert';
  masteryPercentage: number;
  quizzesCompleted: number;
  averageScore: number;
  bestScore: number;
  timeSpent: number;
  lastStudiedAt: string;
  firstStudiedAt: string;
  trend: 'improving' | 'stable' | 'declining';
  strengths: string[];
  weaknesses: string[];
  recommendedActions: string[];
}

export interface LearningPattern {
  period: string;
  quizzesCompleted: number;
  averageScore: number;
  studyTime: number;
  accuracy: number;
  topicsCovered: string[];
}

export interface Achievement {
  id: string;
  title: string;
  description: string;
  icon: string;
  unlockedAt?: string;
  progress: number;
  maxProgress: number;
  category: 'streak' | 'accuracy' | 'completion' | 'mastery' | 'engagement';
}

export interface LearningInsight {
  type: 'strength' | 'improvement' | 'recommendation' | 'milestone' | 'warning';
  title: string;
  description: string;
  actionable: boolean;
  priority: 'low' | 'medium' | 'high';
  relatedTopics?: string[];
  timestamp: string;
}

export interface StudySession {
  sessionId: string;
  startTime: string;
  endTime?: string;
  duration?: number;
  activities: {
    type: 'quiz' | 'lesson' | 'review' | 'practice';
    topicId: string;
    duration: number;
    score?: number;
    questionsAnswered?: number;
  }[];
  totalScore: number;
  topicsCovered: string[];
}

interface QuizProgressContextType {
  // State
  learningMetrics: LearningMetrics | null;
  topicMasteries: TopicMastery[];
  learningPatterns: LearningPattern[];
  achievements: Achievement[];
  insights: LearningInsight[];
  recentSessions: StudySession[];
  isLoading: boolean;
  error: string | null;

  // Actions - Learning Metrics
  updateLearningMetrics: (metrics: Partial<LearningMetrics>) => void;
  getLearningMetrics: () => LearningMetrics | null;
  calculateOverallProgress: () => {
    totalProgress: number;
    weeklyProgress: number;
    monthlyProgress: number;
    predictedCompletion: string;
  };

  // Actions - Topic Mastery
  updateTopicMastery: (topicId: string, mastery: Partial<TopicMastery>) => void;
  getTopicMastery: (topicId: string) => TopicMastery | null;
  getAllTopicMasteries: () => TopicMastery[];
  getMasteredTopics: () => TopicMastery[];
  getStrugglingTopics: () => TopicMastery[];
  calculateMasteryLevel: (topicId: string) => 'novice' | 'developing' | 'proficient' | 'advanced' | 'expert';

  // Actions - Learning Patterns
  recordLearningPattern: (pattern: Omit<LearningPattern, 'period'>) => void;
  getLearningPatterns: (period: 'week' | 'month' | 'all') => LearningPattern[];
  analyzePerformanceTrends: () => {
    trend: 'improving' | 'stable' | 'declining';
    confidence: number;
    factors: string[];
  };

  // Actions - Achievements
  unlockAchievement: (achievementId: string) => void;
  updateAchievementProgress: (achievementId: string, progress: number) => void;
  getAchievements: () => Achievement[];
  getUnlockedAchievements: () => Achievement[];
  getLockedAchievements: () => Achievement[];
  checkAchievements: () => void;

  // Actions - Learning Insights
  generateInsights: () => LearningInsight[];
  getInsights: () => LearningInsight[];
  dismissInsight: (insightId: string) => void;
  getRecommendedActions: () => string[];

  // Actions - Study Sessions
  startStudySession: () => string;
  endStudySession: (sessionId: string) => void;
  recordSessionActivity: (sessionId: string, activity: {
    type: 'quiz' | 'lesson' | 'review' | 'practice';
    topicId: string;
    duration: number;
    score?: number;
    questionsAnswered?: number;
  }) => void;
  getRecentSessions: (limit?: number) => StudySession[];

  // Actions - Analytics & Reporting
  generateWeeklyReport: () => {
    weekNumber: number;
    year: number;
    quizzesCompleted: number;
    averageScore: number;
    timeSpent: number;
    topicsStudied: string[];
    achievements: string[];
    improvement: number;
  };
  generateMonthlyReport: () => {
    month: number;
    year: number;
    quizzesCompleted: number;
    averageScore: number;
    timeSpent: number;
    topicsStudied: string[];
    achievements: string[];
    improvement: number;
  };
  exportLearningData: () => Promise<string>;

  // Actions - State Management
  loadProgressData: () => Promise<void>;
  saveProgressData: () => Promise<void>;
  clearProgressData: () => Promise<void>;
}

// ============================================================================
// CONTEXT SETUP
// ============================================================================

const QuizProgressContext = createContext<QuizProgressContextType | undefined>(undefined);

const LEARNING_METRICS_KEY = 'learning_metrics';
const TOPIC_MASTERY_KEY = 'topic_mastery';
const LEARNING_PATTERNS_KEY = 'learning_patterns';
const ACHIEVEMENTS_KEY = 'achievements';
const INSIGHTS_KEY = 'learning_insights';
const STUDY_SESSIONS_KEY = 'study_sessions';

const initialLearningMetrics: LearningMetrics = {
  totalStudyTime: 0,
  totalQuizzesCompleted: 0,
  totalQuestionsAnswered: 0,
  overallAccuracy: 0,
  currentStreak: 0,
  longestStreak: 0,
  lastStudyDate: null,
  averageQuizScore: 0,
  improvementRate: 0,
};

// Predefined achievements
const predefinedAchievements: Omit<Achievement, 'progress' | 'unlockedAt'>[] = [
  {
    id: 'first_quiz',
    title: 'First Steps',
    description: 'Complete your first quiz',
    icon: '🎯',
    maxProgress: 1,
    category: 'completion',
  },
  {
    id: 'streak_7',
    title: 'Week Warrior',
    description: 'Maintain a 7-day study streak',
    icon: '🔥',
    maxProgress: 7,
    category: 'streak',
  },
  {
    id: 'streak_30',
    title: 'Month Master',
    description: 'Maintain a 30-day study streak',
    icon: '⭐',
    maxProgress: 30,
    category: 'streak',
  },
  {
    id: 'perfect_score',
    title: 'Perfectionist',
    description: 'Score 100% on any quiz',
    icon: '💯',
    maxProgress: 1,
    category: 'accuracy',
  },
  {
    id: 'quiz_10',
    title: 'Quiz Enthusiast',
    description: 'Complete 10 quizzes',
    icon: '📚',
    maxProgress: 10,
    category: 'completion',
  },
  {
    id: 'quiz_50',
    title: 'Quiz Master',
    description: 'Complete 50 quizzes',
    icon: '🎓',
    maxProgress: 50,
    category: 'completion',
  },
  {
    id: 'accuracy_80',
    title: 'Sharp Shooter',
    description: 'Maintain 80% overall accuracy',
    icon: '🎯',
    maxProgress: 80,
    category: 'accuracy',
  },
  {
    id: 'topic_master',
    title: 'Topic Master',
    description: 'Master any topic to expert level',
    icon: '🏆',
    maxProgress: 1,
    category: 'mastery',
  },
  {
    id: 'study_hour',
    title: 'Dedicated Learner',
    description: 'Study for 1 hour total',
    icon: '⏰',
    maxProgress: 3600, // 1 hour in seconds
    category: 'engagement',
  },
  {
    id: 'study_10_hours',
    title: 'Study Champion',
    description: 'Study for 10 hours total',
    icon: '🏅',
    maxProgress: 36000, // 10 hours in seconds
    category: 'engagement',
  },
];

// ============================================================================
// PROVIDER
// ============================================================================

export function QuizProgressProvider({ children }: { children: ReactNode }) {
  const [learningMetrics, setLearningMetrics] = useState<LearningMetrics | null>(null);
  const [topicMasteries, setTopicMasteries] = useState<TopicMastery[]>([]);
  const [learningPatterns, setLearningPatterns] = useState<LearningPattern[]>([]);
  const [achievements, setAchievements] = useState<Achievement[]>([]);
  const [insights, setInsights] = useState<LearningInsight[]>([]);
  const [recentSessions, setRecentSessions] = useState<StudySession[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Load progress data on mount
  useEffect(() => {
    loadProgressData();
  }, []);

  // Save progress data when it changes (debounced)
  useEffect(() => {
    if (!learningMetrics && topicMasteries.length === 0 && achievements.length === 0) {
      return;
    }

    const timeoutId = setTimeout(() => {
      saveProgressData();
    }, 1000); // 1 second debounce

    return () => clearTimeout(timeoutId);
  }, [learningMetrics, topicMasteries, achievements]);

  // ============================================================================
  // ACTIONS - LEARNING METRICS
  // ============================================================================

  const updateLearningMetrics = useCallback((metrics: Partial<LearningMetrics>) => {
    setLearningMetrics((prev) => {
      const updated = {
        ...(prev || initialLearningMetrics),
        ...metrics,
      };

      // Check for achievements
      checkAchievements();

      return updated;
    });
  }, []);

  const getLearningMetrics = useCallback((): LearningMetrics | null => {
    return learningMetrics;
  }, [learningMetrics]);

  const calculateOverallProgress = useCallback(() => {
    const now = new Date();
    const weekStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() - now.getDay());
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

    const weeklyPatterns = learningPatterns.filter((p) => new Date(p.period) >= weekStart);
    const monthlyPatterns = learningPatterns.filter((p) => new Date(p.period) >= monthStart);

    const weeklyProgress = weeklyPatterns.reduce((sum, p) => sum + p.quizzesCompleted, 0);
    const monthlyProgress = monthlyPatterns.reduce((sum, p) => sum + p.quizzesCompleted, 0);
    const totalProgress = learningPatterns.reduce((sum, p) => sum + p.quizzesCompleted, 0);

    // Predict completion based on current rate
    const avgWeeklyRate = weeklyProgress / 7; // quizzes per day
    const remainingQuizzes = 100 - totalProgress; // Assuming 100 as target
    const daysToCompletion = avgWeeklyRate > 0 ? Math.ceil(remainingQuizzes / avgWeeklyRate) : Infinity;
    const predictedDate = new Date(now.getTime() + daysToCompletion * 24 * 60 * 60 * 1000);

    return {
      totalProgress,
      weeklyProgress,
      monthlyProgress,
      predictedCompletion: isFinite(daysToCompletion)
        ? predictedDate.toLocaleDateString()
        : 'Not predictable',
    };
  }, [learningPatterns]);

  // ============================================================================
  // ACTIONS - TOPIC MASTERY
  // ============================================================================

  const updateTopicMastery = useCallback((topicId: string, mastery: Partial<TopicMastery>) => {
    setTopicMasteries((prev) => {
      const existingIndex = prev.findIndex((t) => t.topicId === topicId);

      if (existingIndex >= 0) {
        const updated = [...prev];
        updated[existingIndex] = {
          ...updated[existingIndex],
          ...mastery,
          lastStudiedAt: new Date().toISOString(),
        };

        // Recalculate mastery level and trend
        updated[existingIndex].masteryLevel = calculateMasteryLevelForTopic(
          updated[existingIndex]
        );
        updated[existingIndex].masteryPercentage = calculateMasteryPercentage(
          updated[existingIndex]
        );
        updated[existingIndex].trend = calculateTrend(updated[existingIndex]);

        return updated;
      } else {
        // Create new topic mastery
        const newTopic: TopicMastery = {
          topicId,
          topicName: mastery.topicName || 'Unknown Topic',
          courseId: mastery.courseId || '',
          masteryLevel: 'novice',
          masteryPercentage: 0,
          quizzesCompleted: mastery.quizzesCompleted || 0,
          averageScore: mastery.averageScore || 0,
          bestScore: mastery.bestScore || 0,
          timeSpent: mastery.timeSpent || 0,
          lastStudiedAt: new Date().toISOString(),
          firstStudiedAt: new Date().toISOString(),
          trend: 'stable',
          strengths: [],
          weaknesses: [],
          recommendedActions: [],
        };

        newTopic.masteryLevel = calculateMasteryLevelForTopic(newTopic);
        newTopic.masteryPercentage = calculateMasteryPercentage(newTopic);

        return [...prev, newTopic];
      }
    });

    // Check for achievements
    checkAchievements();
  }, []);

  const getTopicMastery = useCallback((topicId: string): TopicMastery | null => {
    return topicMasteries.find((t) => t.topicId === topicId) || null;
  }, [topicMasteries]);

  const getAllTopicMasteries = useCallback((): TopicMastery[] => {
    return topicMasteries;
  }, [topicMasteries]);

  const getMasteredTopics = useCallback((): TopicMastery[] => {
    return topicMasteries.filter((t) => t.masteryLevel === 'expert' || t.masteryLevel === 'advanced');
  }, [topicMasteries]);

  const getStrugglingTopics = useCallback((): TopicMastery[] => {
    return topicMasteries.filter((t) => t.masteryLevel === 'novice' || t.masteryLevel === 'developing');
  }, [topicMasteries]);

  const calculateMasteryLevel = useCallback((topicId: string): 'novice' | 'developing' | 'proficient' | 'advanced' | 'expert' => {
    const topic = topicMasteries.find((t) => t.topicId === topicId);
    if (!topic) return 'novice';

    return calculateMasteryLevelForTopic(topic);
  }, [topicMasteries]);

  // ============================================================================
  // ACTIONS - LEARNING PATTERNS
  // ============================================================================

  const recordLearningPattern = useCallback((pattern: Omit<LearningPattern, 'period'>) => {
    const newPattern: LearningPattern = {
      period: new Date().toISOString(),
      ...pattern,
    };

    setLearningPatterns((prev) => [newPattern, ...prev].slice(0, 100)); // Keep last 100
  }, []);

  const getLearningPatterns = useCallback((period: 'week' | 'month' | 'all'): LearningPattern[] => {
    const now = new Date();

    if (period === 'all') {
      return learningPatterns;
    }

    const cutoffDate = period === 'week'
      ? new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)
      : new Date(now.getFullYear(), now.getMonth(), 1);

    return learningPatterns.filter((p) => new Date(p.period) >= cutoffDate);
  }, [learningPatterns.length]); // Only depend on length, not the entire array

  const analyzePerformanceTrends = useCallback(() => {
    if (learningPatterns.length < 2) {
      return {
        trend: 'stable' as const,
        confidence: 0,
        factors: ['Insufficient data'],
      };
    }

    const recentPatterns = learningPatterns.slice(0, 10);
    const scores = recentPatterns.map((p) => p.averageScore);

    // Calculate trend
    const earlyScores = scores.slice(0, Math.floor(scores.length / 2));
    const recentScores = scores.slice(Math.floor(scores.length / 2));

    const earlyAvg = earlyScores.reduce((sum, s) => sum + s, 0) / earlyScores.length;
    const recentAvg = recentScores.reduce((sum, s) => sum + s, 0) / recentScores.length;

    const difference = recentAvg - earlyAvg;

    let trend: 'improving' | 'stable' | 'declining';
    let confidence: number;
    const factors: string[] = [];

    if (difference > 5) {
      trend = 'improving';
      confidence = Math.min(100, difference * 2);
      factors.push('Consistent score improvement');
    } else if (difference < -5) {
      trend = 'declining';
      confidence = Math.min(100, Math.abs(difference) * 2);
      factors.push('Recent scores below average');
    } else {
      trend = 'stable';
      confidence = 70 + Math.abs(difference);
      factors.push('Consistent performance');
    }

    // Add additional factors
    if (recentPatterns.some((p) => p.accuracy > 80)) {
      factors.push('High accuracy in recent sessions');
    }
    if (recentPatterns.some((p) => p.studyTime > 1800)) {
      factors.push('Good study duration');
    }

    return { trend, confidence, factors };
  }, [learningPatterns.length]); // Only depend on length, recalculates when length changes

  // ============================================================================
  // ACTIONS - ACHIEVEMENTS
  // ============================================================================

  const unlockAchievement = useCallback((achievementId: string) => {
    setAchievements((prev) => {
      return prev.map((a) =>
        a.id === achievementId
          ? { ...a, unlockedAt: new Date().toISOString(), progress: a.maxProgress }
          : a
      );
    });

    // Generate insight for achievement
    const achievement = predefinedAchievements.find((a) => a.id === achievementId);
    if (achievement) {
      const insight: LearningInsight = {
        type: 'milestone',
        title: 'Achievement Unlocked!',
        description: `Congratulations! You've unlocked "${achievement.title}"`,
        actionable: false,
        priority: 'medium',
        timestamp: new Date().toISOString(),
      };

      setInsights((prev) => [insight, ...prev].slice(0, 20));
    }
  }, []);

  const updateAchievementProgress = useCallback((achievementId: string, progress: number) => {
    setAchievements((prev) => {
      return prev.map((a) => {
        if (a.id === achievementId && !a.unlockedAt) {
          const newProgress = Math.min(progress, a.maxProgress);
          if (newProgress >= a.maxProgress) {
            // Auto-unlock achievement
            unlockAchievement(achievementId);
            return { ...a, progress: a.maxProgress };
          }
          return { ...a, progress: newProgress };
        }
        return a;
      });
    });
  }, [unlockAchievement]);

  const getAchievements = useCallback((): Achievement[] => {
    return achievements;
  }, [achievements]);

  const getUnlockedAchievements = useCallback((): Achievement[] => {
    return achievements.filter((a) => a.unlockedAt);
  }, [achievements]);

  const getLockedAchievements = useCallback((): Achievement[] => {
    return achievements.filter((a) => !a.unlockedAt);
  }, [achievements]);

  const checkAchievements = useCallback(() => {
    if (!learningMetrics) return;

    // Check and update achievement progress
    achievements.forEach((achievement) => {
      let progress = achievement.progress;

      switch (achievement.id) {
        case 'first_quiz':
        case 'perfect_score':
          // These are unlocked manually
          break;
        case 'streak_7':
        case 'streak_30':
          progress = learningMetrics.currentStreak;
          break;
        case 'quiz_10':
        case 'quiz_50':
          progress = learningMetrics.totalQuizzesCompleted;
          break;
        case 'accuracy_80':
          progress = Math.round(learningMetrics.overallAccuracy);
          break;
        case 'study_hour':
        case 'study_10_hours':
          progress = learningMetrics.totalStudyTime;
          break;
        case 'topic_master':
          progress = getMasteredTopics().length;
          break;
      }

      if (progress !== achievement.progress) {
        updateAchievementProgress(achievement.id, progress);
      }
    });
  }, [learningMetrics, achievements, updateAchievementProgress, getMasteredTopics]);

  // ============================================================================
  // ACTIONS - LEARNING INSIGHTS
  // ============================================================================

  const generateInsights = useCallback((): LearningInsight[] => {
    const newInsights: LearningInsight[] = [];

    if (!learningMetrics || topicMasteries.length === 0) {
      return newInsights;
    }

    // Analyze strengths
    const strongTopics = topicMasteries.filter((t) => t.masteryLevel === 'expert' || t.masteryLevel === 'advanced');
    if (strongTopics.length > 0) {
      newInsights.push({
        type: 'strength',
        title: 'Strong Performance',
        description: `You're excelling in ${strongTopics.length} topic(s): ${strongTopics.map((t) => t.topicName).join(', ')}`,
        actionable: false,
        priority: 'low',
        relatedTopics: strongTopics.map((t) => t.topicId),
        timestamp: new Date().toISOString(),
      });
    }

    // Identify improvement areas
    const strugglingTopics = topicMasteries.filter((t) => t.masteryLevel === 'novice' || t.masteryLevel === 'developing');
    if (strugglingTopics.length > 0) {
      newInsights.push({
        type: 'improvement',
        title: 'Areas for Growth',
        description: `Consider focusing on these topics: ${strugglingTopics.map((t) => t.topicName).join(', ')}`,
        actionable: true,
        priority: 'high',
        relatedTopics: strugglingTopics.map((t) => t.topicId),
        timestamp: new Date().toISOString(),
      });
    }

    // Streak insights
    if (learningMetrics.currentStreak >= 7) {
      newInsights.push({
        type: 'milestone',
        title: 'Amazing Streak!',
        description: `You've maintained a ${learningMetrics.currentStreak}-day study streak!`,
        actionable: false,
        priority: 'medium',
        timestamp: new Date().toISOString(),
      });
    }

    // Performance trends
    const trendAnalysis = analyzePerformanceTrends();
    if (trendAnalysis.trend === 'improving') {
      newInsights.push({
        type: 'strength',
        title: 'Improving Performance',
        description: 'Your quiz scores have been consistently improving!',
        actionable: false,
        priority: 'low',
        timestamp: new Date().toISOString(),
      });
    } else if (trendAnalysis.trend === 'declining') {
      newInsights.push({
        type: 'warning',
        title: 'Performance Decline',
        description: 'Your recent scores have been lower than usual. Consider reviewing previous topics.',
        actionable: true,
        priority: 'high',
        timestamp: new Date().toISOString(),
      });
    }

    setInsights(newInsights);
    return newInsights;
  }, [learningMetrics, topicMasteries, analyzePerformanceTrends]);

  const getInsights = useCallback((): LearningInsight[] => {
    return insights;
  }, [insights]);

  const dismissInsight = useCallback((insightId: string) => {
    setInsights((prev) => prev.filter((i) => i.timestamp !== insightId));
  }, []);

  const getRecommendedActions = useCallback((): string[] => {
    const recommendations: string[] = [];

    insights.forEach((insight) => {
      if (insight.actionable && insight.type === 'improvement') {
        recommendations.push(`Focus on: ${insight.description}`);
      }
    });

    const struggling = getStrugglingTopics();
    struggling.forEach((topic) => {
      recommendations.push(`Review ${topic.topicName} fundamentals`);
      recommendations.push(`Practice more ${topic.topicName} quizzes`);
    });

    return recommendations;
  }, [insights, getStrugglingTopics]);

  // ============================================================================
  // ACTIONS - STUDY SESSIONS
  // ============================================================================

  const startStudySession = useCallback((): string => {
    const sessionId = `session_${Date.now()}`;
    const newSession: StudySession = {
      sessionId,
      startTime: new Date().toISOString(),
      activities: [],
      totalScore: 0,
      topicsCovered: [],
    };

    setRecentSessions((prev) => [newSession, ...prev]);
    return sessionId;
  }, []);

  const endStudySession = useCallback((sessionId: string) => {
    setRecentSessions((prev) =>
      prev.map((session) =>
        session.sessionId === sessionId
          ? {
              ...session,
              endTime: new Date().toISOString(),
              duration: session.endTime
                ? new Date(session.endTime).getTime() - new Date(session.startTime).getTime()
                : 0,
            }
          : session
      )
    );

    // Update learning metrics
    const session = recentSessions.find((s) => s.sessionId === sessionId);
    if (session) {
      const totalDuration = session.activities.reduce((sum, a) => sum + a.duration, 0);
      updateLearningMetrics({
        totalStudyTime: (learningMetrics?.totalStudyTime || 0) + totalDuration,
        lastStudyDate: new Date().toISOString(),
      });
    }
  }, [recentSessions, learningMetrics, updateLearningMetrics]);

  const recordSessionActivity = useCallback((
    sessionId: string,
    activity: {
      type: 'quiz' | 'lesson' | 'review' | 'practice';
      topicId: string;
      duration: number;
      score?: number;
      questionsAnswered?: number;
    }
  ) => {
    setRecentSessions((prev) =>
      prev.map((session) =>
        session.sessionId === sessionId
          ? {
              ...session,
              activities: [...session.activities, activity],
              totalScore: session.totalScore + (activity.score || 0),
              topicsCovered: [...new Set([...session.topicsCovered, activity.topicId])],
            }
          : session
      )
    );
  }, []);

  const getRecentSessions = useCallback((limit: number = 10): StudySession[] => {
    return recentSessions.slice(0, limit);
  }, [recentSessions]);

  // ============================================================================
  // ACTIONS - ANALYTICS & REPORTING
  // ============================================================================

  const generateWeeklyReport = useCallback(() => {
    const now = new Date();
    const weekStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() - now.getDay());
    const weeklyPatterns = learningPatterns.filter((p) => new Date(p.period) >= weekStart);

    const quizzesCompleted = weeklyPatterns.reduce((sum, p) => sum + p.quizzesCompleted, 0);
    const averageScore = weeklyPatterns.length > 0
      ? weeklyPatterns.reduce((sum, p) => sum + p.averageScore, 0) / weeklyPatterns.length
      : 0;
    const timeSpent = weeklyPatterns.reduce((sum, p) => sum + p.studyTime, 0);
    const topicsStudied = Array.from(new Set(weeklyPatterns.flatMap((p) => p.topicsCovered)));
    const unlockedAchievements = achievements.filter((a) => {
      const unlockedDate = a.unlockedAt ? new Date(a.unlockedAt) : null;
      return unlockedDate && unlockedDate >= weekStart;
    });

    const previousWeekPatterns = learningPatterns.filter((p) => {
      const pDate = new Date(p.period);
      const prevWeekStart = new Date(weekStart.getTime() - 7 * 24 * 60 * 60 * 1000);
      return pDate >= prevWeekStart && pDate < weekStart;
    });

    const previousWeekScore = previousWeekPatterns.length > 0
      ? previousWeekPatterns.reduce((sum, p) => sum + p.averageScore, 0) / previousWeekPatterns.length
      : 0;
    const improvement = previousWeekScore > 0 ? averageScore - previousWeekScore : 0;

    return {
      weekNumber: Math.ceil((now.getDate()) / 7),
      year: now.getFullYear(),
      quizzesCompleted,
      averageScore,
      timeSpent,
      topicsStudied,
      achievements: unlockedAchievements.map((a) => a.title),
      improvement,
    };
  }, [learningPatterns, achievements.length]); // Only depend on achievements length

  const generateMonthlyReport = useCallback(() => {
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const monthlyPatterns = learningPatterns.filter((p) => new Date(p.period) >= monthStart);

    const quizzesCompleted = monthlyPatterns.reduce((sum, p) => sum + p.quizzesCompleted, 0);
    const averageScore = monthlyPatterns.length > 0
      ? monthlyPatterns.reduce((sum, p) => sum + p.averageScore, 0) / monthlyPatterns.length
      : 0;
    const timeSpent = monthlyPatterns.reduce((sum, p) => sum + p.studyTime, 0);
    const topicsStudied = Array.from(new Set(monthlyPatterns.flatMap((p) => p.topicsCovered)));
    const unlockedAchievements = achievements.filter((a) => {
      const unlockedDate = a.unlockedAt ? new Date(a.unlockedAt) : null;
      return unlockedDate && unlockedDate >= monthStart;
    });

    const previousMonthPatterns = learningPatterns.filter((p) => {
      const pDate = new Date(p.period);
      const prevMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      return pDate >= prevMonthStart && pDate < monthStart;
    });

    const previousMonthScore = previousMonthPatterns.length > 0
      ? previousMonthPatterns.reduce((sum, p) => sum + p.averageScore, 0) / previousMonthPatterns.length
      : 0;
    const improvement = previousMonthScore > 0 ? averageScore - previousMonthScore : 0;

    return {
      month: now.getMonth() + 1,
      year: now.getFullYear(),
      quizzesCompleted,
      averageScore,
      timeSpent,
      topicsStudied,
      achievements: unlockedAchievements.map((a) => a.title),
      improvement,
    };
  }, [learningPatterns, achievements.length]); // Only depend on achievements length

  const exportLearningData = useCallback(async (): Promise<string> => {
    const data = {
      exportDate: new Date().toISOString(),
      learningMetrics,
      topicMasteries,
      learningPatterns: learningPatterns.slice(0, 50), // Limit export size
      achievements: achievements.map((a) => ({
        id: a.id,
        title: a.title,
        unlockedAt: a.unlockedAt,
        progress: a.progress,
      })),
      weeklyReport: generateWeeklyReport(),
      monthlyReport: generateMonthlyReport(),
    };

    return JSON.stringify(data, null, 2);
  }, [learningMetrics, topicMasteries, learningPatterns, achievements, generateWeeklyReport, generateMonthlyReport]);

  // ============================================================================
  // ACTIONS - STATE MANAGEMENT
  // ============================================================================

  const loadProgressData = useCallback(async () => {
    try {
      setIsLoading(true);

      const [
        metricsData,
        masteryData,
        patternsData,
        achievementsData,
        insightsData,
        sessionsData,
      ] = await Promise.all([
        AsyncStorage.getItem(LEARNING_METRICS_KEY),
        AsyncStorage.getItem(TOPIC_MASTERY_KEY),
        AsyncStorage.getItem(LEARNING_PATTERNS_KEY),
        AsyncStorage.getItem(ACHIEVEMENTS_KEY),
        AsyncStorage.getItem(INSIGHTS_KEY),
        AsyncStorage.getItem(STUDY_SESSIONS_KEY),
      ]);

      if (metricsData) {
        setLearningMetrics(JSON.parse(metricsData));
      } else {
        setLearningMetrics(initialLearningMetrics);
      }

      if (masteryData) {
        setTopicMasteries(JSON.parse(masteryData));
      }

      if (patternsData) {
        setLearningPatterns(JSON.parse(patternsData));
      }

      if (achievementsData) {
        setAchievements(JSON.parse(achievementsData));
      } else {
        // Initialize predefined achievements
        setAchievements(predefinedAchievements.map((a) => ({ ...a, progress: 0 })));
      }

      if (insightsData) {
        setInsights(JSON.parse(insightsData));
      }

      if (sessionsData) {
        setRecentSessions(JSON.parse(sessionsData));
      }
    } catch (err) {
      console.error('Failed to load progress data:', err);
      setError('Failed to load progress data');
    } finally {
      setIsLoading(false);
    }
  }, []);

  const saveProgressData = useCallback(async () => {
    try {
      await Promise.all([
        learningMetrics && AsyncStorage.setItem(LEARNING_METRICS_KEY, JSON.stringify(learningMetrics)),
        AsyncStorage.setItem(TOPIC_MASTERY_KEY, JSON.stringify(topicMasteries)),
        AsyncStorage.setItem(LEARNING_PATTERNS_KEY, JSON.stringify(learningPatterns)),
        AsyncStorage.setItem(ACHIEVEMENTS_KEY, JSON.stringify(achievements)),
        AsyncStorage.setItem(INSIGHTS_KEY, JSON.stringify(insights)),
        AsyncStorage.setItem(STUDY_SESSIONS_KEY, JSON.stringify(recentSessions)),
      ]);
    } catch (err) {
      console.error('Failed to save progress data:', err);
    }
  }, [learningMetrics, topicMasteries, learningPatterns, achievements, insights, recentSessions]);

  const clearProgressData = useCallback(async () => {
    try {
      await Promise.all([
        AsyncStorage.removeItem(LEARNING_METRICS_KEY),
        AsyncStorage.removeItem(TOPIC_MASTERY_KEY),
        AsyncStorage.removeItem(LEARNING_PATTERNS_KEY),
        AsyncStorage.removeItem(ACHIEVEMENTS_KEY),
        AsyncStorage.removeItem(INSIGHTS_KEY),
        AsyncStorage.removeItem(STUDY_SESSIONS_KEY),
      ]);

      setLearningMetrics(initialLearningMetrics);
      setTopicMasteries([]);
      setLearningPatterns([]);
      setAchievements(predefinedAchievements.map((a) => ({ ...a, progress: 0 })));
      setInsights([]);
      setRecentSessions([]);
    } catch (err) {
      console.error('Failed to clear progress data:', err);
    }
  }, []);

  // ============================================================================
  // HELPER FUNCTIONS
  // ============================================================================

  function calculateMasteryLevelForTopic(topic: TopicMastery): 'novice' | 'developing' | 'proficient' | 'advanced' | 'expert' {
    const { quizzesCompleted, averageScore, timeSpent } = topic;

    if (quizzesCompleted === 0) return 'novice';

    if (averageScore >= 90 && quizzesCompleted >= 5) return 'expert';
    if (averageScore >= 80 && quizzesCompleted >= 3) return 'advanced';
    if (averageScore >= 70 && quizzesCompleted >= 2) return 'proficient';
    if (averageScore >= 60 && quizzesCompleted >= 1) return 'developing';
    return 'novice';
  }

  function calculateMasteryPercentage(topic: TopicMastery): number {
    const { quizzesCompleted, averageScore, timeSpent } = topic;

    const completionFactor = Math.min(quizzesCompleted / 5, 1) * 40; // 40% weight
    const scoreFactor = (averageScore / 100) * 40; // 40% weight
    const timeFactor = Math.min(timeSpent / 3600, 1) * 20; // 20% weight (1 hour max)

    return Math.round(completionFactor + scoreFactor + timeFactor);
  }

  function calculateTrend(topic: TopicMastery): 'improving' | 'stable' | 'declining' {
    // Simplified trend calculation - in production, would use more sophisticated analysis
    if (topic.quizzesCompleted < 2) return 'stable';

    const recentScore = topic.averageScore;
    const threshold = 70;

    if (recentScore >= threshold + 10) return 'improving';
    if (recentScore <= threshold - 10) return 'declining';
    return 'stable';
  }

  // ============================================================================
  // CONTEXT VALUE
  // ============================================================================

  // Memoize context value to prevent unnecessary re-renders
  const value = useMemo<QuizProgressContextType>(() => ({
    // State
    learningMetrics,
    topicMasteries,
    learningPatterns,
    achievements,
    insights,
    recentSessions,
    isLoading,
    error,

    // Learning Metrics
    updateLearningMetrics,
    getLearningMetrics,
    calculateOverallProgress,

    // Topic Mastery
    updateTopicMastery,
    getTopicMastery,
    getAllTopicMasteries,
    getMasteredTopics,
    getStrugglingTopics,
    calculateMasteryLevel,

    // Learning Patterns
    recordLearningPattern,
    getLearningPatterns,
    analyzePerformanceTrends,

    // Achievements
    unlockAchievement,
    updateAchievementProgress,
    getAchievements,
    getUnlockedAchievements,
    getLockedAchievements,
    checkAchievements,

    // Learning Insights
    generateInsights,
    getInsights,
    dismissInsight,
    getRecommendedActions,

    // Study Sessions
    startStudySession,
    endStudySession,
    recordSessionActivity,
    getRecentSessions,

    // Analytics & Reporting
    generateWeeklyReport,
    generateMonthlyReport,
    exportLearningData,

    // State Management
    loadProgressData,
    saveProgressData,
    clearProgressData,
  }), [
    learningMetrics,
    topicMasteries,
    learningPatterns,
    achievements,
    insights,
    recentSessions,
    isLoading,
    error,
    updateLearningMetrics,
    getLearningMetrics,
    calculateOverallProgress,
    updateTopicMastery,
    getTopicMastery,
    getAllTopicMasteries,
    getMasteredTopics,
    getStrugglingTopics,
    calculateMasteryLevel,
    recordLearningPattern,
    getLearningPatterns,
    analyzePerformanceTrends,
    unlockAchievement,
    updateAchievementProgress,
    getAchievements,
    getUnlockedAchievements,
    getLockedAchievements,
    checkAchievements,
    generateInsights,
    getInsights,
    dismissInsight,
    getRecommendedActions,
    startStudySession,
    endStudySession,
    recordSessionActivity,
    getRecentSessions,
    generateWeeklyReport,
    generateMonthlyReport,
    exportLearningData,
    loadProgressData,
    saveProgressData,
    clearProgressData,
  ]);

  return (
    <QuizProgressContext.Provider value={value}>
      {children}
    </QuizProgressContext.Provider>
  );
}

// ============================================================================
// CUSTOM HOOK
// ============================================================================

export function useQuizProgress(): QuizProgressContextType {
  const context = useContext(QuizProgressContext);
  if (context === undefined) {
    throw new Error('useQuizProgress must be used within a QuizProgressProvider');
  }
  return context;
}

export default QuizProgressContext;
