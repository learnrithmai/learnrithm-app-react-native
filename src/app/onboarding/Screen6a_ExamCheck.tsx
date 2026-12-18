/**
 * Screen 6a - Exam check
 *
 * Kito asks whether an exam is coming up. The subject is prefilled from the
 * onboarding subject; the date comes from the in-app date picker. The exam
 * is kept on the device and saved to the account after signup
 * (lib/studyFlow/onboardingCarryOver). "No exam, just learning" skips it.
 */

import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TextInput } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeInUp } from 'react-native-reanimated';
import OptionTile from '@/components/OptionTile';
import MascotSays from '@/components/mascot/MascotSays';
import KitoChatRecap from '@/components/mascot/KitoChatRecap';
import AppButton from '@/components/AppButton';
import ExamDatePicker from '@/components/studyFlow/ExamDatePicker';
import { XPBar } from '@/components/XPBar';
import { recordOnboardingAnswer } from '@/lib/ads/onboardingChat';
import { Colors, Spacing, BorderRadius } from '@/styles/theme';
import { useGamifiedOnboarding } from '@/context/GamifiedOnboardingContext';
import { useScreenTimeTracking } from '@/hooks/useScreenTimeTracking';
import { addDaysKey, formatExamDate, isValidExamDate } from '@/lib/studyFlow/examMath';
import { storePendingExam } from '@/lib/studyFlow/onboardingCarryOver';

export const EXAM_QUESTION = 'Do you have an exam coming up?';
const NEXT_ROUTE = '/onboarding/Screen6b_Distractions';

export default function Screen6a_ExamCheck() {
  const insets = useSafeAreaInsets();
  useScreenTimeTracking(6, 'exam_check');
  const { data } = useGamifiedOnboarding();
  const [hasExam, setHasExam] = useState<boolean | null>(null);
  const [subject, setSubject] = useState(data.subject || '');
  const [examDate, setExamDate] = useState(() => addDaysKey(14));

  const saveExam = async () => {
    const name = subject.trim();
    if (!name || !isValidExamDate(examDate)) return;
    await storePendingExam({ subject: name, examDate });
    recordOnboardingAnswer(EXAM_QUESTION, `Yes, ${name} on ${formatExamDate(examDate)}`);
    router.push(NEXT_ROUTE);
  };

  const skipExam = async () => {
    setHasExam(false);
    await storePendingExam(null);
    recordOnboardingAnswer(EXAM_QUESTION, 'No exam, just learning');
    router.push(NEXT_ROUTE);
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.xpBarContainer}>
          <XPBar progress={52} xpEarned={0} />
        </View>

        <KitoChatRecap />
        <MascotSays text={EXAM_QUESTION} detail="I'll plan a session for every day until it." mood={hasExam ? 'think' : 'talk'} />

        <View style={styles.options}>
          <Animated.View entering={FadeInUp.delay(200).duration(400)}>
            <OptionTile
              layout="row"
              label="Yes, I have an exam"
              sublabel="Pick the subject and the date"
              icon={{ name: 'calendar', tint: '#0269E0' }}
              selected={hasExam === true}
              onPress={() => setHasExam(true)}
              accessibilityRole="radio"
            />
          </Animated.View>
          <Animated.View entering={FadeInUp.delay(280).duration(400)}>
            <OptionTile
              layout="row"
              label="No exam, just learning"
              icon={{ name: 'book', tint: '#198754' }}
              selected={hasExam === false}
              onPress={skipExam}
              accessibilityRole="radio"
            />
          </Animated.View>
        </View>

        {hasExam && (
          <Animated.View entering={FadeInUp.duration(300)} style={styles.form}>
            <Text style={styles.label}>Subject</Text>
            <TextInput
              value={subject}
              onChangeText={setSubject}
              placeholder="e.g. Chemistry"
              placeholderTextColor={Colors.text.tertiary}
              style={styles.input}
              maxLength={80}
              autoCapitalize="words"
              returnKeyType="done"
              testID="onboarding-exam-subject"
            />
            <Text style={styles.label}>When is it?</Text>
            <ExamDatePicker value={examDate} onChange={setExamDate} />
          </Animated.View>
        )}
      </ScrollView>

      {hasExam && (
        <View style={[styles.bottomBar, { paddingBottom: insets.bottom }]}>
          <AppButton
            title="Plan my exam"
            onPress={saveExam}
            disabled={!subject.trim() || !isValidExamDate(examDate)}
            style={styles.continueButton}
            testID="onboarding-exam-save"
          />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.background.primary },
  scrollView: { flex: 1 },
  scrollContent: { paddingHorizontal: Spacing.md, paddingTop: Spacing.lg, paddingBottom: Spacing.xl },
  xpBarContainer: { marginBottom: Spacing.xl },
  options: { gap: Spacing.md },
  form: { marginTop: Spacing.lg },
  label: {
    fontFamily: 'Syne_400Regular',
    fontSize: 14,
    color: Colors.text.secondary,
    marginBottom: Spacing.sm,
    marginTop: Spacing.md,
  },
  input: {
    backgroundColor: Colors.background.secondary,
    borderWidth: 2,
    borderColor: Colors.ui.border,
    borderRadius: BorderRadius.lg,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
    fontFamily: 'Syne_400Regular',
    fontSize: 18,
    color: Colors.text.primary,
    minHeight: 56,
  },
  bottomBar: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
    backgroundColor: Colors.background.primary,
    borderTopWidth: 1,
    borderTopColor: Colors.ui.divider,
  },
  continueButton: { minHeight: 56 },
});
