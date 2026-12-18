/**
 * ExamDatePicker — pick an exam date without a native picker module (so it
 * works in the current store builds): quick choices, then day / month / year
 * steppers. Only today or later can be chosen.
 */
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BorderRadius, Colors, Spacing } from '@/styles/theme';
import { addDaysKey, clampDay, daysLeftPhrase, daysUntil, formatExamDate, fromDateKey, toDateKey } from '@/lib/studyFlow/examMath';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const QUICK = [
  { label: '1 week', days: 7 },
  { label: '2 weeks', days: 14 },
  { label: '1 month', days: 30 },
  { label: '3 months', days: 90 },
];

interface Props {
  /** yyyy-MM-dd */
  value: string;
  onChange: (value: string) => void;
}

export default function ExamDatePicker({ value, onChange }: Props) {
  const now = new Date();
  const date = fromDateKey(value) ?? fromDateKey(addDaysKey(14, now))!;
  const left = daysUntil(toDateKey(date), now) ?? 0;

  const set = (year: number, month: number, day: number) => {
    const next = new Date(year, month, clampDay(year, month, day));
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    onChange(toDateKey(next.getTime() < today.getTime() ? today : next));
  };
  const step = (part: 'day' | 'month' | 'year', by: number) => {
    if (part === 'day') {
      const next = new Date(date.getFullYear(), date.getMonth(), date.getDate() + by);
      set(next.getFullYear(), next.getMonth(), next.getDate());
    } else if (part === 'month') {
      const next = new Date(date.getFullYear(), date.getMonth() + by, 1);
      set(next.getFullYear(), next.getMonth(), date.getDate());
    } else {
      set(date.getFullYear() + by, date.getMonth(), date.getDate());
    }
  };

  const stepper = (part: 'day' | 'month' | 'year', label: string) => (
    <View style={styles.stepper}>
      <Pressable onPress={() => step(part, 1)} hitSlop={8} accessibilityRole="button" accessibilityLabel={`Later ${part}`} testID={`exam-date-${part}-up`}>
        <Ionicons name="chevron-up" size={22} color={Colors.primary} />
      </Pressable>
      <Text style={styles.stepperValue}>{label}</Text>
      <Pressable onPress={() => step(part, -1)} hitSlop={8} accessibilityRole="button" accessibilityLabel={`Earlier ${part}`} testID={`exam-date-${part}-down`}>
        <Ionicons name="chevron-down" size={22} color={Colors.primary} />
      </Pressable>
    </View>
  );

  return (
    <View testID="exam-date-picker">
      <View style={styles.quickRow}>
        {QUICK.map((q) => {
          const key = addDaysKey(q.days, now);
          const selected = key === toDateKey(date);
          return (
            <Pressable
              key={q.label}
              onPress={() => onChange(key)}
              style={[styles.quick, selected && styles.quickSelected]}
              accessibilityRole="button"
              accessibilityState={{ selected }}
            >
              <Text style={[styles.quickText, selected && styles.quickTextSelected]}>{q.label}</Text>
            </Pressable>
          );
        })}
      </View>
      <View style={styles.steppers}>
        {stepper('day', String(date.getDate()))}
        {stepper('month', MONTHS[date.getMonth()])}
        {stepper('year', String(date.getFullYear()))}
      </View>
      <Text style={styles.caption} accessibilityLiveRegion="polite">
        {formatExamDate(toDateKey(date))} · {daysLeftPhrase(left)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  quickRow: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  quick: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.pill,
    borderWidth: 2,
    borderColor: Colors.ui.border,
    backgroundColor: Colors.background.secondary,
  },
  quickSelected: { borderColor: Colors.primary, backgroundColor: Colors.primaryLight },
  quickText: { fontFamily: 'Syne_500Medium', fontSize: 13, color: Colors.text.secondary },
  quickTextSelected: { color: Colors.primaryDark },
  steppers: { flexDirection: 'row', gap: Spacing.sm, marginTop: Spacing.md },
  stepper: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.lg,
    borderWidth: 2,
    borderColor: Colors.ui.border,
    backgroundColor: Colors.background.secondary,
  },
  stepperValue: { fontFamily: 'Urbanist_700Bold', fontSize: 20, color: Colors.text.primary },
  caption: {
    fontFamily: 'Syne_400Regular',
    fontSize: 13,
    color: Colors.text.secondary,
    textAlign: 'center',
    marginTop: Spacing.sm,
  },
});
