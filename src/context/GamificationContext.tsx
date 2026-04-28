/**
 * Gamification Context
 *
 * Manages XP, levels, streaks, and achievements across the app.
 * Provides gamification features like Duolingo.
 */

import React, { createContext, useContext, useState, useCallback, ReactNode } from 'react';

export interface Achievement {
  id: string;
  title: string;
  description: string;
  icon: string;
  unlocked: boolean;
  unlockedAt?: string;
}

export interface GamificationState {
  totalXP: number;
  currentLevel: number;
  levelProgress: number; // 0-100 percentage
  dailyStreak: number;
  achievements: Achievement[];
  lastActiveDate?: string;
}

interface GamificationContextType {
  state: GamificationState;
  addXP: (amount: number) => void;
  completeStep: (stepNumber: number) => void;
  unlockAchievement: (achievementId: string) => void;
}

const ALL_ACHIEVEMENTS: Achievement[] = [
  {
    id: 'first-steps',
    title: 'First Steps',
    description: 'Complete your first course creation step',
    icon: '🎯',
    unlocked: false,
  },
  {
    id: 'focus-master',
    title: 'Focus Master',
    description: 'Added all 5 focus areas',
    icon: '🎯',
    unlocked: false,
  },
  {
    id: 'course-creator',
    title: 'Course Creator',
    description: 'Created your first course',
    icon: '📚',
    unlocked: false,
  },
  {
    id: 'dedicated-learner',
    title: 'Dedicated Learner',
    description: '7 day streak',
    icon: '📅',
    unlocked: false,
  },
  {
    id: 'xp-hunter',
    title: 'XP Hunter',
    description: 'Earned 1000 XP',
    icon: '💎',
    unlocked: false,
  },
];

const initialState: GamificationState = {
  totalXP: 0,
  currentLevel: 1,
  levelProgress: 0,
  dailyStreak: 0,
  achievements: ALL_ACHIEVEMENTS,
};

const GamificationContext = createContext<GamificationContextType | undefined>(undefined);

function calculateLevel(xp: number): { level: number; progress: number } {
  const XP_PER_LEVEL = 500;
  const level = Math.floor(xp / XP_PER_LEVEL) + 1;
  const progress = (xp % XP_PER_LEVEL) / XP_PER_LEVEL * 100;
  return { level, progress };
}

export function GamificationProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<GamificationState>(initialState);

  const checkStreak = useCallback(() => {
    const today = new Date().toDateString();
    const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000).toDateString();

    if (state.lastActiveDate === today) {
      // Already active today, no change
      return state.dailyStreak;
    } else if (state.lastActiveDate === yesterday) {
      // Active yesterday, increment streak
      return state.dailyStreak + 1;
    } else {
      // Streak broken or first time, reset to 1
      return 1;
    }
  }, [state.dailyStreak, state.lastActiveDate]);

  const addXP = useCallback((amount: number) => {
    setState((prevState) => {
      const newXP = prevState.totalXP + amount;
      const { level, progress } = calculateLevel(newXP);

      // Update streak when adding XP (indicates activity)
      const newStreak = checkStreak();
      const today = new Date().toDateString();

      // Check for XP Hunter achievement
      const updatedAchievements = prevState.achievements.map((achievement) => {
        if (achievement.id === 'xp-hunter' && newXP >= 1000 && !achievement.unlocked) {
          return {
            ...achievement,
            unlocked: true,
            unlockedAt: new Date().toISOString(),
          };
        }
        return achievement;
      });

      return {
        ...prevState,
        totalXP: newXP,
        currentLevel: level,
        levelProgress: progress,
        dailyStreak: newStreak,
        lastActiveDate: today,
        achievements: updatedAchievements,
      };
    });
  }, [checkStreak]);

  const completeStep = useCallback((stepNumber: number) => {
    setState((prevState) => {
      const updatedAchievements = prevState.achievements.map((achievement) => {
        // First Steps achievement
        if (achievement.id === 'first-steps' && !achievement.unlocked) {
          return {
            ...achievement,
            unlocked: true,
            unlockedAt: new Date().toISOString(),
          };
        }
        return achievement;
      });

      return {
        ...prevState,
        achievements: updatedAchievements,
      };
    });
  }, []);

  const unlockAchievement = useCallback((achievementId: string) => {
    setState((prevState) => {
      const updatedAchievements = prevState.achievements.map((achievement) => {
        if (achievement.id === achievementId && !achievement.unlocked) {
          return {
            ...achievement,
            unlocked: true,
            unlockedAt: new Date().toISOString(),
          };
        }
        return achievement;
      });

      return {
        ...prevState,
        achievements: updatedAchievements,
      };
    });
  }, []);

  return (
    <GamificationContext.Provider
      value={{
        state,
        addXP,
        completeStep,
        unlockAchievement,
      }}
    >
      {children}
    </GamificationContext.Provider>
  );
}

export function useGamification() {
  const context = useContext(GamificationContext);
  if (context === undefined) {
    throw new Error('useGamification must be used within a GamificationProvider');
  }
  return context;
}

export { ALL_ACHIEVEMENTS };
