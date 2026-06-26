/**
 * Quiz Analytics Integration Example
 *
 * This file demonstrates how to integrate the QuizAnalytics component
 * with existing quiz results screens.
 */

import React, { useState, useEffect } from 'react';
import { View, TouchableOpacity, Text, StyleSheet, Modal } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { QuizAnalytics } from '@/components/QuizAnalytics';
import { QuizResult } from '@/constants/quizData';
import { Colors, Spacing, BorderRadius } from '@/styles/theme';

interface QuizAnalyticsIntegrationProps {
  quizResults: QuizResult[];
  userId?: string;
}

/**
 * Example integration: Analytics button and modal for quiz results screen
 */
export const QuizAnalyticsButton: React.FC<QuizAnalyticsIntegrationProps> = ({
  quizResults,
  userId = 'current-user',
}) => {
  const [showAnalytics, setShowAnalytics] = useState(false);

  return (
    <>
      {/* Analytics Button */}
      <TouchableOpacity
        style={styles.analyticsButton}
        onPress={() => setShowAnalytics(true)}
        activeOpacity={0.8}
      >
        <Ionicons name="analytics" size={20} color={Colors.primary} />
        <Text style={styles.analyticsButtonText}>View Analytics</Text>
      </TouchableOpacity>

      {/* Analytics Modal */}
      <Modal
        visible={showAnalytics}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setShowAnalytics(false)}
      >
        <View style={styles.modalContainer}>
          {/* Close Button */}
          <TouchableOpacity
            style={styles.closeButton}
            onPress={() => setShowAnalytics(false)}
          >
            <Ionicons name="close" size={24} color={Colors.text.secondary} />
          </TouchableOpacity>

          {/* Analytics Component */}
          <QuizAnalytics
            quizResults={quizResults}
            userId={userId}
            onRefresh={() => {
              // Handle refresh if needed
              console.log('Analytics refreshed');
            }}
          />
        </View>
      </Modal>
    </>
  );
};

/**
 * Example integration: Tab-based analytics for profile/settings screen
 */
export const ProfileAnalyticsTab: React.FC<QuizAnalyticsIntegrationProps> = ({
  quizResults,
  userId = 'current-user',
}) => {
  return (
    <View style={styles.tabContainer}>
      <QuizAnalytics
        quizResults={quizResults}
        userId={userId}
        showInsights={true}
        timeRange={{
          start: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
          end: new Date().toISOString(),
          type: 'month',
        }}
      />
    </View>
  );
};

/**
 * Example integration: Inline analytics for dashboard
 */
export const DashboardAnalyticsWidget: React.FC<QuizAnalyticsIntegrationProps> = ({
  quizResults,
  userId = 'current-user',
}) => {
  const [showFullAnalytics, setShowFullAnalytics] = useState(false);

  // Only show if we have quiz results
  if (quizResults.length === 0) {
    return null;
  }

  if (showFullAnalytics) {
    return (
      <View style={styles.fullContainer}>
        <QuizAnalytics quizResults={quizResults} userId={userId} />
      </View>
    );
  }

  // Show summary widget
  const latestResult = quizResults[0];
  const totalQuizzes = quizResults.length;
  const avgAccuracy =
    quizResults.reduce((sum, r) => sum + r.percentage, 0) / quizResults.length;

  return (
    <View style={styles.widgetContainer}>
      <View style={styles.widgetHeader}>
        <Text style={styles.widgetTitle}>Performance Summary</Text>
        <TouchableOpacity onPress={() => setShowFullAnalytics(true)}>
          <Ionicons name="expand" size={20} color={Colors.primary} />
        </TouchableOpacity>
      </View>

      <View style={styles.widgetContent}>
        <View style={styles.widgetStat}>
          <Text style={styles.widgetStatValue}>{totalQuizzes}</Text>
          <Text style={styles.widgetStatLabel}>Quizzes</Text>
        </View>

        <View style={styles.widgetStat}>
          <Text style={styles.widgetStatValue}>{Math.round(avgAccuracy)}%</Text>
          <Text style={styles.widgetStatLabel}>Avg Accuracy</Text>
        </View>

        <View style={styles.widgetStat}>
          <Text style={styles.widgetStatValue}>
            {quizResults.reduce((sum, r) => sum + r.totalPoints, 0)}
          </Text>
          <Text style={styles.widgetStatLabel}>Points</Text>
        </View>
      </View>

      <TouchableOpacity
        style={styles.widgetButton}
        onPress={() => setShowFullAnalytics(true)}
      >
        <Text style={styles.widgetButtonText}>View Detailed Analytics</Text>
        <Ionicons name="arrow-forward" size={16} color={Colors.primary} />
      </TouchableOpacity>
    </View>
  );
};

/**
 * Example integration: Analytics with quiz results in existing results screen
 *
 * This shows how to add analytics to the existing quiz results screen
 * by adding a new tab or section.
 */
export const ResultsScreenAnalyticsSection: React.FC<QuizAnalyticsIntegrationProps> = ({
  quizResults,
  userId = 'current-user',
}) => {
  const [activeSection, setActiveSection] = useState<'results' | 'analytics'>('results');

  if (quizResults.length === 0) {
    return null;
  }

  return (
    <View style={styles.sectionContainer}>
      {/* Section Toggle */}
      <View style={styles.sectionToggle}>
        <TouchableOpacity
          style={[styles.sectionToggleButton, activeSection === 'results' && styles.sectionToggleButtonActive]}
          onPress={() => setActiveSection('results')}
        >
          <Text style={[styles.sectionToggleText, activeSection === 'results' && styles.sectionToggleTextActive]}>
            Results
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.sectionToggleButton, activeSection === 'analytics' && styles.sectionToggleButtonActive]}
          onPress={() => setActiveSection('analytics')}
        >
          <Text style={[styles.sectionToggleText, activeSection === 'analytics' && styles.sectionToggleTextActive]}>
            Analytics
          </Text>
        </TouchableOpacity>
      </View>

      {/* Content */}
      {activeSection === 'analytics' ? (
        <QuizAnalytics quizResults={quizResults} userId={userId} />
      ) : (
        // Existing results content would go here
        <View style={styles.placeholderContent}>
          <Text style={styles.placeholderText}>Quiz results content...</Text>
        </View>
      )}
    </View>
  );
};

// ============================================================================
// STYLES
// ============================================================================

const styles = StyleSheet.create({
  analyticsButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: `${Colors.primary}10`,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.md,
    gap: Spacing.sm,
  },
  analyticsButtonText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    fontWeight: '600',
    color: Colors.primary,
  },
  modalContainer: {
    flex: 1,
    backgroundColor: Colors.background.primary,
  },
  closeButton: {
    position: 'absolute',
    top: Spacing.lg,
    right: Spacing.lg,
    zIndex: 1,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.background.secondary,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: 'rgba(0, 0, 0, 0.1)',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 1,
    shadowRadius: 4,
    elevation: 2,
  },
  tabContainer: {
    flex: 1,
    backgroundColor: Colors.background.primary,
  },
  fullContainer: {
    flex: 1,
  },
  widgetContainer: {
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    margin: Spacing.md,
    shadowColor: 'rgba(26, 95, 159, 0.1)',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 1,
    shadowRadius: 4,
    elevation: 2,
  },
  widgetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  widgetTitle: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 18,
    color: Colors.text.primary,
  },
  widgetContent: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: Spacing.md,
  },
  widgetStat: {
    alignItems: 'center',
  },
  widgetStatValue: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 24,
    color: Colors.text.primary,
    marginBottom: Spacing.xs,
  },
  widgetStatLabel: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 12,
    color: Colors.text.secondary,
  },
  widgetButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.primary,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.md,
  },
  widgetButtonText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    fontWeight: '600',
    color: Colors.background.secondary,
  },
  sectionContainer: {
    flex: 1,
  },
  sectionToggle: {
    flexDirection: 'row',
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.md,
    padding: Spacing.xs,
    margin: Spacing.md,
  },
  sectionToggleButton: {
    flex: 1,
    paddingVertical: Spacing.sm,
    alignItems: 'center',
    borderRadius: BorderRadius.sm,
  },
  sectionToggleButtonActive: {
    backgroundColor: Colors.primary,
  },
  sectionToggleText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    color: Colors.text.secondary,
  },
  sectionToggleTextActive: {
    color: Colors.background.secondary,
    fontWeight: '600',
  },
  placeholderContent: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.xl,
  },
  placeholderText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 16,
    color: Colors.text.secondary,
  },
});
