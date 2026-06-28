# SDK 56 Migration Rollback Procedures

**Project:** Learnrithm AI
**Migration Target:** Expo SDK 56
**Document Version:** 1.0
**Last Updated:** 2026-06-27

---

## Overview

This document provides comprehensive rollback procedures for the SDK 56 migration in case of critical issues. Three rollback levels are defined, ranging from quick package reversion to emergency git reset.

### Pre-Migration State

**Pre-Migration Commit:** `bd1fcdd` (Update app.json)
**Migration Date:** 2026-06-27
**Previous SDK:** 54
**Target SDK:** 56
**Previous React Native:** 0.81.5
**Target React Native:** 0.85.3

### Files Modified During Migration

1. **package.json** - Dependency updates (expo packages, React Native, React)
2. **src/components/NotificationPermissionWrapper.tsx** - Import path change
3. **src/components/quiz/QuizStreakTracker.tsx** - Duplicate export fix
4. **src/lib/sentry/index.ts** - SDK 56 compatibility updates
5. **babel.config.js** - New Babel configuration file

### Key Dependency Changes

**Core Platform:**
- Expo: ~54.0.35 → ~56.0.0
- React Native: 0.81.5 → 0.85.3
- React: 19.1.0 → 19.2.3
- expo-router: ~6.0.24 → ~56.2.11

**Key Packages:**
- @sentry/react-native: ~7.2.0 → ^8.16.0
- babel-preset-expo: ~54.0.10 → ~56.0.15
- react-native-purchases: ^10.1.0 → ^10.4.0
- All expo-* packages updated to SDK 56 equivalents

---

## Level 1: Quick Rollback (Package Reversion)

**Use Case:** Minor issues detected during testing, no code changes needed
**Estimated Time:** 5-10 minutes
**Data Loss:** None (if no uncommitted changes)
**Risk Level:** Low

### What Gets Reverted

- package.json dependency versions
- node_modules and package-lock.json
- Metro bundler cache

### Commands

```bash
# 1. Revert package.json to previous commit
git checkout HEAD -- package.json

# 2. Remove new Babel configuration (if it exists)
rm -f babel.config.js

# 3. Clean install previous dependencies
rm -rf node_modules package-lock.json
npm install

# 4. Clear Metro bundler cache
npx expo start --clear

# 5. Verify the rollback
npm run lint
npm run test
```

### Verification Steps

1. **Check package.json:**
```bash
# Verify Expo SDK is back to 54
grep "expo.*54" package.json

# Verify React Native is back to 0.81.5
grep "react-native.*0.81.5" package.json
```

2. **Check dependencies:**
```bash
# Verify no SDK 56 packages installed
npm list | grep "56\|0.85.3"
# Should return empty or show conflicts
```

3. **Test basic functionality:**
```bash
# Start development server
npm start

# Run tests
npm run test

# Check for compilation errors
npm run lint
```

4. **Verify app builds:**
```bash
# iOS development build
eas build --platform ios --profile development

# Android development build
eas build --platform android --profile development
```

### Success Criteria

- ✅ package.json shows SDK 54 versions
- ✅ npm install completes without errors
- ✅ Development server starts successfully
- ✅ All tests pass
- ✅ No compilation or runtime errors
- ✅ App builds for iOS and Android

### Common Issues & Fixes

**Issue:** `npm install` fails with dependency conflicts
**Fix:** Delete `node_modules` and `package-lock.json`, run `npm install --force`

**Issue:** Metro bundler cache issues
**Fix:** Delete `.expo` folder and run `npx expo start --clear`

**Issue:** TypeScript errors after rollback
**Fix:** Restart TypeScript server in IDE or run `npx tsc --noEmit`

---

## Level 2: Complete Rollback (Git Revert)

**Use Case:** Migration issues affecting core functionality, code changes need reverting
**Estimated Time:** 15-20 minutes
**Data Loss:** Uncommitted changes only
**Risk Level:** Medium

### What Gets Reverted

- All migration-related code changes
- package.json modifications
- New files created during migration
- Any migration commits made

### Commands

```bash
# 1. Identify migration commit (assuming migration was committed)
git log --oneline -10

# 2. Revert the migration commit (creates new commit)
# Replace <migration-commit-hash> with actual commit hash
git revert <migration-commit-hash> --no-edit

# If migration wasn't committed, discard staged/unstaged changes:
# git restore package.json src/components/NotificationPermissionWrapper.tsx
# git restore src/components/quiz/QuizStreakTracker.tsx
# git restore src/lib/sentry/index.ts
# rm -f babel.config.js

# 3. Clean install dependencies
rm -rf node_modules package-lock.json
npm install

# 4. Clear all caches
npx expo start --clear
rm -rf .expo

# 5. Verify the rollback
git status
git diff HEAD~1

# 6. Test the application
npm run test
npm run lint
npm start
```

### Alternative: Interactive Revert

```bash
# Use interactive revert to select specific changes
git revert -i HEAD~1

# In the interactive editor:
# - Choose 'revert' for migration changes
# - Choose 'drop' for changes you want to keep
# - Save and close

# Follow with clean install
rm -rf node_modules package-lock.json
npm install
```

### Verification Steps

1. **Check git status:**
```bash
# Should show revert commit as latest
git log --oneline -3

# No migration files should be present
git status
```

2. **Verify file contents:**
```bash
# Check NotificationPermissionWrapper import
grep "useFocusEffect" src/components/NotificationPermissionWrapper.tsx
# Should show: import { useFocusEffect } from '@react-navigation/native';

# Check package.json versions
cat package.json | grep -E "expo|react-native"
# Should show SDK 54 versions
```

3. **Verify new files removed:**
```bash
# babel.config.js should be removed
ls babel.config.js
# Should return: No such file or directory
```

4. **Test core functionality:**
```bash
# Run test suite
npm run test:coverage

# Start dev server
npm start

# Test on device if available
eas build --platform ios --profile development
```

### Success Criteria

- ✅ Git log shows revert commit
- ✅ All migration files reverted or removed
- ✅ No SDK 56 dependencies in package.json
- ✅ All tests pass
- ✅ App builds and runs without errors
- ✅ No TypeScript compilation errors
- ✅ Development server starts cleanly

### Common Issues & Fixes

**Issue:** Revert creates merge conflicts
**Fix:**
```bash
# Abort the revert
git revert --abort

# Try manual file restoration
git checkout HEAD~1 -- package.json
git checkout HEAD~1 -- src/components/NotificationPermissionWrapper.tsx
# ... for other files
```

**Issue:** Dependencies still showing SDK 56 versions
**Fix:**
```bash
# Force reinstall
rm -rf node_modules package-lock.json
npm cache clean --force
npm install
```

**Issue:** Tests failing after revert
**Fix:**
```bash
# Clear Jest cache
npm run test -- --clearCache

# Update test snapshots if needed
npm run test -- -u
```

---

## Level 3: Emergency Rollback (Force Reset)

**Use Case:** Critical production issues, immediate rollback required
**Estimated Time:** 10-15 minutes
**Data Loss:** ALL uncommitted and committed changes after reference point
**Risk Level:** High

### What Gets Reverted

- Entire repository state to pre-migration commit
- All changes made since reference commit
- ALL uncommitted work (must be backed up first)
- Remote repository state (requires force push)

### Commands

```bash
# ⚠️  WARNING: This will destroy all work since the reference commit
# ⚠️  Backup current work first if needed:

# Optional: Create backup branch
git branch backup-branch-$(date +%Y%m%d)

# 1. Hard reset to pre-migration commit
git reset --hard bd1fcdd

# 2. Clean all untracked files and directories
git clean -fd

# 3. Remove node_modules and package-lock.json
rm -rf node_modules package-lock.json

# 4. Clear all caches
rm -rf .expo
npm cache clean --force

# 5. Fresh install of dependencies
npm install

# 6. Clear Metro bundler cache
npx expo start --clear

# 7. If remote needs reverting (use with extreme caution)
git push origin main --force

# 8. Verify repository state
git log --oneline -5
git status
```

### Post-Rollback Verification

```bash
# 1. Verify commit hash
git rev-parse HEAD
# Should return: bd1fcdd5f37ead5652d3bbc5a5be979ff4e03dd6

# 2. Check package.json
cat package.json | grep -E "expo.*54|react-native.*0.81.5"
# Should show SDK 54 versions

# 3. Verify no migration files exist
ls babel.config.js 2>/dev/null
# Should return: No such file or directory

# 4. Check imports are reverted
grep "useFocusEffect" src/components/NotificationPermissionWrapper.tsx
# Should show: @react-navigation/native import

# 5. Run comprehensive tests
npm run test:coverage
npm run lint

# 6. Verify app builds
eas build --platform ios --profile development
eas build --platform android --profile development

# 7. Check remote state (if force pushed)
git log origin/main --oneline -3
```

### Success Criteria

- ✅ Repository state exactly matches pre-migration commit
- ✅ No migration-related files or changes present
- ✅ All dependencies at SDK 54 versions
- ✅ All tests pass
- ✅ App builds successfully for all platforms
- ✅ Remote repository matches local (if force pushed)
- ✅ No merge conflicts or errors

### Recovery from Accidental Reset

```bash
# If you accidentally reset and need to recover work:

# 1. Check reflog for lost commits
git reflog

# 2. Find the commit you want to recover
# git show <commit-hash> to verify

# 3. Reset to the recovered commit
git reset --hard <recovered-commit-hash>

# 4. Or create a new branch from the lost commit
git branch recovered-work <commit-hash>
git checkout recovered-work
```

### Common Issues & Fixes

**Issue:** Force push rejected by GitHub
**Fix:**
```bash
# If branch is protected, temporarily unprotect in GitHub settings
# Or contact repository admin to perform the rollback

# Alternative: Create revert commit instead
git revert --no-commit HEAD~1..HEAD
git commit -m "Emergency rollback: revert SDK 56 migration"
git push origin main
```

**Issue:** Team members have local migration changes
**Fix:**
```bash
# Coordinate with team to reset their local branches

# Team members should run:
git fetch origin
git reset --hard origin/main
rm -rf node_modules package-lock.json
npm install
```

**Issue:** CI/CD pipeline fails after rollback
**Fix:**
```bash
# Clear CI/CD caches if applicable
# Restart failed builds
# Verify environment variables match pre-migration state

# Check EAS build configuration
eas build:list
```

---

## Pre-Rollback Checklist

### Before Any Rollback

- [ ] **Backup Current State:** Create backup branch with timestamp
- [ ] **Document Issues:** Record what problems prompted the rollback
- [ ] **Notify Team:** Inform all developers about impending rollback
- [ ] **Check Uncommitted Work:** Save any important uncommitted changes
- [ ] **Verify Git Status:** Ensure clean working directory (or save changes)
- [ ] **Stop Development Servers:** Kill all running Metro/dev servers
- [ ] **Check Active Builds:** Cancel any in-progress EAS builds
- [ ] **Review Recent Commits:** Identify what will be lost in rollback

### Before Level 2 Rollback

- [ ] All Level 1 checks
- [ ] **Test Rollback Locally:** Test rollback on development machine first
- [ ] **Review Changed Files:** Identify which code changes will be lost
- [ ] **Check Database:** Verify no data-only migrations occurred
- [ ] **Review API Changes:** Check for any API version dependencies

### Before Level 3 Rollback

- [ ] All Level 1 and 2 checks
- [ ] **Team Approval:** Get approval from lead developer/architect
- [ ] **Check Remote Protection:** Verify force push is allowed
- [ ] **Review Branch Protection:** Temporarily disable if needed
- [ ] **Communicate Rollback:** Notify all stakeholders immediately
- [ ] **Plan Recovery:** Have plan for re-applying necessary fixes

---

## Post-Rollback Verification

### Application Functionality

```bash
# 1. Start development server
npm start

# 2. Run test suite
npm run test:coverage

# 3. Check for TypeScript errors
npx tsc --noEmit

# 4. Verify linting
npm run lint

# 5. Test on device (if available)
# For iOS:
npm run ios

# For Android:
npm run android

# For web:
npm run web
```

### Build Verification

```bash
# Test development builds
eas build --platform ios --profile development --local
eas build --platform android --profile development --local

# Verify build success in EAS dashboard
eas build:list
```

### Runtime Verification

**Manual Testing Checklist:**

- [ ] App launches without crashes
- [ ] Authentication flow works (login/logout)
- [ ] Navigation between screens functions correctly
- [ ] Notifications permissions requested properly
- [ ] Quiz creation and taking work
- [ ] Dashboard loads and displays data
- [ ] Third-party services initialize (Sentry, RevenueCat, etc.)
- [ ] No console errors or warnings
- [ ] Performance acceptable

### Automated Verification

```bash
# Run comprehensive test suite
npm run test:coverage

# Check test coverage report
open coverage/lcov-report/index.html

# Verify no new TypeScript errors
npx tsc --noEmit

# Check for runtime errors
npm start | tee startup.log
# Review startup.log for errors
```

---

## Rollback Decision Matrix

### When to Use Level 1 (Quick Rollback)

**Use Cases:**
- Dependency version conflicts during development
- Test failures related to package versions
- Build issues during development
- Minor compatibility issues with third-party packages

**Examples:**
- `npm install` fails with SDK 56 packages
- Specific Expo package has compatibility issue
- Metro bundler cache issues after upgrade

### When to Use Level 2 (Complete Rollback)

**Use Cases:**
- Code changes breaking core functionality
- Navigation issues after migration
- Third-party service integration failures
- TypeScript compilation errors that can't be easily fixed
- Runtime errors in critical user flows

**Examples:**
- Navigation hooks not working after expo-router update
- Sentry integration broken after SDK upgrade
- Notification system not functioning
- Authentication flow broken

### When to Use Level 3 (Emergency Rollback)

**Use Cases:**
- Production crashes after deployment
- Critical features completely non-functional
- Data corruption or loss issues
- Security vulnerabilities discovered
- Performance degradation making app unusable

**Examples:**
- App crashes on startup for all users
- Authentication completely broken
- Payment processing failures
- Data loss or corruption
- Critical security issues

---

## Rollback Communication Template

### Team Notification

**Subject:** SDK 56 Migration Rollback - [LEVEL]

**Team,**

A rollback of the SDK 56 migration is being initiated due to:
- [Issue description]

**Rollback Level:** [1/2/3]
**Estimated Time:** [time estimate]
**Impact:** [what functionality will be affected]
**Data Loss:** [yes/no - specify what data]

**Action Required:**
- [Specific actions team members need to take]

**Timeline:**
- Rollback starting: [timestamp]
- Expected completion: [timestamp]
- Development can resume: [timestamp]

**Recovery Plan:**
- [Next steps after rollback]

Contact [lead developer] for questions or concerns.

---

## Logging and Documentation

### Rollback Log Template

```markdown
## Rollback Log

**Date:** [YYYY-MM-DD HH:MM:SS]
**Performed By:** [name]
**Rollback Level:** [1/2/3]
**Reference Commit:** [commit hash]

### Issues Prompting Rollback
- [Issue 1]
- [Issue 2]
- [Issue 3]

### Rollback Process
- [ ] Backup created
- [ ] Team notified
- [ ] Rollback commands executed
- [ ] Dependencies reinstalled
- [ ] Verification tests run
- [ ] Rollback confirmed successful

### Issues Encountered During Rollback
- [Any issues that occurred during rollback process]

### Resolution
- [How issues were resolved]

### Post-Rollback Status
- Application functionality: [working/broken]
- Build status: [passing/failing]
- Test results: [passing/failing]
- Team notified: [yes/no]

### Next Steps
- [Recovery plan]
- [Root cause analysis plan]
- [Re-migration timeline if applicable]

### Lessons Learned
- [What went wrong]
- [How to prevent in future]
```

---

## Prevention of Future Rollback Needs

### Pre-Migration Testing

- [ ] Complete all items in SDK_56_TEST_PLAN.md
- [ ] Test on physical devices, not just simulators
- [ ] Test all third-party integrations
- [ ] Perform full E2E test suite
- [ ] Load test critical features
- [ ] Security audit of dependency changes

### Staged Rollout

1. **Internal Testing:** Test with development team for 1 week
2. **Beta Testing:** Roll out to beta users for 1 week
3. **Partial Production:** Roll out to 10% of users
4. **Full Production:** Gradual rollout to 100%

### Monitoring During Rollout

- [ ] Set up Sentry error monitoring alerts
- [ ] Monitor crash rates closely
- [ ] Track key user metrics (engagement, retention)
- [ ] Watch for performance degradation
- [ ] Monitor API error rates
- [ ] Check third-party service health

### Quick Rollback Triggers

Set up automated alerts for:
- Crash rate increase > 50%
- Error rate increase > 100%
- API timeout rate > 5%
- App startup time increase > 30%
- Critical feature failure rate > 10%

---

## Appendix: Quick Reference Commands

### Rollback Commands Summary

```bash
# Level 1: Quick Rollback
git checkout HEAD -- package.json
rm -f babel.config.js
rm -rf node_modules package-lock.json
npm install
npx expo start --clear

# Level 2: Complete Rollback
git revert <migration-commit> --no-edit
rm -rf node_modules package-lock.json
npm install
npx expo start --clear

# Level 3: Emergency Rollback
git reset --hard bd1fcdd
git clean -fd
rm -rf node_modules package-lock.json
npm install
npx expo start --clear
git push origin main --force
```

### Verification Commands

```bash
# Check versions
grep -E "expo.*54|react-native.*0.81.5" package.json

# Verify imports
grep "useFocusEffect" src/components/NotificationPermissionWrapper.tsx

# Check for new files
ls babel.config.js

# Run tests
npm run test:coverage

# Check builds
eas build --platform ios --profile development
```

### Cache Clearing Commands

```bash
# Metro bundler cache
npx expo start --clear

# Expo cache
rm -rf .expo

# npm cache
npm cache clean --force

# Node modules
rm -rf node_modules package-lock.json

# Watchman (if used)
watchman watch-del-all
```

---

## Support and Escalation

### Contact Information

**Lead Developer:** [contact information]
**DevOps Lead:** [contact information]
**Product Manager:** [contact information]

### External Resources

- **Expo Forums:** https://forums.expo.dev/
- **React Native Community:** https://react-native-community.github.io/
- **Expo Support:** https://expo.dev/support
- **React Native GitHub:** https://github.com/facebook/react-native/issues

### Internal Documentation

- Migration Guide: `SDK_56_MIGRATION.md`
- Test Plan: `SDK_56_TEST_PLAN.md`
- Architecture: `.claude/CLAUDE.md`
- README: `README.md`

---

**Document Status:** Ready for Production
**Next Review Date:** After successful SDK 56 deployment or rollback execution
**Maintenance Owner:** Development Team Lead

**Change Log:**
- 2026-06-27: Initial document creation for SDK 56 migration