# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Learnrithm is a React Native mobile application for AI-powered educational content (quizzes, courses, assignments). The app uses Expo Router for file-based routing, integrates with multiple third-party services (OneSignal, RevenueCat, AppsFlyer, Firebase, Sentry), and connects to a backend API at `api.learnrithm.com`.

## Development Commands

```bash
# Start development server
npm start

# Platform-specific development
npm run android    # Android emulator/device
npm run ios        # iOS simulator/device (requires dev build)
npm run web        # Web browser

# Code quality
npm run lint

# Testing
npm run test              # Run all tests
npm run test:watch       # Watch mode
npm run test:coverage     # With coverage

# Build with EAS
eas build --platform ios --profile development    # Development build
eas build --platform ios --profile preview        # Preview/internal
eas build --platform ios --profile production     # App Store
eas build --platform android --profile production # Play Store
```

## Architecture Overview

### App Structure (Expo Router)

The app uses Expo Router's file-based routing system:
- `src/app/_layout.tsx` - Root layout with all context providers
- `src/app/index.tsx` - Landing/redirect screen
- `src/app/auth/` - Authentication flow screens
- `src/app/dashboard.tsx` - Main dashboard
- `src/app/quiz/` - Quiz creation and taking
- `src/app/quiz-result/` - Quiz results display
- `src/app/courses.tsx` - Course listing
- `src/app/course/` - Course detail screens
- `src/app/assignments/` - Assignment management
- `src/app/ai-helper/` - AI chat interface
- `src/app/pricing/` - Subscription/upgrade screens
- `src/app/profile.tsx` - User profile
- `src/app/settings.tsx` - App settings
- `src/app/test-notifications.tsx` - Notification testing (dev only)

### Context Provider Hierarchy

All state is managed through nested context providers in `_layout.tsx`:
1. **AuthProvider** - Authentication state, user data, token management
2. **OnboardingProvider** - Basic onboarding flow
3. **GamifiedOnboardingProvider** - Enhanced onboarding with gamification
4. **CourseCreationProvider** - 8-step course creation wizard
5. **GamificationProvider** - Points, streaks, levels, badges

Access via custom hooks: `useAuth()`, `useOnboarding()`, `useGamifiedOnboarding()`, `useCourseCreation()`, `useGamification()`

### API Client Architecture

Centralized axios client in `src/lib/api/client.ts`:
- **Base URL**: `process.env.EXPO_PUBLIC_API_URL` (default: production API)
- **Timeout**: 90 seconds (extended for AI operations)
- **Token Management**: Auto-adds JWT from AsyncStorage (`auth_access_token`)
- **Error Handling**: Centralized with Sentry integration
- **Quiz API**: `quizApi` object with session/quiz/question methods
- **Course API**: Course CRUD operations
- **Assignment API**: `assignmentApi` for assignment submission/results

Specialized API clients:
- `authService.tsx` - Authentication (login, register, OAuth)
- `oauthService.tsx` - Google OAuth flow
- `appleSignInService.tsx` - Apple Sign-In
- `chatService.ts` - AI chat conversations
- `aiApi.ts` - AI service endpoints

### Third-Party Services (src/services/)

- **oneSignal.ts** - Push notifications initialization and handling
- **revenuecat.ts** - Subscription management (Pro tier)
- **appsflyer.ts** - Mobile attribution tracking
- **firebaseAnalytics.ts** - Firebase Analytics events
- **analytics.ts** - Centralized analytics interface
- **att.ts** - App Tracking Transparency (iOS)

### Sentry Integration

- **Initialization**: `src/lib/sentry/index.ts` - Called on app startup
- **User Context**: `src/lib/sentry/userContext.ts` - User ID and subscription tracking
- **Error Boundary**: `src/components/SentryErrorBoundary.tsx`
- **Navigation Tracking**: `src/hooks/useSentryNavigationTracking.ts`

## Environment Configuration

Required environment variables (`.env` file):
```bash
EXPO_PUBLIC_API_URL=https://api.learnrithm.com/api/v2
EXPO_PUBLIC_REVENUECAT_IOS_API_KEY=appl_XXXXXXXXXX
EXPO_PUBLIC_REVENUECAT_ANDROID_API_KEY=goog_XXXXXXXXXX
EXPO_PUBLIC_REVENUECAT_ENTITLEMENT_ID=pro
EXPO_PUBLIC_ONESIGNAL_APP_ID=your-onesignal-app-id
EXPO_PUBLIC_APPSFLYER_DEV_KEY=your-dev-key
EXPO_PUBLIC_APPSFLYER_APP_ID=your-app-id
EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID=your-google-client-id
EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID=your-ios-client-id
EXPO_PUBLIC_APPLE_TEAM_ID=your-apple-team-id
EXPO_PUBLIC_PRIVACY_POLICY_URL=https://learnrithm.com/privacy
EXPO_PUBLIC_TERMS_OF_SERVICE_URL=https://learnrithm.com/terms
EXPO_PUBLIC_APP_STORE_URL=https://apps.apple.com/app/learnrithm-ai/idXXXXXXXXXX
EXPO_PUBLIC_SUPPORT_EMAIL=support@learnrithm.com
```

## Key Features & Workflows

### Authentication Flow
1. **Sign In**: User enters credentials → `authService.login()` → API returns JWT + user data
2. **Token Storage**: Stored in AsyncStorage (`auth_access_token`, `auth_refresh_token`, `auth_user_data`)
3. **Auto-Login**: On app start, check for existing token → validate → restore session
4. **OAuth**: Google/Apple Sign-In flows through respective services
5. **Logout**: Clear AsyncStorage, reset all providers, redirect to auth

### Apple Sign-In Flow
Apple Sign-In is handled via `expo-apple-authentication`:
- **iOS Native**: Uses `AppleAuthenticationButton` from `expo-apple-authentication`
- **Android Support**: Fallback to email/password or other OAuth
- **Token Exchange**: Apple ID token is sent to backend for validation
- **User Creation**: Backend creates user if not exists, maps `appleId` to user
- **Service**: `src/services/appleSignInService.tsx` handles the flow

### RevenueCat Integration
RevenueCat manages subscriptions:
- **Entitlement ID**: `pro` - Pro tier access
- **Offerings**: Configured in RevenueCat dashboard
- **Purchase Flow**: `src/services/revenuecat.ts` wraps Purchases SDK
- **Webhook Sync**: Backend receives RevenueCat webhooks to update user subscription status
- **Free Tier Limits**: Usage tracked in backend, enforced via `/user/usage` endpoint

### SecureStore Patterns
Sensitive data stored in SecureStore (`expo-secure-store`):
- **Keys**: `auth_access_token`, `auth_refresh_token`, `auth_user_data`
- **Alternative**: AsyncStorage for non-sensitive data
- **Access**: Wrapped in `src/lib/secureStore.ts` helper functions

### Quiz System
- **Creation**: Upload document → Generate AI questions → Create session
- **Session Code**: Share code for students to join
- **Taking**: Students enter code → Start quiz → Submit answers
- **Results**: Display score, accuracy, leaderboard, AI analysis

### Course Creation (8-Step Wizard)
1. Subject selection
2. Focus areas (multi-select)
3. Education level
4. Difficulty level
5. Country selection
6. School name
7. Curriculum type
8. Learning materials upload

### Subscription (RevenueCat)
- Free tier with usage limits
- Pro tier via RevenueCat (entitlement ID: `pro`)
- Usage stats fetched from `/user/usage` endpoint

## Testing

```bash
# Run tests
npm run test

# Watch mode
npm run test:watch

# Coverage report
npm run test:coverage
```

Tests are located in `src/components/__tests__/` and `src/utils/__tests__/`. Uses Jest with ts-jest preset.

## Important Notes

- **iOS Development Builds**: Required for native modules (OneSignal, RevenueCat, etc.) - cannot use Expo Go
- **API Timeouts**: AI operations can take 30-60 seconds, timeout is set to 90 seconds
- **Token Refresh**: If 401 errors occur, check AsyncStorage for valid token
- **File Uploads**: Use FormData for document uploads in quiz creation
- **Multi-platform**: Supports iOS, Android, and Web via platform-specific extensions (`.web.tsx`, `.ios.tsx`, `.android.tsx`)

## Build Configuration (EAS)

Build profiles defined in `eas.json`:
- **development**: Development build with simulator disabled, cache disabled (for iOS)
- **preview**: Internal distribution for testing
- **production**: Store distribution with auto-incrementing version numbers

## Common Issues

- **OneSignal Not Working**: Ensure development build, check app group configuration in iOS entitlements
- **RevenueCat Issues**: Verify API keys match platform (iOS/Android), entitlement ID is `pro`
- **Google Sign-In**: Check client IDs match platform (web vs iOS)
- **Build Failures**: Try `eas build --platform ios --profile development --local` for faster debugging
- **Apple Sign-In**: Ensure Apple Developer account has Sign In with Apple enabled, Team ID matches env var
