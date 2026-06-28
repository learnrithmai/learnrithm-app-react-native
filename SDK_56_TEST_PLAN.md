# SDK 56 Migration Testing Plan

**Project:** Learnrithm AI
**Migration Target:** Expo SDK 56
**Date:** 2026-06-27
**Status:** Ready for Testing

## Test Environment Setup

### Prerequisites
- [ ] Development build installed on physical iOS device
- [ ] Development build installed on physical Android device
- [ ] Simulators/Emulators configured for both platforms
- [ ] Environment variables properly configured
- [ ] Backend API accessible (`api.learnrithm.com`)
- [ ] Test accounts created for authentication flows

### Test Devices
- **iOS:** iPhone 12+ (iOS 15+), iPad (optional)
- **Android:** Various Android versions (API 21+)
- **Web:** Modern browsers (Chrome, Safari, Firefox)

---

## 1. Navigation Testing (expo-router)

### 1.1 File-based Routing
- [ ] **Test Case:** Navigate to all defined routes
  - **Expected:** All routes accessible without errors
  - **Test Routes:** `/dashboard`, `/courses`, `/profile`, `/settings`, `/pricing`, `/quiz/*`, `/course/*`
  - **Actual:** __________

- [ ] **Test Case:** Dynamic routes with parameters
  - **Expected:** Dynamic routes properly parse parameters
  - **Test Routes:** `/course/detail/[id]`, `/course/quiz/[quizId]`, `/course/certificate/[courseId]`
  - **Actual:** __________

### 1.2 Navigation State & Focus Effects
- [ ] **Test Case:** `useFocusEffect` replacements work correctly
  - **Expected:** Components refresh when screen gains focus
  - **Test Screens:** Quiz lists, course details, profile updates
  - **Actual:** __________

- [ ] **Test Case:** Navigation stack persistence
  - **Expected:** Back navigation restores previous state
  - **Test:** Navigate deep into nested screens, go back multiple times
  - **Actual:** __________

### 1.3 Deep Linking
- [ ] **Test Case:** Universal links work on both platforms
  - **Expected:** Deep links open correct screens
  - **Test URLs:** `learnrithm://dashboard`, `learnrithm://course/123`
  - **Actual:** __________

### Edge Cases
- [ ] Navigate to undefined routes → Should show 404 or redirect
- [ ] Rapid navigation between screens → Should not crash
- [ ] Navigation during offline mode → Should show appropriate error

---

## 2. Notifications (expo-notifications)

### 2.1 Permission Flows
- [ ] **Test Case:** Initial permission request on iOS
  - **Expected:** System permission dialog appears, grant/deny handled correctly
  - **Test:** Fresh install, trigger first permission request
  - **Actual:** __________

- [ ] **Test Case:** Android notification permissions
  - **Expected:** POST_NOTIFICATIONS permission handled properly
  - **Test:** First app launch on Android 13+
  - **Actual:** __________

### 2.2 Token Registration
- [ ] **Test Case:** Expo token registration on app start
  - **Expected:** Token registered with backend via `/notifications/expo-token`
  - **Test:** Login, check network requests for token registration
  - **Actual:** __________

- [ ] **Test Case:** Token refresh handling
  - **Expected:** New token registered when app updates
  - **Test:** Clear token cache, restart app
  - **Actual:** __________

### 2.3 Notification Reception
- [ ] **Test Case:** Receive push notification while app is foreground
  - **Expected:** In-app notification displayed, proper UI handling
  - **Test:** Send test notification from backend
  - **Actual:** __________

- [ ] **Test Case:** Receive push notification while app is background
  - **Expected:** System notification displayed, tap opens correct screen
  - **Test:** Background app, send notification
  - **Actual:** __________

- [ ] **Test Case:** Receive push notification while app is closed
  - **Expected:** System notification displayed, tap opens app to correct screen
  - **Test:** Force close app, send notification
  - **Actual:** __________

### 2.4 Notification Taps
- [ ] **Test Case:** Tap notification navigates to correct screen
  - **Expected:** Deep link navigation with proper context
  - **Test:** Tap various notification types (quiz, course, etc.)
  - **Actual:** __________

### 2.5 Quiz-Specific Notifications
- [ ] **Test Case:** Streak reminder notifications
  - **Expected:** Streak reminders sent at correct times
  - **Test:** Schedule streak reminder, wait for notification
  - **Actual:** __________

- [ ] **Test Case:** Quiz invitation notifications
  - **Expected:** Quiz invites properly formatted and actionable
  - **Test:** Create quiz with invite, check recipient's notification
  - **Actual:** __________

### Edge Cases
- [ ] Permission denied → Should fallback gracefully
- [ ] Network timeout during token registration → Should queue retry
- [ ] Invalid notification data → Should not crash app

---

## 3. Authentication

### 3.1 Email/Password Authentication
- [ ] **Test Case:** Successful login with valid credentials
  - **Expected:** JWT token stored, user redirected to dashboard
  - **Test:** Login with test account
  - **Actual:** __________

- [ ] **Test Case:** Failed login with invalid credentials
  - **Expected:** Error message displayed, no redirect
  - **Test:** Login with wrong password
  - **Actual:** __________

- [ ] **Test Case:** Token refresh on expiry
  - **Expected:** Access token refreshed without user action
  - **Test:** Use expired token, verify automatic refresh
  - **Actual:** __________

### 3.2 Google Sign-In
- [ ] **Test Case:** Google Sign-In on iOS
  - **Expected:** OAuth flow completes, user logged in
  - **Test:** Tap Google Sign-In button, complete OAuth
  - **Actual:** __________

- [ ] **Test Case:** Google Sign-In on Android
  - **Expected:** Native Google Sign-In flow completes
  - **Test:** Tap Google Sign-In button on Android
  - **Actual:** __________

- [ ] **Test Case:** Google Sign-In cancellation
  - **Expected:** Returns to auth screen without error
  - **Test:** Start Google Sign-In, cancel during flow
  - **Actual:** __________

### 3.3 Apple Sign-In
- [ ] **Test Case:** Apple Sign-In on iOS
  - **Expected:** Native Apple Sign-In flow completes
  - **Test:** Tap Apple Sign-In button, complete OAuth
  - **Actual:** __________

- [ ] **Test Case:** Apple Sign-In on Android
  - **Expected:** Fallback to other auth methods or hidden
  - **Test:** Check Apple Sign-In button visibility on Android
  - **Actual:** __________

- [ ] **Test Case:** Apple Sign-In email masking
  - **Expected:** Masked email handled correctly
  - **Test:** Sign in with hidden email
  - **Actual:** __________

### 3.4 Session Persistence
- [ ] **Test Case:** Auto-login on app restart
  - **Expected:** User automatically logged in with valid token
  - **Test:** Close and reopen app
  - **Actual:** __________

- [ ] **Test Case:** Logout clears all data
  - **Expected:** All tokens cleared, redirects to auth screen
  - **Test:** Logout, check AsyncStorage for tokens
  - **Actual:** __________

### Edge Cases
- [ ] Network error during login → Should show appropriate error
- [ ] Invalid OAuth tokens → Should fallback gracefully
- [ ] Concurrent login attempts → Should handle race conditions

---

## 4. Gamification System

### 4.1 Streaks
- [ ] **Test Case:** Daily streak calculation
  - **Expected:** Streak increments on daily activity
  - **Test:** Complete quiz two days in a row, check streak count
  - **Actual:** __________

- [ ] **Test Case:** Streak reset on missed day
  - **Expected:** Streak resets to 0 or 1 after inactivity
  - **Test:** Skip a day, check streak count
  - **Actual:** __________

- [ ] **Test Case:** Streak reminder triggers
  - **Expected:** Reminder sent when streak at risk
  - **Test:** Set streak reminder, verify notification
  - **Actual:** __________

### 4.2 Points & Levels
- [ ] **Test Case:** Points awarded correctly
  - **Expected:** Points increase after completing activities
  - **Test:** Complete quiz, check points increase
  - **Actual:** __________

- [ ] **Test Case:** Level-up detection
  - **Expected:** User level increases at threshold
  - **Test:** Reach point threshold, check level update
  - **Actual:** __________

- [ ] **Test Case:** Points persistence
  - **Expected:** Points sync with backend and persist
  - **Test:** Earn points, restart app, verify points saved
  - **Actual:** __________

### 4.3 Badges
- [ ] **Test Case:** Badge unlock conditions
  - **Expected:** Badges awarded when criteria met
  - **Test:** Complete badge requirements, check badge awarded
  - **Actual:** __________

- [ ] **Test Case:** Badge display in profile
  - **Expected:** Unlocked badges visible in profile
  - **Test:** Check profile badge display
  - **Actual:** __________

### 4.4 Quiz Functionality
- [ ] **Test Case:** Quiz creation flow
  - **Expected:** 8-step wizard completes successfully
  - **Test:** Create quiz through all steps
  - **Actual:** __________

- [ ] **Test Case:** Quiz taking flow
  - **Expected:** Quiz questions load and submit correctly
  - **Test:** Take quiz, submit answers
  - **Actual:** __________

- [ ] **Test Case:** Quiz results display
  - **Expected:** Results show score, accuracy, leaderboard
  - **Test:** Complete quiz, view results screen
  - **Actual:** __________

- [ ] **Test Case:** Quiz session codes
  - **Expected:** Session codes work for joining quizzes
  - **Test:** Create quiz, share code, join with code
  - **Actual:** __________

### Edge Cases
- [ ] Cheat detection → Should flag suspicious behavior
- [ ] Network timeout during quiz → Should save progress
- [ ] Concurrent quiz attempts → Should handle properly

---

## 5. Third-Party Services

### 5.1 Firebase Integration
- [ ] **Test Case:** Firebase Analytics events
  - **Expected:** Analytics events logged correctly
  - **Test:** Perform actions, check Firebase console for events
  - **Actual:** __________

- [ ] **Test Case:** Firebase initialization
  - **Expected:** Firebase initializes without errors
  - **Test:** Check console for Firebase initialization logs
  - **Actual:** __________

### 5.2 RevenueCat (Subscriptions)
- [ ] **Test Case:** RevenueCat initialization
  - **Expected:** RevenueCat SDK initializes with API keys
  - **Test:** Check RevenueCat configuration
  - **Actual:** __________

- [ ] **Test Case:** Subscription purchase flow
  - **Expected:** Purchase flow completes, entitlement granted
  - **Test:** Purchase Pro subscription, verify entitlement
  - **Actual:** __________

- [ ] **Test Case:** Entitlement checking
  - **Expected:** Pro features unlocked with active subscription
  - **Test:** Check pro features with active subscription
  - **Actual:** __________

- [ ] **Test Case:** Subscription status sync
  - **Expected:** Subscription status synced with backend
  - **Test:** Purchase subscription, check backend webhook
  - **Actual:** __________

### 5.3 Sentry Integration
- [ ] **Test Case:** Sentry initialization
  - **Expected:** Sentry initializes with project config
  - **Test:** Check Sentry initialization logs
  - **Actual:** __________

- [ ] **Test Case:** Error tracking
  - **Expected:** Errors sent to Sentry dashboard
  - **Test:** Trigger error, check Sentry for error report
  - **Actual:** __________

- [ ] **Test Case:** User context tracking
  - **Expected:** User ID and subscription tracked in Sentry
  - **Test:** Login, check Sentry user context
  - **Actual:** __________

- [ ] **Test Case:** Navigation tracking
  - **Expected:** Screen changes tracked in Sentry
  - **Test:** Navigate screens, check Sentry breadcrumbs
  - **Actual:** __________

### 5.4 AppsFlyer Integration
- [ ] **Test Case:** AppsFlyer initialization
  - **Expected:** AppsFlyer SDK initializes correctly
  - **Test:** Check AppsFlyer configuration
  - **Actual:** __________

- [ ] **Test Case:** Attribution tracking
  - **Expected:** Install attribution tracked correctly
  - **Test:** Fresh install, check AppsFlyer dashboard
  - **Actual:** __________

- [ ] **Test Case:** Deep link handling
  - **Expected:** AppsFlyer deep links open correct screens
  - **Test:** Use AppsFlyer deep link, verify navigation
  - **Actual:** __________

- [ ] **Test Case:** ATT (App Tracking Transparency) on iOS
  - **Expected:** ATT dialog shown, choice respected
  - **Test:** Fresh install, check ATT dialog
  - **Actual:** __________

### Edge Cases
- [ ] Service initialization failures → Should fallback gracefully
- [ ] Network issues → Should queue events for retry
- [ ] Invalid credentials → Should log errors without crashing

---

## 6. UI Components

### 6.1 SafeAreaContext
- [ ] **Test Case:** Safe areas respected on notched devices
  - **Expected:** Content avoids notches and system UI
  - **Test:** Check layout on iPhone X+ and Android notched devices
  - **Actual:** __________

- [ ] **Test Case:** Safe area in landscape orientation
  - **Expected:** Content adjusts to landscape safe areas
  - **Test:** Rotate device to landscape
  - **Actual:** __________

### 6.2 Gesture Handlers
- [ ] **Test Case:** Swipe gestures work correctly
  - **Expected:** Swipes trigger intended actions
  - **Test:** Swipe back, swipe to refresh, etc.
  - **Actual:** __________

- [ ] **Test Case:** Pan gestures in quizzes
  - **Expected:** Quiz cards swipe smoothly
  - **Test:** Swipe quiz cards
  - **Actual:** __________

- [ ] **Test Case:** Pinch gestures for zooming
  - **Expected:** Content zooms when pinch gesture used
  - **Test:** Pinch to zoom images/documents
  - **Actual:** __________

### 6.3 NativeWind (Tailwind CSS)
- [ ] **Test Case:** Tailwind classes apply correctly
  - **Expected:** Styled components render with correct styles
  - **Test:** Check various styled components
  - **Actual:** __________

- [ ] **Test Case:** Platform-specific styles
  - **Expected:** Platform-specific extensions work (.ios.tsx, .android.tsx)
  - **Test:** Check platform-specific files
  - **Actual:** __________

### 6.4 Status Bar
- [ ] **Test Case:** Status bar style
  - **Expected:** Status bar visible with correct style
  - **Test:** Check status bar in different screens
  - **Actual:** __________

### Edge Cases
- [ ] Gesture conflicts → Should prioritize correct gesture
- [ ] Style overrides → Should merge correctly
- [ ] Safe area violations → Should not overlap system UI

---

## 7. Platform-Specific Testing

### 7.1 iOS-Specific Features
- [ ] **Test Case:** Dynamic Type support
  - **Expected:** Text scales with system font size
  - **Test:** Change iOS font size settings
  - **Actual:** __________

- [ ] **Test Case:** iOS Spotlight search
  - **Expected:** App content searchable in Spotlight
  - **Test:** Search for app content in Spotlight
  - **Actual:** __________

- [ ] **Test Case:** iOS Background Modes
  - **Expected:** Background fetch and notifications work
  - **Test:** Background app, trigger background fetch
  - **Actual:** __________

### 7.2 Android-Specific Features
- [ ] **Test Case:** Android permissions flow
  - **Expected:** Runtime permissions requested properly
  - **Test:** Check Android permission dialogs
  - **Actual:** __________

- [ ] **Test Case:** Android back button handling
  - **Expected:** Back button navigates correctly
  - **Test:** Use hardware back button
  - **Actual:** __________

- [ ] **Test Case:** Android notification channels
  - **Expected:** Notifications categorized properly
  - **Test:** Check Android notification settings
  - **Actual:** __________

- [ ] **Test Case:** Android foreground service
  - **Expected:** Foreground service notifications work
  - **Test:** Trigger foreground service
  - **Actual:** __________

### 7.3 Web Platform
- [ ] **Test Case:** Web navigation works
  - **Expected:** Browser navigation integrates with app
  - **Test:** Navigate using browser back/forward
  - **Actual:** __________

- [ ] **Test Case:** Responsive design
  - **Expected:** Layout adapts to different screen sizes
  - **Test:** Resize browser window
  - **Actual:** __________

### Edge Cases
- [ ] Platform-specific bugs → Should fallback gracefully
- [ ] API version mismatches → Should check platform capabilities
- [ ] Feature parity → Should maintain consistent UX

---

## 8. Build & Performance

### 8.1 Build Performance
- [ ] **Test Case:** Development build time
  - **Expected:** Build completes in reasonable time
  - **Test:** Time development build process
  - **Actual:** __________

- [ ] **Test Case:** Production build time
  - **Expected:** Production build completes without errors
  - **Test:** Time production build process
  - **Actual:** __________

- [ ] **Test Case:** Bundle size analysis
  - **Expected:** Bundle size optimized, no major bloat
  - **Test:** Analyze bundle size
  - **Actual:** __________

### 8.2 Runtime Performance
- [ ] **Test Case:** App startup time
  - **Expected:** App launches within acceptable time
  - **Test:** Measure time from tap to interactive
  - **Actual:** __________

- [ ] **Test Case:** Screen transition performance
  - **Expected:** Smooth transitions without lag
  - **Test:** Navigate between screens, check for jank
  - **Actual:** __________

- [ ] **Test Case:** Memory usage
  - **Expected:** Memory usage stable, no leaks
  - **Test:** Monitor memory usage over time
  - **Actual:** __________

- [ ] **Test Case:** CPU usage
  - **Expected:** CPU usage efficient, no excessive drain
  - **Test:** Monitor CPU usage during typical actions
  - **Actual:** __________

### 8.3 Network Performance
- [ ] **Test Case:** API response times
  - **Expected:** API calls complete within reasonable time
  - **Test:** Measure typical API call durations
  - **Actual:** __________

- [ ] **Test Case:** Offline handling
  - **Expected:** App handles offline mode gracefully
  - **Test:** Enable airplane mode, use app
  - **Actual:** __________

- [ ] **Test Case:** Network timeout handling
  - **Expected:** Timeouts handled without crashes
  - **Test:** Trigger network timeout
  - **Actual:** __________

### 8.4 SDK 56 Improvements
- [ ] **Test Case:** React Native 0.81.5 improvements
  - **Expected:** Performance gains from new RN version
  - **Test:** Compare performance with previous SDK
  - **Actual:** __________

- [ ] **Test Case:** React 19.2.3 improvements
  - **Expected:** React 19 features working correctly
  - **Test:** Use React 19 features if implemented
  - **Actual:** __________

- [ ] **Test Case:** expo-router 56.2.11 improvements
  - **Expected:** Router performance and features improved
  - **Test:** Test new router features
  - **Actual:** __________

### Edge Cases
- [ ] Low memory situations → Should handle gracefully
- [ ] Poor network conditions → Should show appropriate loading states
- [ ] High CPU load → Should not become unresponsive

---

## 9. Regression Testing

### 9.1 Critical User Flows
- [ ] **Test Case:** Complete onboarding flow
  - **Expected:** New user onboarding completes successfully
  - **Test:** Go through entire onboarding process
  - **Actual:** __________

- [ ] **Test Case:** Create and take a quiz
  - **Expected:** Quiz creation and taking work end-to-end
  - **Test:** Create quiz, take quiz, view results
  - **Actual:** __________

- [ ] **Test Case:** Browse and enroll in courses
  - **Expected:** Course browsing and enrollment work
  - **Test:** Browse courses, enroll in one
  - **Actual:** __________

- [ ] **Test Case:** Upgrade to Pro subscription
  - **Expected:** Subscription upgrade completes successfully
  - **Test:** Upgrade to Pro, verify features
  - **Actual:** __________

### 9.2 Data Persistence
- [ ] **Test Case:** AsyncStorage persistence
  - **Expected:** Data persists across app restarts
  - **Test:** Save data, restart app, verify persistence
  - **Actual:** __________

- [ ] **Test Case:** SecureStore persistence
  - **Expected:** Sensitive data stored securely
  - **Test:** Store tokens, verify they persist securely
  - **Actual:** __________

### 9.3 Error Handling
- [ ] **Test Case:** API error responses
  - **Expected:** Errors shown to user appropriately
  - **Test:** Trigger API error, check error display
  - **Actual:** __________

- [ ] **Test Case:** Network failures
  - **Expected:** Network errors handled gracefully
  - **Test:** Disconnect network, use app
  - **Actual:** __________

- [ ] **Test Case:** Crash recovery
  - **Expected:** App recovers from crashes gracefully
  - **Test:** Crash app intentionally, restart
  - **Actual:** __________

### Edge Cases
- [ ] Data corruption → Should handle gracefully
- [ ] Migration from previous version → Should work correctly
- [ ] Concurrent operations → Should handle race conditions

---

## 10. Internationalization (i18n)

### 10.1 Language Support
- [ ] **Test Case:** Language switching
  - **Expected:** App language changes correctly
  - **Test:** Switch languages in settings
  - **Actual:** __________

- [ ] **Test Case:** RTL language support
  - **Expected:** RTL languages display correctly
  - **Test:** Switch to Arabic if supported
  - **Actual:** __________

- [ ] **Test Case:** Missing translations
  - **Expected:** Missing translations show fallback
  - **Test:** Check for missing translation keys
  - **Actual:** __________

### 10.2 Localization
- [ ] **Test Case:** Date/time formatting
  - **Expected:** Dates formatted for locale
  - **Test:** Check date formats in different locales
  - **Actual:** __________

- [ ] **Test Case:** Number formatting
  - **Expected:** Numbers formatted for locale
  - **Test:** Check number formats in different locales
  - **Actual:** __________

### Edge Cases
- [ ] Language file loading errors → Should fallback gracefully
- [ ] Missing pluralizations → Should handle singular/plural correctly

---

## Test Execution Summary

### Pre-Migration Baseline
- [ ] Establish performance baseline before migration
- [ ] Document existing bugs/issues
- [ ] Create screenshot library for UI comparison

### Test Execution
- **Tester:** _______________________
- **Date:** _______________________
- **Device/Platform:** _______________________
- **Build Version:** _______________________

### Results Summary
- **Total Test Cases:** _____
- **Passed:** _____
- **Failed:** _____
- **Blocked:** _____
- **Skipped:** _____

### Critical Issues Found
1. _______________________
2. _______________________
3. _______________________

### Migration Status
- [ ] **Migration Complete:** All tests pass, no critical issues
- [ ] **Migration Complete with Issues:** Tests pass but minor issues exist
- [ ] **Migration Incomplete:** Critical issues block release
- [ ] **Migration Blocked:** Major issues require rollback

### Notes & Observings
___________________________________________________________________________________
___________________________________________________________________________________
___________________________________________________________________________________

---

## Quick Reference: Common Issues

### SDK 56 Known Issues
- **React 19 Changes:** Check for breaking changes in React 19 APIs
- **Navigation:** Verify expo-router URL routing patterns
- **Notifications:** Check expo-notifications permission changes
- **Safe Areas:** Verify SafeAreaContext compatibility

### Common Fix Patterns
- **Import errors:** Update deprecated imports
- **Navigation issues:** Check router configuration
- **Permission issues:** Verify platform-specific permission handling
- **Build issues:** Clean build cache, reinstall dependencies

### Debug Commands
```bash
# Clear cache
npm start -- --clear

# Reset project
npm run reset-project

# Reinstall dependencies
rm -rf node_modules && npm install

# Check native module compatibility
npx expo-doctor

# Build logs
eas build --platform ios --profile development --local
```

---

**Test Plan Version:** 1.0
**Last Updated:** 2026-06-27
**Next Review:** After SDK 56 migration complete