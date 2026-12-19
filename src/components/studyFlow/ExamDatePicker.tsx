/**
 * ExamDatePicker — pick an exam date without a native picker module (so it
 * works in the current store builds): quick choices, then a month calendar.
 * Tap a day to choose it; the arrows move a month at a time. Only today or
 * later can be chosen.
 */
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BorderRadius, Colors, Spacing } from '@/styles/theme';
import { addDaysKey, daysLeftPhrase, daysUntil, formatExamDate, fromDateKey, monthGrid, toDateKey } from '@/lib/studyFlow/examMath';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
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
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const date = fromDateKey(value) ?? fromDateKey(addDaysKey(14, now))!;
  const selectedKey = toDateKey(date);
  const left = daysUntil(selectedKey, now) ?? 0;
  /** The month on show; follows the chosen date until the arrows move it. */
  const [shown, setShown] = useState<{ forKey: string; year: number; month: number } | null>(null);
  const view = shown && shown.forKey === selectedKey ? shown : { forKey: selectedKey, year: date.getFullYear(), month: date.getMonth() };

  const move = (by: number) => {
    const next = new Date(view.year, view.month + by, 1);
    setShown({ forKey: selectedKey, year: next.getFullYear(), month: next.getMonth() });
  };
  const canGoBack = view.year > today.getFullYear() || (view.year === today.getFullYear() && view.month > today.getMonth());

  return (
    <View testID="exam-date-picker">
      <View style={styles.quickRow}>
        {QUICK.map((q) => {
          const key = addDaysKey(q.days, now);
          const selected = key === selectedKey;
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

      <View style={styles.calendar}>
        <View style={styles.monthRow}>
          <Pressable
            onPress={() => move(-1)}
            disabled={!canGoBack}
            hitSlop={10}
            style={[styles.arrow, !canGoBack && styles.arrowOff]}
            accessibilityRole="button"
            accessibilityLabel="Previous month"
            testID="exam-date-prev-month"
          >
            <Ionicons name="chevron-back" size={20} color={Colors.primary} />
          </Pressable>
          <Text style={styles.monthTitle} accessibilityLiveRegion="polite" testID="exam-date-month">
            {MONTHS[view.month]} {view.year}
          </Text>
          <Pressable
            onPress={() => move(1)}
            hitSlop={10}
            style={styles.arrow}
            accessibilityRole="button"
            accessibilityLabel="Next month"
            testID="exam-date-next-month"
          >
            <Ionicons name="chevron-forward" size={20} color={Colors.primary} />
          </Pressable>
        </View>
        <View style={styles.week}>
          {WEEKDAYS.map((d, i) => (
            <Text key={i} style={styles.weekday}>
              {d}
            </Text>
          ))}
        </View>
        {monthGrid(view.year, view.month).map((week, w) => (
          <View key={w} style={styles.week}>
            {week.map((day, i) => {
              if (day == null) return <View key={i} style={styles.cell} />;
              const cellDate = new Date(view.year, view.month, day);
              const key = toDateKey(cellDate);
              const past = cellDate.getTime() < today.getTime();
              const selected = key === selectedKey;
              const isToday = cellDate.getTime() === today.getTime();
              return (
                <Pressable
                  key={i}
                  onPress={() => onChange(key)}
                  disabled={past}
                  style={styles.cell}
                  accessibilityRole="button"
                  accessibilityState={{ selected, disabled: past }}
                  accessibilityLabel={formatExamDate(key)}
                  testID={`exam-date-day-${key}`}
                >
                  <View style={[styles.day, isToday && styles.dayToday, selected && styles.daySelected]}>
                    <Text style={[styles.dayText, past && styles.dayTextPast, selected && styles.dayTextSelected]}>{day}</Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>

      <Text style={styles.caption} accessibilityLiveRegion="polite" testID="exam-date-caption">
        {formatExamDate(selectedKey)} · {daysLeftPhrase(left)}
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
  calendar: {
    marginTop: Spacing.md,
    borderRadius: BorderRadius.lg,
    borderWidth: 2,
    borderColor: Colors.ui.border,
    backgroundColor: Colors.background.secondary,
    padding: Spacing.sm,
  },
  monthRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: Spacing.xs },
  monthTitle: { fontFamily: 'Urbanist_700Bold', fontSize: 16, color: Colors.text.primary },
  arrow: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  arrowOff: { opacity: 0.35 },
  week: { flexDirection: 'row' },
  weekday: { flex: 1, textAlign: 'center', fontFamily: 'Syne_500Medium', fontSize: 12, color: Colors.text.tertiary, paddingVertical: 4 },
  cell: { flex: 1, alignItems: 'center', paddingVertical: 2 },
  day: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  dayToday: { borderWidth: 2, borderColor: Colors.ui.border },
  daySelected: { backgroundColor: Colors.primary, borderWidth: 0 },
  dayText: { fontFamily: 'Syne_500Medium', fontSize: 14, color: Colors.text.primary },
  dayTextPast: { color: Colors.text.tertiary, opacity: 0.5 },
  dayTextSelected: { fontFamily: 'Urbanist_700Bold', color: Colors.text.inverse },
  caption: {
    fontFamily: 'Syne_400Regular',
    fontSize: 13,
    color: Colors.text.secondary,
    textAlign: 'center',
    marginTop: Spacing.sm,
  },
});
