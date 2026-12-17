/**
 * Step 4: Difficulty Level
 *
 * User selects difficulty level with progressive color scheme.
 */

import MascotSays from '@/components/mascot/MascotSays';
import KitoChatRecap from '@/components/mascot/KitoChatRecap';
import { recordOnboardingAnswer, resetOnboardingChat } from '@/lib/ads/onboardingChat';
import React, { useMemo } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { courseCopy } from '@/constants/courseCopy';
import {
  difficultyLevelOptions,
  difficultyFromGradeLevel,
  getSubjectColor,
} from '@/constants/courseCreationOptions';
import { Spacing, Colors } from '@/styles/theme';
import { useCourseCreation } from '@/context/CourseCreationContext';
import { useGamifiedOnboarding } from '@/context/GamifiedOnboardingContext';
import AppButton from '@/components/AppButton';
import * as Haptics from 'expo-haptics';
import { logCourseEvent, ANALYTICS_PARAMS } from '@/services/analytics';

const human = (s: string) => s.replace(/[-_]+/g, ' ');

export default function Step4DifficultyLevel() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { state, update, goToStep } = useCourseCreation();
  const { data: onboardingData } = useGamifiedOnboarding();

  const { courseSubject, difficultyLevel, currentStep, totalSteps } = state;

  // Prefill from the gamified onboarding self-assessment (Screen 1) while
  // nothing is selected — fully derived, so a manual tap always wins and
  // the prefill is committed to the context on Continue.
  const onboardingDifficulty = difficultyFromGradeLevel(onboardingData?.gradeLevel);
  const effectiveDifficulty = difficultyLevel ?? onboardingDifficulty;

  const subjectColor = getSubjectColor(courseSubject);

  const canProceed = useMemo(() => {
    return effectiveDifficulty !== null;
  }, [effectiveDifficulty]);

  const handleSelectDifficulty = (levelId: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    update('difficultyLevel', levelId);
  };

  const handleContinue = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    if (!canProceed) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      return;
    }
    logCourseEvent('WIZARD_STEP_COMPLETED', {
      [ANALYTICS_PARAMS.WIZARD_STEP]: 'difficulty_level',
    }).catch(console.error);
    if (!difficultyLevel && onboardingDifficulty) {
      update('difficultyLevel', onboardingDifficulty);
    }
    recordOnboardingAnswer(courseCopy.step4.title, human(difficultyLevel || onboardingDifficulty || ''), { flow: 'course' });
    goToStep(5);
    router.push('/course/create/Step5Country');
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
        >
          <Ionicons name="chevron-back" size={24} color={Colors.text.primary} />
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.closeButton}
          onPress={handleBack}
          activeOpacity={0.6}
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
          <View style={[styles.progressBarFill, { width: `${(currentStep / totalSteps) * 100}%`, backgroundColor: subjectColor }]} />
        </View>
      </View>

      <ScrollView style={styles.scrollView} contentContainerStyle={{ paddingBottom: insets.bottom + 80 }}>
        <KitoChatRecap flow="course" />
        <MascotSays
          text={courseCopy.step4.title}
          detail={courseCopy.step4.subtitle}
          mood="talk"
          style={{ paddingHorizontal: Spacing.md }}
        />

        <View style={styles.cardsContainer}>
          {difficultyLevelOptions.map((level, index) => {
            const isSelected = effectiveDifficulty === level.id;
            const progressWidth = ((index + 1) / 3) * 100;

            return (
              <TouchableOpacity
                key={level.id}
                style={[
                  styles.card,
                  isSelected && styles.cardSelected,
                  { borderColor: isSelected ? level.color : Colors.ui.border },
                ]}
                onPress={() => handleSelectDifficulty(level.id)}
                activeOpacity={0.8}
              >
                <View style={styles.cardContent}>
                  <Text style={styles.icon}>{level.icon}</Text>
                  <Text style={styles.label}>{level.label}</Text>
                  <Text style={styles.description}>{level.description}</Text>
                  <View style={styles.progressBarMini}>
                    <View style={[styles.progressBarMiniFill, { width: `${progressWidth}%`, backgroundColor: level.color }]} />
                  </View>
                </View>
                {isSelected && (
                  <View style={[styles.checkmark, { backgroundColor: level.color }]}>
                    <Ionicons name="checkmark" size={20} color="#FFFFFF" />
                  </View>
                )}
              </TouchableOpacity>
            );
          })}
        </View>
      </ScrollView>

      <View style={[styles.bottomBar, { paddingBottom: insets.bottom + Spacing.md }]}>
        <AppButton
          title={courseCopy.step4.continue}
          onPress={handleContinue}
          disabled={!canProceed}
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
  cardsContainer: { paddingHorizontal: Spacing.md },
  card: { backgroundColor: Colors.background.secondary, borderWidth: 2, borderRadius: 16, padding: Spacing.lg, marginBottom: Spacing.md, overflow: 'hidden' },
  cardSelected: { backgroundColor: '#FFFFFF' },
  cardContent: { alignItems: 'center', justifyContent: 'center' },
  icon: { fontSize: 48, marginBottom: Spacing.sm },
  label: { fontFamily: 'Syne_400Regular', fontSize: 20, color: Colors.text.primary, fontWeight: '700', marginBottom: Spacing.xs, textAlign: 'center' },
  description: { fontFamily: 'Syne_400Regular', fontSize: 14, color: Colors.text.secondary, textAlign: 'center', marginBottom: Spacing.md },
  progressBarMini: { width: '80%', height: 4, backgroundColor: Colors.ui.divider, borderRadius: 1000, overflow: 'hidden' },
  progressBarMiniFill: { height: '100%', borderRadius: 1000 },
  checkmark: { position: 'absolute', top: 8, right: 8, width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  bottomBar: { paddingHorizontal: Spacing.md, paddingVertical: Spacing.md, backgroundColor: Colors.background.primary, borderTopWidth: 1, borderTopColor: Colors.ui.divider },
});
