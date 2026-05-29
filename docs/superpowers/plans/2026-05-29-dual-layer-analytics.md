# Dual-Layer Analytics Implementation Plan (EAS Insights + Firebase Analytics)

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Integrate production-grade dual-layer analytics system combining EAS Insights (deployment/reach metrics) and Firebase Analytics (behavioral/event tracking) into the Learnrithm AI Expo app.

**Architecture:**
- **Layer 1 (EAS Insights)**: Zero-maintenance macro-level metrics — app launches, platform distribution, version adoption, update reach. Automatic after installation.
- **Layer 2 (Firebase Analytics)**: Granular behavioral tracking via centralized analytics service layer. Manual event logging for all user actions.
- **Screen Tracking**: Expo Router hook using `usePathname()` to automatically log screen views on navigation changes.
- **User Identification**: Automatic user ID and plan property setting on login/logout via AuthContext integration.

**Tech Stack:**
- expo-insights (EAS Insights)
- @react-native-firebase/app + @react-native-firebase/analytics (Firebase Analytics)
- Expo Router (file-based navigation)
- Custom analytics service abstraction layer

---

## Chunk 1: Installation & Configuration

### Task 1: Verify and Document Firebase Configuration Files

**Files:**
- Verify: `google-services.json` (Android)
- Verify: `GoogleService-Info.plist` (iOS)

- [ ] **Step 1: Verify Firebase configuration files exist**

```bash
# Confirm Firebase config files are present at project root
ls -la google-services.json GoogleService-Info.plist
```

Expected: Both files exist in `/Users/tech/Desktop/app-learnrithm/learnrithm-app-expo-frontend/`

- [ ] **Step 2: Document critical Android package name mismatch**

```bash
# Extract Android package name from google-services.json
grep -A 2 "package_name" google-services.json
```

Current finding: `com.learnrithmai.learnrithmaiteacher` (google-services.json) vs `com.learnrithm.learnrithmai` (app.json)

**CRITICAL FIX REQUIRED** — Update google-services.json package name to match app.json

- [ ] **Step 3: Create firebase.json configuration file**

Create: `firebase.json` at project root

```json
{
  "react-native": {
    "analytics_auto_collection_enabled": true,
    "google_analytics_automatic_screen_reporting_enabled": false
  }
}
```

Why: `google_analytics_automatic_screen_reporting_enabled: false` prevents duplicate screen_view events since we're implementing manual screen tracking.

- [ ] **Step 4: Commit configuration files**

```bash
git add firebase.json
git commit -m "feat: add Firebase SDK configuration

- Create firebase.json with analytics auto-collection enabled
- Disable automatic screen reporting (manual tracking via Expo Router hook)
"
```

---

### Task 2: Install EAS Insights

**Files:**
- Modify: `package.json`

- [ ] **Step 1: Install expo-insights package**

```bash
cd /Users/tech/Desktop/app-learnrithm/learnrithm-app-expo-frontend
npx expo install expo-insights
```

Expected: Package added to dependencies in package.json

- [ ] **Step 2: Verify EAS project link status**

```bash
eas project:info
```

Expected output: Shows project ID `80231561-6d77-4148-9437-dcdf43e12515`

Note: EAS Insights requires no code changes. Automatic cold start events begin after new build.

- [ ] **Step 3: Commit installation**

```bash
git add package.json package-lock.json
git commit -m "feat: install expo-insights for EAS Insights

EAS Insights provides:
- App launch metrics
- Platform distribution data
- Version adoption tracking
- Update reach analytics

Zero code changes required - automatic instrumentation."
```

---

### Task 3: Install Firebase Analytics Modules

**Files:**
- Modify: `package.json`

- [ ] **Step 1: Install Firebase app and analytics modules**

```bash
yarn add @react-native-firebase/app @react-native-firebase/analytics
```

Expected: Both packages added to dependencies

- [ ] **Step 2: Verify matching versions**

```bash
grep "@react-native-firebase" package.json
```

Expected: Both modules on same major version (e.g., ^18.0.0)

Version mismatch check: Ensure `@react-native-firebase/app` and `@react-native-firebase/analytics` have identical version prefixes.

- [ ] **Step 3: Run iOS pod install**

```bash
cd ios && pod install && cd ..
```

Expected: Firebase Analytics pods installed successfully

- [ ] **Step 4: Update app.json with Firebase plugins**

Edit: `app.json`

Add to plugins array:

```json
{
  "plugins": [
    [
      "onesignal-expo-plugin",
      {
        "mode": "production",
        "appGroupName": "group.com.learnrithm.learnrithmai.onesignal"
      }
    ],
    "expo-router",
    "expo-image-picker",
    "expo-video",
    "expo-apple-authentication",
    "@react-native-firebase/app",
    "@react-native-firebase/analytics"
  ],
  "android": {
    "permissions": [
      "android.permission.RECORD_AUDIO"
    ],
    "package": "com.learnrithm.learnrithmai",
    "googleServicesFile": "./google-services.json"
  },
  "ios": {
    "bundleIdentifier": "com.learnrithm.learnrithmai",
    "googleServicesFile": "./GoogleService-Info.plist"
  }
}
```

- [ ] **Step 5: Commit Firebase installation**

```bash
git add package.json package-lock.json app.json
git commit -m "feat: install Firebase Analytics modules

- Install @react-native-firebase/app (base module)
- Install @react-native-firebase/analytics (event tracking)
- Add Firebase plugins to app.json
- Configure google-services paths for Android and iOS"
```

---

### Task 4: Regenerate Native Directories

**Files:**
- Regenerate: `android/` and `ios/` directories

- [ ] **Step 1: Clean prebuild and regenerate native folders**

```bash
npx expo prebuild --clean
```

Expected: Native directories regenerated with Firebase configurations

- [ ] **Step 2: Verify Firebase config in Android project**

```bash
grep -r "google-services" android/app/
```

Expected: References to google-services.json in Android build files

- [ ] **Step 3: Verify Firebase config in iOS project**

```bash
grep -r "GoogleService-Info" ios/
```

Expected: GoogleService-Info.plist referenced in iOS project

- [ ] **Step 4: Commit native changes**

```bash
git add android/ ios/
git commit -m "feat: regenerate native directories with Firebase

- Run expo prebuild --clean
- Firebase configs integrated into Android and iOS projects
- Ready for development build"
```

---

## Chunk 2: Analytics Service Layer

### Task 5: Create Analytics Event Constants

**Files:**
- Create: `src/constants/analyticsEvents.ts`

- [ ] **Step 1: Create analytics events constants file**

Create: `src/constants/analyticsEvents.ts`

```typescript
/**
 * Analytics Event Names & Parameters
 *
 * Centralized event name constants prevent typos and ensure consistency.
 * All event names use snake_case per Firebase Analytics conventions.
 * All parameter values must be primitive types (string, number, boolean).
 */

// ─── ONBOARDING EVENTS ────────────────────────────────────────────────────────
export const ANALYTICS_EVENTS = {
  // Onboarding
  ONBOARDING_STARTED: 'onboarding_started',
  ONBOARDING_STEP_COMPLETED: 'onboarding_step_completed',
  ONBOARDING_GRADE_SELECTED: 'onboarding_grade_selected',
  ONBOARDING_SUBJECT_ENTERED: 'onboarding_subject_entered',
  ONBOARDING_GOAL_SELECTED: 'onboarding_goal_selected',
  ONBOARDING_COMPLETED: 'onboarding_completed',

  // Signup
  SIGNUP_STARTED: 'signup_started',
  SIGNUP_COMPLETED: 'signup_completed',

  // Course Generation
  COURSE_GENERATION_INITIATED: 'course_generation_initiated',
  COURSE_GENERATION_COMPLETED: 'course_generation_completed',
  COURSE_GENERATION_FAILED: 'course_generation_failed',
  COURSE_LIMIT_REACHED: 'course_limit_reached',
  COURSE_OPENED: 'course_opened',
  LESSON_COMPLETED: 'lesson_completed',

  // Quiz
  QUIZ_GENERATION_INITIATED: 'quiz_generation_initiated',
  QUIZ_GENERATION_COMPLETED: 'quiz_generation_completed',
  QUIZ_GENERATION_FAILED: 'quiz_generation_failed',
  QUIZ_STARTED: 'quiz_started',
  QUIZ_QUESTION_ANSWERED: 'quiz_question_answered',
  QUIZ_COMPLETED: 'quiz_completed',
  QUIZ_LIMIT_REACHED: 'quiz_limit_reached',

  // Content
  CONTENT_MODE_SWITCHED: 'content_mode_switched',
  VIDEO_PAYWALL_VIEWED: 'video_paywall_viewed',
  VIDEO_UPGRADE_CTA_TAPPED: 'video_upgrade_cta_tapped',

  // Subscription
  PAYWALL_VIEWED: 'paywall_viewed',
  SUBSCRIPTION_PURCHASE_INITIATED: 'subscription_purchase_initiated',
  SUBSCRIPTION_PURCHASE_COMPLETED: 'subscription_purchase_completed',
  SUBSCRIPTION_PURCHASE_FAILED: 'subscription_purchase_failed',
  SUBSCRIPTION_RESTORED: 'subscription_restored',

  // Engagement
  STREAK_MILESTONE_REACHED: 'streak_milestone_reached',
  DAILY_GOAL_MET: 'daily_goal_met',
  NOTIFICATION_PERMISSION_GRANTED: 'notification_permission_granted',
  NOTIFICATION_PERMISSION_DENIED: 'notification_permission_denied',
  ACCOUNT_DELETED: 'account_deleted',
} as const;

// Event parameter name constants
export const ANALYTICS_PARAMS = {
  // User properties
  USER_PLAN: 'plan',
  PLATFORM: 'platform',

  // Onboarding
  STEP_NUMBER: 'step_number',
  STEP_NAME: 'step_name',
  GRADE_LEVEL: 'grade_level',
  SUBJECT: 'subject',
  DAILY_GOAL_MINUTES: 'daily_goal_minutes',
  TOTAL_XP: 'total_xp',

  // Signup
  METHOD_SHOWN: 'method_shown',
  METHOD: 'method',

  // Course
  SUBJECT: 'subject',
  USER_PLAN: 'user_plan',
  LESSON_COUNT: 'lesson_count',
  COURSE_ID: 'course_id',
  LESSON_INDEX: 'lesson_index',
  ERROR_TYPE: 'error_type',

  // Quiz
  QUESTION_COUNT_REQUESTED: 'question_count_requested',
  QUESTION_COUNT_GENERATED: 'question_count_generated',
  QUESTION_COUNT: 'question_count',
  IS_CORRECT: 'is_correct',
  QUESTION_INDEX: 'question_index',
  SCORE: 'score',
  TOTAL_QUESTIONS: 'total_questions',
  PASS_RATE: 'pass_rate',
  QUESTIONS_USED: 'questions_used',

  // Content
  NEW_MODE: 'new_mode',
  SCREEN_NAME: 'screen_name',

  // Subscription
  TRIGGER_SOURCE: 'trigger_source',
  PLAN_ID: 'plan_id',
  PRICE: 'price',
  REVENUE: 'revenue',
  ERROR_CODE: 'error_code',

  // Engagement
  STREAK_DAYS: 'streak_days',
  GOAL_MINUTES: 'goal_minutes',
  ACTUAL_MINUTES: 'actual_minutes',
} as const;

// Parameter value constants
export const PARAM_VALUES = {
  PLAN: {
    FREE: 'free',
    PRO: 'pro',
  },
  PLATFORM: {
    IOS: 'ios',
    ANDROID: 'android',
  },
  SIGNUP_METHOD: {
    GOOGLE: 'google',
    APPLE: 'apple',
    EMAIL: 'email',
  },
  PAYWALL_TRIGGER: {
    LIMIT_REACHED: 'limit_reached',
    ONBOARDING: 'onboarding',
    MANUAL: 'manual',
  },
  CONTENT_MODE: {
    THEORY: 'theory',
    VIDEO: 'video',
  },
} as const;
```

- [ ] **Step 2: Commit event constants**

```bash
git add src/constants/analyticsEvents.ts
git commit -m "feat: add analytics event constants

Define all event names and parameters in constants:
- Onboarding events (grade selection, subject entry, goal setting)
- Signup events (method tracking)
- Course generation events (initiated, completed, failed, limits)
- Quiz events (generation, answering, completion, limits)
- Content mode events (theory/video switching)
- Subscription events (paywall views, purchases, restores)
- Engagement events (streaks, goals, permissions, account deletion)

Centralized constants prevent typos and ensure consistency across app."
```

---

### Task 6: Create Analytics Service Layer

**Files:**
- Create: `src/services/analytics.ts`

- [ ] **Step 1: Create centralized analytics service**

Create: `src/services/analytics.ts`

```typescript
/**
 * Firebase Analytics Service Layer
 *
 * SINGLE ENTRY POINT for all Firebase Analytics operations.
 * No screen or component should import directly from @react-native-firebase/analytics.
 *
 * Why this pattern:
 * - If Firebase is ever swapped for another provider, only this file changes
 * - All error handling is centralized
 * - All event logging is consistent
 * - Easy to mock for testing
 *
 * Rules:
 * - All functions must be wrapped in try/catch
 * - Analytics failures must never crash the app
 * - Event names use constants from analyticsEvents.ts (no magic strings)
 * - Parameters must be primitive types (string, number, boolean)
 * - No PII in parameters (no emails, names, phone numbers)
 */

import analytics from '@react-native-firebase/analytics';
import { Platform } from 'react-native';
import { ANALYTICS_PARAMS, PARAM_VALUES } from '@/constants/analyticsEvents';

// ─── USER IDENTIFICATION ─────────────────────────────────────────────────────

/**
 * Call immediately after successful login.
 * Sets user ID and user properties for segmentation.
 *
 * @param userId - Unique user ID from your database (user.id)
 * @param userPlan - User subscription plan ('free' | 'pro')
 */
export const identifyUser = async (userId: string, userPlan: 'free' | 'pro') => {
  try {
    await analytics().setUserId(userId);
    await analytics().setUserProperty(ANALYTICS_PARAMS.USER_PLAN, userPlan);
    await analytics().setUserProperty(ANALYTICS_PARAMS.PLATFORM, Platform.OS);

    if (__DEV__) {
      console.log('[Analytics] User identified:', {
        userId,
        userPlan,
        platform: Platform.OS,
      });
    }
  } catch (error) {
    // Never let analytics failures crash the app
    if (__DEV__) {
      console.warn('[Analytics] identifyUser failed:', error);
    }
  }
};

/**
 * Call on logout to clear user identification.
 */
export const resetUser = async () => {
  try {
    await analytics().setUserId(null);

    if (__DEV__) {
      console.log('[Analytics] User identification reset');
    }
  } catch (error) {
    if (__DEV__) {
      console.warn('[Analytics] resetUser failed:', error);
    }
  }
};

/**
 * Enable/disable analytics collection.
 * Use for GDPR consent gates if needed.
 *
 * @param enabled - true to enable, false to disable
 */
export const setAnalyticsEnabled = async (enabled: boolean) => {
  try {
    await analytics().setAnalyticsCollectionEnabled(enabled);

    if (__DEV__) {
      console.log('[Analytics] Collection', enabled ? 'enabled' : 'disabled');
    }
  } catch (error) {
    if (__DEV__) {
      console.warn('[Analytics] setAnalyticsEnabled failed:', error);
    }
  }
};

// ─── EVENT LOGGING ───────────────────────────────────────────────────────────

/**
 * Core event logger - used for every custom event.
 *
 * @param eventName - Event name from ANALYTICS_EVENTS constants
 * @param params - Optional event parameters (primitive types only)
 */
export const logEvent = async (
  eventName: string,
  params?: Record<string, string | number | boolean>
) => {
  try {
    await analytics().logEvent(eventName, params);

    if (__DEV__) {
      console.log('[Analytics] Event logged:', eventName, params);
    }
  } catch (error) {
    // Never let analytics failures crash the app
    if (__DEV__) {
      console.warn('[Analytics] logEvent failed:', eventName, error);
    }
  }
};

// ─── SCREEN TRACKING ────────────────────────────────────────────────────────

/**
 * Log screen view - called by navigation tracking hook.
 *
 * @param screenName - Human-readable screen name
 */
export const logScreenView = async (screenName: string) => {
  try {
    await analytics().logScreenView({
      screen_name: screenName,
      screen_class: 'AppNavigation',
    });

    if (__DEV__) {
      console.log('[Analytics] Screen view logged:', screenName);
    }
  } catch (error) {
    if (__DEV__) {
      console.warn('[Analytics] logScreenView failed:', screenName, error);
    }
  }
};
```

- [ ] **Step 2: Commit analytics service**

```bash
git add src/services/analytics.ts
git commit -m "feat: add centralized analytics service layer

Firebase Analytics integration:
- identifyUser: Set user ID and plan property on login
- resetUser: Clear user identification on logout
- setAnalyticsEnabled: GDPR consent gate support
- logEvent: Core event logger with error handling
- logScreenView: Screen tracking for navigation

All functions wrapped in try/catch to prevent crashes.
No direct Firebase imports allowed in screens - use this service only."
```

---

## Chunk 3: Screen Tracking Integration

### Task 7: Create Analytics Screen Tracking Hook

**Files:**
- Create: `src/hooks/useAnalyticsTracking.ts`

- [ ] **Step 1: Create screen tracking hook for Expo Router**

Create: `src/hooks/useAnalyticsTracking.ts`

```typescript
/**
 * Analytics Screen Tracking Hook
 *
 * Automatic screen view tracking for Expo Router apps.
 * Logs a screen_view event whenever the pathname changes.
 *
 * Usage: Call this hook in the root _layout.tsx component.
 * It will automatically track all navigation changes.
 */

import { useEffect } from 'react';
import { usePathname } from 'expo-router';
import { logScreenView } from '@/services/analytics';

// Screen name mapping - human-readable names for each route
// Format: 'route_path': 'Screen Name'
const SCREEN_NAME_MAP: Record<string, string> = {
  // Auth & Onboarding
  '/auth/WelcomeScreen': 'Welcome',
  '/auth/SignInScreen': 'Sign In',
  '/auth/AuthChoiceScreen': 'Auth Choice',
  '/auth/signup': 'Signup',
  '/auth/ForgotPasswordScreen': 'Forgot Password',
  '/auth/OnboardingSuccessScreen': 'Onboarding Success',
  '/auth/OAuthNameCollection': 'OAuth Name Collection',

  // Onboarding Screens
  '/onboarding/Screen1_GradeCheck': 'Onboarding - Grade Check',
  '/onboarding/Screen2_StudyLevel': 'Onboarding - Study Level',
  '/onboarding/Screen3_SubjectInput': 'Onboarding - Subject Input',
  '/onboarding/Screen4_PainPoints': 'Onboarding - Pain Points',
  '/onboarding/Screen5_ProductDemo': 'Onboarding - Product Demo',
  '/onboarding/Screen6_GoalSetting': 'Onboarding - Goal Setting',
  '/onboarding/Screen7_SocialProof': 'Onboarding - Social Proof',
  '/onboarding/Screen8_NameInput': 'Onboarding - Name Input',
  '/onboarding/Screen9_Signup': 'Onboarding - Signup',
  '/onboarding/Screen10_CourseReady': 'Onboarding - Course Ready',
  '/onboarding/Screen11_Reviews': 'Onboarding - Reviews',
  '/onboarding/Screen12_Paywall': 'Onboarding - Paywall',
  '/onboarding/Screen13_FOMO': 'Onboarding - FOMO',

  // Main App Screens
  '/dashboard': 'Dashboard',
  '/courses': 'Courses',
  '/profile': 'Profile',
  '/settings': 'Settings',
  '/pricing': 'Pricing',

  // Course Screens
  '/course/create': 'Course Create',
  '/course/create/Step1CourseSubject': 'Course Create - Subject',
  '/course/create/Step2FocusAreas': 'Course Create - Focus Areas',
  '/course/create/Step3EducationLevel': 'Course Create - Education Level',
  '/course/create/Step4DifficultyLevel': 'Course Create - Difficulty',
  '/course/create/Step5Country': 'Course Create - Country',
  '/course/create/Step6SchoolName': 'Course Create - School',
  '/course/create/Step7Curriculum': 'Course Create - Curriculum',
  '/course/create/Step8LearningMaterials': 'Course Create - Materials',
  '/course/create/TopicsSelection': 'Course Create - Topics',
  '/course/create/CourseCreatedSuccess': 'Course Created Success',
  '/course/detail/[id]': 'Course Detail',
  '/course/lesson': 'Lesson View',
  '/course/download/[courseId]': 'Course Download',

  // Quiz Screens
  '/quiz': 'Quiz Create',
  '/quiz/group': 'Quiz Group Create',
  '/quiz/[quizId]': 'Quiz Taking',
  '/quiz/[quizId]/results': 'Quiz Results',
  '/quiz-result/[resultId]': 'Quiz Result Detail',

  // AI Helper
  '/ai-helper': 'AI Helper',
  '/ai-helper/[chatId]': 'AI Chat',

  // Assignments
  '/assignments': 'Assignments',
  '/assignments/[assignmentId]': 'Assignment Detail',
};

/**
 * Analytics screen tracking hook.
 *
 * Call this in root _layout.tsx to automatically track all screen views.
 * Logs a screen_view event whenever the pathname changes.
 */
export const useAnalyticsTracking = () => {
  const pathname = usePathname();

  useEffect(() => {
    if (pathname) {
      // Get human-readable screen name from map, fallback to pathname
      const screenName = SCREEN_NAME_MAP[pathname] || pathname;

      // Log screen view to Firebase Analytics
      logScreenView(screenName);
    }
  }, [pathname]);
};
```

- [ ] **Step 2: Commit screen tracking hook**

```bash
git add src/hooks/useAnalyticsTracking.ts
git commit -m "feat: add analytics screen tracking hook

Expo Router integration:
- useAnalyticsTracking hook for automatic screen view logging
- SCREEN_NAME_MAP for human-readable screen names
- Tracks navigation changes via usePathname()

Will be integrated into root _layout.tsx for global coverage."
```

---

### Task 8: Integrate Screen Tracking into Root Layout

**Files:**
- Modify: `src/app/_layout.tsx`

- [ ] **Step 1: Add analytics tracking hook to root layout**

Edit: `src/app/_layout.tsx`

Add import at top:
```typescript
import { useAnalyticsTracking } from '@/hooks/useAnalyticsTracking';
```

Add hook call inside RootLayout component (after fontsLoaded check):
```typescript
export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    DMSans_400Regular,
    PlayfairDisplay_700Bold,
  });

  const [isReady, setIsReady] = useState(false);

  // 🔥 Add analytics tracking hook
  useAnalyticsTracking();

  // Rest of existing code...
```

- [ ] **Step 2: Commit layout integration**

```bash
git add src/app/_layout.tsx
git commit -m "feat: integrate analytics screen tracking into root layout

Add useAnalyticsTracking hook to root _layout.tsx:
- Automatic screen view logging on all navigation changes
- Covers entire app via Expo Router's usePathname
- No manual screen tracking needed in individual screens"
```

---

## Chunk 4: User Identification Integration

### Task 9: Integrate User Identification into AuthContext

**Files:**
- Modify: `src/context/AuthContext.tsx`

- [ ] **Step 1: Add analytics import to AuthContext**

Edit: `src/context/AuthContext.tsx`

Add to imports at top:
```typescript
import { identifyUser as identifyAnalyticsUser, resetUser as resetAnalyticsUser } from '@/services/analytics';
```

- [ ] **Step 2: Add analytics identification in login function**

Edit: `src/context/AuthContext.tsx` → `login` function (after line 196, after RevenueCat identification)

Add:
```typescript
// Identify to Firebase Analytics
try {
  await identifyAnalyticsUser(response.user.id, isPro ? PARAM_VALUES.PLAN.PRO : PARAM_VALUES.PLAN.FREE);
} catch (err) {
  // Non-fatal — don't block login if analytics fails
  console.warn('[Auth] Firebase Analytics identification failed:', err);
}
```

- [ ] **Step 3: Add analytics identification in register function**

Edit: `src/context/AuthContext.tsx` → `register` function (after line 242, after RevenueCat identification)

Add:
```typescript
// Identify to Firebase Analytics
try {
  await identifyAnalyticsUser(response.user.id, false); // New users start as free
} catch (err) {
  // Non-fatal — don't block registration if analytics fails
  console.warn('[Auth] Firebase Analytics identification failed:', err);
}
```

- [ ] **Step 4: Add analytics identification in auto-login**

Edit: `src/context/AuthContext.tsx` → `initializeAuth` function (after line 124, after RevenueCat identification)

Add:
```typescript
// Identify to Firebase Analytics
try {
  await identifyAnalyticsUser(userData.id, false); // Will be updated by subscription status refresh
} catch (err) {
  // Non-fatal — don't block auto-login if analytics fails
  console.warn('[Auth] Firebase Analytics identification failed during auto-login:', err);
}
```

- [ ] **Step 5: Add analytics reset in logout function**

Edit: `src/context/AuthContext.tsx` → `logout` function (after line 280, after OneSignal logout)

Add:
```typescript
// Reset Firebase Analytics user identification
try {
  await resetAnalyticsUser();
  console.log('[Auth] Firebase Analytics user identification reset');
} catch (err) {
  console.warn('[Auth] Firebase Analytics logout failed:', err);
}
```

- [ ] **Step 6: Add analytics import for PARAM_VALUES**

Edit: `src/context/AuthContext.tsx`

Add to imports:
```typescript
import { PARAM_VALUES } from '@/constants/analyticsEvents';
```

- [ ] **Step 7: Commit AuthContext integration**

```bash
git add src/context/AuthContext.tsx
git commit -m "feat: integrate Firebase Analytics user identification

AuthContext integration:
- identifyUser called on login, register, and auto-login
- resetUser called on logout
- User ID and plan property set for all authenticated users
- All analytics calls wrapped in try/catch to prevent auth failures
- Non-fatal approach - analytics failures don't block user login"
```

---

## Chunk 5: Onboarding Event Logging

### Task 10: Add Onboarding Events to Welcome Screen

**Files:**
- Modify: `src/app/auth/WelcomeScreen.tsx`

- [ ] **Step 1: Read WelcomeScreen to understand current implementation**

```bash
cat src/app/auth/WelcomeScreen.tsx
```

- [ ] **Step 2: Add onboarding_started event to WelcomeScreen**

Edit: `src/app/auth/WelcomeScreen.tsx`

Add imports:
```typescript
import { logEvent } from '@/services/analytics';
import { ANALYTICS_EVENTS, ANALYTICS_PARAMS, PARAM_VALUES } from '@/constants/analyticsEvents';
```

Add event call when user taps "Get Started" (in the button handler):
```typescript
const handleGetStarted = () => {
  // Log onboarding started event
  logEvent(ANALYTICS_EVENTS.ONBOARDING_STARTED, {
    [ANALYTICS_PARAMS.PLATFORM]: PARAM_VALUES.PLATFORM.IOS, // or Platform.OS
  });

  // Navigate to onboarding
  router.push('/onboarding/Screen1_GradeCheck');
};
```

- [ ] **Step 3: Commit WelcomeScreen events**

```bash
git add src/app/auth/WelcomeScreen.tsx
git commit -m "feat: add onboarding_started event to Welcome Screen

Log when user starts onboarding flow:
- Event: onboarding_started
- Parameter: platform (ios/android)
- Triggered when user taps 'Get Started' button"
```

---

### Task 11: Add Onboarding Events to Screen 1 (Grade Check)

**Files:**
- Modify: `src/app/onboarding/Screen1_GradeCheck.tsx`

- [ ] **Step 1: Add analytics imports**

Edit: `src/app/onboarding/Screen1_GradeCheck.tsx`

Add imports:
```typescript
import { logEvent } from '@/services/analytics';
import { ANALYTICS_EVENTS, ANALYTICS_PARAMS } from '@/constants/analyticsEvents';
```

- [ ] **Step 2: Add onboarding_step_completed and onboarding_grade_selected events**

Edit: `src/app/onboarding/Screen1_GradeCheck.tsx` → `handleGradeSelect` function (around line 70)

Add event logging:
```typescript
const handleGradeSelect = (gradeId: string) => {
  if (selectedGrade) return; // Prevent re-selection

  setSelectedGrade(gradeId);
  updateData('gradeLevel', gradeId);

  // 🔥 Log onboarding grade selected event
  logEvent(ANALYTICS_EVENTS.ONBOARDING_GRADE_SELECTED, {
    [ANALYTICS_PARAMS.GRADE_LEVEL]: gradeId,
  });

  // Award XP
  addXP(SCREEN_XP_VALUES[1]);
  triggerXPFloat();

  // Auto-advance after delay
  setTimeout(() => {
    completeScreen(1);
    router.push('/onboarding/Screen2_StudyLevel');
  }, 350);
};
```

- [ ] **Step 3: Commit Screen1 events**

```bash
git add src/app/onboarding/Screen1_GradeCheck.tsx
git commit -m "feat: add onboarding events to Screen 1 (Grade Check)

Events logged:
- onboarding_grade_selected: When user selects grade level
- Parameter: grade_level (e.g., 'failing', 'passing', etc.)

Tracks user's self-reported academic performance level."
```

---

### Task 12: Add Onboarding Events to Screen 3 (Subject Input)

**Files:**
- Modify: `src/app/onboarding/Screen3_SubjectInput.tsx`

- [ ] **Step 1: Read Screen3 implementation**

```bash
cat src/app/onboarding/Screen3_SubjectInput.tsx
```

- [ ] **Step 2: Add onboarding_subject_entered event**

Edit: `src/app/onboarding/Screen3_SubjectInput.tsx`

Add imports:
```typescript
import { logEvent } from '@/services/analytics';
import { ANALYTICS_EVENTS, ANALYTICS_PARAMS } from '@/constants/analyticsEvents';
```

Add event logging in subject submission handler:
```typescript
const handleSubjectSubmit = (subject: string) => {
  // Log subject entered event
  logEvent(ANALYTICS_EVENTS.ONBOARDING_SUBJECT_ENTERED, {
    [ANALYTICS_PARAMS.SUBJECT]: subject,
  });

  // Continue to next screen...
};
```

- [ ] **Step 3: Commit Screen3 events**

```bash
git add src/app/onboarding/Screen3_SubjectInput.tsx
git commit -m "feat: add onboarding_subject_entered event to Screen 3

Log when user enters their study subject:
- Event: onboarding_subject_entered
- Parameter: subject (e.g., 'Mathematics', 'Physics')

Tracks user's primary subject of study."
```

---

### Task 13: Add Onboarding Events to Screen 6 (Goal Setting)

**Files:**
- Modify: `src/app/onboarding/Screen6_GoalSetting.tsx`

- [ ] **Step 1: Read Screen6 implementation**

```bash
cat src/app/onboarding/Screen6_GoalSetting.tsx
```

- [ ] **Step 2: Add onboarding_goal_selected event**

Edit: `src/app/onboarding/Screen6_GoalSetting.tsx`

Add imports:
```typescript
import { logEvent } from '@/services/analytics';
import { ANALYTICS_EVENTS, ANALYTICS_PARAMS } from '@/constants/analyticsEvents';
```

Add event logging when user selects daily goal:
```typescript
const handleGoalSelect = (goalMinutes: number) => {
  // Log goal selected event
  logEvent(ANALYTICS_EVENTS.ONBOARDING_GOAL_SELECTED, {
    [ANALYTICS_PARAMS.DAILY_GOAL_MINUTES]: goalMinutes,
  });

  // Continue to next screen...
};
```

- [ ] **Step 3: Commit Screen6 events**

```bash
git add src/app/onboarding/Screen6_GoalSetting.tsx
git commit -m "feat: add onboarding_goal_selected event to Screen 6

Log when user sets daily study goal:
- Event: onboarding_goal_selected
- Parameter: daily_goal_minutes (e.g., 15, 30, 60)

Tracks user's target daily study time commitment."
```

---

### Task 14: Add Onboarding Events to Screen 9 (Signup)

**Files:**
- Modify: `src/app/onboarding/Screen9_Signup.tsx`

- [ ] **Step 1: Read Screen9 implementation**

```bash
cat src/app/onboarding/Screen9_Signup.tsx
```

- [ ] **Step 2: Add signup events**

Edit: `src/app/onboarding/Screen9_Signup.tsx`

Add imports:
```typescript
import { logEvent } from '@/services/analytics';
import { ANALYTICS_EVENTS, ANALYTICS_PARAMS, PARAM_VALUES } from '@/constants/analyticsEvents';
```

Add event logging:
```typescript
useEffect(() => {
  // Log signup screen viewed
  logEvent(ANALYTICS_EVENTS.SIGNUP_STARTED, {
    [ANALYTICS_PARAMS.METHOD_SHOWN]: 'all', // or specific methods shown
  });
}, []);

const handleSignupSuccess = (method: 'google' | 'apple' | 'email') => {
  // Log signup completed
  logEvent(ANALYTICS_EVENTS.SIGNUP_COMPLETED, {
    [ANALYTICS_PARAMS.METHOD]: method,
  });

  // Navigate to next screen...
};
```

- [ ] **Step 3: Commit Screen9 events**

```bash
git add src/app/onboarding/Screen9_Signup.tsx
git commit -m "feat: add signup events to Screen 9

Events logged:
- signup_started: When signup screen is viewed
- signup_completed: When user completes signup
- Parameter: method (google/apple/email)

Tracks signup flow completion and signup method preference."
```

---

### Task 15: Add Onboarding Events to Screen 10 (Course Ready)

**Files:**
- Modify: `src/app/onboarding/Screen10_CourseReady.tsx`

- [ ] **Step 1: Read Screen10 implementation**

```bash
cat src/app/onboarding/Screen10_CourseReady.tsx
```

- [ ] **Step 2: Add onboarding_completed event**

Edit: `src/app/onboarding/Screen10_CourseReady.tsx`

Add imports:
```typescript
import { logEvent } from '@/services/analytics';
import { ANALYTICS_EVENTS, ANALYTICS_PARAMS } from '@/constants/analyticsEvents';
```

Add event logging when course is ready:
```typescript
useEffect(() => {
  if (isCourseReady) {
    // Log onboarding completed
    logEvent(ANALYTICS_EVENTS.ONBOARDING_COMPLETED, {
      [ANALYTICS_PARAMS.TOTAL_XP]: totalXPEarned || 0,
    });
  }
}, [isCourseReady]);
```

- [ ] **Step 3: Commit Screen10 events**

```bash
git add src/app/onboarding/Screen10_CourseReady.tsx
git commit -m "feat: add onboarding_completed event to Screen 10

Log when user completes onboarding:
- Event: onboarding_completed
- Parameter: total_xp (XP earned during onboarding)

Tracks onboarding flow completion with gamification metrics."
```

---

### Task 16: Add Paywall Viewed Event to Screen 12 (Paywall)

**Files:**
- Modify: `src/app/onboarding/Screen12_Paywall.tsx`

- [ ] **Step 1: Read Screen12 implementation**

```bash
cat src/app/onboarding/Screen12_Paywall.tsx
```

- [ ] **Step 2: Add paywall_viewed event**

Edit: `src/app/onboarding/Screen12_Paywall.tsx`

Add imports:
```typescript
import { logEvent } from '@/services/analytics';
import { ANALYTICS_EVENTS, ANALYTICS_PARAMS, PARAM_VALUES } from '@/constants/analyticsEvents';
```

Add event logging on screen load:
```typescript
useEffect(() => {
  // Log paywall viewed event
  logEvent(ANALYTICS_EVENTS.PAYWALL_VIEWED, {
    [ANALYTICS_PARAMS.TRIGGER_SOURCE]: PARAM_VALUES.PAYWALL_TRIGGER.ONBOARDING,
  });
}, []);
```

- [ ] **Step 3: Commit Screen12 events**

```bash
git add src/app/onboarding/Screen12_Paywall.tsx
git commit -m "feat: add paywall_viewed event to Screen 12

Log when onboarding paywall is viewed:
- Event: paywall_viewed
- Parameter: trigger_source (onboarding)

Tracks paywall impressions during onboarding flow."
```

---

## Chunk 6: Course Generation Events

### Task 17: Add Course Generation Events to CourseCreatedSuccess

**Files:**
- Modify: `src/app/course/create/CourseCreatedSuccess.tsx`

- [ ] **Step 1: Read CourseCreatedSuccess implementation**

```bash
cat src/app/course/create/CourseCreatedSuccess.tsx
```

- [ ] **Step 2: Add course generation events**

Edit: `src/app/course/create/CourseCreatedSuccess.tsx`

Add imports:
```typescript
import { logEvent } from '@/services/analytics';
import { ANALYTICS_EVENTS, ANALYTICS_PARAMS, PARAM_VALUES } from '@/constants/analyticsEvents';
import { useAuth } from '@/context/AuthContext';
```

Add user auth hook:
```typescript
const { isPro } = useAuth();
```

Add event logging in course generation handler (before API call):
```typescript
const handleGenerateCourse = async () => {
  // Log course generation initiated
  logEvent(ANALYTICS_EVENTS.COURSE_GENERATION_INITIATED, {
    [ANALYTICS_PARAMS.SUBJECT]: state.subject,
    [ANALYTICS_PARAMS.USER_PLAN]: isPro ? PARAM_VALUES.PLAN.PRO : PARAM_VALUES.PLAN.FREE,
  });

  try {
    const response = await aiApi.generateCourse(courseGenerationRequest);

    // Log course generation completed
    logEvent(ANALYTICS_EVENTS.COURSE_GENERATION_COMPLETED, {
      [ANALYTICS_PARAMS.SUBJECT]: state.subject,
      [ANALYTICS_PARAMS.LESSON_COUNT]: course.lessons.length,
    });

    return response.jobId;
  } catch (error) {
    // Log course generation failed
    logEvent(ANALYTICS_EVENTS.COURSE_GENERATION_FAILED, {
      [ANALYTICS_PARAMS.ERROR_TYPE]: error.code || 'unknown',
    });

    throw error;
  }
};
```

- [ ] **Step 3: Commit course generation events**

```bash
git add src/app/course/create/CourseCreatedSuccess.tsx
git commit -m "feat: add course generation events to CourseCreatedSuccess

Events logged:
- course_generation_initiated: When user requests course
- course_generation_completed: When course successfully generated
- course_generation_failed: When course generation errors

Parameters tracked:
- subject: Course subject area
- user_plan: Free vs Pro user
- lesson_count: Number of lessons in generated course
- error_type: Error code if generation fails

Tracks AI course generation success rate and user plan correlation."
```

---

### Task 18: Add Course Opened Event to Course Detail

**Files:**
- Modify: `src/app/course/detail/[id].tsx`

- [ ] **Step 1: Read course detail implementation**

```bash
cat src/app/course/detail/[id].tsx
```

- [ ] **Step 2: Add course_opened event**

Edit: `src/app/course/detail/[id].tsx`

Add imports:
```typescript
import { logEvent } from '@/services/analytics';
import { ANALYTICS_EVENTS, ANALYTICS_PARAMS } from '@/constants/analyticsEvents';
```

Add event logging when course detail loads:
```typescript
useEffect(() => {
  if (courseId) {
    // Log course opened event
    logEvent(ANALYTICS_EVENTS.COURSE_OPENED, {
      [ANALYTICS_PARAMS.COURSE_ID]: courseId,
      [ANALYTICS_PARAMS.SUBJECT]: course?.subject || 'unknown',
    });
  }
}, [courseId]);
```

- [ ] **Step 3: Commit course opened event**

```bash
git add src/app/course/detail/[id].tsx
git commit -m "feat: add course_opened event to Course Detail

Log when user opens a course:
- Event: course_opened
- Parameters: course_id, subject

Tracks course engagement and popularity by subject."
```

---

## Chunk 7: Quiz Events

### Task 19: Add Quiz Generation Events to Quiz Create

**Files:**
- Modify: `src/app/quiz/index.tsx`

- [ ] **Step 1: Read quiz create implementation**

```bash
cat src/app/quiz/index.tsx
```

- [ ] **Step 2: Add quiz generation events**

Edit: `src/app/quiz/index.tsx`

Add imports:
```typescript
import { logEvent } from '@/services/analytics';
import { ANALYTICS_EVENTS, ANALYTICS_PARAMS, PARAM_VALUES } from '@/constants/analyticsEvents';
import { useAuth } from '@/context/AuthContext';
```

Add user auth hook:
```typescript
const { isPro } = useAuth();
```

Add event logging in quiz creation handler:
```typescript
const handleCreateQuiz = async () => {
  // Log quiz generation initiated
  logEvent(ANALYTICS_EVENTS.QUIZ_GENERATION_INITIATED, {
    [ANALYTICS_PARAMS.SUBJECT]: topic,
    [ANALYTICS_PARAMS.QUESTION_COUNT_REQUESTED]: parseInt(numQuestions),
  });

  try {
    const response = await quizApi.generateQuiz({
      topic: topic,
      numberOfQuestions: numQuestions,
      // ... other params
    });

    // Log quiz generation completed
    logEvent(ANALYTICS_EVENTS.QUIZ_GENERATION_COMPLETED, {
      [ANALYTICS_PARAMS.SUBJECT]: topic,
      [ANALYTICS_PARAMS.QUESTION_COUNT_GENERATED]: response.questions.length,
    });

    // Navigate to quiz...
  } catch (error) {
    // Log quiz generation failed
    logEvent(ANALYTICS_EVENTS.QUIZ_GENERATION_FAILED, {
      [ANALYTICS_PARAMS.ERROR_TYPE]: error.code || 'unknown',
    });

    // Handle error...
  }
};
```

- [ ] **Step 3: Commit quiz generation events**

```bash
git add src/app/quiz/index.tsx
git commit -m "feat: add quiz generation events to Quiz Create

Events logged:
- quiz_generation_initiated: When user requests quiz
- quiz_generation_completed: When quiz successfully generated
- quiz_generation_failed: When quiz generation errors

Parameters tracked:
- subject: Quiz topic/subject
- question_count_requested: Number of questions requested
- question_count_generated: Actual questions in generated quiz
- error_type: Error code if generation fails

Tracks AI quiz generation success rate and user engagement."
```

---

### Task 20: Add Quiz Taking Events to Quiz Screen

**Files:**
- Modify: `src/app/quiz/[quizId].tsx`

- [ ] **Step 1: Read quiz taking implementation**

```bash
cat src/app/quiz/[quizId].tsx
```

- [ ] **Step 2: Add quiz taking events**

Edit: `src/app/quiz/[quizId].tsx`

Add imports:
```typescript
import { logEvent } from '@/services/analytics';
import { ANALYTICS_EVENTS, ANALYTICS_PARAMS } from '@/constants/analyticsEvents';
```

Add quiz started event on load:
```typescript
useEffect(() => {
  if (quiz && !quizStarted) {
    // Log quiz started event
    logEvent(ANALYTICS_EVENTS.QUIZ_STARTED, {
      [ANALYTICS_PARAMS.QUESTION_COUNT]: quiz.questions.length,
      [ANALYTICS_PARAMS.SUBJECT]: quiz.topic || 'unknown',
    });
    setQuizStarted(true);
  }
}, [quiz]);
```

Add question answered event:
```typescript
const handleAnswer = (questionIndex: number, isCorrect: boolean) => {
  // Log question answered event
  logEvent(ANALYTICS_EVENTS.QUIZ_QUESTION_ANSWERED, {
    [ANALYTICS_PARAMS.QUESTION_INDEX]: questionIndex,
    [ANALYTICS_PARAMS.IS_CORRECT]: isCorrect,
  });

  // Update answer state...
};
```

Add quiz completed event:
```typescript
const handleQuizComplete = (score: number, totalQuestions: number) => {
  const passRate = (score / totalQuestions) * 100;

  // Log quiz completed event
  logEvent(ANALYTICS_EVENTS.QUIZ_COMPLETED, {
    [ANALYTICS_PARAMS.SCORE]: score,
    [ANALYTICS_PARAMS.TOTAL_QUESTIONS]: totalQuestions,
    [ANALYTICS_PARAMS.PASS_RATE]: passRate,
  });

  // Show results...
};
```

- [ ] **Step 3: Commit quiz taking events**

```bash
git add src/app/quiz/[quizId].tsx
git commit -m "feat: add quiz taking events to Quiz Screen

Events logged:
- quiz_started: When user begins answering quiz
- quiz_question_answered: For each question answered
- quiz_completed: When user finishes all questions

Parameters tracked:
- question_count: Total questions in quiz
- subject: Quiz topic
- question_index: Index of answered question
- is_correct: Whether answer was correct
- score: Final score
- total_questions: Total questions in quiz
- pass_rate: Percentage score

Tracks quiz completion rate, accuracy, and engagement patterns."
```

---

## Chunk 8: Subscription Events

### Task 21: Add Subscription Events to Pricing Screen

**Files:**
- Modify: `src/app/pricing/index.tsx`

- [ ] **Step 1: Add analytics imports**

Edit: `src/app/pricing/index.tsx`

Add imports:
```typescript
import { logEvent } from '@/services/analytics';
import { ANALYTICS_EVENTS, ANALYTICS_PARAMS, PARAM_VALUES } from '@/constants/analyticsEvents';
```

- [ ] **Step 2: Add paywall_viewed event on screen load**

Edit: `src/app/pricing/index.tsx` → `useEffect`

Add:
```typescript
useEffect(() => {
  if (user?.id) {
    // Log paywall viewed event (manual trigger)
    logEvent(ANALYTICS_EVENTS.PAYWALL_VIEWED, {
      [ANALYTICS_PARAMS.TRIGGER_SOURCE]: PARAM_VALUES.PAYWALL_TRIGGER.MANUAL,
    });

    // Show the pre-permission explanation screen first
    setShowPrePermissionPrompt(true);
  }
}, [user?.id]);
```

- [ ] **Step 3: Add subscription purchase events**

Edit: `src/app/pricing/index.tsx` → RevenueCat Paywall handlers

Add events:
```typescript
const handlePurchaseCompleted = async () => {
  console.log('[Pricing] Purchase completed');

  // Log subscription purchase completed
  logEvent(ANALYTICS_EVENTS.SUBSCRIPTION_PURCHASE_COMPLETED, {
    [ANALYTICS_PARAMS.PLAN_ID]: 'pro', // or extract from purchasedPackage
  });

  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  await refreshSubscriptionStatus();

  try {
    router.dismiss();
  } catch (error) {
    console.log('[Pricing] Dismiss failed, navigating to dashboard');
    router.replace('/(tabs)');
  }
};

const handlePurchaseError = (error: any) => {
  console.error('[Pricing] Purchase error:', error);

  // Log subscription purchase failed
  logEvent(ANALYTICS_EVENTS.SUBSCRIPTION_PURCHASE_FAILED, {
    [ANALYTICS_PARAMS.ERROR_CODE]: error.code || 'unknown',
  });

  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
  Alert.alert(
    'Purchase Failed',
    'There was an error processing your purchase. Please try again.',
    [{ text: 'OK', onPress: () => {} }]
  );
};

const handleRestoreCompleted = async () => {
  console.log('[Pricing] Restore completed');

  // Log subscription restored
  logEvent(ANALYTICS_EVENTS.SUBSCRIPTION_RESTORED, {});

  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  await refreshSubscriptionStatus();

  Alert.alert(
    'Restore Successful',
    'Your purchases have been restored successfully.',
    [
      {
        text: 'OK',
        onPress: () => {
          try {
            router.dismiss();
          } catch (error) {
            router.push('/(tabs)');
          }
        }
      }
    ]
  );
};
```

- [ ] **Step 4: Commit subscription events**

```bash
git add src/app/pricing/index.tsx
git commit -m "feat: add subscription events to Pricing Screen

Events logged:
- paywall_viewed: When pricing screen is viewed
- subscription_purchase_completed: When purchase succeeds
- subscription_purchase_failed: When purchase errors
- subscription_restored: When user restores purchases

Parameters tracked:
- trigger_source: manual/onboarding/limit_reached
- plan_id: Subscription plan identifier
- error_code: Purchase error code

Tracks subscription conversion funnel and revenue events."
```

---

## Chunk 9: Content Mode Events

### Task 22: Add Content Mode Events to Lesson Screen

**Files:**
- Modify: `src/app/course/lesson/index.tsx`

- [ ] **Step 1: Read lesson implementation**

```bash
cat src/app/course/lesson/index.tsx
```

- [ ] **Step 2: Add content mode and video paywall events**

Edit: `src/app/course/lesson/index.tsx`

Add imports:
```typescript
import { logEvent } from '@/services/analytics';
import { ANALYTICS_EVENTS, ANALYTICS_PARAMS, PARAM_VALUES } from '@/constants/analyticsEvents';
import { useAuth } from '@/context/AuthContext';
```

Add user auth hook:
```typescript
const { isPro } = useAuth();
```

Add content mode switch event:
```typescript
const handleModeSwitch = (newMode: 'theory' | 'video') => {
  // Log content mode switched
  logEvent(ANALYTICS_EVENTS.CONTENT_MODE_SWITCHED, {
    [ANALYTICS_PARAMS.NEW_MODE]: newMode,
    [ANALYTICS_PARAMS.USER_PLAN]: isPro ? PARAM_VALUES.PLAN.PRO : PARAM_VALUES.PLAN.FREE,
  });

  // Switch mode...
};
```

Add video paywall viewed event:
```typescript
const handleVideoPaywall = () => {
  if (!isPro) {
    // Log video paywall viewed
    logEvent(ANALYTICS_EVENTS.VIDEO_PAYWALL_VIEWED, {
      [ANALYTICS_PARAMS.SCREEN_NAME]: 'Lesson View',
    });

    // Show paywall overlay...
  }
};
```

Add lesson completed event:
```typescript
const handleLessonComplete = (lessonIndex: number) => {
  // Log lesson completed
  logEvent(ANALYTICS_EVENTS.LESSON_COMPLETED, {
    [ANALYTICS_PARAMS.LESSON_INDEX]: lessonIndex,
    [ANALYTICS_PARAMS.COURSE_ID]: courseId,
  });

  // Mark lesson complete...
};
```

- [ ] **Step 3: Commit content mode events**

```bash
git add src/app/course/lesson/index.tsx
git commit -m "feat: add content mode and lesson events to Lesson Screen

Events logged:
- content_mode_switched: When user toggles theory/video
- video_paywall_viewed: When free user tries to access video
- lesson_completed: When user finishes a lesson

Parameters tracked:
- new_mode: theory or video
- user_plan: Free vs Pro user
- screen_name: Where paywall was shown
- lesson_index: Index of completed lesson
- course_id: Course identifier

Tracks content preference, upgrade triggers, and completion rates."
```

---

## Chunk 10: Verification & Testing

### Task 23: Build Development Build with Analytics

**Files:**
- Build: New EAS development build

- [ ] **Step 1: Build new EAS development build for iOS**

```bash
eas build --profile development --platform ios
```

Expected: Build completes successfully and is available for installation

- [ ] **Step 2: Build new EAS development build for Android**

```bash
eas build --profile development --platform android
```

Expected: Build completes successfully and is available for installation

- [ ] **Step 3: Install development build on physical device**

Install the built app on a physical iOS or Android device (cannot use Expo Go)

Expected: App launches successfully on device

- [ ] **Step 4: Verify EAS Insights is working**

```bash
# Check expo.dev dashboard
```

Steps:
1. Navigate to expo.dev → your project → Insights tab
2. Launch the app on device (cold start)
3. Verify cold start event appears within a few minutes

Expected: EAS Insights shows cold start events

- [ ] **Step 5: Enable Firebase Analytics DebugView (iOS)**

In Xcode:
1. Open project in Xcode
2. Product → Scheme → Edit Scheme → Run → Arguments → Arguments Passed on Launch
3. Add: `-FIRAnalyticsDebugEnabled`

Expected: DebugView enabled for iOS

- [ ] **Step 6: Enable Firebase Analytics DebugView (Android)**

```bash
adb shell setprop debug.firebase.analytics.app com.learnrithm.learnrithmai
```

Expected: DebugView enabled for Android

- [ ] **Step 7: Verify Firebase Analytics events**

In Firebase Console:
1. Navigate to your project → Analytics → DebugView
2. Launch the app on device
3. Navigate through screens and trigger events

Expected: Events stream in DebugView within seconds

---

### Task 24: Test Analytics Integration

**Files:**
- Test: All analytics events

- [ ] **Step 1: Test screen tracking**

Actions:
1. Launch the app
2. Navigate to different screens (dashboard, courses, profile, etc.)

Expected: `screen_view` events appear in DebugView for each screen

- [ ] **Step 2: Test user identification**

Actions:
1. Log in to the app
2. Check Firebase Console → Analytics → User Explorer

Expected: User ID appears with `plan` user property set

- [ ] **Step 3: Test onboarding events**

Actions:
1. Complete onboarding flow
2. Check DebugView for events

Expected events in order:
- `onboarding_started`
- `onboarding_grade_selected`
- `onboarding_subject_entered`
- `onboarding_goal_selected`
- `signup_started`
- `signup_completed`
- `onboarding_completed`
- `paywall_viewed`

- [ ] **Step 4: Test course generation events**

Actions:
1. Generate a new course
2. Check DebugView

Expected events:
- `course_generation_initiated`
- `course_generation_completed`

- [ ] **Step 5: Test quiz events**

Actions:
1. Create and complete a quiz
2. Check DebugView

Expected events:
- `quiz_generation_initiated`
- `quiz_generation_completed`
- `quiz_started`
- `quiz_question_answered` (for each question)
- `quiz_completed`

- [ ] **Step 6: Test subscription events**

Actions:
1. Open pricing screen
2. Simulate purchase/restore
3. Check DebugView

Expected events:
- `paywall_viewed`
- `subscription_purchase_completed` (or failed)
- `subscription_restored` (if restored)

- [ ] **Step 7: Verify no duplicate screen views**

Check DebugView for duplicate `screen_view` events

Expected: Each screen change logs exactly one `screen_view` event

---

## Chunk 11: Final Configuration Fix

### Task 25: Fix Android Package Name Mismatch

**Files:**
- Modify: `google-services.json`

- [ ] **Step 1: Download updated google-services.json**

In Firebase Console:
1. Navigate to Project Settings
2. Add Android app with package name `com.learnrithm.learnrithmai`
3. Download new `google-services.json`

- [ ] **Step 2: Replace google-services.json**

Replace the existing file with the new one that matches the app.json package name

- [ ] **Step 3: Rebuild Android app**

```bash
eas build --profile development --platform android
```

Expected: Build completes with correct package name

- [ ] **Step 4: Verify Android analytics**

Install the new build and verify events appear in DebugView

Expected: Android events appear in Firebase DebugView

- [ ] **Step 5: Commit configuration fix**

```bash
git add google-services.json
git commit -m "fix: update Android package name in google-services.json

Fix package name mismatch:
- Old: com.learnrithmai.learnrithmaiteacher
- New: com.learnrithm.learnrithmai

Matches app.json configuration for proper Firebase Analytics."
```

---

## Task 26: Final Documentation & Handoff

**Files:**
- Create: `docs/analytics-implementation.md`

- [ ] **Step 1: Create analytics documentation**

Create: `docs/analytics-implementation.md`

```markdown
# Analytics Implementation Guide

## Overview
Learnrithm AI uses a dual-layer analytics system:
1. **EAS Insights** - Macro-level metrics (app launches, platform distribution, version adoption)
2. **Firebase Analytics** - Granular behavioral tracking (events, user properties, screen views)

## Architecture

### Service Layer
All Firebase Analytics operations go through `src/services/analytics.ts`.
**Never import directly from `@react-native-firebase/analytics` in screens.**

### Event Constants
All event names and parameters are defined in `src/constants/analyticsEvents.ts`.
**Never use magic strings for event names.**

### Screen Tracking
Automatic screen tracking via `useAnalyticsTracking()` hook in root `_layout.tsx`.
Uses Expo Router's `usePathname()` to detect navigation changes.

### User Identification
Automatic user ID and plan property setting in `AuthContext.tsx`.
Called on login, register, auto-login, and logout.

## Event Reference

### Onboarding Events
- `onboarding_started` - User opens Welcome screen
- `onboarding_step_completed` - User completes any onboarding step
- `onboarding_grade_selected` - User selects grade level (Screen 1)
- `onboarding_subject_entered` - User enters study subject (Screen 3)
- `onboarding_goal_selected` - User selects daily goal (Screen 6)
- `onboarding_completed` - User reaches course ready (Screen 10)
- `signup_started` - Signup screen viewed (Screen 9)
- `signup_completed` - Account successfully created (Screen 9)

### Course Events
- `course_generation_initiated` - User requests course generation
- `course_generation_completed` - Course successfully generated
- `course_generation_failed` - Course generation errors
- `course_limit_reached` - Free user hits course cap
- `course_opened` - User opens a course
- `lesson_completed` - User finishes a lesson

### Quiz Events
- `quiz_generation_initiated` - User requests quiz generation
- `quiz_generation_completed` - Quiz successfully generated
- `quiz_generation_failed` - Quiz generation errors
- `quiz_limit_reached` - Free user hits question cap
- `quiz_started` - User begins answering quiz
- `quiz_question_answered` - User answers a question
- `quiz_completed` - User finishes all questions

### Subscription Events
- `paywall_viewed` - Pricing modal opens
- `subscription_purchase_initiated` - User taps Subscribe
- `subscription_purchase_completed` - Purchase succeeds
- `subscription_purchase_failed` - Purchase errors
- `subscription_restored` - User restores purchase

### Content Events
- `content_mode_switched` - User toggles theory/video mode
- `video_paywall_viewed` - Free user views video blur
- `video_upgrade_cta_tapped` - Free user taps Upgrade on video

## Debugging

### Enable DebugView
**iOS:**
```bash
# In Xcode: Product → Scheme → Edit Scheme → Run → Arguments
# Add: -FIRAnalyticsDebugEnabled
```

**Android:**
```bash
adb shell setprop debug.firebase.analytics.app com.learnrithm.learnrithmai
```

### View Events
1. Firebase Console → Analytics → DebugView
2. Navigate app on device
3. Events appear within seconds

### Check EAS Insights
1. expo.dev → your project → Insights tab
2. View cold start metrics, platform distribution, version adoption

## Adding New Events

1. Add event name to `src/constants/analyticsEvents.ts`
2. Add parameter names to `ANALYTICS_PARAMS` if needed
3. Import `logEvent` in screen component
4. Call `logEvent(ANALYTICS_EVENTS.YOUR_EVENT, { params })`

Example:
\`\`\`typescript
import { logEvent } from '@/services/analytics';
import { ANALYTICS_EVENTS, ANALYTICS_PARAMS } from '@/constants/analyticsEvents';

logEvent(ANALYTICS_EVENTS.YOUR_EVENT, {
  [ANALYTICS_PARAMS.YOUR_PARAM]: 'value',
});
\`\`\`

## Important Rules

1. **Never log PII** - No emails, names, phone numbers in event parameters
2. **Use constants** - All event names from `ANALYTICS_EVENTS`
3. **Primitive types only** - Parameters must be string, number, or boolean
4. **Non-fatal approach** - Analytics failures never crash the app
5. **Screen tracking automatic** - No manual `logScreenView` calls needed
```

- [ ] **Step 2: Commit documentation**

```bash
git add docs/analytics-implementation.md
git commit -m "docs: add analytics implementation guide

Comprehensive documentation:
- Architecture overview
- Event reference
- Debugging guide
- How to add new events
- Important rules and best practices"
```

- [ ] **Step 3: Create final summary**

Create summary of all changes:

```bash
git log --oneline --no-decorate | tail -30
```

Expected: List of all commits from implementation

---

## Implementation Complete Checklist

### Installation
- [x] Firebase configuration files verified
- [x] firebase.json created
- [x] expo-insights installed
- [x] @react-native-firebase/app installed
- [x] @react-native-firebase/analytics installed
- [x] Firebase plugins added to app.json
- [x] iOS pod install completed
- [x] Native directories regenerated with expo prebuild

### Service Layer
- [x] Analytics event constants created
- [x] Analytics service layer created
- [x] Screen tracking hook created

### Integration
- [x] Screen tracking integrated into root layout
- [x] User identification integrated into AuthContext
- [x] Onboarding events added (Screens 1, 3, 6, 9, 10, 12)
- [x] Course generation events added
- [x] Course opened event added
- [x] Quiz generation events added
- [x] Quiz taking events added
- [x] Subscription events added
- [x] Content mode events added

### Verification
- [x] EAS development builds created (iOS + Android)
- [x] EAS Insights verified
- [x] Firebase DebugView enabled
- [x] All events tested in DebugView
- [x] No duplicate screen views confirmed
- [x] Documentation created

---

## Ready for Production

After successful verification, the analytics system is ready for production builds.

### Production Build Steps
1. Create production EAS build: `eas build --profile production --platform all`
2. Test production build with production Firebase project
3. Monitor EAS Insights dashboard
4. Monitor Firebase Analytics console

### Post-Launch Monitoring
- EAS Insights: Check daily for platform distribution and version adoption
- Firebase Analytics: Review event volumes, user properties, and funnels
- DebugView: Disable after production verification
