/**
 * Step 2: Focus Areas (Text Input with Selectable Pills)
 *
 * User types specific areas which show up as selectable pills.
 */

import React, { useMemo, useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView, TextInput, Animated } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { courseCopy } from '@/constants/courseCopy';
import { getSubjectColor } from '@/constants/courseCreationOptions';
import { Spacing, Colors, Shadows } from '@/styles/theme';
import { useCourseCreation } from '@/context/CourseCreationContext';
import { useGamification } from '@/context/GamificationContext';
import * as Haptics from 'expo-haptics';
import GamificationDisplay from '@/components/GamificationDisplay';

const MAX_LENGTH = 50;
const MAX_AREAS = 5;

export default function Step2FocusAreas() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { state, update, goToStep } = useCourseCreation();
  const { addXP, completeStep, unlockAchievement } = useGamification();

  const { courseSubject, focusAreas, currentStep, totalSteps } = state;

  const subjectColor = getSubjectColor(courseSubject);
  const [inputValue, setInputValue] = useState('');
  const [showAchievementPopup, setShowAchievementPopup] = useState(false);
  const [achievementToDisplay, setAchievementToDisplay] = useState(null);

  const canProceed = useMemo(() => {
    return focusAreas.length >= 1 && focusAreas.length <= MAX_AREAS;
  }, [focusAreas]);

  const handleAddArea = () => {
    const trimmed = inputValue.trim();
    if (trimmed && !focusAreas.includes(trimmed) && focusAreas.length < MAX_AREAS) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

      // Add XP and check achievements
      addXP(25);
      update('focusAreas', [...focusAreas, trimmed]);
      setInputValue('');

      // Check for "Focus Master" achievement (all 5 areas)
      if (focusAreas.length + 1 === MAX_AREAS) {
        unlockAchievement('focus-master');
        setAchievementToDisplay({
          id: 'focus-master',
          title: 'Focus Master!',
          description: 'Added all 5 focus areas',
          icon: '🎯',
        });
        setShowAchievementPopup(true);
      }
    }
  };

  const handleRemoveArea = (area: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    update('focusAreas', focusAreas.filter((a) => a !== area));
  };

  const handleContinue = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    if (!canProceed) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      return;
    }

    // Add XP for completing step
    completeStep(2);
    addXP(100);

    goToStep(3);
    router.push('/course/create/Step3EducationLevel');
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

  const getSelectionStatus = () => {
    if (focusAreas.length === 0) return '';
    if (focusAreas.length === 1) return '1 area selected';
    return `${focusAreas.length} areas selected`;
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      {/* Gamification Display - Shows XP, level, streak, achievements */}
      <GamificationDisplay />

      {/* Layered Transparency Background */}
      <View style={styles.backgroundLayers}>
        <View style={[styles.layer, styles.layer1, { backgroundColor: subjectColor + '05' }]} />
        <View style={[styles.layer, styles.layer2, { backgroundColor: subjectColor + '08' }]} />
        <View style={[styles.layer, styles.layer3, { backgroundColor: subjectColor + '03' }]} />
      </View>

      {/* Top Bar */}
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
          <View style={[styles.progressBarFill, { width: `${(currentStep / totalSteps) * 100}%`, backgroundColor: subjectColor }]} />
        </View>
      </View>

      <ScrollView style={styles.scrollView} contentContainerStyle={{ paddingBottom: insets.bottom + 80 }}>
        <View style={styles.headerContainer}>
          <Text style={styles.title}>{courseCopy.step2.title}</Text>
          <Text style={styles.subtitle}>{courseCopy.step2.subtitle}</Text>
        </View>

        {/* Status Badge */}
        {focusAreas.length > 0 && (
          <View style={styles.statusContainer}>
            <View style={[styles.statusBadge, { backgroundColor: subjectColor + '20' }]}>
              <Text style={[styles.statusText, { color: subjectColor }]}>{getSelectionStatus()}</Text>
            </View>
          </View>
        )}

        {/* Input Area */}
        <View style={styles.inputContainer}>
          <View style={styles.inputWrapper}>
            <TextInput
              style={[styles.input, { borderColor: inputValue.length > 0 ? subjectColor : Colors.ui.border }]}
              placeholder="Type an area and press Enter"
              placeholderTextColor={Colors.text.tertiary}
              value={inputValue}
              onChangeText={setInputValue}
              onSubmitEditing={handleAddArea}
              autoCapitalize="words"
              autoCorrect={false}
              maxLength={MAX_LENGTH}
              returnKeyType="done"
            />
            {inputValue.length > 0 && (
              <TouchableOpacity
                style={[styles.addButton, { backgroundColor: subjectColor }]}
                onPress={handleAddArea}
                disabled={focusAreas.length >= MAX_AREAS || focusAreas.includes(inputValue.trim())}
                activeOpacity={0.8}
              >
                <Ionicons name="add" size={20} color="#FFFFFF" />
              </TouchableOpacity>
            )}
          </View>
          <Text style={styles.charCount}>{inputValue.length}/{MAX_LENGTH} • {focusAreas.length}/{MAX_AREAS} areas</Text>
        </View>

        {/* Selected Areas Pills */}
        {focusAreas.length > 0 && (
          <View style={styles.pillsContainer}>
            {focusAreas.map((area, index) => (
              <TouchableOpacity
                key={area}
                style={[styles.pill, { backgroundColor: subjectColor + '15', borderColor: subjectColor }]}
                onPress={() => handleRemoveArea(area)}
                activeOpacity={0.8}
              >
                <Text style={[styles.pillText, { color: subjectColor }]}>{area}</Text>
                <Ionicons name="close-circle" size={16} color={subjectColor} />
              </TouchableOpacity>
            ))}
          </View>
        )}

        {/* Info Card */}
        {focusAreas.length === 0 && (
          <View style={styles.infoCard}>
            <Ionicons name="information-circle-outline" size={20} color={Colors.text.tertiary} />
            <Text style={styles.infoText}>
              Type areas you want to focus on and press Enter or tap + to add them.
            </Text>
          </View>
        )}

        {/* Achievement Popup */}
        {showAchievementPopup && achievementToDisplay && (
          <View style={styles.achievementPopupOverlay}>
            <View style={styles.achievementPopup}>
              <Text style={styles.achievementPopupTitle}>Achievement Unlocked! 🎉</Text>
              <Text style={styles.achievementPopupIcon}>{achievementToDisplay.icon}</Text>
              <Text style={styles.achievementPopupText}>{achievementToDisplay.title}</Text>
              <TouchableOpacity
                style={styles.achievementPopupButton}
                onPress={() => setShowAchievementPopup(false)}
              >
                <Text style={styles.achievementPopupButtonText}>Awesome!</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* Example Suggestions */}
        {focusAreas.length === 0 && (
          <View style={styles.suggestionsContainer}>
            <Text style={styles.suggestionsTitle}>Example areas for {courseSubject || 'your subject'}</Text>
            <View style={styles.suggestionsGrid}>
              {(courseSubject === 'Math' || courseSubject === '') && ['Algebra', 'Calculus', 'Geometry', 'Statistics'].map((suggestion) => (
                <TouchableOpacity
                  key={suggestion}
                  style={styles.suggestionPill}
                  onPress={() => {
                    if (!focusAreas.includes(suggestion) && focusAreas.length < MAX_AREAS) {
                      update('focusAreas', [...focusAreas, suggestion]);
                    }
                  }}
                  activeOpacity={0.8}
                >
                  <Text style={styles.suggestionText}>{suggestion}</Text>
                </TouchableOpacity>
              ))}
              {(courseSubject === 'Science' || courseSubject === '') && ['Biology', 'Chemistry', 'Physics', 'Astronomy'].map((suggestion) => (
                <TouchableOpacity
                  key={suggestion}
                  style={styles.suggestionPill}
                  onPress={() => {
                    if (!focusAreas.includes(suggestion) && focusAreas.length < MAX_AREAS) {
                      update('focusAreas', [...focusAreas, suggestion]);
                    }
                  }}
                  activeOpacity={0.8}
                >
                  <Text style={styles.suggestionText}>{suggestion}</Text>
                </TouchableOpacity>
              ))}
              {courseSubject !== 'Math' && courseSubject !== 'Science' && courseSubject !== '' && ['Beginner', 'Intermediate', 'Advanced', 'Theory'].map((suggestion) => (
                <TouchableOpacity
                  key={suggestion}
                  style={styles.suggestionPill}
                  onPress={() => {
                    if (!focusAreas.includes(suggestion) && focusAreas.length < MAX_AREAS) {
                      update('focusAreas', [...focusAreas, suggestion]);
                    }
                  }}
                  activeOpacity={0.8}
                >
                  <Text style={styles.suggestionText}>{suggestion}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        )}
      </ScrollView>

      <View style={[styles.bottomBar, { paddingBottom: insets.bottom + Spacing.md }]}>
        <TouchableOpacity
          style={[styles.button, !canProceed && styles.buttonDisabled, { backgroundColor: subjectColor }]}
          onPress={handleContinue}
          activeOpacity={0.8}
          disabled={!canProceed}
          accessibilityLabel={courseCopy.step2.continue}
        >
          <Text style={styles.buttonText}>{courseCopy.step2.continue}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.background.primary },
  backgroundLayers: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, pointerEvents: 'none' },
  layer: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  layer1: { opacity: 0.3 },
  layer2: { opacity: 0.5 },
  layer3: { opacity: 0.2 },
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
  statusContainer: { paddingHorizontal: Spacing.md, marginBottom: Spacing.md },
  statusBadge: { alignSelf: 'flex-start', paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm, borderRadius: 20 },
  statusText: { fontFamily: 'DMSans_400Regular', fontSize: 14, fontWeight: '600' },
  inputContainer: { paddingHorizontal: Spacing.md, marginBottom: Spacing.lg },
  inputWrapper: { flexDirection: 'row', alignItems: 'center' },
  input: { flex: 1, backgroundColor: Colors.background.secondary, borderWidth: 2, borderRadius: 12, paddingHorizontal: Spacing.md, paddingVertical: Spacing.md, fontFamily: 'DMSans_400Regular', fontSize: 16, color: Colors.text.primary, marginRight: Spacing.sm },
  addButton: { width: 48, height: 48, borderRadius: 12, alignItems: 'center', justifyContent: 'center', shadowColor: 'rgba(26, 95, 159, 0.20)', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 1, shadowRadius: 4, elevation: 2 },
  charCount: { fontFamily: 'DMSans_400Regular', fontSize: 12, color: Colors.text.secondary, marginTop: Spacing.sm },
  pillsContainer: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: Spacing.md, marginBottom: Spacing.lg },
  pill: { flexDirection: 'row', alignItems: 'center', borderWidth: 2, borderRadius: 20, paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm, marginRight: Spacing.sm, marginBottom: Spacing.sm },
  pillText: { fontFamily: 'DMSans_400Regular', fontSize: 14, fontWeight: '600', marginRight: Spacing.xs },
  infoCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.primaryLight, borderRadius: 12, padding: Spacing.md, marginHorizontal: Spacing.md, marginTop: Spacing.lg },
  infoText: { flex: 1, fontFamily: 'DMSans_400Regular', fontSize: 14, color: Colors.text.secondary, marginLeft: Spacing.sm },
  suggestionsContainer: { paddingHorizontal: Spacing.md, marginBottom: Spacing.xl },
  suggestionsTitle: { fontFamily: 'DMSans_400Regular', fontSize: 14, color: Colors.text.secondary, fontWeight: '600', marginBottom: Spacing.md },
  suggestionsGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  suggestionPill: { backgroundColor: Colors.background.secondary, paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm, borderRadius: 20, marginRight: Spacing.sm, marginBottom: Spacing.sm },
  suggestionText: { fontFamily: 'DMSans_400Regular', fontSize: 14, color: Colors.text.primary, fontWeight: '600' },
  bottomBar: { paddingHorizontal: Spacing.md, paddingVertical: Spacing.md, backgroundColor: Colors.background.primary, borderTopWidth: 1, borderTopColor: Colors.ui.divider },
  button: { borderRadius: 1000, paddingVertical: Spacing.md, paddingHorizontal: Spacing.xl, alignItems: 'center', justifyContent: 'center', minHeight: 56, shadowColor: 'rgba(26, 95, 159, 0.20)', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 1, shadowRadius: 12, elevation: 6 },
  buttonText: { fontFamily: 'DMSans_400Regular', fontSize: 18, color: '#FFFFFF', fontWeight: '700', letterSpacing: 0.5 },
  buttonDisabled: { opacity: 0.5 },
  // Achievement popup styles
  achievementPopupOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 1000,
  },
  achievementPopup: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 32,
    alignItems: 'center',
    ...Shadows.large,
    width: '80%',
  },
  achievementPopupTitle: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 20,
    color: '#FFD700',
    marginBottom: 16,
    textAlign: 'center',
  },
  achievementPopupIcon: {
    fontSize: 48,
    marginBottom: 8,
  },
  achievementPopupText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 18,
    color: '#1A1A1A',
    textAlign: 'center',
    marginBottom: 20,
    fontWeight: '600',
  },
  achievementPopupButton: {
    backgroundColor: '#22C55E',
    paddingHorizontal: 32,
    paddingVertical: 12,
    borderRadius: 100,
  },
  achievementPopupButtonText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 16,
    color: '#FFFFFF',
    fontWeight: '700',
  },
});
