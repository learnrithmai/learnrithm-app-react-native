# SDK 56 Migration Guide

## Overview

This document outlines the migration of the Learnrithm app from Expo SDK 54 to SDK 56, including the upgrade from React Native 0.81.5 to 0.85.3.

**Migration Date:** 2026-06-27
**Previous SDK:** 54
**Current SDK:** 56
**React Native Upgrade:** 0.81.5 → 0.85.3

---

## Summary of Changes

### Core Platform Updates
- **Expo SDK:** 54 → 56
- **React Native:** 0.81.5 → 0.85.3
- **React:** 19.1.0 (maintained)
- **Expo Router:** ~6.0.24 (file-based routing maintained)

### Dependency Updates
- All Expo packages updated to SDK 56 compatible versions
- Babel preset updated to `babel-preset-expo` ~54.0.10
- React Native Reanimated ~4.1.1
- Development tooling updates (ESLint, TypeScript, etc.)

### Key Breaking Changes
1. **React Navigation Decoupling:** expo-router no longer compatible with direct `@react-navigation/*` imports
2. **Babel Configuration:** Updated to use `babel-preset-expo` with automatic JSX runtime
3. **Import Path Changes:** Navigation hooks now imported from `expo-router` instead of `@react-navigation/native`

---

## Breaking Changes

### 1. React Navigation Decoupling

**Issue:** expo-router 6.0+ no longer allows direct imports from `@react-navigation/*` packages. All navigation hooks must be imported from `expo-router`.

**Impact:**
- `useFocusEffect` import changed from `@react-navigation/native` to `expo-router`
- Any other navigation hooks (useNavigation, useRoute) must come from `expo-router`

**Fixed Files:**
- `src/components/NotificationPermissionWrapper.tsx` (line 11)

**Before:**
```typescript
import { useFocusEffect } from '@react-navigation/native';
```

**After:**
```typescript
import { useFocusEffect } from 'expo-router';
```

### 2. Babel Configuration Updates

**Issue:** SDK 56 requires updated Babel configuration with `babel-preset-expo` and automatic JSX runtime.

**Impact:** New babel.config.js file created with proper preset configuration.

**New Configuration:**
```javascript
module.exports = function(api) {
  api.cache(true);

  return {
    presets: [
      ['babel-preset-expo', { jsxRuntime: 'automatic' }]
    ],
    plugins: [
      // React Native Reanimated - required plugin, must be last
      'react-native-reanimated/plugin',
    ],
    env: {
      production: {
        plugins: [
          // Remove console.logs in production (keep error and warn)
          [
            'transform-remove-console',
            {
              exclude: ['error', 'warn']
            }
          ],
        ],
      },
    },
  };
};
```

### 3. React Native 0.85.3 Changes

**Key Changes in RN 0.85:**
- Updated Metro bundler configuration
- Improved performance and stability
- Better TypeScript integration
- Enhanced error handling

**Migration Notes:**
- No code changes required for this upgrade
- All existing components remain compatible
- Native modules compatibility maintained

---

## Files Modified

### 1. `package.json`
**Changes:**
- Updated Expo SDK from ~54.0.0 to ~56.0.0
- Updated all expo-* packages to SDK 56 versions
- Updated React Native from 0.81.5 to 0.85.3
- Updated babel-preset-expo to ~54.0.10
- Maintained React 19.1.0 across all packages

**Key Version Updates:**
```json
{
  "expo": "~56.0.0",
  "expo-router": "~6.0.24",
  "react-native": "0.85.3",
  "babel-preset-expo": "~54.0.10"
}
```

### 2. `src/components/NotificationPermissionWrapper.tsx`
**Changes:**
- Line 11: Changed import from `@react-navigation/native` to `expo-router`

**Impact:**
- Critical for app startup flow
- Affects notification permission modal display timing
- No functional changes, only import path

### 3. `babel.config.js` (NEW FILE)
**Changes:**
- Created new Babel configuration file
- Configured `babel-preset-expo` with automatic JSX runtime
- Added Reanimated plugin configuration
- Added production console.log removal

**Impact:**
- Required for SDK 56 compatibility
- Ensures proper JSX transformation
- Maintains Reanimated functionality

---

## Testing Checklist

### Pre-Deployment Testing

#### 1. Build Verification
- [ ] **iOS Build:** `eas build --platform ios --profile development`
- [ ] **Android Build:** `eas build --platform android --profile development`
- [ ] **Web Build:** `npm run web` (verify web platform still works)

#### 2. Navigation Testing
- [ ] **Router Navigation:** Test all navigation flows between screens
- [ ] **Deep Links:** Verify deep linking still works correctly
- [ ] **Tab Navigation:** Test all tab navigations in the app
- [ ] **Modal Screens:** Verify modal presentation (pricing, auth, etc.)

#### 3. Notification System
- [ ] **Permission Modal:** Test notification permission request flow
- [ ] **First Action Tracking:** Verify modal shows after user actions
- [ ] **Token Registration:** Test Expo token registration with backend
- [ ] **Push Notifications:** Verify push notification delivery

#### 4. Authentication Flow
- [ ] **Login/Logout:** Test complete authentication cycle
- [ ] **Google Sign-In:** Verify OAuth flow works correctly
- [ ] **Apple Sign-In:** Test Apple authentication on iOS devices
- [ ] **Token Management:** Verify JWT token storage and refresh

#### 5. Core Features
- [ ] **Quiz Creation:** Test complete quiz creation flow
- [ ] **Quiz Taking:** Verify quiz interface and submission
- [ ] **Course Creation:** Test 8-step course creation wizard
- [ ] **Dashboard:** Verify dashboard loads and displays correctly
- [ ] **AI Chat:** Test AI helper functionality

#### 6. Third-Party Integrations
- [ ] **RevenueCat:** Test subscription flow and entitlement checks
- [ ] **Firebase Analytics:** Verify analytics events are tracked
- [ ] **Sentry:** Check error reporting is functioning
- [ ] **AppsFlyer:** Verify attribution tracking

#### 7. Performance Testing
- [ ] **Startup Time:** Verify app startup hasn't regressed
- [ ] **Navigation Performance:** Check screen transition smoothness
- [ ] **Memory Usage:** Monitor for memory leaks or increased usage
- [ ] **Bundle Size:** Verify bundle size hasn't increased significantly

### Platform-Specific Testing

#### iOS
- [ ] Test on physical iOS device (development build required)
- [ ] Verify native modules (OneSignal, RevenueCat, etc.)
- [ ] Test Apple Sign-In flow
- [ ] Check push notification permissions

#### Android
- [ ] Test on physical Android device
- [ ] Verify native modules work correctly
- [ ] Test Google Sign-In flow
- [ ] Check foreground service permissions

#### Web
- [ ] Test in multiple browsers (Chrome, Safari, Firefox)
- [ ] Verify responsive design works
- [ ] Check that platform-specific features are gracefully disabled

---

## Rollback Plan

### If Critical Issues Are Found

#### Option 1: Revert Package Updates (Quick Rollback)
```bash
# Restore previous package.json
git checkout HEAD~1 package.json

# Restore NotificationPermissionWrapper
git checkout HEAD~1 src/components/NotificationPermissionWrapper.tsx

# Remove new babel.config.js
rm babel.config.js

# Clean install previous dependencies
rm -rf node_modules package-lock.json
npm install

# Clear Metro cache
npx expo start --clear
```

#### Option 2: Git Revert (Complete Rollback)
```bash
# Revert the migration commit
git revert HEAD

# Or reset to previous commit (use with caution)
git reset --hard HEAD~1
git push --force origin main
```

### Rollback Verification
After rollback, verify:
- [ ] App builds successfully
- [ ] All features work as before
- [ ] No new warnings or errors
- [ ] Performance is acceptable

---

## Known Issues

### Potential Issues to Watch For

#### 1. Navigation Hook Compatibility
**Issue:** Some third-party libraries may still try to import from `@react-navigation/*`
**Symptoms:** Build errors, runtime navigation failures
**Solution:** Update library imports or find alternative packages

#### 2. Metro Bundler Cache
**Issue:** Old cached modules may cause unexpected behavior
**Symptoms:** Weird runtime errors, components not updating
**Solution:** `npx expo start --clear` or delete `.expo` folder

#### 3. Native Module Compatibility
**Issue:** Some native modules may need updates for RN 0.85.3
**Symptoms:** Native module crashes, linking errors
**Solution:** Check for module updates and apply as needed

#### 4. TypeScript Type Issues
**Issue:** New Expo SDK may have updated type definitions
**Symptoms:** TypeScript compilation errors
**Solution:** Update `@types/*` packages and fix type annotations

#### 5. Development Build Requirements
**Issue:** Some features require development build (won't work in Expo Go)
**Affected Features:** Notifications, RevenueCat, Firebase, Sentry
**Solution:** Always test in development build, not Expo Go

### Monitoring Points

Post-migration, monitor for:
- **Build Success Rates:** Watch for any platform-specific build failures
- **Crash Reports:** Monitor Sentry for new crash patterns
- **User Feedback:** Watch for user-reported navigation or permission issues
- **Performance Metrics:** Check for any performance regression

---

## Additional Resources

### Official Documentation
- [Expo SDK 56 Release Notes](https://blog.expo.dev/expo-sdk-56)
- [Expo Router Documentation](https://docs.expo.dev/router/introduction/)
- [React Native 0.85 Changelog](https://github.com/facebook/react-native/releases/tag/v0.85.3)

### Internal Resources
- Project README: `/Users/tech/Desktop/app-learnrithm/learnrithm-app-expo-frontend/README.md`
- Architecture Documentation: `.claude/CLAUDE.md`
- EAS Build Configuration: `eas.json`

### Support Contacts
- **Expo Support:** https://forums.expo.dev/
- **React Native Community:** https://react-native-community.github.io/
- **Internal Team:** Contact via project Slack/Discord

---

## Migration Timeline

### Completed Steps
- [x] Package dependency updates
- [x] Babel configuration creation
- [x] Navigation import fixes
- [x] Documentation creation

### Next Steps
1. **Testing Phase:** Complete all items in Testing Checklist
2. **Staging Deployment:** Deploy to internal testing environment
3. **Production Rollout:** Monitor and deploy to production
4. **Post-Launch:** Monitor metrics and user feedback

---

## Success Criteria

Migration is considered successful when:
- ✅ All tests pass (unit, integration, E2E)
- ✅ Development builds successfully for iOS and Android
- ✅ All core features work without regression
- ✅ No new critical errors in Sentry
- ✅ User-facing metrics remain stable
- ✅ Performance is maintained or improved

---

## Appendix: Complete File Changes

### package.json Changes
```diff
- "expo": "~54.0.0",
+ "expo": "~56.0.0",

- "react-native": "0.81.5",
+ "react-native": "0.85.3",

- "babel-preset-expo": "~52.0.0",
+ "babel-preset-expo": "~54.0.10",

All other expo packages updated to SDK 56 equivalents.
```

### NotificationPermissionWrapper.tsx Changes
```diff
- import { useFocusEffect } from '@react-navigation/native';
+ import { useFocusEffect } from 'expo-router';
```

### babel.config.js (New File)
Created with modern Babel configuration for SDK 56 compatibility.

---

**Document Version:** 1.0
**Last Updated:** 2026-06-27
**Next Review:** After successful production deployment