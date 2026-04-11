/**
 * Course Creation Entry Screen
 *
 * Transition screen explaining the 8-step flow.
 */

import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { courseCopy } from '@/constants/courseCopy';
import { Spacing, Colors } from '@/styles/theme';
import * as Haptics from 'expo-haptics';

export default function CourseCreateScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const handleGetStarted = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    router.push('/course/create/Step1CourseSubject');
  };

  const handleUpgradeToPro = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    router.push('/pricing');
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={styles.container}>
        {/* Title and Subtitle */}
        <View style={styles.header}>
          <View style={styles.headerContent}>
            <Text style={styles.title}>{courseCopy.createEntry.title}</Text>
            <Text style={styles.subtitle}>{courseCopy.createEntry.subtitle}</Text>
          </View>
          <TouchableOpacity
            style={styles.upgradeButton}
            onPress={handleUpgradeToPro}
            activeOpacity={0.9}
          >
            <View style={styles.upgradeButtonContent}>
              <Ionicons name="diamond" size={16} color={Colors.secondary} />
              <Text style={styles.upgradeButtonText}>Go Pro</Text>
            </View>
          </TouchableOpacity>
        </View>

        {/* Steps Preview */}
        <View style={styles.stepsContainer}>
          <View style={styles.stepItem}>
            <View style={styles.stepNumber}>
              <Text style={styles.stepNumberText}>1</Text>
            </View>
            <Text style={styles.stepText}>Choose your subject</Text>
          </View>
          <View style={styles.stepItem}>
            <View style={styles.stepNumber}>
              <Text style={styles.stepNumberText}>2</Text>
            </View>
            <Text style={styles.stepText}>Select focus areas</Text>
          </View>
          <View style={styles.stepItem}>
            <View style={styles.stepNumber}>
              <Text style={styles.stepNumberText}>3</Text>
            </View>
            <Text style={styles.stepText}>Set education level</Text>
          </View>
          <View style={styles.moreSteps}>
            <Text style={styles.moreStepsText}>+ 5 more steps</Text>
          </View>
        </View>

        {/* Get Started Button */}
        <View style={[styles.bottomContainer, { paddingBottom: insets.bottom + Spacing.md }]}>
          <TouchableOpacity
            style={styles.button}
            onPress={handleGetStarted}
            activeOpacity={0.8}
          >
            <Text style={styles.buttonText}>{courseCopy.createEntry.getStarted}</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.background.primary,
  },

  container: {
    flex: 1,
    paddingHorizontal: Spacing.md,
  },

  header: {
    marginTop: Spacing.xxl,
    marginBottom: Spacing.xl,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },

  headerContent: {
    flex: 1,
  },

  upgradeButton: {
    height: 44,
    borderRadius: 22,
    backgroundColor: '#FEF3E7',
    borderColor: '#FED7AA',
    borderWidth: 2,
    paddingHorizontal: Spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: 'rgba(245, 158, 11, 0.2)',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 1,
    shadowRadius: 4,
    elevation: 3,
  },

  upgradeButtonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },

  upgradeButtonText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 11,
    color: '#D97706',
    fontWeight: '700',
    letterSpacing: 0.2,
  },

  title: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 32,
    color: Colors.text.primary,
    lineHeight: 40,
    textAlign: 'center',
    marginBottom: Spacing.md,
  },

  subtitle: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 16,
    color: Colors.text.secondary,
    lineHeight: 22,
    textAlign: 'center',
  },

  stepsContainer: {
    backgroundColor: Colors.background.secondary,
    borderRadius: 16,
    padding: Spacing.lg,
    marginBottom: Spacing.xxl,
  },

  stepItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },

  stepNumber: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.md,
  },

  stepNumberText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    color: '#FFFFFF',
    fontWeight: '700',
  },

  stepText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 16,
    color: Colors.text.primary,
    flex: 1,
  },

  moreSteps: {
    marginTop: Spacing.md,
    paddingTop: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: Colors.ui.divider,
    alignItems: 'center',
  },

  moreStepsText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    color: Colors.text.secondary,
    fontStyle: 'italic',
  },

  bottomContainer: {
    marginTop: 'auto',
  },

  button: {
    backgroundColor: Colors.primary,
    borderRadius: 1000,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 56,
    shadowColor: 'rgba(26, 95, 159, 0.20)',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 1,
    shadowRadius: 12,
    elevation: 6,
  },

  buttonText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 18,
    color: '#FFFFFF',
    fontWeight: '700',
    letterSpacing: 0.5,
  },
});
