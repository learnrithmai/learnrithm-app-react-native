/**
 * Course Created Success Screen
 *
 * Celebratory screen after completing the 8-step course creation flow.
 */

import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { courseCopy } from '@/constants/courseCopy';
import { subjectOptions, educationLevelOptions, difficultyLevelOptions, learningMaterialsOptions, getSubjectColor } from '@/constants/courseCreationOptions';
import { Spacing, Colors } from '@/styles/theme';
import { useCourseCreation } from '@/context/CourseCreationContext';
import * as Haptics from 'expo-haptics';

export default function CourseCreatedSuccess() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { state } = useCourseCreation();

  const { courseSubject, focusAreas, educationLevel, difficultyLevel, country, schoolName, curriculum, learningMaterials } = state;

  const subjectColor = getSubjectColor(courseSubject);
  const subject = subjectOptions.find((s) => s.id === courseSubject);
  const eduLevel = educationLevelOptions.find((e) => e.id === educationLevel);
  const diffLevel = difficultyLevelOptions.find((d) => d.id === difficultyLevel);
  const materials = learningMaterialsOptions.find((m) => m.id === learningMaterials);

  const handleStartLearning = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    router.push('/course/detail/1');
  };

  const handleEditCourse = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.replace('/courses');
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <ScrollView style={styles.scrollView} contentContainerStyle={{ paddingBottom: insets.bottom + 80 }}>
        {/* Success Icon */}
        <View style={styles.successContainer}>
          <View style={[styles.successIcon, { backgroundColor: subjectColor }]}>
            <Ionicons name="checkmark" size={64} color="#FFFFFF" />
          </View>
        </View>

        {/* Title and Subtitle */}
        <View style={styles.headerContainer}>
          <Text style={styles.title}>{courseCopy.success.title}</Text>
          <Text style={styles.subtitle}>{courseCopy.success.subtitle}</Text>
        </View>

        {/* Course Summary */}
        <View style={styles.summaryContainer}>
          <View style={[styles.summaryHeader, { backgroundColor: subjectColor }]}>
            <Text style={styles.emoji}>{subject?.emoji}</Text>
            <Text style={styles.subjectName}>{subject?.label}</Text>
          </View>

          {/* Focus Areas */}
          {focusAreas.length > 0 && (
            <View style={styles.summarySection}>
              <Text style={styles.sectionTitle}>Focus Areas</Text>
              <View style={styles.tagsContainer}>
                {focusAreas.slice(0, 3).map((area, index) => (
                  <View key={index} style={[styles.tag, { backgroundColor: subjectColor + '20' }]}>
                    <Text style={[styles.tagText, { color: subjectColor }]}>{area}</Text>
                  </View>
                ))}
                {focusAreas.length > 3 && (
                  <Text style={styles.moreText}>+{focusAreas.length - 3} more</Text>
                )}
              </View>
            </View>
          )}

          {/* Education Level */}
          {eduLevel && (
            <View style={styles.summarySection}>
              <Text style={styles.sectionTitle}>Education Level</Text>
              <View style={styles.summaryItem}>
                <Text style={styles.itemIcon}>{eduLevel.icon}</Text>
                <Text style={styles.itemText}>{eduLevel.label}</Text>
              </View>
            </View>
          )}

          {/* Difficulty Level */}
          {diffLevel && (
            <View style={styles.summarySection}>
              <Text style={styles.sectionTitle}>Difficulty</Text>
              <View style={styles.summaryItem}>
                <Text style={styles.itemIcon}>{diffLevel.icon}</Text>
                <Text style={styles.itemText}>{diffLevel.label}</Text>
              </View>
            </View>
          )}

          {/* Country */}
          {country && (
            <View style={styles.summarySection}>
              <Text style={styles.sectionTitle}>Location</Text>
              <View style={styles.summaryItem}>
                <Text style={styles.flag}>{country.flag}</Text>
                <Text style={styles.itemText}>{country.name}</Text>
              </View>
            </View>
          )}

          {/* School Name */}
          {schoolName && (
            <View style={styles.summarySection}>
              <Text style={styles.sectionTitle}>School</Text>
              <View style={styles.summaryItem}>
                <Ionicons name="school" size={20} color={Colors.text.secondary} />
                <Text style={styles.itemText}>{schoolName}</Text>
              </View>
            </View>
          )}

          {/* Learning Materials */}
          {materials && (
            <View style={styles.summarySection}>
              <Text style={styles.sectionTitle}>Learning Materials</Text>
              <View style={styles.summaryItem}>
                <Text style={styles.itemIcon}>{materials.icon}</Text>
                <Text style={styles.itemText}>{materials.label}</Text>
                {materials.isPremium && (
                  <View style={styles.premiumBadge}>
                    <Text style={styles.premiumText}>Premium</Text>
                  </View>
                )}
              </View>
            </View>
          )}
        </View>
      </ScrollView>

      {/* Buttons */}
      <View style={[styles.bottomBar, { paddingBottom: insets.bottom + Spacing.md }]}>
        <TouchableOpacity
          style={[styles.secondaryButton]}
          onPress={handleEditCourse}
          activeOpacity={0.8}
        >
          <Text style={styles.secondaryButtonText}>{courseCopy.success.editCourse}</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.primaryButton, { backgroundColor: subjectColor }]}
          onPress={handleStartLearning}
          activeOpacity={0.8}
        >
          <Text style={styles.primaryButtonText}>{courseCopy.success.startLearning}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.background.primary },
  scrollView: { flex: 1 },
  successContainer: { alignItems: 'center', justifyContent: 'center', paddingTop: Spacing.xxl, paddingBottom: Spacing.xl },
  successIcon: { width: 120, height: 120, borderRadius: 60, alignItems: 'center', justifyContent: 'center', shadowColor: 'rgba(26, 95, 159, 0.20)', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 1, shadowRadius: 16, elevation: 8 },
  headerContainer: { paddingHorizontal: Spacing.md, marginBottom: Spacing.xl, alignItems: 'center' },
  title: { fontFamily: 'PlayfairDisplay_700Bold', fontSize: 32, color: Colors.text.primary, lineHeight: 40, marginBottom: Spacing.sm, textAlign: 'center' },
  subtitle: { fontFamily: 'DMSans_400Regular', fontSize: 16, color: Colors.text.secondary, lineHeight: 22, textAlign: 'center' },
  summaryContainer: { paddingHorizontal: Spacing.md, marginBottom: Spacing.xl },
  summaryHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: Spacing.lg, borderRadius: 16, marginBottom: Spacing.lg },
  emoji: { fontSize: 48, marginRight: Spacing.md },
  subjectName: { fontFamily: 'DMSans_400Regular', fontSize: 24, color: '#FFFFFF', fontWeight: '700' },
  summarySection: { marginBottom: Spacing.lg },
  sectionTitle: { fontFamily: 'DMSans_400Regular', fontSize: 14, color: Colors.text.secondary, fontWeight: '600', marginBottom: Spacing.sm, marginLeft: Spacing.xs },
  tagsContainer: { flexDirection: 'row', flexWrap: 'wrap' },
  tag: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm, borderRadius: 20, marginRight: Spacing.sm, marginBottom: Spacing.sm },
  tagEmoji: { fontSize: 16, marginRight: Spacing.xs },
  tagText: { fontFamily: 'DMSans_400Regular', fontSize: 14, fontWeight: '600' },
  moreText: { fontFamily: 'DMSans_400Regular', fontSize: 14, color: Colors.text.secondary, marginLeft: Spacing.sm, marginTop: Spacing.sm },
  summaryItem: { flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.background.secondary, padding: Spacing.md, borderRadius: 12 },
  itemIcon: { fontSize: 20, marginRight: Spacing.md },
  itemText: { flex: 1, fontFamily: 'DMSans_400Regular', fontSize: 16, color: Colors.text.primary, fontWeight: '600' },
  flag: { fontSize: 20, marginRight: Spacing.md },
  premiumBadge: { backgroundColor: '#FF9600', paddingHorizontal: Spacing.sm, paddingVertical: 2, borderRadius: 12 },
  premiumText: { fontFamily: 'DMSans_400Regular', fontSize: 10, color: '#FFFFFF', fontWeight: '700', letterSpacing: 0.5 },
  bottomBar: { paddingHorizontal: Spacing.md, paddingVertical: Spacing.md, backgroundColor: Colors.background.primary, borderTopWidth: 1, borderTopColor: Colors.ui.divider, gap: Spacing.md },
  secondaryButton: { borderRadius: 1000, paddingVertical: Spacing.md, paddingHorizontal: Spacing.xl, alignItems: 'center', justifyContent: 'center', minHeight: 56, borderWidth: 2, borderColor: Colors.ui.border },
  secondaryButtonText: { fontFamily: 'DMSans_400Regular', fontSize: 18, color: Colors.text.secondary, fontWeight: '600' },
  primaryButton: { borderRadius: 1000, paddingVertical: Spacing.md, paddingHorizontal: Spacing.xl, alignItems: 'center', justifyContent: 'center', minHeight: 56, shadowColor: 'rgba(26, 95, 159, 0.20)', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 1, shadowRadius: 12, elevation: 6 },
  primaryButtonText: { fontFamily: 'DMSans_400Regular', fontSize: 18, color: '#FFFFFF', fontWeight: '700', letterSpacing: 0.5 },
});
