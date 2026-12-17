/**
 * Step 5: Country Selection
 *
 * User selects their country with searchable list.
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
import { countries } from '@/constants/countries';
import { getSubjectColor } from '@/constants/courseCreationOptions';
import { Spacing, Colors } from '@/styles/theme';
import { useCourseCreation } from '@/context/CourseCreationContext';
import AppButton from '@/components/AppButton';
import * as Haptics from 'expo-haptics';
import { logCourseEvent, ANALYTICS_PARAMS } from '@/services/analytics';

export default function Step5Country() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { state, update, goToStep } = useCourseCreation();

  const { courseSubject, country, currentStep, totalSteps } = state;

  const subjectColor = getSubjectColor(courseSubject);
  const [searchQuery, setSearchQuery] = useState('');

  const canProceed = useMemo(() => {
    return country !== null;
  }, [country]);

  const filteredCountries = useMemo(() => {
    if (!searchQuery) return countries;
    const query = searchQuery.toLowerCase();
    return countries.filter((c) =>
      c.name.toLowerCase().includes(query) ||
      c.code.toLowerCase().includes(query)
    );
  }, [searchQuery]);

  const handleSelectCountry = (selectedCountry: typeof countries[0]) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    update('country', selectedCountry);
  };

  const handleContinue = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    if (!canProceed) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      return;
    }
    logCourseEvent('WIZARD_STEP_COMPLETED', {
      [ANALYTICS_PARAMS.WIZARD_STEP]: 'country',
    }).catch(console.error);
    recordOnboardingAnswer(courseCopy.step5.title, country?.name ?? '', { flow: 'course' });
    goToStep(6);
    router.push('/course/create/Step6SchoolName');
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

      <View style={styles.searchContainer}>
        <View style={styles.searchInputContainer}>
          <Ionicons name="search" size={20} color={Colors.text.tertiary} />
          <TextInput
            style={styles.searchInput}
            placeholder={courseCopy.step5.searchPlaceholder}
            placeholderTextColor={Colors.text.tertiary}
            value={searchQuery}
            onChangeText={setSearchQuery}
            autoCapitalize="none"
            autoCorrect={false}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <Ionicons name="close-circle" size={20} color={Colors.text.tertiary} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      <ScrollView style={styles.scrollView} contentContainerStyle={{ paddingBottom: insets.bottom + 80 }}>
        <KitoChatRecap flow="course" />
        <MascotSays
          text={courseCopy.step5.title}
          detail={courseCopy.step5.subtitle}
          mood="talk"
          style={{ paddingHorizontal: Spacing.md }}
        />

        <View style={styles.countriesList}>
          {filteredCountries.map((countryItem) => {
            const isSelected = country?.code === countryItem.code;

            return (
              <TouchableOpacity
                key={countryItem.code}
                style={[
                  styles.countryItem,
                  isSelected && styles.countryItemSelected,
                  { borderLeftColor: isSelected ? subjectColor : Colors.ui.border },
                ]}
                onPress={() => handleSelectCountry(countryItem)}
                activeOpacity={0.8}
                accessibilityRole="button"
                accessibilityLabel={`Select ${countryItem.name}`}
                testID={`country-option-${countryItem.code}`}
              >
                <View style={styles.countryFlag}>
                  <Text style={styles.flag}>{countryItem.flag}</Text>
                </View>
                <Text style={[styles.countryName, isSelected && styles.countryNameSelected]}>
                  {countryItem.name}
                </Text>
                {isSelected && (
                  <View style={[styles.checkmark, { backgroundColor: subjectColor }]}>
                    <Ionicons name="checkmark" size={16} color="#FFFFFF" />
                  </View>
                )}
              </TouchableOpacity>
            );
          })}

          {filteredCountries.length === 0 && (
            <View style={styles.emptyState} testID="countries-empty-state">
              <Text style={styles.emptyStateTitle}>{courseCopy.step5.noResults}</Text>
              <Text style={styles.emptyStateHint}>{courseCopy.step5.noResultsHint}</Text>
            </View>
          )}
        </View>
      </ScrollView>

      <View style={[styles.bottomBar, { paddingBottom: insets.bottom + Spacing.md }]}>
        <AppButton
          title={courseCopy.step5.continue}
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
  progressContainer: { paddingHorizontal: Spacing.md, marginBottom: Spacing.md },
  progressText: { fontFamily: 'Syne_400Regular', fontSize: 13, color: Colors.text.secondary, marginBottom: Spacing.xs, marginLeft: Spacing.xs },
  progressBarContainer: { height: 6, width: '100%', backgroundColor: Colors.ui.divider, borderRadius: 1000, overflow: 'hidden' },
  progressBar: { height: '100%', backgroundColor: 'transparent', borderRadius: 1000 },
  progressBarFill: { height: '100%', borderRadius: 1000 },
  searchContainer: { paddingHorizontal: Spacing.md, marginBottom: Spacing.lg },
  searchInputContainer: { flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.background.secondary, borderWidth: 2, borderColor: Colors.ui.border, borderRadius: 12, paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm },
  searchInput: { flex: 1, fontFamily: 'Syne_400Regular', fontSize: 16, color: Colors.text.primary, marginLeft: Spacing.sm },
  scrollView: { flex: 1 },
  headerContainer: { paddingHorizontal: Spacing.md, marginBottom: Spacing.lg },
  title: { fontFamily: 'Urbanist_600SemiBold', fontSize: 28, color: Colors.text.primary, lineHeight: 36, marginBottom: Spacing.sm },
  subtitle: { fontFamily: 'Syne_400Regular', fontSize: 16, color: Colors.text.secondary, lineHeight: 22 },
  countriesList: { paddingHorizontal: Spacing.md },
  countryItem: { flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.background.secondary, borderWidth: 2, borderLeftWidth: 4, borderRadius: 12, padding: Spacing.md, marginBottom: Spacing.sm },
  countryItemSelected: { backgroundColor: '#FFFFFF' },
  countryFlag: { width: 40, height: 40, borderRadius: 20, backgroundColor: Colors.background.primary, alignItems: 'center', justifyContent: 'center', marginRight: Spacing.md },
  flag: { fontSize: 24 },
  countryName: { flex: 1, fontFamily: 'Syne_400Regular', fontSize: 16, color: Colors.text.primary, fontWeight: '600' },
  countryNameSelected: { color: Colors.primary },
  checkmark: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  emptyState: { alignItems: 'center', paddingVertical: Spacing.xl },
  emptyStateTitle: { fontFamily: 'Urbanist_600SemiBold', fontSize: 18, color: Colors.text.primary, marginBottom: Spacing.xs },
  emptyStateHint: { fontFamily: 'Syne_400Regular', fontSize: 14, color: Colors.text.secondary },
  bottomBar: { paddingHorizontal: Spacing.md, paddingVertical: Spacing.md, backgroundColor: Colors.background.primary, borderTopWidth: 1, borderTopColor: Colors.ui.divider },
});
