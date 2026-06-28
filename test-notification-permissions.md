# NotificationPermissionWrapper Test Plan

## Overview
This test plan covers comprehensive testing of the `NotificationPermissionWrapper` component after the recent update that replaced `@react-navigation/native` with `expo-router` imports. This component is critical for user onboarding and notification permission management.

**Component Location:** `/src/components/NotificationPermissionWrapper.tsx`

**Recent Changes:**
- Replaced `useFocusEffect` import from `@react-navigation/native` to `expo-router`
- Maintains all existing functionality while fixing import compatibility

---

## Test Environment Setup

### Prerequisites
- Development build running on iOS and Android devices/simulators
- Test user accounts available (for multi-user testing)
- Ability to clear app data between tests
- Access to AsyncStorage inspection tools

### Test Tools
- React Native Debugger for AsyncStorage inspection
- Expo Dev Tools for console log monitoring
- Platform simulators (iOS Simulator, Android Emulator)

---

## Test Scenarios

### 1. useFocusEffect Hook Integration

**Objective:** Verify the expo-router import works correctly and the hook functions as expected.

#### Test Steps
1. Launch the app with a fresh installation
2. Navigate through different screens using expo-router navigation
3. Monitor console logs for focus effect triggers
4. Verify that `checkPermissionStatus()` and `checkFirstActionCompleted()` are called on screen focus
5. Navigate away from screens and back to verify cleanup functions execute

#### Expected Behavior
- `useFocusEffect` from expo-router should be imported successfully
- Functions should execute every time a screen comes into focus
- Cleanup function should clear timeouts when screen loses focus
- No import errors or runtime exceptions

#### Verification Methods
- Console logs showing `[NotificationWrapper]` messages on screen focus
- No errors in React Native console or Expo Dev Tools
- Timeout cleanup works when navigating away from screens
- App remains stable during navigation

---

### 2. Permission Modal Display

**Objective:** Test that the modal appears after the first user action is completed.

#### Test Steps
1. Start with fresh app installation (clear AsyncStorage)
2. Complete first action in the app (start quiz, create course, etc.)
3. Wait for platform-specific delay (0ms iOS, 500ms Android)
4. Verify modal appears with correct messaging
5. Check that modal only appears once per session

#### Expected Behavior
- Modal should appear after first action completion
- Modal should display message: "Stay in the loop with notifications about your courses, quizzes, and learning progress!"
- Modal should have three buttons: Enable, Disable, Dismiss
- Modal should not appear multiple times in same session
- `firstActionType` and `firstActionId` should be tracked correctly

#### Verification Methods
- Visual confirmation of modal appearance
- Console logs showing `[NotificationWrapper] Showing permission modal after first action`
- AsyncStorage contains `firstActionCompleted: true` with action details
- Modal state management prevents duplicate displays

---

### 3. iOS vs Android Platform-Specific Delays

**Objective:** Test platform-specific timing for modal display (0ms iOS, 500ms Android).

#### Test Steps - iOS
1. Run app on iOS simulator/device
2. Complete first action to trigger modal
3. Measure time from action completion to modal appearance
4. Verify immediate display (no noticeable delay)

#### Test Steps - Android
1. Run app on Android emulator/device
2. Complete first action to trigger modal
3. Measure time from action completion to modal appearance
4. Verify 500ms delay is respected

#### Expected Behavior
- **iOS:** Modal appears immediately (0ms delay) after first action
- **Android:** Modal appears after 500ms delay for smoother transition
- Platform detection works correctly via `Platform.OS`
- No visual glitches or timing issues on either platform

#### Verification Methods
- Stopwatch measurement of modal appearance timing
- Console logs showing platform-specific delay value
- Visual inspection of modal transition smoothness
- Platform detection code in component: `const showDelay = Platform.OS === 'ios' ? 0 : 500;`

---

### 4. Permission Granted Flow

**Objective:** Test successful permission granting and token storage.

#### Test Steps
1. Trigger permission modal display
2. Click "Enable" button on modal
3. Grant system permission when prompted
4. Verify token is generated and stored
5. Check that modal closes and preference is saved
6. Verify permission status updates to 'granted'

#### Expected Behavior
- System permission prompt appears
- When granted, token is generated via `useExpoNotifications` hook
- Token is logged: `[Expo] Permission granted, token: [token]`
- AsyncStorage contains `{ status: 'granted' }`
- Modal closes immediately
- `permissionStatus` state updates to 'granted'
- Modal does not appear again on subsequent app launches
- Token is registered with backend via auth state

#### Verification Methods
- Console logs showing permission grant success
- AsyncStorage inspection for `expo_token` and `PERMISSION_MODAL_STORAGE_KEY`
- Re-launch app to verify modal doesn't appear again
- Check notification settings to verify permission is granted
- Monitor network requests for token registration

---

### 5. Permission Declined Flow

**Objective:** Test permission rejection handling and permanent denial scenarios.

#### Test Steps - Standard Decline
1. Trigger permission modal display
2. Click "Disable" button on modal
3. Verify permission status updates to 'declined'
4. Check that preference is persisted

#### Test Steps - Permanent Denial (iOS/Android)
1. Previously decline permissions twice (platform-dependent)
2. Trigger permission modal display again
3. Click "Enable" button
4. Verify permanent denial is detected
5. Check that appropriate UI is shown for permanent denial

#### Expected Behavior
- **Standard Decline:**
  - Modal closes immediately
  - AsyncStorage contains `{ status: 'declined' }`
  - `permissionStatus` updates to 'declined'
  - Console log: `[Expo] Permission declined by user`

- **Permanent Denial:**
  - `isPermanentlyDenied` state is set to true
  - Special UI is shown in modal with instructions to open settings
  - Console log: `[Expo] Permissions permanently denied`
  - AsyncStorage contains `{ status: 'declined' }`

#### Verification Methods
- Console logs showing decline vs permanent denial
- AsyncStorage inspection for status values
- Visual confirmation of permanent denial UI
- Test that declining doesn't crash the app
- Verify modal doesn't reappear after decline

---

### 6. Dismissed State Persistence

**Objective:** Test that dismissed preferences persist across app sessions.

#### Test Steps
1. Trigger permission modal display
2. Click "Dismiss" button on modal
3. Verify modal closes and dismissed state is saved
4. Completely close and relaunch the app
5. Complete another first action
6. Verify modal does not appear again

#### Expected Behavior
- Modal closes immediately when dismissed
- `PERMISSION_DISMISSED_KEY` is set to 'true' in AsyncStorage
- `permissionStatus` updates to 'dismissed'
- Console log: `[Expo] Permission modal dismissed`
- Modal does not appear on subsequent app launches or actions
- Dismissed state persists until AsyncStorage is cleared

#### Verification Methods
- AsyncStorage inspection for `PERMISSION_DISMISSED_KEY = 'true'`
- Re-launch app multiple times to verify persistence
- Check that `checkPermissionStatus()` respects dismissed state
- Console logs showing modal is skipped due to dismissed state
- Verify other app functionality continues normally

---

### 7. Multi-User Protection

**Objective:** Test that permission data clears on logout to prevent cross-user data leakage.

#### Test Steps
1. Login as User A and complete first action
2. Grant or dismiss notification permissions
3. Verify permission data is stored for User A
4. Logout of User A
5. Verify AsyncStorage is cleared (expo_token, pending_token_upload, firstActionCompletion)
6. Login as User B
7. Verify no permission data from User A is present
8. Complete first action as User B
9. Verify permission flow starts fresh for User B

#### Expected Behavior
- **On Logout:**
  - `expo_token` is removed from AsyncStorage
  - `pending_token_upload` is removed from AsyncStorage
  - `clearFirstActionCompletion()` is called
  - Console log: `[NotificationWrapper] Cleared first action data on logout`

- **On New User Login:**
  - No residual permission data from previous user
  - First action detection starts fresh
  - Modal appears appropriately for new user
  - No cross-user data contamination

#### Verification Methods
- AsyncStorage inspection before/after logout
- Console logs showing cleanup on logout
- Test with multiple user accounts in sequence
- Verify no sensitive data leaks between users
- Check that permission flow is independent per user

---

## Regression Tests

### Import Compatibility
- Verify no runtime errors from `useFocusEffect` import change
- Test on both iOS and Android platforms
- Verify TypeScript compilation succeeds
- Check that expo-router is properly installed

### Existing Functionality
- All previous notification permission flows still work
- AsyncStorage keys remain unchanged
- Permission states persist correctly
- Modal behavior is consistent with previous version

---

## Edge Cases

### Network Issues
- Test permission flow with poor network connectivity
- Verify token upload retry logic works
- Check that offline state doesn't crash the app

### Rapid Navigation
- Navigate quickly between screens while modal is scheduled
- Verify timeout cleanup prevents duplicate modals
- Test that rapid focus changes don't cause memory leaks

### AsyncStorage Failures
- Test behavior if AsyncStorage operations fail
- Verify graceful error handling
- Check that app doesn't crash on storage errors

### Background/Foreground
- Put app in background while modal is scheduled
- Return to app and verify modal appears correctly
- Test that cleanup functions execute on app background

---

## Test Execution Checklist

### Pre-Test Setup
- [ ] Clear AsyncStorage on test device
- [ ] Ensure development build is latest version
- [ ] Have test user accounts ready
- [ ] Enable console log monitoring
- [ ] Prepare test data measurement tools

### Test Execution
- [ ] Test Scenario 1: useFocusEffect hook integration
- [ ] Test Scenario 2: Permission modal display
- [ ] Test Scenario 3: Platform-specific delays (iOS & Android)
- [ ] Test Scenario 4: Permission granted flow
- [ ] Test Scenario 5: Permission declined flow
- [ ] Test Scenario 6: Dismissed state persistence
- [ ] Test Scenario 7: Multi-user protection
- [ ] Execute regression tests
- [ ] Test edge cases

### Post-Test Verification
- [ ] All console logs captured and reviewed
- [ ] AsyncStorage state documented
- [ ] Any failures logged with reproduction steps
- [ ] Performance metrics recorded (timing tests)
- [ ] Platform differences documented

---

## Success Criteria

### Critical (Must Pass)
- ✅ useFocusEffect import from expo-router works without errors
- ✅ Modal displays correctly after first action on both platforms
- ✅ Permission granted flow stores token and updates state
- ✅ Permission declined flow handles both temporary and permanent denial
- ✅ Dismissed state persists across app sessions
- ✅ Multi-user data clears on logout

### Important (Should Pass)
- ✅ Platform-specific delays work correctly (0ms iOS, 500ms Android)
- ✅ No duplicate modal displays in same session
- ✅ Cleanup functions execute properly on navigation
- ✅ AsyncStorage operations don't crash the app

### Nice to Have
- ✅ Smooth modal transitions on both platforms
- ✅ Console logs provide clear debugging information
- ✅ Edge cases are handled gracefully

---

## Known Issues & Limitations

### Platform Differences
- iOS and Android have different permission dialogs
- Permanent denial detection varies by platform
- System settings navigation differs by platform

### Testing Limitations
- Cannot fully simulate system permission dialogs in automated tests
- Platform-specific timing may vary based on device performance
- AsyncStorage inspection requires development tools

---

## Test Reporting

### Bug Report Template
```
**Scenario:** [Test scenario name]
**Platform:** [iOS/Android]
**Device:** [Device model and OS version]
**Steps to Reproduce:**
1. [Step 1]
2. [Step 2]
**Expected Behavior:** [What should happen]
**Actual Behavior:** [What actually happened]
**Console Logs:** [Relevant logs]
**AsyncStorage State:** [Storage keys and values]
```

### Success Report Template
```
**Scenario:** [Test scenario name]
**Platform:** [iOS/Android]
**Verification Methods:** [How verification was performed]
**Results:** [Pass/Fail with details]
**Notes:** [Any additional observations]
```

---

## Conclusion

This comprehensive test plan ensures that the `NotificationPermissionWrapper` component works correctly after the expo-router import change. The testing approach covers all critical user flows while verifying backward compatibility and multi-user safety.

**Component Criticality:** HIGH - This component is essential for user onboarding and notification functionality

**Risk Level:** MEDIUM - Import changes are generally safe, but hook behavior must be verified

**Recommendation:** Execute all test scenarios on both iOS and Android before releasing to production.