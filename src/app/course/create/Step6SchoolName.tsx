/**
 * Step 6: School Name
 *
 * User enters their school name (optional).
 */

import MascotSays from '@/components/mascot/MascotSays';
import KitoChatRecap from '@/components/mascot/KitoChatRecap';
import { recordOnboardingAnswer, resetOnboardingChat } from '@/lib/ads/onboardingChat';
import React, { useMemo, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView, TextInput } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { courseCopy } from '@/constants/courseCopy';
import { getSubjectColor } from '@/constants/courseCreationOptions';
import { Spacing, Colors } from '@/styles/theme';
import { useCourseCreation } from '@/context/CourseCreationContext';
import AppButton from '@/components/AppButton';
import * as Haptics from 'expo-haptics';
import { logCourseEvent, ANALYTICS_PARAMS } from '@/services/analytics';

const MAX_LENGTH = 100;

export default function Step6SchoolName() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { state, update, goToStep } = useCourseCreation();

  const { courseSubject, schoolName, currentStep, totalSteps } = state;

  const subjectColor = getSubjectColor(courseSubject);
  const [localValue, setLocalValue] = useState(schoolName);

  const canProceed = useMemo(() => {
    return true; // Optional field - can always proceed
  }, []);

  const handleChangeText = (text: string) => {
    if (text.length <= MAX_LENGTH) {
      setLocalValue(text);
      update('schoolName', text);
    }
  };

  const handleContinue = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    logCourseEvent('WIZARD_STEP_COMPLETED', {
      [ANALYTICS_PARAMS.WIZARD_STEP]: 'school_name',
    }).catch(console.error);
    // Private: shown in the chat, never sent to the backend or ad networks.
    if (schoolName.trim()) recordOnboardingAnswer(courseCopy.step6.title, schoolName, { flow: 'course', private: true, reply: 'Nice. I will keep your course in line with your school.' });
    goToStep(7);
    router.push('/course/create/Step7Curriculum');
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

  const handleSkip = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    update('schoolName', '');
    logCourseEvent('WIZARD_STEP_COMPLETED', {
      [ANALYTICS_PARAMS.WIZARD_STEP]: 'school_name',
    }).catch(console.error);
    goToStep(7);
    router.push('/course/create/Step7Curriculum');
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
          text={courseCopy.step6.title}
          detail={courseCopy.step6.subtitle}
          mood="think"
          style={{ paddingHorizontal: Spacing.md }}
        />

        <View style={styles.inputContainer}>
          <View style={styles.iconWrapper}>
            <Ionicons name="school-outline" size={32} color={subjectColor} />
          </View>
          <TextInput
            style={[styles.input, { borderColor: localValue.length > 0 ? subjectColor : Colors.ui.border }]}
            placeholder={courseCopy.step6.placeholder}
            placeholderTextColor={Colors.text.tertiary}
            value={localValue}
            onChangeText={handleChangeText}
            multiline
            maxLength={MAX_LENGTH}
            autoCapitalize="words"
            autoCorrect={false}
          />
          <Text style={[styles.charCount, { color: Colors.text.secondary }]}>
            {localValue.length}/{MAX_LENGTH} {courseCopy.step6.charCount}
          </Text>
        </View>

        <View style={styles.infoCard}>
          <Ionicons name="information-circle-outline" size={20} color={Colors.text.tertiary} />
          <Text style={styles.infoText}>
            This is optional. Skip if you don&apos;t want to share your school.
          </Text>
        </View>
      </ScrollView>

      <View style={[styles.bottomBar, { paddingBottom: insets.bottom + Spacing.md }]}>
        <TouchableOpacity
          style={[styles.skipButton]}
          onPress={handleSkip}
          activeOpacity={0.8}
        >
          <Text style={styles.skipButtonText}>{courseCopy.step6.skip}</Text>
        </TouchableOpacity>
        <AppButton
          title={courseCopy.step6.continue}
          onPress={handleContinue}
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
  inputContainer: { paddingHorizontal: Spacing.md, marginBottom: Spacing.lg },
  iconWrapper: { width: 80, height: 80, borderRadius: 40, backgroundColor: Colors.background.secondary, alignItems: 'center', justifyContent: 'center', marginBottom: Spacing.md, alignSelf: 'center' },
  input: { width: '100%', backgroundColor: Colors.background.secondary, borderWidth: 2, borderRadius: 12, paddingHorizontal: Spacing.md, paddingVertical: Spacing.md, fontFamily: 'Syne_400Regular', fontSize: 16, color: Colors.text.primary, minHeight: 120, textAlignVertical: 'top' },
  charCount: { fontFamily: 'Syne_400Regular', fontSize: 12, marginTop: Spacing.sm, textAlign: 'right' },
  infoCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.primaryLight, borderRadius: 12, padding: Spacing.md, marginHorizontal: Spacing.md, marginTop: Spacing.lg },
  infoText: { flex: 1, fontFamily: 'Syne_400Regular', fontSize: 14, color: Colors.text.secondary, marginLeft: Spacing.sm },
  bottomBar: { paddingHorizontal: Spacing.md, paddingVertical: Spacing.md, backgroundColor: Colors.background.primary, borderTopWidth: 1, borderTopColor: Colors.ui.divider, gap: Spacing.md },
  skipButton: { borderRadius: 1000, paddingVertical: Spacing.md, paddingHorizontal: Spacing.xl, alignItems: 'center', justifyContent: 'center', minHeight: 56, borderWidth: 2, borderColor: Colors.ui.border },
  skipButtonText: { fontFamily: 'Syne_400Regular', fontSize: 18, color: Colors.text.secondary, fontWeight: '600' },
});
