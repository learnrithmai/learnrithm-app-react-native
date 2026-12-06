/**
 * StreakWeek — this week's streak at a glance, for the dashboard.
 *
 * A flame with the streak count, then one circle per weekday: filled for the
 * days the streak covers, an open ring for today when nothing has been done
 * yet. The line underneath says what today needs — keeping a streak alive is
 * the strongest reason people come back, so the dashboard states it plainly.
 */
import React, { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { useUserProgress } from '@/hooks/useUserProgress';
import { BorderRadius, Colors, Spacing } from '@/styles/theme';

const FLAME = '#FF8A00';
const FLAME_TINT = '#FFF1DE';
const DAY_LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const DAY_MS = 24 * 60 * 60 * 1000;

function startOfDay(d: Date): number {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

export default function StreakWeek() {
  const { currentStreak, lastActive, streakFreezeCount } = useUserProgress();
  const router = useRouter();
  const reduceMotion = useReducedMotion();

  const streak = Math.max(0, Math.floor(currentStreak || 0));
  const today = startOfDay(new Date());
  const last = lastActive ? startOfDay(new Date(lastActive)) : null;
  const doneToday = last !== null && last === today;
  // The streak covers `streak` consecutive days ending on the last active day.
  const streakEnd = last ?? today - DAY_MS;
  const streakStart = streakEnd - (streak - 1) * DAY_MS;

  // Monday-first week containing today.
  const weekday = (new Date(today).getDay() + 6) % 7;
  const monday = today - weekday * DAY_MS;

  // Today's open ring breathes until the learner has done something.
  const pulse = useSharedValue(1);
  useEffect(() => {
    if (!doneToday && !reduceMotion) {
      pulse.value = withRepeat(
        withTiming(1.12, { duration: 900, easing: Easing.inOut(Easing.quad) }),
        -1,
        true,
      );
    } else {
      pulse.value = 1;
    }
  }, [doneToday, reduceMotion, pulse]);
  const pulseStyle = useAnimatedStyle(() => ({ transform: [{ scale: pulse.value }] }));

  const message = doneToday
    ? 'Streak safe for today. See you tomorrow!'
    : streak > 0
      ? 'One lesson or quiz today keeps your streak alive.'
      : 'Do one lesson or quiz today to start a streak.';
  const freezes = Math.max(0, Math.floor(streakFreezeCount || 0));

  return (
    <Pressable
      style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
      onPress={() => router.push('/streak')}
      accessibilityRole="button"
      accessibilityLabel={`${streak} days in a row. ${message}`}
    >
      <View style={styles.topRow}>
        <View style={styles.flameWrap}>
          <Ionicons name="flame" size={26} color={streak > 0 ? FLAME : Colors.text.tertiary} />
        </View>
        <View style={styles.titleColumn}>
          <Text style={styles.count}>
            {streak} <Text style={styles.countUnit}>{streak === 1 ? 'day in a row' : 'days in a row'}</Text>
          </Text>
          <Text style={styles.message}>{message}</Text>
        </View>
        {freezes > 0 && (
          <View style={styles.freeze}>
            <Ionicons name="snow" size={14} color={Colors.primary} />
            <Text style={styles.freezeText}>{freezes}</Text>
          </View>
        )}
      </View>

      <View style={styles.week}>
        {DAY_LETTERS.map((letter, i) => {
          const day = monday + i * DAY_MS;
          const isToday = day === today;
          const done = streak > 0 && day >= streakStart && day <= streakEnd;
          const circle = (
            <View
              style={[
                styles.day,
                done && styles.dayDone,
                isToday && !done && styles.dayToday,
              ]}
            >
              {done && <Ionicons name="checkmark" size={16} color="#FFFFFF" />}
            </View>
          );
          return (
            <View key={i} style={styles.dayColumn}>
              <Text style={[styles.dayLetter, isToday && styles.dayLetterToday]}>{letter}</Text>
              {isToday && !done ? <Animated.View style={pulseStyle}>{circle}</Animated.View> : circle}
            </View>
          );
        })}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    marginBottom: Spacing.lg,
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.lg,
    borderWidth: 2,
    borderBottomWidth: 5,
    borderColor: Colors.ui.border,
    padding: Spacing.md,
  },
  // The thick bottom edge flattens while pressed, like a key going down.
  cardPressed: {
    borderBottomWidth: 2,
    marginTop: 3,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  flameWrap: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: FLAME_TINT,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.sm + 2,
  },
  titleColumn: {
    flex: 1,
  },
  count: {
    fontFamily: 'Urbanist_700Bold',
    fontSize: 22,
    color: Colors.text.primary,
  },
  countUnit: {
    fontFamily: 'Urbanist_600SemiBold',
    fontSize: 15,
    color: Colors.text.secondary,
  },
  message: {
    fontFamily: 'Syne_400Regular',
    fontSize: 13,
    lineHeight: 18,
    color: Colors.text.secondary,
    marginTop: 2,
  },
  freeze: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.primaryLight,
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 4,
    marginLeft: Spacing.sm,
  },
  freezeText: {
    fontFamily: 'Urbanist_700Bold',
    fontSize: 13,
    color: Colors.primary,
    marginLeft: 3,
  },
  week: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  dayColumn: {
    alignItems: 'center',
  },
  dayLetter: {
    fontFamily: 'Urbanist_600SemiBold',
    fontSize: 12,
    color: Colors.text.tertiary,
    marginBottom: 6,
  },
  dayLetterToday: {
    color: FLAME,
  },
  day: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Colors.ui.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayDone: {
    backgroundColor: FLAME,
  },
  dayToday: {
    backgroundColor: Colors.background.secondary,
    borderWidth: 3,
    borderColor: FLAME,
  },
});
