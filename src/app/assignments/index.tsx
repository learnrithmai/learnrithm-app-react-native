/**
 * Assignments Page
 *
 * Child-friendly assignment management where users can:
 * - View all assigned tasks (quizzes and theoretical questions)
 * - See assignment status, due dates, and XP rewards
 * - Navigate to complete assignments
 *
 * Design matches dashboard.tsx with:
 * - Minimalist card-based layout
 * - Clear visual hierarchy
 * - Color-coded status badges
 * - Gamification integration
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  RefreshControl,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Spacing, Colors, BorderRadius, Shadows } from '@/styles/theme';
import AppButton from '@/components/AppButton';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useOnboarding } from '@/context/OnboardingContext';
import { useAuth } from '@/context/AuthContext';
import * as Haptics from 'expo-haptics';
import { assignmentApi, Assignment as ApiAssignment } from '@/lib/api/client';
import Mascot from '@/components/mascot/Mascot';

// Transform backend assignment to frontend display format
const transformAssignment = (apiAssignment: ApiAssignment): Assignment => {
  // Check if assignment has a submission or is graded (any of these = completed)
  const hasSubmission = !!apiAssignment.submission;
  const isCompleted = hasSubmission
    || apiAssignment.status === 'graded'
    || apiAssignment.status === 'passed'
    || apiAssignment.status === 'submitted'
    || (hasSubmission && (apiAssignment as any).submission?.status === 'graded')
    || apiAssignment.status === 'expired';
  const score = apiAssignment.grade?.score;

  // Calculate XP reward based on assignment complexity
  const xpReward = Math.round(
    (apiAssignment.instructions?.length || 100) / 10 +
    (apiAssignment.maxWords ? apiAssignment.maxWords / 10 : 0)
  ) || 50;

  // Determine assignment type based on submission type and content
  const isTheoretical = apiAssignment.submissionType === 'text' ||
                       apiAssignment.instructions?.toLowerCase().includes('write') ||
                       apiAssignment.instructions?.toLowerCase().includes('essay') ||
                       apiAssignment.instructions?.toLowerCase().includes('explain');

  return {
    id: apiAssignment.id,
    type: isTheoretical ? 'theoretical' as const : 'quiz' as const,
    title: apiAssignment.title,
    subject: apiAssignment.courseSubject || apiAssignment.courseName,
    dueDate: apiAssignment.dueDate,
    status: isCompleted ? 'completed' as const : 'pending' as const,
    xpReward,
    wordLimit: isTheoretical ? (apiAssignment.maxWords ? `${Math.round(apiAssignment.maxWords * 0.8)}-${apiAssignment.maxWords} words` : 'No limit') : undefined,
    questionCount: !isTheoretical ? 10 : undefined, // Default for quiz type
    instructions: apiAssignment.instructions,
    score,
    submittedAt: apiAssignment.submission?.submittedAt,
  };
};

type Assignment = {
  id: string;
  type: 'quiz' | 'theoretical';
  title: string;
  subject: string;
  dueDate: string;
  status: 'pending' | 'completed';
  xpReward: number;
  wordLimit?: string;
  questionCount?: number;
  instructions?: string;
  score?: number;
  submittedAt?: string;
};

export default function Assignments() {
  const router = useRouter();
  const { isPro } = useAuth();
  const insets = useSafeAreaInsets();
  const { state } = useOnboarding();
  const userName = state.name || 'there';

  const [filter, setFilter] = React.useState<'all' | 'pending' | 'completed'>('all');
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = React.useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadAssignments();
  }, []);

  const loadAssignments = async ({ silent = false } = {}) => {
    try {
      // Silent mode (pull-to-refresh) keeps the current list on screen
      // instead of flashing the full-screen loader.
      if (!silent) setIsLoading(true);
      setError(null);
      const response = await assignmentApi.getAssignments();

      console.log('Assignments response:', JSON.stringify(response, null, 2));

      if (response.success && response.assignments) {
        const transformedAssignments = response.assignments.map(transformAssignment);
        // Filter-aware ordering happens in getFilteredAssignments (urgent-
        // first for pending, most-recent-first for completed).
        setAssignments(transformedAssignments);
      } else {
        console.error('Invalid response format:', response);
        setError(`Failed to load assignments: Invalid response format (success: ${response?.success})`);
      }
    } catch (err) {
      console.error('Error loading assignments:', err);
      console.error('Error details:', JSON.stringify(err, null, 2));
      if (err instanceof Error) {
        console.error('Error message:', err.message);
        console.error('Error stack:', err.stack);
      }
      setError(`Failed to load assignments: ${err instanceof Error ? err.message : 'Unknown error'}`);
    } finally {
      setIsLoading(false);
    }
  };

  const allAssignments = assignments;

  const handleNavigate = (route: string) => {
    router.push(route as any);
  };

  const handleUpgradeToPro = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    router.push('/pricing');
  };

  const handleAssignmentPress = (assignment: Assignment) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.push(`/assignments/${assignment.id}`);
  };

  const handleFilterPress = (newFilter: typeof filter) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setFilter(newFilter);
  };

  const getFilteredAssignments = () => {
    const pending = allAssignments.filter((a) => a.status === 'pending');
    const completed = allAssignments.filter((a) => a.status === 'completed');
    // Pending: actionable urgency first — recent overdue and upcoming
    // assignments by due date, then long-stale overdue (>14 days past due)
    // at the END. A six-month-old missed assignment shouldn't dominate the
    // top of the list. Invalid/missing dates also sort last (never randomly).
    const DAY_MS = 86_400_000;
    const STALE_OVERDUE_DAYS = 14;
    const byUrgency = (a: Assignment, b: Assignment) => {
      const now = Date.now();
      const rank = (x: Assignment) => {
        const t = new Date(x.dueDate).getTime();
        if (Number.isNaN(t)) return 2; // invalid date — never first
        if (t < now - STALE_OVERDUE_DAYS * DAY_MS) return 1; // stale missed
        return 0; // actionable: recent overdue or upcoming
      };
      const ra = rank(a);
      const rb = rank(b);
      if (ra !== rb) return ra - rb;
      const ta = new Date(a.dueDate).getTime();
      const tb = new Date(b.dueDate).getTime();
      if (Number.isNaN(ta) && Number.isNaN(tb)) return 0;
      if (Number.isNaN(ta)) return 1;
      if (Number.isNaN(tb)) return -1;
      if (ta !== tb) return ta - tb;
      // Same due date (common for adaptive assignments): stable tie-breaker
      // so the order doesn't shuffle between reloads.
      return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
    };
    // Completed: most recently submitted first, so the list reflects the
    // latest activity instead of creation order.
    const bySubmitted = (a: Assignment, b: Assignment) =>
      new Date(b.submittedAt ?? 0).getTime() - new Date(a.submittedAt ?? 0).getTime();

    if (filter === 'pending') return [...pending].sort(byUrgency);
    if (filter === 'completed') return [...completed].sort(bySubmitted);
    return [...pending].sort(byUrgency).concat([...completed].sort(bySubmitted));
  };

  const tabItems = [
    { icon: 'book-outline' as any, label: 'Courses', route: '/courses', id: 'courses' },
    { icon: 'sparkles-outline' as any, label: 'AI Helper', route: '/ai-helper', id: 'ai-helper' },
    { icon: 'home-outline' as any, label: 'Dashboard', route: '/dashboard', id: 'dashboard' },
    { icon: 'people-outline' as any, label: 'Quiz', route: '/quiz', id: 'quiz' },
    {
      icon: 'clipboard-outline' as any,
      label: 'Assignments',
      route: '/assignments',
      id: 'assignments',
      active: true,
    },
  ];

  const renderAssignmentCard = (assignment: Assignment, index: number) => {
    const isQuiz = assignment.type === 'quiz';
    const isCompleted = assignment.status === 'completed';

    return (
      <TouchableOpacity
        key={`assignment-${index}`}
        style={styles.assignmentCard}
        activeOpacity={0.8}
        onPress={() => handleAssignmentPress(assignment)}
      >
        {/* Type Icon */}
        <View style={[
          styles.assignmentIcon,
          { backgroundColor: isQuiz ? Colors.primary + '15' : Colors.warning + '15' }
        ]}>
          <Ionicons
            name={isQuiz ? 'list' : 'document-text'}
            size={24}
            color={isQuiz ? Colors.primary : Colors.warning}
          />
        </View>

        {/* Content */}
        <View style={styles.assignmentContent}>
          <Text style={styles.assignmentTitle} numberOfLines={2}>
            {assignment.title}
          </Text>
          <Text style={styles.assignmentSubject}>{assignment.subject}</Text>
          <View style={styles.assignmentMeta}>
            <Text style={styles.assignmentMetaText}>
              {isQuiz ? `${assignment.questionCount} questions` : assignment.wordLimit}
            </Text>
            <Text style={styles.assignmentMetaText}>•</Text>
            <Text style={styles.assignmentMetaText}>
              Due {new Date(assignment.dueDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
            </Text>
          </View>
        </View>

        {/* Status and XP */}
        <View style={styles.assignmentRight}>
          {/* Status Badge */}
          <View style={[
            styles.statusBadge,
            { backgroundColor: isCompleted ? Colors.secondary + '15' : Colors.warning + '15' }
          ]}>
            <Text style={[
              styles.statusText,
              { color: isCompleted ? Colors.secondary : Colors.warning }
            ]}>
              {isCompleted ? 'Done' : 'Pending'}
            </Text>
          </View>

          {/* XP Reward */}
          <Text style={styles.xpReward}>+{assignment.xpReward} XP</Text>

          {/* Score if completed */}
          {isCompleted && 'score' in assignment && (
            <Text style={styles.scoreText}>{assignment.score}%</Text>
          )}
        </View>
      </TouchableOpacity>
    );
  };

  const renderTab = (tab: {
    icon: any;
    label: string;
    route: string;
    id: string;
    active?: boolean;
  }) => (
    <TouchableOpacity
      key={tab.id}
      style={[styles.tab, tab.active && styles.tabActive]}
      onPress={() => handleNavigate(tab.route)}
      activeOpacity={0.8}
    >
      <Ionicons name={tab.icon} size={24} color={tab.active ? Colors.primary : Colors.text.secondary} />
      <Text style={[styles.tabLabel, tab.active && styles.tabLabelActive]}>{tab.label}</Text>
    </TouchableOpacity>
  );

  const filteredAssignments = getFilteredAssignments();

  const onRefresh = React.useCallback(async () => {
    setRefreshing(true);
    try {
      await loadAssignments({ silent: true });
    } finally {
      setRefreshing(false);
    }
  }, []);

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={Colors.primary}
            colors={[Colors.primary]}
          />
        }
      >
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.welcomeContainer}>
            <Text style={styles.welcomeText}>Your Assignments</Text>
            <Text style={styles.userName}>Keep learning, {userName}!</Text>
          </View>
          {isPro ? (
            // Pro user: show their status, never nag them to upgrade (BUG-022
            // parity with the dashboard header).
            <View style={styles.proBadge} testID="assignments-pro-badge">
              <View style={styles.upgradeButtonContent}>
                <Ionicons name="diamond" size={14} color={Colors.primary} />
                <Text style={styles.proBadgeText}>Pro</Text>
              </View>
            </View>
          ) : (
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
          )}
        </View>

        {/* Filter Buttons */}
        <View style={styles.filterContainer}>
          {(['all', 'pending', 'completed'] as const).map((filterType) => {
            const count = filterType === 'all'
              ? assignments.length
              : assignments.filter((a) => a.status === filterType).length;
            return (
              <TouchableOpacity
                key={filterType}
                style={[
                  styles.filterButton,
                  filter === filterType && styles.filterButtonActive,
                ]}
                onPress={() => handleFilterPress(filterType)}
                activeOpacity={0.8}
              >
                <Text style={[
                  styles.filterButtonText,
                  filter === filterType && styles.filterButtonTextActive,
                ]}>
                  {filterType === 'all' ? 'All' : filterType.charAt(0).toUpperCase() + filterType.slice(1)} · {count}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Loading State */}
        {isLoading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={Colors.primary} />
            <Text style={styles.loadingText}>Loading assignments...</Text>
          </View>
        ) : error ? (
          <View style={styles.errorContainer}>
            <Ionicons name="alert-circle" size={64} color={Colors.warning} />
            <Text style={styles.errorText}>{error}</Text>
            <AppButton
              title="Try Again"
              onPress={() => loadAssignments()}
              style={styles.retryButton}
            />
          </View>
        ) : (
          /* Assignments List */
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>
              {filter === 'all' ? 'All Assignments' : `${filter.charAt(0).toUpperCase() + filter.slice(1)} Assignments`}
              {` (${filteredAssignments.length})`}
            </Text>

            {filteredAssignments.length === 0 ? (
              <View style={styles.emptyState}>
                <Mascot mood={filter === 'pending' ? 'cheer' : 'think'} size={120} />
                <Text style={styles.emptyStateText}>No {filter} assignments</Text>
                <Text style={styles.emptyStateSubtext}>
                  {filter === 'pending' ? 'Great job! You\'re all caught up.' : 'Complete some assignments to see them here.'}
                </Text>
              </View>
            ) : (
              <View style={styles.assignmentsList}>
                {filteredAssignments.map((assignment, index) => renderAssignmentCard(assignment, index))}
              </View>
            )}
          </View>
        )}

        {/* Spacer for bottom tabs */}
        <View style={styles.tabSpacer} />
      </ScrollView>

      {/* Bottom Tab Navigation */}
      <View style={[styles.tabBar, { paddingBottom: insets.bottom }]}>
        <View style={styles.tabContainer}>
          {tabItems.map(renderTab)}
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
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: Spacing.md,
    paddingBottom: Spacing.xl,
  },
  header: {
    paddingVertical: Spacing.lg,
    marginBottom: Spacing.md,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  welcomeContainer: {
    flex: 1,
  },
  welcomeText: {
    fontFamily: 'Urbanist_600SemiBold',
    fontSize: 28,
    color: Colors.text.primary,
    marginBottom: Spacing.xs,
  },
  userName: {
    fontFamily: 'Syne_400Regular',
    fontSize: 16,
    color: Colors.text.secondary,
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
    fontFamily: 'Syne_400Regular',
    fontSize: 11,
    color: '#D97706',
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  proBadge: {
    height: 44,
    borderRadius: 22,
    backgroundColor: '#EDF6FC',
    borderWidth: 2,
    borderColor: Colors.ui.border,
    paddingHorizontal: Spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  proBadgeText: {
    fontFamily: 'Syne_400Regular',
    fontSize: 11,
    color: Colors.primary,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  loadingContainer: {
    alignItems: 'center',
    paddingVertical: Spacing.xxl,
  },
  loadingText: {
    fontFamily: 'Syne_400Regular',
    fontSize: 16,
    color: Colors.text.secondary,
    marginTop: Spacing.md,
  },
  errorContainer: {
    alignItems: 'center',
    paddingVertical: Spacing.xxl,
  },
  errorText: {
    fontFamily: 'Syne_400Regular',
    fontSize: 16,
    color: Colors.text.primary,
    marginTop: Spacing.md,
    marginBottom: Spacing.lg,
    textAlign: 'center',
  },
  retryButton: {
    paddingHorizontal: Spacing.xl,
  },
  filterContainer: {
    flexDirection: 'row',
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.md,
    padding: Spacing.xs,
    marginBottom: Spacing.xl,
  },
  filterButton: {
    flex: 1,
    paddingVertical: Spacing.sm,
    alignItems: 'center',
    borderRadius: BorderRadius.md,
  },
  filterButtonActive: {
    backgroundColor: Colors.primary,
  },
  filterButtonText: {
    fontFamily: 'Syne_400Regular',
    fontSize: 14,
    color: Colors.text.secondary,
    fontWeight: '600',
  },
  filterButtonTextActive: {
    color: '#FFFFFF',
  },
  section: {
    marginBottom: Spacing.xl,
  },
  sectionTitle: {
    fontFamily: 'Urbanist_600SemiBold',
    fontSize: 20,
    color: Colors.text.primary,
    marginBottom: Spacing.md,
  },
  assignmentsList: {
    gap: Spacing.md,
  },
  assignmentCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    borderWidth: 2,
    borderBottomWidth: 5,
    borderColor: Colors.ui.border,
  },
  assignmentIcon: {
    width: 56,
    height: 56,
    borderRadius: BorderRadius.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.md,
  },
  assignmentContent: {
    flex: 1,
  },
  assignmentTitle: {
    fontFamily: 'Syne_400Regular',
    fontSize: 16,
    color: Colors.text.primary,
    fontWeight: '600',
    marginBottom: Spacing.xs,
  },
  assignmentSubject: {
    fontFamily: 'Syne_400Regular',
    fontSize: 14,
    color: Colors.text.secondary,
    marginBottom: Spacing.xs,
  },
  assignmentMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  assignmentMetaText: {
    fontFamily: 'Syne_400Regular',
    fontSize: 12,
    color: Colors.text.tertiary,
  },
  assignmentRight: {
    alignItems: 'flex-end',
    gap: Spacing.xs,
  },
  statusBadge: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    borderRadius: BorderRadius.md,
  },
  statusText: {
    fontFamily: 'Syne_400Regular',
    fontSize: 12,
    fontWeight: '600',
  },
  xpReward: {
    fontFamily: 'Syne_400Regular',
    fontSize: 14,
    color: Colors.secondary,
    fontWeight: '700',
  },
  scoreText: {
    fontFamily: 'Urbanist_600SemiBold',
    fontSize: 16,
    color: Colors.primary,
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: Spacing.xxl,
  },
  emptyStateText: {
    fontFamily: 'Urbanist_600SemiBold',
    fontSize: 20,
    color: Colors.text.primary,
    marginTop: Spacing.lg,
    marginBottom: Spacing.xs,
  },
  emptyStateSubtext: {
    fontFamily: 'Syne_400Regular',
    fontSize: 14,
    color: Colors.text.secondary,
    textAlign: 'center',
    maxWidth: 250,
  },
  tabSpacer: {
    height: 100,
  },
  tabBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: Colors.background.secondary,
    borderTopWidth: 1,
    borderTopColor: Colors.ui.border,
    shadowColor: 'rgba(0, 0, 0, 0.1)',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 1,
    shadowRadius: 8,
    elevation: 8,
  },
  tabContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    paddingVertical: Spacing.md,
  },
  tab: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.md,
  },
  tabActive: {},
  tabLabel: {
    fontFamily: 'Syne_400Regular',
    fontSize: 11,
    color: Colors.text.secondary,
    marginTop: Spacing.xs,
  },
  tabLabelActive: {
    color: Colors.primary,
    fontWeight: '600',
  },
});