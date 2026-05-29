# Analytics Implementation Documentation

## Overview

The Learnrithm app implements a comprehensive dual-layer analytics system combining **EAS Insights** and **Firebase Analytics** to track user behavior, engagement, and subscription metrics across the entire application.

### Architecture Highlights

- **Dual-Layer Analytics**: EAS Insights for app-level metrics + Firebase Analytics for detailed event tracking
- **Centralized Service Layer**: All analytics logging flows through a single service for consistency
- **Type-Safe Events**: TypeScript constants prevent typos and ensure event name consistency
- **Automatic Screen Tracking**: Firebase Analytics automatically tracks screen views
- **User Identification**: Comprehensive user tracking with proper privacy handling

### Key Benefits

- **Data Redundancy**: Dual analytics platforms ensure no data loss
- **Type Safety**: Compile-time validation of all event names and parameters
- **Consistency**: Centralized service layer prevents fragmented analytics implementations
- **Privacy**: Proper user identification reset on logout
- **Debugging**: Console logging for development environments

---

## Implementation Files

### Core Analytics Files

```
learnrithm-app-expo-frontend/
├── src/
│   ├── services/
│   │   └── analytics.ts              # Main analytics service layer
│   ├── constants/
│   │   └── analyticsEvents.ts        # Event & parameter constants
│   ├── hooks/
│   │   └── useAnalyticsTracking.ts   # Analytics hook (future)
│   └── context/
│       └── AuthContext.tsx           # User identification integration
├── firebase.json                      # Firebase configuration
├── app.json                          # Expo + Firebase plugins
├── GoogleService-Info.plist          # iOS Firebase config
└── google-services.json              # Android Firebase config
```

### File Descriptions

#### `src/services/analytics.ts`
**Main analytics service layer** that provides centralized logging functions:

- `logOnboardingEvent()` - Onboarding flow events
- `logSubscriptionEvent()` - Subscription and purchase events
- `identifyUser()` - User identification with properties
- `resetUser()` - User identification reset (logout)
- `setUserProperty()` - Custom user properties
- `setAnalyticsUserId()` - Set Firebase user ID

#### `src/constants/analyticsEvents.ts`
**Type-safe event definitions** including:

- `ANALYTICS_EVENTS` - All event names (snake_case convention)
- `ANALYTICS_PARAMS` - Parameter name constants
- `PARAM_VALUES` - Pre-defined parameter values

#### `src/context/AuthContext.tsx`
**User identification integration** that calls analytics service during:

- User login/registration
- User logout
- User profile updates

---

## Event Coverage

### 1. Onboarding Flow Events

**Screens 1-10 of the gamified onboarding experience:**

| Event | Trigger | Parameters |
|-------|---------|------------|
| `onboarding_started` | User enters onboarding | - |
| `onboarding_step_completed` | Each screen completion | `step_number`, `step_name` |
| `onboarding_grade_selected` | Grade selection (Screen 1) | `grade_level` |
| `onboarding_subject_entered` | Subject input (Screen 3) | `subject` |
| `onboarding_goal_selected` | Daily goal setting (Screen 6) | `daily_goal_minutes` |
| `signup_started` | Signup screen entry (Screen 9) | `method_shown` |
| `signup_completed` | Successful signup | `method`, `total_xp` |
| `onboarding_completed` | Onboarding finished (Screen 10) | `total_xp` |

### 2. Course Generation & Viewing Events

| Event | Trigger | Parameters |
|-------|---------|------------|
| `course_generation_initiated` | User starts course creation | `subject`, `user_plan` |
| `course_generation_completed` | AI course successfully created | `course_id`, `lesson_count` |
| `course_generation_failed` | AI course generation error | `error_type` |
| `course_limit_reached` | Free user limit exceeded | `user_plan` |
| `course_opened` | User opens course detail | `course_id` |
| `lesson_completed` | User finishes lesson | `course_id`, `lesson_index` |

### 3. Quiz Taking & Completion Events

| Event | Trigger | Parameters |
|-------|---------|------------|
| `quiz_generation_initiated` | User starts quiz creation | `question_count_requested` |
| `quiz_generation_completed` | Quiz successfully created | `question_count_generated` |
| `quiz_generation_failed` | Quiz generation error | `error_type` |
| `quiz_started` | User begins taking quiz | `question_count` |
| `quiz_question_answered` | Each question answered | `question_index`, `is_correct` |
| `quiz_completed` | Quiz finished | `score`, `total_questions`, `pass_rate` |
| `quiz_limit_reached` | Free user limit exceeded | `questions_used` |

### 4. Subscription & Paywall Events

| Event | Trigger | Parameters |
|-------|---------|------------|
| `paywall_viewed` | Paywall screen shown | `trigger_source` |
| `video_paywall_viewed` | Video content paywall | `screen_name` |
| `subscription_purchase_initiated` | User starts purchase flow | `plan_id`, `trigger_source` |
| `subscription_purchase_completed` | Successful purchase | `plan_id`, `price`, `revenue` |
| `subscription_purchase_failed` | Purchase failed | `error_code`, `plan_id` |
| `subscription_restored` | Previous purchases restored | - |
| `video_upgrade_cta_tapped` | Video upgrade interaction | `screen_name` |

### 5. Content Mode Switching Events

| Event | Trigger | Parameters |
|-------|---------|------------|
| `content_mode_switched` | User switches theory/video | `new_mode`, `screen_name` |

### 6. Engagement Metrics Events

| Event | Trigger | Parameters |
|-------|---------|------------|
| `streak_milestone_reached` | User achieves streak | `streak_days` |
| `daily_goal_met` | Daily learning goal achieved | `goal_minutes`, `actual_minutes` |
| `notification_permission_granted` | User grants notifications | - |
| `notification_permission_denied` | User denies notifications | - |
| `account_deleted` | User deletes account | - |

---

## Technical Setup

### 1. Package Installation

**Analytics packages installed in `package.json`:**

```json
{
  "dependencies": {
    "@react-native-firebase/analytics": "^24.0.0",
    "@react-native-firebase/app": "^24.0.0",
    "expo-insights": "~0.10.8"
  }
}
```

**Installation commands:**
```bash
npm install @react-native-firebase/app @react-native-firebase/analytics expo-insights
```

### 2. Firebase Configuration

#### Firebase Console Setup
1. Create project at [Firebase Console](https://console.firebase.google.com/)
2. Add iOS app with bundle ID: `com.learnrithm.learnrithmai`
3. Add Android app with package name: `com.learnrithm.learnrithmai`
4. Download configuration files

#### iOS Configuration
**File: `GoogleService-Info.plist`**
- Place in project root and `ios/` directory
- Added to `app.json` iOS config:
```json
{
  "ios": {
    "googleServicesFile": "./GoogleService-Info.plist"
  }
}
```

#### Android Configuration
**File: `google-services.json`**
- Place in project root and `android/app/` directory
- Added to `app.json` Android config:
```json
{
  "android": {
    "googleServicesFile": "./google-services.json"
  }
}
```

### 3. Expo Plugin Configuration

**File: `app.json`**
```json
{
  "plugins": [
    "@react-native-firebase/app",
    "@react-native-firebase/analytics"
  ]
}
```

### 4. Firebase Analytics Settings

**File: `firebase.json`**
```json
{
  "react-native": {
    "analytics_auto_collection_enabled": true,
    "google_analytics_automatic_screen_reporting_enabled": false
  }
}
```

- `analytics_auto_collection_enabled`: Automatic event collection
- `google_analytics_automatic_screen_reporting_enabled`: Manual screen tracking

### 5. Platform-Specific Setup

#### iOS Setup
1. **CocoaPods Dependencies** (auto-generated by prebuild):
```ruby
# ios/Podfile
pod 'RNFBAnalytics', :path => '../node_modules/@react-native-firebase/analytics'
```

2. **Info.plist Configuration** (handled by Expo prebuild)

#### Android Setup
1. **Build.gradle Configuration** (auto-generated):
```gradle
// android/app/build.gradle
apply plugin: 'com.google.gms.google-services'
```

2. **Project-level build.gradle** (auto-generated):
```gradle
// android/build.gradle
classpath 'com.google.gms:google-services:4.3.15'
```

### 6. Native Directory Regeneration

After adding analytics packages, regenerate native directories:

```bash
npx expo prebuild --clean
```

---

## Usage Examples

### 1. Adding New Events

#### Step 1: Define Event Constant
**File: `src/constants/analyticsEvents.ts`**
```typescript
export const ANALYTICS_EVENTS = {
  // Add new event in snake_case
  NEW_EVENT_NAME: 'new_event_name',
} as const;
```

#### Step 2: Define Parameters (if needed)
```typescript
export const ANALYTICS_PARAMS = {
  // Add parameter names
  EVENT_PARAM: 'event_param',
} as const;
```

#### Step 3: Use in Component
```typescript
import { logOnboardingEvent, ANALYTICS_PARAMS } from '@/services/analytics';

// Log event with parameters
await logOnboardingEvent('NEW_EVENT_NAME', {
  [ANALYTICS_PARAMS.EVENT_PARAM]: 'value'
});
```

### 2. Service Layer Usage Patterns

#### Onboarding Events
```typescript
import { logOnboardingEvent, ANALYTICS_PARAMS } from '@/services/analytics';

// Simple event
await logOnboardingEvent('ONBOARDING_STARTED');

// Event with parameters
await logOnboardingEvent('ONBOARDING_GRADE_SELECTED', {
  [ANALYTICS_PARAMS.GRADE_LEVEL]: '10th Grade',
  [ANALYTICS_PARAMS.STEP_NUMBER]: 1
});
```

#### Subscription Events
```typescript
import { logSubscriptionEvent, ANALYTICS_PARAMS, PARAM_VALUES } from '@/services/analytics';

// Purchase completion
await logSubscriptionEvent('SUBSCRIPTION_PURCHASE_COMPLETED', {
  [ANALYTICS_PARAMS.PLAN_ID]: 'premium_monthly',
  [ANALYTICS_PARAMS.PRICE]: 9.99,
  [ANALYTICS_PARAMS.REVENUE]: 9.99,
  [ANALYTICS_PARAMS.TRIGGER_SOURCE]: PARAM_VALUES.PAYWALL_TRIGGER.LIMIT_REACHED
});
```

#### User Identification
```typescript
import { identifyUser, resetUser } from '@/services/analytics';

// On login/signup
await identifyUser(userId, {
  email: 'user@example.com',
  name: 'John Doe'
});

// On logout
await resetUser();
```

### 3. Parameter Patterns

#### Required vs Optional Parameters
```typescript
// Event with all parameters
await logOnboardingEvent('QUIZ_COMPLETED', {
  [ANALYTICS_PARAMS.SCORE]: 85,
  [ANALYTICS_PARAMS.TOTAL_QUESTIONS]: 10,
  [ANALYTICS_PARAMS.PASS_RATE]: 0.85
});

// Event with minimal parameters
await logOnboardingEvent('QUIZ_STARTED', {
  [ANALYTICS_PARAMS.QUESTION_COUNT]: 10
});
```

#### Using Pre-defined Values
```typescript
import { PARAM_VALUES } from '@/services/analytics';

await logOnboardingEvent('CONTENT_MODE_SWITCHED', {
  [ANALYTICS_PARAMS.NEW_MODE]: PARAM_VALUES.CONTENT_MODE.THEORY
});
```

### 4. Error Handling

All analytics functions include automatic error handling:

```typescript
try {
  await logOnboardingEvent('ONBOARDING_COMPLETED', {
    [ANALYTICS_PARAMS.TOTAL_XP]: 500
  });
} catch (error) {
  // Error already logged to console by service
  // Analytics failures don't block app functionality
  console.error('Analytics logging failed:', error);
}
```

### 5. Integration Examples

#### Onboarding Screen Integration
**File: `src/app/onboarding/Screen1_GradeCheck.tsx`**
```typescript
import { logOnboardingEvent, ANALYTICS_PARAMS } from '@/services/analytics';

const handleGradeSelect = async (grade: string) => {
  // Log grade selection
  await logOnboardingEvent('ONBOARDING_GRADE_SELECTED', {
    [ANALYTICS_PARAMS.GRADE_LEVEL]: grade,
    [ANALYTICS_PARAMS.STEP_NUMBER]: 1
  });

  // Continue with onboarding logic
  updateData({ grade });
  addXP(50);
  router.push('/onboarding/Screen2');
};
```

#### Subscription Integration
**File: `src/app/pricing/index.tsx`**
```typescript
import { logSubscriptionEvent, ANALYTICS_PARAMS } from '@/services/analytics';

const handlePurchaseSuccess = async (transaction: Purchase) => {
  await logSubscriptionEvent('SUBSCRIPTION_PURCHASE_COMPLETED', {
    [ANALYTICS_PARAMS.PLAN_ID]: transaction.productIdentifier,
    [ANALYTICS_PARAMS.PRICE]: transaction.price,
    [ANALYTICS_PARAMS.REVENUE]: transaction.price
  });
};
```

---

## Testing & Verification

### 1. Local Testing

#### Console Logging
All analytics events log to console in development:

```bash
[Analytics] Logged event: onboarding_grade_selected {
  grade_level: '10th Grade',
  step_number: 1
}
```

#### React Native Debugger
Use React Native Debugger to verify event logging:

1. Open debugger: `npm run:start` with debugger enabled
2. Check console tab for analytics logs
3. Verify event names and parameters

### 2. Firebase Console Verification

#### Real-time Dashboard
1. Go to [Firebase Console](https://console.firebase.google.com/)
2. Select your project
3. Navigate to **Analytics > Dashboards**
4. Check **Real-time** tab for immediate event verification

#### Event Debugging
1. Navigate to **Analytics > DebugView**
2. Enable debug mode on development device:
```bash
# iOS
adb shell setprop debug.firebase.analytics.debug 1

# Android
adb shell setprop log.tag.FA VERBOSE
adb shell setprop log.tag.FA-SVC VERBOSE
adb logcat -v time | grep FA
```

#### Event Reports
1. **Analytics > Events** - See all event counts
2. **Analytics > Conversions** - Track conversion funnels
3. **Analytics > Audiences** - User segmentation

### 3. EAS Insights Dashboard

1. Go to [EAS Insights](https://expo.dev/accounts)
2. Select your project
3. View app-level metrics:
   - Crash reports
   - Performance metrics
   - App sessions
   - User engagement

### 4. Testing Checklist

#### Event Verification
- [ ] Onboarding events fire in correct sequence
- [ ] Course generation events track success/failure
- [ ] Quiz events track completion rates
- [ ] Subscription events track revenue
- [ ] User identification persists across sessions

#### Parameter Verification
- [ ] All required parameters included
- [ ] Parameter values are correct types
- [ ] No undefined/null values logged
- [ ] Pre-defined values used consistently

#### Platform Verification
- [ ] Events fire on both iOS and Android
- [ ] Screen names tracked correctly
- [ ] User identification works on both platforms
- [ ] Firebase configuration valid for both platforms

---

## Troubleshooting

### 1. Common Issues

#### Events Not Appearing in Firebase Console

**Symptoms**: Events logged locally but not visible in Firebase Console

**Solutions**:
1. Wait 24 hours for data processing (Firebase delay)
2. Check Firebase project configuration
3. Verify `google-services.json` and `GoogleService-Info.plist` are correct
4. Ensure app is connected to internet
5. Check Firebase Analytics status in console

#### Missing User Properties

**Symptoms**: User identification not working

**Solutions**:
1. Verify `identifyUser()` is called during login
2. Check Firebase user ID is set correctly
3. Ensure user properties are primitive types only
4. Reset user identification on logout

#### Type Errors with Event Names

**Symptoms**: TypeScript compilation errors with event names

**Solutions**:
1. Use `ANALYTICS_EVENTS` constants (don't use raw strings)
2. Verify event is defined in `analyticsEvents.ts`
3. Check parameter names match `ANALYTICS_PARAMS`
4. Use `keyof typeof ANALYTICS_EVENTS` type annotations

#### Screen Tracking Not Working

**Symptoms**: Screen views not tracked automatically

**Solutions**:
1. Check `firebase.json` configuration
2. Verify automatic screen reporting is enabled if needed
3. Implement manual screen tracking if disabled
4. Check screen names are properly formatted

### 2. Debug Steps

#### Enable Verbose Logging
```bash
# Enable detailed Firebase Analytics logging
adb shell setprop log.tag.FA VERBOSE
adb shell setprop log.tag.FA-SVC VERBOSE
adb logcat -v time | grep FA
```

#### Check Firebase Configuration
```typescript
import Analytics from '@react-native-firebase/analytics';

// Test Firebase Analytics initialization
const testAnalytics = async () => {
  try {
    await Analytics.logEvent('test_event', { test: 'value' });
    console.log('Firebase Analytics working!');
  } catch (error) {
    console.error('Firebase Analytics error:', error);
  }
};
```

#### Verify App Connection
```typescript
// Check if Firebase app is properly initialized
import firebase from '@react-native-firebase/app';

const checkFirebase = async () => {
  const app = firebase.app();
  console.log('Firebase app name:', app.name);
  console.log('Firebase options:', app.options);
};
```

### 3. Platform-Specific Issues

#### iOS-Specific Issues

**Build Errors**:
```bash
# Clean and rebuild
rm -rf ios/Pods ios/build
npx expo prebuild --clean
```

**Configuration Issues**:
- Verify `GoogleService-Info.plist` is in correct locations
- Check bundle identifier matches Firebase configuration
- Ensure capabilities are enabled in Apple Developer portal

#### Android-Specific Issues

**Build Errors**:
```bash
# Clean gradle build
cd android
./gradlew clean
cd ..
npx expo prebuild --clean
```

**Configuration Issues**:
- Verify `google-services.json` is in `android/app/` directory
- Check package name matches Firebase configuration
- Ensure Google Services plugin is applied

### 4. Data Validation

#### Event Name Validation
```typescript
// Verify event name format
const validateEventName = (eventName: string) => {
  // Must be snake_case
  const isValid = /^[a-z_]+$/.test(eventName);
  console.log(`Event ${eventName} valid:`, isValid);
};
```

#### Parameter Validation
```typescript
// Verify parameter types
const validateParams = (params: Record<string, any>) => {
  Object.entries(params).forEach(([key, value]) => {
    const isValid = typeof value === 'string' ||
                   typeof value === 'number' ||
                   typeof value === 'boolean';
    console.log(`Param ${key}:`, isValid ? 'Valid' : 'Invalid');
  });
};
```

### 5. Performance Considerations

#### Batch Event Logging
```typescript
// Log multiple events efficiently
const logOnboardingSequence = async (steps: OnboardingStep[]) => {
  const promises = steps.map(step =>
    logOnboardingEvent('ONBOARDING_STEP_COMPLETED', {
      [ANALYTICS_PARAMS.STEP_NUMBER]: step.number,
      [ANALYTICS_PARAMS.STEP_NAME]: step.name
    })
  );
  await Promise.all(promises);
};
```

#### Async Error Handling
```typescript
// Non-blocking analytics logging
const logEventSafe = async (eventName: string, params?: any) => {
  try {
    await logOnboardingEvent(eventName, params);
  } catch (error) {
    // Silent failure - analytics shouldn't block app functionality
    console.error('Analytics failed silently:', error);
  }
};
```

---

## Best Practices

### 1. Event Naming
- Use **snake_case** for all event names
- Be descriptive but concise
- Use consistent prefixes (e.g., `onboarding_`, `quiz_`)
- Avoid Firebase reserved event names

### 2. Parameter Design
- Use primitive types only (string, number, boolean)
- Include relevant context (who, what, where, when)
- Use consistent parameter names across events
- Predefine common parameter values

### 3. User Privacy
- Never log PII (personally identifiable information)
- Reset user identification on logout
- Use user properties for persistent attributes
- Follow GDPR and privacy regulations

### 4. Event Timing
- Log events immediately after user action
- Don't wait for async operations to complete
- Use try/catch to prevent analytics from blocking UX
- Log both success and failure states

### 5. Maintenance
- Keep event constants updated
- Document new events in this file
- Review Firebase dashboard regularly
- Clean up unused events periodically

---

## Appendix

### A. Quick Reference

#### Import Statements
```typescript
// Analytics service
import {
  logOnboardingEvent,
  logSubscriptionEvent,
  identifyUser,
  resetUser,
  ANALYTICS_PARAMS,
  PARAM_VALUES
} from '@/services/analytics';

// Event constants
import { ANALYTICS_EVENTS } from '@/constants/analyticsEvents';
```

#### Common Patterns
```typescript
// Simple event
await logOnboardingEvent('EVENT_NAME');

// Event with parameters
await logOnboardingEvent('EVENT_NAME', {
  [ANALYTICS_PARAMS.PARAM_NAME]: 'value'
});

// User identification
await identifyUser(userId, { email, name });

// User reset
await resetUser();
```

### B. Event Category Mapping

| Category | Event Prefix | Service Function |
|----------|-------------|------------------|
| Onboarding | `onboarding_*` | `logOnboardingEvent()` |
| Signup | `signup_*` | `logOnboardingEvent()` |
| Course | `course_*` | `logOnboardingEvent()` |
| Lesson | `lesson_*` | `logOnboardingEvent()` |
| Quiz | `quiz_*` | `logOnboardingEvent()` |
| Content | `content_*` | `logOnboardingEvent()` |
| Subscription | `subscription_*` | `logSubscriptionEvent()` |
| Paywall | `paywall_*` | `logSubscriptionEvent()` |
| Engagement | `streak_*`, `daily_*` | `logOnboardingEvent()` |

### C. Parameter Type Reference

| Parameter | Type | Example |
|-----------|------|---------|
| `grade_level` | string | `'10th Grade'` |
| `subject` | string | `'Mathematics'` |
| `step_number` | number | `1` |
| `lesson_count` | number | `5` |
| `is_correct` | boolean | `true` |
| `score` | number | `85` |
| `price` | number | `9.99` |
| `error_type` | string | `'network_error'` |

### D. Firebase Analytics Links

- [Firebase Console](https://console.firebase.google.com/)
- [Analytics Documentation](https://firebase.google.com/docs/analytics)
- [Event Logging Guide](https://firebase.google.com/docs/analytics/events)
- [User Properties](https://firebase.google.com/docs/analytics/user-properties)

### E. EAS Insights Links

- [EAS Dashboard](https://expo.dev)
- [EAS Insights Documentation](https://docs.expo.dev/eas/insights/)
- [Expo Analytics Guide](https://docs.expo.dev/versions/latest/sdk/analytics/)

---

## Support & Maintenance

### Getting Help

1. **Firebase Support**: [Firebase Support Console](https://firebase.google.com/support/)
2. **Expo Support**: [Expo Forums](https://forums.expo.dev/)
3. **React Native Firebase**: [GitHub Issues](https://github.com/invertase/react-native-firebase/issues)

### Regular Maintenance Tasks

- **Monthly**: Review Firebase dashboard for unusual patterns
- **Quarterly**: Clean up unused events and parameters
- **Annually**: Review and update analytics strategy

### Documentation Updates

Update this document when:
- Adding new event categories
- Changing service layer architecture
- Updating platform configurations
- Modifying user identification flow

---

**Last Updated**: 2026-05-29
**Version**: 1.0.0
**Maintainer**: Learnrithm Development Team