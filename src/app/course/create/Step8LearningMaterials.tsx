/**
 * Step 8: Learning Materials
 *
 * User selects between text-based (free) or video+text (premium).
 */

import React, { useMemo, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView, Modal } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { courseCopy } from '@/constants/courseCopy';
import { learningMaterialsOptions, getSubjectColor } from '@/constants/courseCreationOptions';
import { Spacing, Colors, BorderRadius, Shadows } from '@/styles/theme';
import { useCourseCreation } from '@/context/CourseCreationContext';
import { useAuth } from '@/context/AuthContext';
import * as Haptics from 'expo-haptics';

export default function Step8LearningMaterials() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { state, update, reset } = useCourseCreation();
  const { isPro } = useAuth();

  const [showPremiumModal, setShowPremiumModal] = useState(false);
  const [pendingSelection, setPendingSelection] = useState<string | null>(null);

  const { courseSubject, learningMaterials, currentStep, totalSteps } = state;

  const subjectColor = getSubjectColor(courseSubject);

  const canProceed = useMemo(() => {
    return learningMaterials !== null;
  }, [learningMaterials]);

  const handleSelectMaterials = (materialsId: string) => {
    const selectedOption = learningMaterialsOptions.find(option => option.id === materialsId);

    if (selectedOption?.isPremium && !isPro) {
      setPendingSelection(materialsId);
      setShowPremiumModal(true);
      return;
    }

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    update('learningMaterials', materialsId);
  };

  const handleMaybeLater = () => {
    // Allow premium selection and continue
    if (pendingSelection) {
      update('learningMaterials', pendingSelection);
      setPendingSelection(null);
    }
    setShowPremiumModal(false);
  };

  const handleCreateCourse = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    if (!canProceed) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      return;
    }
    router.push('/course/create/TopicsSelection');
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
          <Text style={styles.title}>{courseCopy.step8.title}</Text>
          <Text style={styles.subtitle}>{courseCopy.step8.subtitle}</Text>
        </View>

        <View style={styles.cardsContainer}>
          {learningMaterialsOptions.map((option) => {
            const isSelected = learningMaterials === option.id;

            return (
              <TouchableOpacity
                key={option.id}
                style={[
                  styles.card,
                  isSelected && styles.cardSelected,
                  { borderColor: isSelected ? subjectColor : Colors.ui.border },
                ]}
                onPress={() => handleSelectMaterials(option.id)}
                activeOpacity={0.8}
              >
                <View style={styles.cardContent}>
                  <View style={styles.iconContainer}>
                    <Text style={styles.icon}>{option.icon}</Text>
                  </View>
                  <View style={styles.textContainer}>
                    <View style={styles.labelRow}>
                      <Text style={styles.label}>{option.label}</Text>
                      {option.isPremium && (
                        <View style={styles.premiumBadge}>
                          <Text style={styles.premiumText}>{courseCopy.step8.premiumBadge}</Text>
                        </View>
                      )}
                    </View>
                    <Text style={styles.description}>{option.description}</Text>
                  </View>
                  {isSelected && (
                    <View style={[styles.checkmark, { backgroundColor: subjectColor }]}>
                      <Ionicons name="checkmark" size={20} color="#FFFFFF" />
                    </View>
                  )}
                </View>
              </TouchableOpacity>
            );
          })}
        </View>
      </ScrollView>

      <View style={[styles.bottomBar, { paddingBottom: insets.bottom + Spacing.md }]}>
        <TouchableOpacity
          style={[styles.button, !canProceed && styles.buttonDisabled, { backgroundColor: subjectColor }]}
          onPress={handleCreateCourse}
          activeOpacity={0.8}
          disabled={!canProceed}
        >
          <Text style={styles.buttonText}>{courseCopy.step8.continue}</Text>
        </TouchableOpacity>
      </View>

      <Modal
        visible={showPremiumModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowPremiumModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalIconContainer}>
              <Ionicons name="diamond" size={48} color="#FF9600" />
            </View>
            <Text style={styles.modalTitle}>Premium Feature</Text>
            <Text style={styles.modalMessage}>
              Video + Text mode is available for Pro users. Upgrade to get enhanced learning with video recommendations.
            </Text>
            <TouchableOpacity
              style={styles.upgradeButton}
              onPress={() => {
                router.push('/pricing');
                setShowPremiumModal(false);
              }}
            >
              <Text style={styles.upgradeButtonText}>Upgrade to Pro</Text>
              <Ionicons name="arrow-forward" size={20} color={Colors.text.inverse} />
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.cancelButton}
              onPress={handleMaybeLater}
            >
              <Text style={styles.cancelButtonText}>Maybe Later</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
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
  headerContainer: { paddingHorizontal: Spacing.md, marginBottom: Spacing.xl },
  title: { fontFamily: 'PlayfairDisplay_700Bold', fontSize: 28, color: Colors.text.primary, lineHeight: 36, marginBottom: Spacing.sm },
  subtitle: { fontFamily: 'DMSans_400Regular', fontSize: 16, color: Colors.text.secondary, lineHeight: 22 },
  cardsContainer: { paddingHorizontal: Spacing.md },
  card: { backgroundColor: Colors.background.secondary, borderWidth: 2, borderRadius: 16, padding: Spacing.lg, marginBottom: Spacing.md, overflow: 'hidden' },
  cardSelected: { backgroundColor: '#FFFFFF' },
  cardContent: { flexDirection: 'row', alignItems: 'center' },
  iconContainer: { width: 64, height: 64, borderRadius: 32, backgroundColor: Colors.background.primary, alignItems: 'center', justifyContent: 'center', marginRight: Spacing.lg },
  icon: { fontSize: 32 },
  textContainer: { flex: 1 },
  labelRow: { flexDirection: 'row', alignItems: 'center', marginBottom: Spacing.xs },
  label: { fontFamily: 'DMSans_400Regular', fontSize: 18, color: Colors.text.primary, fontWeight: '700', marginRight: Spacing.sm },
  premiumBadge: { backgroundColor: '#FF9600', paddingHorizontal: Spacing.sm, paddingVertical: 2, borderRadius: 12 },
  premiumText: { fontFamily: 'DMSans_400Regular', fontSize: 10, color: '#FFFFFF', fontWeight: '700', letterSpacing: 0.5 },
  description: { fontFamily: 'DMSans_400Regular', fontSize: 14, color: Colors.text.secondary },
  checkmark: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  bottomBar: { paddingHorizontal: Spacing.md, paddingVertical: Spacing.md, backgroundColor: Colors.background.primary, borderTopWidth: 1, borderTopColor: Colors.ui.divider },
  button: { borderRadius: 1000, paddingVertical: Spacing.md, paddingHorizontal: Spacing.xl, alignItems: 'center', justifyContent: 'center', minHeight: 56, shadowColor: 'rgba(26, 95, 159, 0.20)', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 1, shadowRadius: 12, elevation: 6 },
  buttonText: { fontFamily: 'DMSans_400Regular', fontSize: 18, color: '#FFFFFF', fontWeight: '700', letterSpacing: 0.5 },
  buttonDisabled: { opacity: 0.5 },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.lg,
  },
  modalContent: {
    backgroundColor: Colors.background.primary,
    borderRadius: BorderRadius.lg,
    padding: Spacing.xl,
    width: '100%',
    maxWidth: 400,
    alignItems: 'center',
    ...Shadows.medium,
  },
  modalIconContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#FF9600' + '20',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  modalTitle: {
    fontFamily: 'DMSans_700Bold',
    fontSize: 20,
    color: Colors.text.primary,
    marginBottom: Spacing.sm,
    textAlign: 'center',
  },
  modalMessage: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    color: Colors.text.secondary,
    textAlign: 'center',
    marginBottom: Spacing.lg,
    lineHeight: 20,
  },
  upgradeButton: {
    backgroundColor: '#FF9600',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.xl,
    borderRadius: BorderRadius.md,
    marginBottom: Spacing.sm,
    width: '100%',
    gap: Spacing.sm,
  },
  upgradeButtonText: {
    fontFamily: 'DMSans_700Bold',
    fontSize: 16,
    color: Colors.text.inverse,
  },
  cancelButton: {
    paddingVertical: Spacing.sm,
  },
  cancelButtonText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    color: Colors.text.secondary,
  },
});
