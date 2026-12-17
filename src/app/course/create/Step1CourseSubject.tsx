/**
 * Step 1: Course Subject (Text Input)
 *
 * User types what they want to learn as free text.
 */

import MascotSays from '@/components/mascot/MascotSays';
import { recordOnboardingAnswer, resetOnboardingChat } from '@/lib/ads/onboardingChat';
import React, { useMemo } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView, TextInput } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { courseCopy } from '@/constants/courseCopy';
import { Spacing, Colors } from '@/styles/theme';
import { useCourseCreation } from '@/context/CourseCreationContext';
import { useGamifiedOnboarding } from '@/context/GamifiedOnboardingContext';
import AppButton from '@/components/AppButton';
import * as Haptics from 'expo-haptics';
import { logCourseEvent, ANALYTICS_PARAMS } from '@/services/analytics';

const MAX_LENGTH = 100;

export default function Step1CourseSubject() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { state, update, goToStep } = useCourseCreation();
  const { data: onboardingData } = useGamifiedOnboarding();

  const { courseSubject, currentStep, totalSteps } = state;

  // Prefill from the gamified onboarding subject (Screen 3) while the
  // wizard field is still empty. Fully derived — no state mirror, no
  // effect: the moment the user types (or taps a suggestion) courseSubject
  // is set and the onboarding value stops applying. The prefill is
  // committed to the context on Continue.
  const onboardingSubject = onboardingData?.subject?.trim() || '';
  const effectiveSubject = courseSubject ?? onboardingSubject;

  const canProceed = useMemo(() => {
    return effectiveSubject.trim().length > 0;
  }, [effectiveSubject]);

  const handleChangeText = (text: string) => {
    update('courseSubject', text);
  };

  const handleContinue = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    if (!canProceed) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      return;
    }
    logCourseEvent('WIZARD_STEP_COMPLETED', {
      [ANALYTICS_PARAMS.WIZARD_STEP]: 'subject',
    }).catch(console.error);
    // Commit the onboarding prefill so downstream steps + the generation
    // request see the subject the learner already told us in onboarding.
    if (!courseSubject) {
      update('courseSubject', onboardingSubject);
    }
    // A new course: a fresh Kito chat.
    resetOnboardingChat('course');
    recordOnboardingAnswer(courseCopy.step1.title, courseSubject || onboardingSubject || '', { flow: 'course' });
    goToStep(2);
    router.push('/course/create/Step2FocusAreas');
  };

  const handleBack = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    try {
      router.back();
    } catch (error) {
      console.error('Navigation error:', error);
      router.replace('/courses'); // Fallback to courses page
    }
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={styles.topBar}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={handleBack}
          activeOpacity={0.6}
          accessibilityLabel="Go back"
          accessibilityRole="button"
        >
          <Ionicons name="chevron-back" size={24} color={Colors.text.primary} />
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.closeButton}
          onPress={handleBack}
          activeOpacity={0.6}
          accessibilityLabel="Close"
          accessibilityRole="button"
        >
          <Ionicons name="close" size={24} color={Colors.text.primary} />
        </TouchableOpacity>
      </View>

      <View style={styles.progressContainer}>
        <Text style={styles.progressText}>
          Step {currentStep} of {totalSteps}
        </Text>
        <View style={styles.progressBarContainer}>
          <View style={styles.progressBar} />
          <View style={[styles.progressBarFill, { width: `${(currentStep / totalSteps) * 100}%`, backgroundColor: Colors.primary }]} />
        </View>
      </View>

      <ScrollView style={styles.scrollView} contentContainerStyle={{ paddingBottom: insets.bottom + 80 }}>
        <MascotSays
          text={courseCopy.step1.title}
          detail={courseCopy.step1.subtitle}
          mood="think"
          style={{ paddingHorizontal: Spacing.md }}
        />

        <View style={styles.inputContainer}>
          <TextInput
            style={[styles.input, { borderColor: effectiveSubject.length > 0 ? Colors.primary : Colors.ui.border }]}
            placeholder="e.g., Math, Programming, History"
            placeholderTextColor={Colors.text.tertiary}
            value={effectiveSubject}
            onChangeText={handleChangeText}
            autoCapitalize="words"
            autoCorrect={false}
            maxLength={MAX_LENGTH}
          />
          <Text style={[styles.charCount, { color: Colors.text.secondary }]}>
            {effectiveSubject.length}/{MAX_LENGTH} characters
          </Text>
        </View>

        <View style={styles.suggestionsContainer}>
          <Text style={styles.suggestionsTitle}>Popular subjects</Text>
          <View style={styles.suggestionsGrid}>
            {['Math', 'Science', 'Programming', 'History', 'English', 'Art'].map((suggestion) => (
              <TouchableOpacity
                key={suggestion}
                style={styles.suggestionPill}
                onPress={() => handleChangeText(suggestion)}
                activeOpacity={0.8}
              >
                <Text style={styles.suggestionText}>{suggestion}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </ScrollView>

      <View style={[styles.bottomBar, { paddingBottom: insets.bottom + Spacing.md }]}>
        <AppButton
          title={courseCopy.step1.continue}
          onPress={handleContinue}
          disabled={!canProceed}
          accessibilityLabel={courseCopy.step1.continue}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.background.primary },
  topBar: { paddingHorizontal: Spacing.sm, paddingTop: Spacing.sm, paddingBottom: Spacing.xs, height: 50 },
  backButton: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  closeButton: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', marginLeft: 'auto' },
  progressContainer: { paddingHorizontal: Spacing.md, marginBottom: Spacing.lg },
  progressText: { fontFamily: 'Syne_400Regular', fontSize: 13, color: Colors.text.secondary, marginBottom: Spacing.xs, marginLeft: Spacing.xs },
  progressBarContainer: { height: 6, width: '100%', backgroundColor: Colors.ui.divider, borderRadius: 1000, overflow: 'hidden' },
  progressBar: { height: '100%', backgroundColor: 'transparent', borderRadius: 1000 },
  progressBarFill: { height: '100%', borderRadius: 1000 },
  scrollView: { flex: 1 },
  headerContainer: { paddingHorizontal: Spacing.md, marginBottom: Spacing.xl },
  title: { fontFamily: 'Urbanist_600SemiBold', fontSize: 28, color: Colors.text.primary, lineHeight: 36, marginBottom: Spacing.sm },
  subtitle: { fontFamily: 'Syne_400Regular', fontSize: 16, color: Colors.text.secondary, lineHeight: 22 },
  inputContainer: { paddingHorizontal: Spacing.md, marginBottom: Spacing.xl },
  iconWrapper: { width: 100, height: 100, borderRadius: 50, backgroundColor: Colors.background.secondary, alignItems: 'center', justifyContent: 'center', marginBottom: Spacing.lg, alignSelf: 'center' },
  input: { width: '100%', backgroundColor: Colors.background.secondary, borderWidth: 2, borderRadius: 12, paddingHorizontal: Spacing.md, paddingVertical: Spacing.lg, fontFamily: 'Syne_400Regular', fontSize: 18, color: Colors.text.primary, textAlign: 'center' },
  charCount: { fontFamily: 'Syne_400Regular', fontSize: 14, marginTop: Spacing.sm, textAlign: 'center' },
  suggestionsContainer: { paddingHorizontal: Spacing.md, marginBottom: Spacing.xl },
  suggestionsTitle: { fontFamily: 'Syne_400Regular', fontSize: 14, color: Colors.text.secondary, fontWeight: '600', marginBottom: Spacing.md },
  suggestionsGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  suggestionPill: { backgroundColor: Colors.background.secondary, paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm, borderRadius: 20, marginRight: Spacing.sm, marginBottom: Spacing.sm },
  suggestionText: { fontFamily: 'Syne_400Regular', fontSize: 14, color: Colors.text.primary, fontWeight: '600' },
  bottomBar: { paddingHorizontal: Spacing.md, paddingVertical: Spacing.md, backgroundColor: Colors.background.primary, borderTopWidth: 1, borderTopColor: Colors.ui.divider },
});