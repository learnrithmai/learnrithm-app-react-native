/**
 * Gamification Context
 *
 * Course-wizard achievements, plus a read-through of the server's XP, level
 * and streak (useUserProgress). There is no device-side XP.
 */

import React, { createContext, useContext, useState, useCallback, ReactNode } from 'react';
import { useUserProgress } from '@/hooks/useUserProgress';
import { syncGamificationState } from '@/types/quizGamification';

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

export function GamificationProvider({ children }: { children: ReactNode }) {
  const [local, setState] = useState<GamificationState>(initialState);
  // XP, level and streak are the server's (GET /user/progress). This context
  // only keeps the course-wizard achievements; it never counts XP itself.
  // Listen-only: never fetches by itself (the provider mounts before sign-in).
  const progress = useUserProgress({ fetchOnMount: false });
  const state: GamificationState = {
    ...local,
    totalXP: progress.currentXp,
    currentLevel: progress.currentLevel,
    levelProgress: progress.levelProgressPct,
    dailyStreak: progress.currentStreak,
  };

  /**
   * @deprecated XP is paid by the server (the award response opens the reward
   * sheet). Kept so older callers compile; it only refreshes the server read.
   */
  const addXP = useCallback((_amount: number) => {
    void syncGamificationState();
  }, []);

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
