/**
 * Dashboard Screen
 *
 * Main hub for user to access all features and view their progress.
 *
 * Editorial Learning Aesthetic:
 * - Warm, personalized welcome
 * - Bottom tab navigation for easy access
 * - Elegant stats presentation
 * - Horizontal scrolling for recent activity
 */

import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View,
  Text,
  ActivityIndicator,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  FlatList,
  Dimensions,
} from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import Logo from '@/components/Logo';
import { Spacing, Colors } from '@/styles/theme';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useProtectedRoute } from '@/hooks/useProtectedRoute';
import { useAuth } from '@/context/AuthContext';
import { quizApi } from '@/lib/api/client';
import RefreshAdBank from '@/components/RefreshAdBank';
import KitoAsk from '@/components/mascot/KitoAsk';
import { MIN_AD_ON_SCREEN_MS, useHeldValue } from '@/lib/ads/screenConversations';
import { AD_ZONES } from '@/components/chatAdHtml';
import { type TpcMessage } from '@/components/ChatAdBanner';
import DailyTasksCard from '@/components/DailyTasksCard';
import QuestionOfTheDayCard from '@/components/QuestionOfTheDayCard';
import StudyLockCard from '@/components/StudyLockCard';
import ExamCard from '@/components/ExamCard';
import StreakWeek from '@/components/StreakWeek';
import LearningPath from '@/components/LearningPath';
import XpLevelHeader from '@/components/XpLevelHeader';
import StreakBadge from '@/components/StreakBadge';
import NextAchievementCard from '@/components/NextAchievementCard';
import StreakCelebration from '@/components/StreakCelebration';
import XpBadge from '@/components/XpBadge';
import AppButton from '@/components/AppButton';
import WhatsAppJoinCard from '@/components/WhatsAppJoinCard';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { logEngagementEvent } from '@/services/analytics';
import { getSubscriptionStatus, subscribeToCustomerInfo } from '@/services/revenuecat';
import { pickContinueCourse, updateWidgetData } from '@/lib/widgets/widgetData';
import { refreshAssignmentDueCountdowns } from '@/lib/widgets/assignmentDue';
import { haptic } from '@/lib/haptics';

const screenWidth = Dimensions.get('window').width;


export default function Dashboard() {
  // Protect this route - will redirect to login if not authenticated
  const { isLoading: isAuthLoading, isAuthenticated } = useProtectedRoute();

  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user, isPro, refreshSubscriptionStatus } = useAuth();
  const userName = user?.name || 'there';

  // State for real quiz results and courses
  const [recentQuizzes, setRecentQuizzes] = useState<any[]>([]);
  const [recentCourses, setRecentCourses] = useState<any[]>([]);
  const [dashAdMessages, setDashAdMessages] = useState<TpcMessage[]>([]);
  const heldDashAdMessages = useHeldValue(dashAdMessages, MIN_AD_ON_SCREEN_MS);
  const [stats, setStats] = useState({
    coursesGenerated: 0,
    quizzesGenerated: 0,
    averageScore: 0,
  });
  const [loading, setLoading] = useState(true);

  // Fetch real quiz results and courses from database
  const fetchData = async () => {
    try {
      setLoading(true);

      console.log('Dashboard: Fetching data...');

      // Fetch all data in parallel using optimized dashboard endpoints
      const [progressResponse, coursesResponse, quizResponse] = await Promise.all([
        quizApi.getProgress(),
        quizApi.listDashboardCourses(10),
        quizApi.getDashboardResults(10)
      ]);

      if (progressResponse && progressResponse.success && progressResponse.progress) {
        setStats({
          coursesGenerated: progressResponse.progress.coursesGenerated,
          quizzesGenerated: progressResponse.progress.quizzesGenerated,
          averageScore: progressResponse.progress.averageScore,
        });
      }

      if (coursesResponse && coursesResponse.success && Array.isArray(coursesResponse.courses)) {

        // Transform backend course data to match dashboard format
        const transformedCourses = coursesResponse.courses.slice(0, 10).map((course: any, index: number) => {
          // Lesson count comes from the backend now (Topic table count) — the
          // dashboard endpoint deliberately excludes `content`, so parsing it
          // here always produced 0. Legacy fallback parses content if present.
          let lessonCount = course.totalLessons ?? 0;
          if (!lessonCount && course.content) {
            try {
              const content = typeof course.content === 'string' ? JSON.parse(course.content) : course.content;
              if (content.sections && Array.isArray(content.sections)) {
                lessonCount = content.sections.reduce((sum: number, section: any) => {
                  return sum + (section.subtopics ? section.subtopics.length : 0);
                }, 0);
              }
            } catch (err) {
              console.error('Dashboard: Error parsing course content:', err);
            }
          }

          // Format date
          const createdAt = course.updatedAt || course.createdAt;
          const dateStr = createdAt ? new Date(createdAt).toLocaleDateString() : 'Recently';

          return {
            id: course.id,
            title: course.title || course.mainTopic || 'Course',
            lessons: lessonCount || 0,
            createdAt: dateStr,
            progress: course.progress || 0,
            completed: course.completed || false,
          };
        });

        setRecentCourses(transformedCourses);
        // "Continue learning" home-screen widget.
        updateWidgetData({ course: pickContinueCourse(transformedCourses) }).catch(() => {});
      }
      // Assignment due today → Lock Screen / pinned countdown (no-op without native support).
      refreshAssignmentDueCountdowns().catch(() => {});

      if (quizResponse && quizResponse.success && Array.isArray(quizResponse.quizResults)) {
        // Transform backend data to match dashboard format
        const transformedQuizzes = quizResponse.quizResults.map((result: any, index: number) => {
          return {
            id: result.id || index + 1,
            title: result.topic || result.title || 'Quiz',
            score: result.score || 0,
            questions: result.totalQuestions || result.numberOfQuestions || 0,
            createdAt: result.createdAt || 'Recently',
          };
        });

        setRecentQuizzes(transformedQuizzes);
      }
    } catch (error) {
      console.error('Dashboard: Error fetching data:', error);
      // Keep default values as fallback
    } finally {
      setLoading(false);
    }
  };

  // Initial data fetch when auth state changes
  useEffect(() => {
    if (isAuthLoading || !isAuthenticated) {
      return;
    }

    fetchData();
    // Daily tasks reminder is scheduled in _layout.tsx (once on app start),
    // not here — scheduling on every dashboard focus causes notification spam.
  }, [isAuthLoading, isAuthenticated]);

  // Analytics: log a dashboard view on mount. `first_time` distinguishes a
  // brand-new user's first visit (flag not yet stored) from returning visits.
  useEffect(() => {
    if (isAuthLoading || !isAuthenticated) {
      return;
    }

    (async () => {
      try {
        const isFirstVisit =
          (await AsyncStorage.getItem('@learnrithm/dashboard_viewed')) === null;
        logEngagementEvent('DASHBOARD_VIEWED', { first_time: isFirstVisit }).catch(console.error);
        await AsyncStorage.setItem('@learnrithm/dashboard_viewed', 'true');
      } catch (error) {
        console.error('[Dashboard] Failed to log dashboard viewed event:', error);
      }
    })();
  }, [isAuthLoading, isAuthenticated]);

  // ── Pro status (BUG-022) ────────────────────────────────────────────────
  // The "Go Pro" prompt must disappear the moment the user is actually Pro
  // and stay hidden. Two sources are checked — the prompt hides when EITHER
  // says Pro:
  //   1. AuthContext.isPro — backend-verified status across ALL payment
  //      providers (RevenueCat + Polar + Paystack), refreshed on focus.
  //   2. The RevenueCat entitlement itself — instant local truth for IAP that
  //      is correct the second a purchase completes, even before the backend
  //      webhook lands and /subscriptions/verify flips over.
  // RevenueCat customerInfo changes (purchase, renewal, restore, billing
  // issue) re-evaluate both, so the prompt can never outlive an upgrade.
  const [rcEntitlementActive, setRcEntitlementActive] = useState(false);

  // refreshSubscriptionStatus's identity changes with usageStats; keep it in
  // a ref so the focus/customerInfo handlers don't re-arm on every change.
  const refreshSubscriptionRef = useRef(refreshSubscriptionStatus);
  useEffect(() => {
    refreshSubscriptionRef.current = refreshSubscriptionStatus;
  }, [refreshSubscriptionStatus]);

  const reevaluateProStatus = useCallback(async () => {
    try {
      const { isPro: entitlementActive } = await getSubscriptionStatus();
      setRcEntitlementActive(entitlementActive);
    } catch (error) {
      console.warn('[Dashboard] Failed to re-evaluate Pro status:', error);
    }
  }, []);

  // Evaluate once when auth resolves, then re-evaluate on every RevenueCat
  // customerInfo change (purchase on this device, renewal, cross-device
  // restore, billing issue). Unsubscribes when auth drops or on unmount.
  useEffect(() => {
    if (isAuthLoading || !isAuthenticated) {
      return;
    }

    reevaluateProStatus();

    const unsubscribe = subscribeToCustomerInfo(() => {
      reevaluateProStatus();
      // Sync the backend-verified status too so usage limits and the rest of
      // the app pick up the change in the same tick.
      refreshSubscriptionRef.current().catch(() => {});
    });

    return unsubscribe;
  }, [isAuthLoading, isAuthenticated, reevaluateProStatus]);

  // Auto-refresh when screen comes into focus (e.g., after login). Returning
  // from the paywall (pricing dismisses back here) must also re-evaluate Pro
  // status — a successful purchase lands on this exact transition (BUG-022).
  useFocusEffect(
    useCallback(() => {
      if (!isAuthLoading && isAuthenticated) {
        console.log('Dashboard: Screen focused, refreshing data...');
        fetchData();
        reevaluateProStatus();
        refreshSubscriptionRef.current().catch(() => {});
      }
    }, [isAuthLoading, isAuthenticated, reevaluateProStatus])
  );

  if (isAuthLoading) {
    return (
      <View style={[styles.screen, { paddingTop: insets.top, justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </View>
    );
  }

  if (!isAuthenticated) {
    return null;
  }

  const handleNavigate = (route: string) => {
    haptic.tap();
    router.push(route as any);
  };

  const handleUpgradeToPro = () => {
    haptic.tap();
    router.push('/pricing');
  };

  // BUG-022: show the upgrade prompt only to users who are NOT already Pro.
  // `isPro` is the backend-verified status (all payment providers);
  // `rcEntitlementActive` is the live RevenueCat entitlement from this device.
  const isProUser = isPro || rcEntitlementActive;

  const tabItems = [
    { icon: 'book-outline' as any, label: 'Courses', route: '/courses', id: 'courses' },
    { icon: 'sparkles-outline' as any, label: 'AI Helper', route: '/ai-helper', id: 'ai-helper' },
    { icon: 'home-outline' as any, label: 'Dashboard', route: '/dashboard', id: 'dashboard', active: true },
    { icon: 'people-outline' as any, label: 'Quiz', route: '/quiz', id: 'quiz' },
    { icon: 'clipboard-outline' as any, label: 'Assignments', route: '/assignments', id: 'assignments' },
  ];

  const statItems = [
    { label: 'Courses', value: stats.coursesGenerated || 0, icon: 'book' as any, color: Colors.primary },
    { label: 'Quizzes', value: stats.quizzesGenerated || 0, icon: 'create' as any, color: '#198754' },
    { label: 'Avg Score', value: (stats.averageScore || 0) + '%', icon: 'trending-up' as any, color: '#FFC107' },
  ];

  // The course the learner touched last and has not finished, if any.
  const nextCourse =
    recentCourses.find((c) => (Number(c?.progress) || 0) < 100) ?? recentCourses[0] ?? null;

  const renderStatCard = (item: {
    label: string;
    value: string | number;
    icon: any;
    color: string;
  }, index: number) => (
    <View key={`stat-${index}`} style={[styles.statCard, { borderColor: item.color + '55' }]}>
      <View style={[styles.statIcon, { backgroundColor: item.color }]}>
        <Ionicons name={item.icon} size={20} color={Colors.background.secondary} />
      </View>
      <Text style={styles.statValue}>{item.value}</Text>
      <Text style={styles.statLabel}>{item.label}</Text>
    </View>
  );

  const renderRecentCourse = ({ item, index }: { item: any; index: number }) => (
    <TouchableOpacity
      key={`course-${index}`}
      style={styles.recentCard}
      activeOpacity={0.8}
      onPress={() => handleNavigate(`/course/detail/${item.id}`)}
    >
      <View style={styles.recentIcon}>
        <Ionicons name="book" size={24} color={Colors.primary} />
      </View>
      <View style={styles.recentContent}>
        <Text style={styles.recentTitle} numberOfLines={2}>
          {item.title}
        </Text>
        <Text style={styles.recentSubtitle}>{item.lessons} lessons · {item.progress}% complete</Text>
      </View>
      <Ionicons name="chevron-forward" size={20} color={Colors.text.tertiary} />
    </TouchableOpacity>
  );

  const renderRecentQuiz = ({ item, index }: { item: typeof recentQuizzes[0]; index: number }) => (
    <TouchableOpacity
      key={`quiz-${index}`}
      style={styles.recentCard}
      activeOpacity={0.8}
      onPress={() => handleNavigate(`/quiz-result/${item.id}`)}
    >
      <View style={styles.recentIcon}>
        <Ionicons name="create" size={24} color="#198754" />
      </View>
      <View style={styles.recentContent}>
        <Text style={styles.recentTitle} numberOfLines={2}>
          {item.title}
        </Text>
        <Text style={styles.recentSubtitle}>{item.questions} questions · {item.score}%</Text>
      </View>
      <Ionicons name="chevron-forward" size={20} color={Colors.text.tertiary} />
    </TouchableOpacity>
  );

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
      <Text
        style={[styles.tabLabel, tab.active && styles.tabLabelActive]}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.8}
      >
        {tab.label}
      </Text>
    </TouchableOpacity>
  );

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Welcome Header with Profile and Settings */}
        <View style={styles.header}>
          {/* One row of status: logo, profile, streak, XP, plan, settings.
              The mascot below does the greeting. */}
          <View style={styles.headerActions}>
            {/* Narrow phones drop the logo so the row fits. */}
            {screenWidth >= 380 && <Logo size={28} showWordmark={false} />}
            <TouchableOpacity
              style={styles.headerActionButton}
              onPress={() => handleNavigate('/profile')}
              activeOpacity={0.6}
            >
              <View style={styles.profilePicture}>
                <Ionicons name="person" size={20} color={Colors.primary} />
              </View>
            </TouchableOpacity>
            <StreakBadge />
            <XpBadge />
            {isProUser ? (
              // Pro user: show their status instead of nagging them to
              // upgrade (BUG-022). Same pill shape as the upgrade button so
              // the header row keeps its rhythm.
              <View style={styles.proBadge} testID="dashboard-pro-badge">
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
                testID="dashboard-go-pro-button"
              >
                <View style={styles.upgradeButtonContent}>
                  <Ionicons name="diamond" size={16} color={Colors.secondary} />
                  <Text style={styles.upgradeButtonText}>Go Pro</Text>
                </View>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              style={styles.headerActionButton}
              onPress={() => handleNavigate('/settings')}
              activeOpacity={0.6}
            >
              <Ionicons name="settings-outline" size={22} color={Colors.text.secondary} />
            </TouchableOpacity>
          </View>
        </View>

        <Text style={styles.greeting} numberOfLines={1}>
          Good to see you, {userName.split(' ')[0]}!
        </Text>

        {/* The course as a trail of lesson buttons: the blue one is next. */}
        {!loading && <LearningPath course={nextCourse} onOpen={handleNavigate} />}

        {/* This week's streak, and what today needs to keep it. */}
        <StreakWeek />

        {/* Study lock: a timed, distraction-free session. */}
        <StudyLockCard courseTitle={nextCourse?.title} courseId={nextCourse?.id} />

        {/* Exam mode: countdown, readiness and today's planned session. */}
        <ExamCard />

        {/* One question a day — also answerable from the push and the widget. */}
        <QuestionOfTheDayCard />

        {/* Daily Tasks */}
        <DailyTasksCard />

        <XpLevelHeader compact />

        {/* The achievement closest to unlocking; opens /achievements. */}
        <NextAchievementCard />

        {/* Snap notes → quiz: camera to quiz in one flow. */}
        <TouchableOpacity
          style={styles.leaderboardRow}
          onPress={() => handleNavigate('/scan-notes')}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityLabel="Snap your notes and turn them into a quiz"
        >
          <View style={[styles.leaderboardIcon, { backgroundColor: '#EEF2FF' }]}>
            <Ionicons name="scan" size={22} color={Colors.primary} />
          </View>
          <View style={styles.leaderboardText}>
            <Text style={styles.leaderboardTitle}>Snap notes → quiz</Text>
            <Text style={styles.leaderboardSubtitle}>Photograph a page and get quizzed on it</Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={Colors.text.tertiary} />
        </TouchableOpacity>

        {/* Stats Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Your Progress</Text>
          <View style={styles.statsGrid}>
            {statItems.map((item, index) => renderStatCard(item, index))}
          </View>
        </View>

        {/* Mid-scroll ad slot — the first of the dashboard's two slots,
            placed under the progress stats so it reads as a distinct
            placement, not a second banner next to the fixed one above the
            tab bar. Its 30s rotation is independent. */}
        {/* Kito check-in: what to study today. The exchange is the ads' context. */}
        <KitoAsk kind="dashboard" topic={recentCourses[0]?.title} onExchange={setDashAdMessages} />

        <RefreshAdBank zone={AD_ZONES.dashboard}
          messages={heldDashAdMessages}
          omitEmptyMessages
          context="user is on their learning dashboard"
          slots={1}
        />

        {/* Weekly ranking — a tap away, with the reason to look. */}
        <TouchableOpacity
          style={styles.leaderboardRow}
          onPress={() => handleNavigate('/leaderboard')}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityLabel="Open the XP leaderboard"
        >
          <View style={styles.leaderboardIcon}>
            <Ionicons name="trophy" size={22} color="#B77900" />
          </View>
          <View style={styles.leaderboardText}>
            <Text style={styles.leaderboardTitle}>Leaderboard</Text>
            <Text style={styles.leaderboardSubtitle}>See who you can overtake this week</Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={Colors.text.tertiary} />
        </TouchableOpacity>

        {/* WhatsApp community invite. Tapping opens WhatsApp natively with
            the channel loaded for one-tap join. */}
        <WhatsAppJoinCard />

        {/* Brand-new user (no courses AND no quizzes): one clear "Get started"
            hero instead of the two Recent sections, whose per-list empty cards
            would otherwise stack two competing CTAs. */}
        {!loading && recentCourses.length === 0 && recentQuizzes.length === 0 ? (
          <View style={styles.section}>
            <View style={styles.getStartedCard}>
              <View style={styles.getStartedIcon}>
                <Ionicons name="sparkles" size={28} color={Colors.primary} />
              </View>
              <Text style={styles.getStartedTitle}>Let&apos;s get started</Text>
              <Text style={styles.getStartedText}>
                You don&apos;t have any courses or quizzes yet. Create your first course and
                Learnrithm will build personalized lessons and quizzes for you in minutes.
              </Text>
              <AppButton
                title="Create your first course"
                onPress={() => handleNavigate('/course/create/Step1CourseSubject')}
                style={styles.getStartedButton}
              />
            </View>
          </View>
        ) : (
          <>
            {/* Recent Courses */}
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>Recent Courses</Text>
              </View>
              <FlatList
                data={recentCourses.length > 0 ? recentCourses : []}
                renderItem={renderRecentCourse}
                keyExtractor={(item) => item.id.toString()}
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.recentList}
                ItemSeparatorComponent={() => <View style={{ width: Spacing.md }} />}
                ListEmptyComponent={
                  <View style={styles.emptyState}>
                    <Ionicons name="book-outline" size={40} color={Colors.text.tertiary} />
                    <Text style={styles.emptyText}>No courses yet</Text>
                    <AppButton
                      title="Create Your First Course"
                      onPress={() => handleNavigate('/course/create')}
                      style={styles.emptyButton}
                    />
                  </View>
                }
              />
            </View>

            {/* Recent Quizzes - Now using real data */}
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>Recent Quizzes</Text>
              </View>
              <FlatList
                data={recentQuizzes.length > 0 ? recentQuizzes : []}
                renderItem={renderRecentQuiz}
                keyExtractor={(item) => item.id.toString()}
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.recentList}
                ItemSeparatorComponent={() => <View style={{ width: Spacing.md }} />}
                ListEmptyComponent={
                  <View style={styles.emptyState}>
                    <Ionicons name="create-outline" size={40} color={Colors.text.tertiary} />
                    <Text style={styles.emptyText}>No quizzes yet</Text>
                    <AppButton
                      title="Create Your First Quiz"
                      onPress={() => handleNavigate('/quiz')}
                      style={styles.emptyButton}
                    />
                  </View>
                }
              />
            </View>
          </>
        )}

        {/* Spacer for bottom tabs */}
        <View style={styles.tabSpacer} />
      </ScrollView>

      {/* Dashboard dwell slot — fixed between the feed and the tab bar (same
          pattern as lesson/quiz): always visible no matter where the user is
          scrolled, rotating every 30s. The second slot sits mid-scroll above
          (after the daily-tasks card). The old in-scroll banner only showed
          after scrolling to the very bottom — most sessions never saw it. The
          dashboard is the highest-traffic screen in the app. */}
      <RefreshAdBank zone={AD_ZONES.dashboard}
        messages={heldDashAdMessages}
        omitEmptyMessages
        context="user is on their learning dashboard"
        slots={1}
      />

      {/* Bottom Tab Navigation */}
      <View style={[styles.tabBar, { paddingBottom: insets.bottom }]}>
        <View style={styles.tabContainer}>
          {tabItems.map(renderTab)}
        </View>
      </View>

      {/* Streak-earned celebration — fires once per day on the progress fetch
          that advances the streak (the "pumped up" moment at login). */}
      <StreakCelebration userId={user?.id} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    // Solid: when left transparent, phones in dark mode showed the dark
    // system window colour behind the dashboard instead of the app backdrop.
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
    flexDirection: 'column',
    paddingTop: Spacing.md,
  },

  welcomeContainer: {
    flex: 0,
  },

  welcomeText: {
    fontFamily: 'Syne_400Regular',
    fontSize: 18,
    color: Colors.text.secondary,
    marginBottom: Spacing.xs,
  },

  userName: {
    fontFamily: 'Urbanist_600SemiBold',
    fontSize: 26,
    color: Colors.text.primary,
    lineHeight: 32,
  },

  greeting: {
    fontFamily: 'Urbanist_700Bold',
    fontSize: 22,
    color: Colors.text.primary,
    marginTop: Spacing.md,
    marginBottom: Spacing.md,
  },

  headerActions: {
    flexDirection: 'row',
    gap: screenWidth >= 380 ? Spacing.sm : 4,
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  headerActionButton: {
    width: screenWidth >= 380 ? 44 : 36,
    height: screenWidth >= 380 ? 44 : 36,
    borderRadius: 22,
    backgroundColor: Colors.background.secondary,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: 'rgba(2, 105, 224, 0.08)',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 1,
    shadowRadius: 4,
    elevation: 2,
  },

  upgradeButton: {
    width: 'auto',
    height: 44,
    borderRadius: 22,
    backgroundColor: '#FEF3E7',
    borderColor: '#FED7AA',
    borderWidth: 2,
    paddingHorizontal: screenWidth >= 380 ? Spacing.md : Spacing.sm,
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

  // Pro-status pill — same shape as the upgrade button, blue-tinted to read
  // as "active status" rather than "call to action" (#EDF6FC is the header's
  // existing tint, used by the profile button above).
  proBadge: {
    height: 44,
    borderRadius: 22,
    backgroundColor: '#EDF6FC',
    borderWidth: 2,
    borderColor: Colors.ui.border,
    paddingHorizontal: screenWidth >= 380 ? Spacing.md : Spacing.sm,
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

  profilePicture: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#EDF6FC',
    alignItems: 'center',
    justifyContent: 'center',
  },

  section: {
    marginBottom: Spacing.xl,
  },

  sectionHeader: {
    marginBottom: Spacing.md,
  },

  sectionTitle: {
    fontFamily: 'Urbanist_600SemiBold',
    fontSize: 20,
    color: Colors.text.primary,
    marginBottom: Spacing.sm,
  },

  statsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: Spacing.md,
  },

  statCard: {
    flex: 1,
    backgroundColor: Colors.background.secondary,
    borderRadius: 16,
    padding: Spacing.md,
    alignItems: 'center',
    borderWidth: 2,
    borderBottomWidth: 5,
    borderColor: Colors.ui.border,
  },

  statIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.sm,
  },

  statValue: {
    fontFamily: 'Urbanist_600SemiBold',
    fontSize: 28,
    color: Colors.text.primary,
    marginBottom: Spacing.xs,
  },

  statLabel: {
    fontFamily: 'Syne_400Regular',
    fontSize: 12,
    color: Colors.text.secondary,
    textAlign: 'center',
  },

  recentList: {
    paddingRight: Spacing.md,
  },

  recentCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.background.secondary,
    borderRadius: 12,
    padding: Spacing.md,
    width: screenWidth - Spacing.xl * 2 - Spacing.md,
    borderWidth: 2,
    borderBottomWidth: 5,
    borderColor: Colors.ui.border,
  },

  recentIcon: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: Colors.background.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.md,
  },

  recentContent: {
    flex: 1,
  },

  recentTitle: {
    fontFamily: 'Syne_400Regular',
    fontSize: 14,
    color: Colors.text.primary,
    fontWeight: '600',
    marginBottom: Spacing.xs,
  },

  recentSubtitle: {
    fontFamily: 'Syne_400Regular',
    fontSize: 12,
    color: Colors.text.secondary,
  },

  emptyState: {
    width: screenWidth - Spacing.xl * 2 - Spacing.md,
    paddingVertical: Spacing.xl,
    paddingHorizontal: Spacing.md,
    alignItems: 'center',
    backgroundColor: Colors.background.secondary,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.ui.border,
  },

  nextUpCard: {
    marginBottom: Spacing.lg,
    backgroundColor: Colors.primaryLight,
    borderRadius: 16,
    borderWidth: 2,
    borderBottomWidth: 5,
    borderColor: '#B9D6F7',
    padding: Spacing.md,
  },

  nextUpEyebrow: {
    fontFamily: 'Urbanist_700Bold',
    fontSize: 12,
    letterSpacing: 0.8,
    color: Colors.primary,
    marginBottom: 4,
  },

  nextUpTitle: {
    fontFamily: 'Urbanist_700Bold',
    fontSize: 20,
    lineHeight: 26,
    color: Colors.text.primary,
    marginBottom: Spacing.sm,
  },

  nextUpProgressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },

  nextUpBar: {
    flex: 1,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
  },

  nextUpBarFill: {
    height: 12,
    borderRadius: 6,
    backgroundColor: Colors.secondary,
  },

  nextUpPct: {
    fontFamily: 'Urbanist_700Bold',
    fontSize: 13,
    color: Colors.text.secondary,
    marginLeft: Spacing.sm,
  },

  nextUpHint: {
    fontFamily: 'Syne_400Regular',
    fontSize: 14,
    color: Colors.text.secondary,
    marginBottom: Spacing.md,
  },

  leaderboardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.lg,
    backgroundColor: Colors.background.secondary,
    borderRadius: 16,
    borderWidth: 2,
    borderBottomWidth: 5,
    borderColor: Colors.ui.border,
    padding: Spacing.md,
  },

  leaderboardIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#FFF4D1',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.sm + 2,
  },

  leaderboardText: {
    flex: 1,
  },

  leaderboardTitle: {
    fontFamily: 'Urbanist_700Bold',
    fontSize: 16,
    color: Colors.text.primary,
  },

  leaderboardSubtitle: {
    fontFamily: 'Syne_400Regular',
    fontSize: 13,
    color: Colors.text.secondary,
    marginTop: 2,
  },

  getStartedCard: {
    alignItems: 'center',
    backgroundColor: Colors.background.secondary,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.ui.border,
    paddingVertical: Spacing.xl,
    paddingHorizontal: Spacing.lg,
  },

  getStartedIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: Colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.md,
  },

  getStartedTitle: {
    fontFamily: 'Urbanist_600SemiBold',
    fontSize: 20,
    color: Colors.text.primary,
    textAlign: 'center',
    marginBottom: Spacing.sm,
  },

  getStartedText: {
    fontFamily: 'Syne_400Regular',
    fontSize: 14,
    lineHeight: 20,
    color: Colors.text.secondary,
    textAlign: 'center',
    marginBottom: Spacing.lg,
  },

  getStartedButton: {
    paddingHorizontal: Spacing.lg,
  },

  emptyText: {
    fontFamily: 'Syne_400Regular',
    fontSize: 16,
    color: Colors.text.secondary,
    marginTop: Spacing.md,
    marginBottom: Spacing.md,
  },

  emptyButton: {
    paddingHorizontal: Spacing.lg,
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

  // Equal shares of the bar so five tabs fit on narrow phones.
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },

  tabActive: {
    // Add active state styling if needed
  },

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