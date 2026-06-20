/**
 * Step 7: Curriculum Selection
 *
 * User selects their curriculum from available options.
 */

import React, { useMemo } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { courseCopy } from '@/constants/courseCopy';
import { curriculumOptions, getSubjectColor } from '@/constants/courseCreationOptions';
import { Spacing, Colors } from '@/styles/theme';
import { useCourseCreation } from '@/context/CourseCreationContext';
import * as Haptics from 'expo-haptics';

export default function Step7Curriculum() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { state, update, goToStep } = useCourseCreation();

  const { courseSubject, curriculum, country, currentStep, totalSteps } = state;

  const subjectColor = getSubjectColor(courseSubject);

  const canProceed = useMemo(() => {
    return curriculum !== null;
  }, [curriculum]);

  const handleSelectCurriculum = (curriculumId: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    update('curriculum', curriculumId);
  };

  const handleContinue = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    if (!canProceed) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      return;
    }
    goToStep(8);
    router.push('/course/create/Step8LearningMaterials');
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
        <View style={styles.headerContainer}>
          <Text style={styles.title}>{courseCopy.step7.title}</Text>
          <Text style={styles.subtitle}>{courseCopy.step7.subtitle}</Text>
        </View>

        {country && (
          <View style={styles.countryBadge}>
            <Text style={styles.countryFlag}>{country.flag}</Text>
            <Text style={styles.countryName}>{country.name}</Text>
            <Ionicons name="chevron-down" size={16} color={Colors.text.secondary} />
          </View>
        )}

        <View style={styles.cardsContainer}>
          {curriculumOptions.map((curr) => {
            const isSelected = curriculum === curr.id;

            return (
              <TouchableOpacity
                key={curr.id}
                style={[
                  styles.card,
                  isSelected && styles.cardSelected,
                  { borderColor: isSelected ? subjectColor : Colors.ui.border },
                ]}
                onPress={() => handleSelectCurriculum(curr.id)}
                activeOpacity={0.8}
              >
                <View style={styles.cardContent}>
                  <Text style={styles.flag}>{curr.flag}</Text>
                  <Text style={styles.label}>{curr.label}</Text>
                  <Text style={styles.description}>{curr.gradeRange}</Text>
                </View>
                {isSelected && (
                  <View style={[styles.checkmark, { backgroundColor: subjectColor }]}>
                    <Ionicons name="checkmark" size={20} color="#FFFFFF" />
                  </View>
                )}
              </TouchableOpacity>
            );
          })}
        </View>
      </ScrollView>

      <View style={[styles.bottomBar, { paddingBottom: insets.bottom + Spacing.md }]}>
        <TouchableOpacity
          style={[styles.button, !canProceed && styles.buttonDisabled, { backgroundColor: subjectColor }]}
          onPress={handleContinue}
          activeOpacity={0.8}
          disabled={!canProceed}
        >
          <Text style={styles.buttonText}>{courseCopy.step7.continue}</Text>
        </TouchableOpacity>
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
  progressText: { fontFamily: 'DMSans_400Regular', fontSize: 13, color: Colors.text.secondary, marginBottom: Spacing.xs, marginLeft: Spacing.xs },
  progressBarContainer: { height: 6, width: '100%', backgroundColor: Colors.ui.divider, borderRadius: 1000, overflow: 'hidden' },
  progressBar: { height: '100%', backgroundColor: 'transparent', borderRadius: 1000 },
  progressBarFill: { height: '100%', borderRadius: 1000 },
  scrollView: { flex: 1 },
  headerContainer: { paddingHorizontal: Spacing.md, marginBottom: Spacing.lg },
  title: { fontFamily: 'PlayfairDisplay_700Bold', fontSize: 28, color: Colors.text.primary, lineHeight: 36, marginBottom: Spacing.sm },
  subtitle: { fontFamily: 'DMSans_400Regular', fontSize: 16, color: Colors.text.secondary, lineHeight: 22 },
  countryBadge: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', backgroundColor: Colors.background.secondary, borderRadius: 20, paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm, marginHorizontal: Spacing.md, marginBottom: Spacing.md },
  countryFlag: { fontSize: 18, marginRight: Spacing.sm },
  countryName: { fontFamily: 'DMSans_400Regular', fontSize: 14, color: Colors.text.primary, fontWeight: '600', marginRight: Spacing.xs },
  cardsContainer: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', paddingHorizontal: Spacing.md },
  card: { width: '48%', backgroundColor: Colors.background.secondary, borderWidth: 2, borderRadius: 16, padding: Spacing.lg, marginBottom: Spacing.md, overflow: 'hidden' },
  cardSelected: { backgroundColor: '#FFFFFF' },
  cardContent: { alignItems: 'center', justifyContent: 'center' },
  flag: { fontSize: 32, marginBottom: Spacing.sm },
  label: { fontFamily: 'DMSans_400Regular', fontSize: 14, color: Colors.text.primary, fontWeight: '700', marginBottom: Spacing.xs, textAlign: 'center' },
  description: { fontFamily: 'DMSans_400Regular', fontSize: 12, color: Colors.text.secondary, textAlign: 'center' },
  checkmark: { position: 'absolute', top: 8, right: 8, width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  bottomBar: { paddingHorizontal: Spacing.md, paddingVertical: Spacing.md, backgroundColor: Colors.background.primary, borderTopWidth: 1, borderTopColor: Colors.ui.divider },
  button: { borderRadius: 1000, paddingVertical: Spacing.md, paddingHorizontal: Spacing.xl, alignItems: 'center', justifyContent: 'center', minHeight: 56, shadowColor: 'rgba(26, 95, 159, 0.20)', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 1, shadowRadius: 12, elevation: 6 },
  buttonText: { fontFamily: 'DMSans_400Regular', fontSize: 18, color: '#FFFFFF', fontWeight: '700', letterSpacing: 0.5 },
  buttonDisabled: { opacity: 0.5 },
});
