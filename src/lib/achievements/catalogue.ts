/**
 * The achievement catalogue: one entry per behaviour we want more of.
 * Ids are stable; they are also the suffix of the Game Center achievement
 * ids (see platformIds.ts and docs/achievements-setup.md). Never rename one
 * after it has shipped; add a new entry instead.
 */
import type { AchievementDefinition } from './types';

export const COMEBACK_GAP_DAYS = 3;

export const ACHIEVEMENTS: AchievementDefinition[] = [
  // Quizzes created
  { id: 'quiz_first', title: 'Quiz Maker', description: 'Create your first quiz', icon: 'create-outline', emoji: '📝', category: 'quizzes', rarity: 'common', stat: 'quizzesCreated', target: 1, points: 10 },
  { id: 'quiz_5', title: 'Getting Serious', description: 'Create 5 quizzes', icon: 'layers-outline', emoji: '📚', category: 'quizzes', rarity: 'common', stat: 'quizzesCreated', target: 5, points: 20 },
  { id: 'quiz_25', title: 'Quiz Machine', description: 'Create 25 quizzes', icon: 'flash-outline', emoji: '⚡', category: 'quizzes', rarity: 'rare', stat: 'quizzesCreated', target: 25, points: 40 },
  { id: 'quiz_100', title: 'Quiz Centurion', description: 'Create 100 quizzes', icon: 'trophy-outline', emoji: '🏆', category: 'quizzes', rarity: 'legendary', stat: 'quizzesCreated', target: 100, points: 80 },
  { id: 'perfect_score', title: 'Perfectionist', description: 'Score 100% on a quiz', icon: 'star-outline', emoji: '🌟', category: 'quizzes', rarity: 'rare', stat: 'perfectScores', target: 1, points: 30 },

  // Courses
  { id: 'course_first', title: 'Course Creator', description: 'Create your first course', icon: 'school-outline', emoji: '🎓', category: 'courses', rarity: 'common', stat: 'coursesCreated', target: 1, points: 20 },
  { id: 'course_completed', title: 'Finisher', description: 'Complete every topic in a course', icon: 'ribbon-outline', emoji: '🎖️', category: 'courses', rarity: 'epic', stat: 'coursesCompleted', target: 1, points: 50 },

  // Exam prep
  { id: 'exam_prep_streak_3', title: 'Exam Warm-up', description: 'Do an exam-prep quiz 3 days in a row', icon: 'document-text-outline', emoji: '📖', category: 'exam-prep', rarity: 'common', stat: 'bestExamPrepStreak', target: 3, points: 30 },
  { id: 'exam_prep_streak_7', title: 'Exam Ready', description: 'Do an exam-prep quiz 7 days in a row', icon: 'shield-checkmark-outline', emoji: '🛡️', category: 'exam-prep', rarity: 'epic', stat: 'bestExamPrepStreak', target: 7, points: 60 },

  // Daily streaks
  { id: 'streak_3', title: 'On a Roll', description: 'Reach a 3-day streak', icon: 'flame-outline', emoji: '🔥', category: 'streaks', rarity: 'common', stat: 'bestStreak', target: 3, points: 10 },
  { id: 'streak_7', title: 'Full Week', description: 'Reach a 7-day streak', icon: 'flame-outline', emoji: '🔥', category: 'streaks', rarity: 'common', stat: 'bestStreak', target: 7, points: 20 },
  { id: 'streak_14', title: 'Two Weeks Strong', description: 'Reach a 14-day streak', icon: 'flame-outline', emoji: '🔥', category: 'streaks', rarity: 'rare', stat: 'bestStreak', target: 14, points: 30 },
  { id: 'streak_30', title: 'Monthly Habit', description: 'Reach a 30-day streak', icon: 'flame', emoji: '🔥', category: 'streaks', rarity: 'rare', stat: 'bestStreak', target: 30, points: 50 },
  { id: 'streak_50', title: 'Unstoppable', description: 'Reach a 50-day streak', icon: 'flame', emoji: '🚀', category: 'streaks', rarity: 'epic', stat: 'bestStreak', target: 50, points: 70 },
  { id: 'streak_100', title: 'Hundred Club', description: 'Reach a 100-day streak', icon: 'flame', emoji: '💯', category: 'streaks', rarity: 'epic', stat: 'bestStreak', target: 100, points: 90 },
  { id: 'streak_365', title: 'Year of Learning', description: 'Reach a 365-day streak', icon: 'flame', emoji: '👑', category: 'streaks', rarity: 'legendary', stat: 'bestStreak', target: 365, points: 100 },
  { id: 'comeback', title: 'Comeback', description: `Return to studying after ${COMEBACK_GAP_DAYS}+ days away`, icon: 'refresh-outline', emoji: '💪', category: 'streaks', rarity: 'common', stat: 'comebacks', target: 1, points: 20 },

  // Assignments
  { id: 'assignment_on_time', title: 'On Time', description: 'Submit an assignment before its deadline', icon: 'checkmark-done-outline', emoji: '⏰', category: 'assignments', rarity: 'common', stat: 'onTimeAssignments', target: 1, points: 20 },

  // Question of the day
  { id: 'qotd_streak_7', title: 'Daily Thinker', description: 'Answer the question of the day 7 days in a row', icon: 'help-circle-outline', emoji: '💡', category: 'daily', rarity: 'rare', stat: 'bestQotdStreak', target: 7, points: 30 },
  { id: 'qotd_streak_30', title: 'Daily Genius', description: 'Answer the question of the day 30 days in a row', icon: 'bulb-outline', emoji: '🧠', category: 'daily', rarity: 'epic', stat: 'bestQotdStreak', target: 30, points: 60 },

  // Study lock
  { id: 'study_lock_first', title: 'Locked In', description: 'Finish your first study-lock session', icon: 'lock-closed-outline', emoji: '🔒', category: 'focus', rarity: 'common', stat: 'studyLockSessions', target: 1, points: 10 },
  { id: 'study_lock_10', title: 'Deep Focus', description: 'Finish 10 study-lock sessions', icon: 'lock-closed', emoji: '🎯', category: 'focus', rarity: 'rare', stat: 'studyLockSessions', target: 10, points: 40 },
];

export const ACHIEVEMENTS_BY_ID: Record<string, AchievementDefinition> = Object.fromEntries(
  ACHIEVEMENTS.map((a) => [a.id, a])
);
