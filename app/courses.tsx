/**
 * Courses Landing Screen
 *
 * Main courses screen with hero section and empty state.
 * Entry point for course creation flow.
 */

import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { courseCopy } from '@/constants/courseCopy';
import { Spacing, Colors } from '@/styles/theme';
import * as Haptics from 'expo-haptics';

export default function CoursesScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const handleCreateCourse = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    router.push('/course-create');
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <ScrollView style={styles.scrollView} contentContainerStyle={{ paddingBottom: insets.bottom + 80 }}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.title}>{courseCopy.landing.title}</Text>
          <Text style={styles.subtitle}>{courseCopy.landing.subtitle}</Text>
        </View>

        {/* Hero Section */}
        <View style={styles.heroSection}>
          <View style={styles.heroIcon}>
            <Ionicons name="rocket" size={64} color={Colors.primary} />
          </View>
          <TouchableOpacity
            style={styles.createButton}
            onPress={handleCreateCourse}
            activeOpacity={0.8}
          >
            <Ionicons name="add" size={24} color="#FFFFFF" />
            <Text style={styles.createButtonText}>{courseCopy.landing.startCreating}</Text>
          </TouchableOpacity>
        </View>

        {/* Empty State */}
        <View style={styles.emptyState}>
          <Ionicons name="book-outline" size={80} color={Colors.text.tertiary} />
          <Text style={styles.emptyStateText}>{courseCopy.landing.emptyState}</Text>
        </View>
      </ScrollView>

      {/* Bottom Tab Navigation - Will be rendered by Dashboard */}
      {/* This is a placeholder for the bottom tab */}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.background.primary,
  },

  scrollView: {
    flex: 1,
  },

  header: {
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.md,
  },

  title: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 28,
    color: Colors.text.primary,
    lineHeight: 36,
    marginBottom: Spacing.sm,
  },

  subtitle: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 16,
    color: Colors.text.secondary,
    lineHeight: 22,
  },

  heroSection: {
    backgroundColor: Colors.primaryLight,
    borderRadius: 20,
    marginHorizontal: Spacing.md,
    marginVertical: Spacing.lg,
    padding: Spacing.xl,
    alignItems: 'center',
  },

  heroIcon: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.lg,
    shadowColor: 'rgba(26, 95, 159, 0.12)',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 1,
    shadowRadius: 12,
    elevation: 4,
  },

  createButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.primary,
    borderRadius: 1000,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.xl,
    shadowColor: 'rgba(26, 95, 159, 0.20)',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 1,
    shadowRadius: 12,
    elevation: 6,
  },

  createButtonText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 16,
    color: '#FFFFFF',
    fontWeight: '700',
    marginLeft: Spacing.sm,
  },

  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.xxxl,
  },

  emptyStateText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 16,
    color: Colors.text.secondary,
    marginTop: Spacing.md,
    textAlign: 'center',
  },
});
