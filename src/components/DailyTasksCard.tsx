/**
 * DailyTasksCard
 *
 * Dashboard card showing today's 5 daily tasks (daily_login, complete_quiz,
 * get_80_percent, complete_lesson, maintain_streak) with completion state and
 * the XP each awards. On mount it marks `daily_login` complete (best-effort).
 *
 * Task completions for quiz-based tasks happen in the quiz-completion path
 * (src/app/quiz/[quizId].tsx); this card reflects that server state on refresh.
 * After any completion it calls useUserProgress().refresh() so XP/level UI
 * everywhere stays in sync.
 */

import React, { useCallback, useEffect, useState } from 'react';
import { updateWidgetData } from '@/lib/widgets/widgetData';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Typography, Spacing, BorderRadius } from '@/styles/theme';
import { quizApi } from '@/lib/api/client';
import { useUserProgress } from '@/hooks/useUserProgress';
import {
  DailyTask,
  DailyTaskType,
} from '@/types/quizGamification';

// Display metadata per task type. Icons chosen to be self-explanatory in the
// editorial aesthetic already used across the dashboard.
const TASK_META: Record<
  DailyTaskType,
  { label: string; icon: keyof typeof Ionicons.glyphMap }
> = {
  daily_login: { label: 'Daily Login', icon: 'log-in-outline' },
  complete_quiz: { label: 'Complete a Quiz', icon: 'create-outline' },
  get_80_percent: { label: 'Score 80%+', icon: 'trophy-outline' },
  complete_lesson: { label: 'Complete a Lesson', icon: 'book-outline' },
  maintain_streak: { label: 'Keep Your Streak', icon: 'flame-outline' },
};

const TASK_ORDER: DailyTaskType[] = [
  'daily_login',
  'complete_quiz',
  'get_80_percent',
  'complete_lesson',
  'maintain_streak',
];

// Fixed XP per task type (matches backend DAILY_TASK_XP in xpLeveling.ts).
const TASK_XP: Record<DailyTaskType, number> = {
  daily_login: 10,
  complete_quiz: 25,
  get_80_percent: 30,
  complete_lesson: 20,
  maintain_streak: 15,
};

export default function DailyTasksCard() {
  const { refresh } = useUserProgress();
  const [tasks, setTasks] = useState<DailyTask[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);

  const loadTasks = useCallback(async () => {
    try {
      setHasError(false);
      const response = await quizApi.getDailyTasks();
      if (!response.success) {
        setHasError(true);
        return;
      }
      // Index by taskType and project into the canonical display order so the
      // card is stable regardless of how the backend orders its response.
      const byType = new Map<DailyTaskType, DailyTask>();
      response.tasks.forEach((t) => byType.set(t.taskType, t));
      const ordered: DailyTask[] = TASK_ORDER.map((taskType) => {
        const serverTask = byType.get(taskType);
        return serverTask ?? { taskType, completed: false, xpAwarded: 0 };
      });
      setTasks(ordered);
      // Daily-goal ring on the home-screen widget.
      updateWidgetData({
        dailyDone: ordered.filter((t) => t.completed).length,
        dailyGoal: ordered.length,
      }).catch(() => {});
    } catch (error) {
      console.error('[DailyTasksCard] loadTasks failed:', error);
      setHasError(true);
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    (async () => {
      setIsLoading(true);
      await loadTasks();
      if (mounted) setIsLoading(false);

      // Fire daily_login on mount — safe to call repeatedly; backend is
      // idempotent for today (returns success + the delta, if any).
      try {
        const result = await quizApi.completeDailyTask('daily_login');
        if (result.success) {
          await loadTasks();
          if (result.result && result.result.xpEarned > 0) {
            await refresh();
          }
        }
      } catch (error) {
        // Non-fatal — daily login XP is a nice-to-have.
        console.error('[DailyTasksCard] daily_login failed:', error);
      }
    })();
    return () => {
      mounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const completedCount = tasks.filter((t) => t.completed).length;
  // Show the TOTAL XP available across today's tasks so users can see what
  // they stand to earn, not just what's already banked.
  const totalAvailableXp = tasks.reduce(
    (sum, t) => sum + (TASK_XP[t.taskType] ?? 0),
    0
  );

  return (
    <View style={styles.section}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>Today&apos;s Tasks</Text>
        <Text style={styles.subtitle}>
          {completedCount}/{tasks.length} · +{totalAvailableXp} XP
        </Text>
      </View>

      {/* How much of today is done, as one thick bar. */}
      {tasks.length > 0 && (
        <View style={styles.questBar}>
          <View
            style={[
              styles.questBarFill,
              { width: `${Math.max(8, Math.round((completedCount / tasks.length) * 100))}%` },
            ]}
          />
        </View>
      )}

      <View style={styles.card}>
        {isLoading ? (
          // Lightweight skeleton that mirrors the task-row layout so the card
          // doesn't jump in height once data resolves.
          TASK_ORDER.map((taskType) => (
            <View key={taskType} style={styles.taskRow}>
              <View style={styles.skeletonIcon} />
              <View style={styles.skeletonLabel} />
              <View style={styles.skeletonXp} />
            </View>
          ))
        ) : hasError || tasks.length === 0 ? (
          <Text style={styles.emptyText}>
            No tasks available right now. Check back later!
          </Text>
        ) : (
          tasks.map((task) => {
            const meta = TASK_META[task.taskType];
            const xp = task.completed
              ? task.xpAwarded
              : TASK_XP[task.taskType] ?? 0;
            return (
              <View
                key={task.taskType}
                style={[
                  styles.taskRow,
                  task.completed && styles.taskRowCompleted,
                ]}
              >
                <View
                  style={[
                    styles.taskIcon,
                    task.completed && styles.taskIconCompleted,
                  ]}
                >
                  <Ionicons
                    name={task.completed ? 'checkmark' : meta.icon}
                    size={18}
                    color={task.completed ? '#FFFFFF' : Colors.primary}
                  />
                </View>
                <Text
                  style={[
                    styles.taskLabel,
                    task.completed && styles.taskLabelCompleted,
                  ]}
                >
                  {meta.label}
                </Text>
                <Text
                  style={[
                    styles.taskXp,
                    task.completed && styles.taskXpCompleted,
                  ]}
                >
                  {`+${xp} XP`}
                </Text>
              </View>
            );
          })
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    marginBottom: Spacing.xl,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginBottom: Spacing.sm,
  },
  title: {
    ...Typography.display,
    fontSize: Typography.display.fontSize.subtitle,
    color: Colors.text.primary,
  },
  subtitle: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    color: Colors.text.secondary,
    fontWeight: '600',
  },
  card: {
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.lg,
    borderWidth: 2,
    borderBottomWidth: 5,
    borderColor: Colors.ui.border,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
  },
  questBar: {
    height: 14,
    borderRadius: 7,
    backgroundColor: Colors.ui.border,
    overflow: 'hidden',
    marginBottom: Spacing.sm + 2,
  },
  questBarFill: {
    height: 14,
    borderRadius: 7,
    backgroundColor: Colors.secondary,
  },
  skeletonIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Colors.gray[100],
    marginRight: Spacing.md,
  },
  skeletonLabel: {
    flex: 1,
    height: 14,
    borderRadius: BorderRadius.sm,
    backgroundColor: Colors.gray[100],
  },
  skeletonXp: {
    width: 48,
    height: 14,
    borderRadius: BorderRadius.sm,
    backgroundColor: Colors.gray[100],
  },
  emptyText: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    color: Colors.text.secondary,
    paddingVertical: Spacing.md,
    textAlign: 'center',
  },
  taskRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.ui.border,
  },
  taskRowCompleted: {
    opacity: 0.6,
  },
  taskIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: Colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.md,
  },
  taskIconCompleted: {
    backgroundColor: Colors.secondary,
  },
  taskLabel: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.regular,
    color: Colors.text.primary,
    fontWeight: '600',
    flex: 1,
  },
  taskLabelCompleted: {
    textDecorationLine: 'line-through',
    color: Colors.text.secondary,
  },
  taskXp: {
    ...Typography.body,
    fontSize: Typography.body.fontSize.small,
    color: '#B77900',
    fontWeight: '800',
    backgroundColor: '#FFF4D1',
    borderRadius: 10,
    overflow: 'hidden',
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  taskXpCompleted: {
    color: Colors.secondary,
    backgroundColor: '#E3F3EA',
  },
});
