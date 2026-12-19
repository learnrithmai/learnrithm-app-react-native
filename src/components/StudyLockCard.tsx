/**
 * StudyLockCard — entry point to the Study lock screen.
 *
 *  - Dashboard (default): a full card; shows the minutes left when a session
 *    is already running.
 *  - Lesson screen (`compact`): a slim row that carries the course along so
 *    the session reads "back to <course>".
 */
import React, { useCallback, useState } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Spacing, BorderRadius } from '@/styles/theme';
import { loadFailedLock } from '@/lib/studyFlow/store';
import { getBlockedSelection, getCurrentStudySession, getStudyLockCapabilities, isSessionFinished, remainingMs } from '@/lib/studyLock';

interface Props {
  courseTitle?: string;
  courseId?: string;
  compact?: boolean;
}

/** Apps are only locked on iOS with Screen Time and at least one app chosen. */
function appsWillLock(): boolean {
  const picked = getBlockedSelection();
  return getStudyLockCapabilities().appBlocking && Boolean(picked && (picked.apps || picked.categories || picked.websites));
}

export default function StudyLockCard({ courseTitle, courseId, compact = false }: Props) {
  const router = useRouter();
  const [minutesLeft, setMinutesLeft] = useState<number | null>(null);
  const [toCollect, setToCollect] = useState(false);

  useFocusEffect(
    useCallback(() => {
      let alive = true;
      getCurrentStudySession()
        .then(async (session) => {
          // A lock left running by a failed exit quiz was already counted: when
          // it ends there is nothing to collect.
          const failed = session ? await loadFailedLock(session.id) : null;
          if (!alive) return;
          if (!session) {
            setMinutesLeft(null);
            setToCollect(false);
          } else if (isSessionFinished(session)) {
            setMinutesLeft(null);
            setToCollect(!failed);
          } else {
            setMinutesLeft(Math.max(1, Math.ceil(remainingMs(session) / 60_000)));
            setToCollect(false);
          }
        })
        .catch(() => {});
      return () => {
        alive = false;
      };
    }, [])
  );

  const open = () => {
    const params: Record<string, string> = {};
    if (courseTitle) params.courseTitle = courseTitle;
    if (courseId) params.courseId = courseId;
    router.push({ pathname: '/study-lock', params } as any);
  };

  const running = minutesLeft != null;
  const title = running ? 'Study lock is on' : toCollect ? 'Session complete' : 'Study lock';
  const subtitle = running
    ? `${minutesLeft} min left. Keep going.`
    : toCollect
      ? 'Tap to collect your XP.'
      : compact
        ? 'Block distractions while you study this.'
        : appsWillLock()
          ? 'Learn it, practise it and prove it with your apps locked.'
          : 'Learn it, practise it and prove it in one focused session.';

  return (
    <Pressable
      style={({ pressed }) => [styles.card, compact && styles.cardCompact, pressed && styles.cardPressed]}
      onPress={open}
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${subtitle}`}
      testID="study-lock-card"
    >
      <View style={[styles.iconWrap, (running || toCollect) && styles.iconWrapOn]}>
        <Ionicons
          name={toCollect ? 'checkmark' : running ? 'lock-closed' : 'lock-closed-outline'}
          size={compact ? 18 : 22}
          color={running || toCollect ? '#FFFFFF' : Colors.primary}
        />
      </View>
      <View style={styles.textWrap}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.subtitle}>{subtitle}</Text>
      </View>
      <Ionicons name="chevron-forward" size={22} color={Colors.primary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.lg,
    borderWidth: 2,
    borderBottomWidth: 5,
    borderColor: Colors.ui.border,
    padding: Spacing.md,
    marginBottom: Spacing.xl,
  },
  cardCompact: {
    paddingVertical: Spacing.sm + 2,
    marginBottom: Spacing.lg,
  },
  cardPressed: {
    borderBottomWidth: 2,
    marginTop: 3,
  },
  iconWrap: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconWrapOn: {
    backgroundColor: Colors.secondary,
  },
  textWrap: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontFamily: 'Urbanist_700Bold',
    fontSize: 16,
    color: Colors.text.primary,
  },
  subtitle: {
    fontFamily: 'Syne_400Regular',
    fontSize: 13,
    color: Colors.text.secondary,
  },
});
