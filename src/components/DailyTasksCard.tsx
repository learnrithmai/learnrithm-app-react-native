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
import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
  TouchableOpacity,
} from 'react-native';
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

export default function DailyTasksCard() {
  const { refresh } = useUserProgress();
  const [tasks, setTasks] = useState<DailyTask[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [completing, setCompleting] = useState<DailyTaskType | null>(null);

  const loadTasks = useCallback(async () => {
    const response = await quizApi.getDailyTasks();
    if (response.success) {
      // Index by taskType and project into the canonical display order so the
      // card is stable regardless of how the backend orders its response.
      const byType = new Map<DailyTaskType, DailyTask>();
      response.tasks.forEach((t) => byType.set(t.taskType, t));
      const ordered: DailyTask[] = TASK_ORDER.map((taskType) => {
        const serverTask = byType.get(taskType);
        return serverTask ?? { taskType, completed: false, xpAwarded: 0 };
      });
      setTasks(ordered);
    }
  }, []);

  const completeTask = useCallback(
    async (taskType: DailyTaskType) => {
      setCompleting(taskType);
      try {
        const result = await quizApi.completeDailyTask(taskType);
        if (result.success) {
          // Optimistically flip the task, then refresh the shared XP state so
          // the dashboard XP/level surfaces update immediately.
          setTasks((prev) =>
            prev.map((t) =>
              t.taskType === taskType
                ? {
                    ...t,
                    completed: true,
                    xpAwarded: result.result?.xpEarned ?? t.xpAwarded,
                  }
                : t
            )
          );
          await refresh();
        }
      } catch (error) {
        console.error(`[DailyTasksCard] complete ${taskType} failed:`, error);
      } finally {
        setCompleting(null);
      }
    },
    [refresh]
  );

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
  const totalXp = tasks.reduce(
    (sum, t) => sum + (t.completed ? t.xpAwarded : 0),
    0
  );

  return (
    <View style={styles.section}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>Today&apos;s Tasks</Text>
        <Text style={styles.subtitle}>
          {completedCount}/{tasks.length} · +{totalXp} XP
        </Text>
      </View>

      <View style={styles.card}>
        {isLoading ? (
          <ActivityIndicator
            color={Colors.primary}
            style={styles.loader}
          />
        ) : tasks.length === 0 ? (
          <Text style={styles.emptyText}>No tasks available today.</Text>
        ) : (
          tasks.map((task) => {
            const meta = TASK_META[task.taskType];
            const isCompleting = completing === task.taskType;
            return (
              <TouchableOpacity
                key={task.taskType}
                style={[
                  styles.taskRow,
                  task.completed && styles.taskRowCompleted,
                ]}
                disabled={task.completed || isCompleting}
                // Manual complete is a fallback; most tasks auto-complete via
                // their owning flow (quiz/lesson/login). Tapping still lets the
                // user nudge a task the backend hasn't credited yet.
                onPress={() => completeTask(task.taskType)}
                activeOpacity={0.7}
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
                  {`+${task.xpAwarded} XP`}
                </Text>
              </TouchableOpacity>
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
    borderWidth: 1,
    borderColor: Colors.ui.border,
    padding: Spacing.md,
  },
  loader: {
    paddingVertical: Spacing.lg,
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
    width: 32,
    height: 32,
    borderRadius: 16,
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
    color: Colors.warning,
    fontWeight: '700',
  },
  taskXpCompleted: {
    color: Colors.secondary,
  },
});
