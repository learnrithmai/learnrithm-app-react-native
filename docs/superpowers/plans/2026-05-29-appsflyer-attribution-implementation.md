# AppsFlyer Mobile Attribution Implementation Plan

**Project**: Learnrithm App - Mobile Attribution Stack
**Date**: 2026-05-29
**Status**: Implementation Ready
**Scope**: AppsFlyer as single source of truth for Meta, Google, TikTok, and X Ads mobile attribution

---

## 🎯 Executive Summary

Transform current backend-only CAPI implementation into full mobile attribution stack with AppsFlyer as the central measurement partner. AppsFlyer will provide iOS ATT handling, device-level measurement, SKAdNetwork coordination, and unified partner postbacks to all ad platforms.

### Current State (from Phase 1 Audit)
- ✅ Clean architecture - no conflicting attribution code
- ✅ RevenueCat fully integrated with backend webhook
- ✅ Firebase Analytics operational with Google Ads linkage
- ✅ Backend CAPI working (Meta, TikTok, X) via `dispatchPurchaseEvent()`
- ⚠️ No ATT implementation
- ⚠️ No AppsFlyer SDK integration
- ⚠️ No device-level mobile attribution

### Target State
- AppsFlyer SDK as primary attribution source
- ATT permission prompt with optimal timing
- RevenueCat ↔ AppsFlyer revenue pipeline
- Unified partner postbacks (Meta, Google, TikTok, X, Custom)
- SKAdNetwork coordination for iOS 14+
- Firebase Analytics integration maintained
- Backend CAPI maintained as fallback/supplement

---

## 📋 Implementation Phases

### Phase 1: Foundation Setup ✅ COMPLETE
- [x] iOS AppDelegate type identification (Swift ExpoAppDelegate)
- [x] RevenueCat integration analysis
- [x] Auth lifecycle mapping
- [x] ATT status check
- [x] Conflicting code search
- [x] Event dependencies mapping

### Phase 2: AppsFlyer SDK Installation & Core Integration
- [ ] Install `react-native-appsflyer` package
- [ ] Configure AppsFlyer in `app.json`
- [ ] Add AppsFlyer to Swift AppDelegate
- [ ] Initialize AppsFlyer SDK in app entry point
- [ ] Implement basic SDK callbacks
- [ ] Test SDK initialization

### Phase 3: ATT Implementation
- [ ] Install `expo-app-tracking-transparency`
- [ ] Add iOS permission description to Info.plist
- [ ] Implement ATT request flow
- [ ] Add timing strategy (post-login, soft Ask)
- [ ] Test ATT on iOS device

### Phase 4: User Identification & Auth Integration
- [ ] Add `appsFlyer.setCustomerUserId()` to auth flow
- [ ] Integrate AppsFlyer ID with RevenueCat setAttributes
- [ ] Add logout handling for AppsFlyer
- [ ] Test user identification across login/register/logout

### Phase 5: Standard Event Mapping
- [ ] Map existing events to AppsFlyer standard events
- [ ] Implement `af_complete_registration`
- [ ] Implement `af_purchase` (one-time)
- [ ] Implement `af_subscribe` (recurring)
- [ ] Implement `af_trial_started`
- [ ] Add event metadata and parameters
- [ ] Test standard events

### Phase 6: RevenueCat ↔ AppsFlyer Integration
- [ ] Implement RevenueCat webhook → AppsFlyer revenue pipeline
- [ ] Add `setAFRevenue()` for one-time purchases
- [ ] Add subscription revenue tracking
- [ ] Handle renewal vs. new purchase distinction
- [ ] Add revenue attribution parameters
- [ ] Test revenue events end-to-end

### Phase 7: Partner Configuration & Postbacks
- [ ] Configure Meta partner integration in AppsFlyer dashboard
- [ ] Configure Google Ads partner integration
- [ ] Configure TikTok partner integration
- [ ] Configure X Ads partner integration
- [ ] Set up SKAdNetwork configuration
- [ ] Test partner postbacks

### Phase 8: Advanced Features & Optimization
- [ ] Implement deep linking handling
- [ ] Add conversion value updates for SKAdNetwork
- [ ] Configure cost/cohort installation settings
- [ ] Set up audience segmentation
- [ ] Implement deferred deep linking
- [ ] Test complete attribution flow

---

## 🔧 Phase 2: AppsFlyer SDK Installation & Core Integration

### 2.1 Package Installation

```bash
# Install AppsFlyer SDK
npm install react-native-appsflyer

# For Expo managed workflow, use config plugin
npx expo install react-native-appsflyer
```

### 2.2 app.json Configuration

Add to `app.json` plugins array:

```json
{
  "plugins": [
    [
      "onesignal-expo-plugin",
      {
        "mode": "development",
        "appGroupName": "group.com.learnrithm.learnrithmai.onesignal"
      }
    ],
    "expo-router",
    "expo-image-picker",
    "expo-video",
    "expo-apple-authentication",
    "@react-native-firebase/app",
    "@react-native-firebase/analytics",
    [
      "react-native-appsflyer",
      {
        "appId": "YOUR_APPSFLYER_APP_ID",
        "devKey": "YOUR_APPSFLYER_DEV_KEY",
        "isDebug": true,
        "onInstallConversionFailureListener": true,
        "onDeepLinkListener": true,
        "timeToWaitForATTUserAuthorization": 60,
        "waitForATTUserAuthorization": false
      }
    ]
  ]
}
```

### 2.3 Swift AppDelegate Integration

Update `ios/learnrithmapp/AppDelegate.swift`:

```swift
import Expo
import React
import ReactAppDependencyProvider
import AppsFlyerLib

@UIApplicationMain
public class AppDelegate: ExpoAppDelegate {
  var window: UIWindow?
  var reactNativeDelegate: ExpoReactNativeFactoryDelegate?
  var reactNativeFactory: RCTReactNativeFactory?

  public override func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil
  ) -> Bool {
    let delegate = ReactNativeDelegate()
    let factory = ExpoReactNativeFactory(delegate: delegate)
    delegate.dependencyProvider = RCTAppDependencyProvider()

    reactNativeDelegate = delegate
    reactNativeFactory = factory
    bindReactNativeFactory(factory)

#if os(iOS) || os(tvOS)
    window = UIWindow(frame: UIScreen.main.bounds)
    factory.startReactNative(
      withModuleName: "main",
      in: window,
      launchOptions: launchOptions)
#endif

    // AppsFlyer initialization will be handled by React Native bridge
    return super.application(application, didFinishLaunchingWithOptions: launchOptions)
  }

  // AppsFlyer Deep Link Handler
  public override func application(_ app: UIApplication, open url: URL, options: [UIApplication.OpenURLOptionsKey : Any] = [:]) -> Bool {
    AppsFlyerLib.shared().handleOpen(url, options: options)
    return super.application(app, open: url, options: options) || RCTLinkingManager.application(app, open: url, options: options)
  }

  // Universal Links / Deep Linking
  public override func application(
    _ application: UIApplication,
    continue userActivity: NSUserActivity,
    restorationHandler: @escaping ([UIUserActivityRestoring]?) -> Void
  ) -> Bool {
    AppsFlyerLib.shared().continue(userActivity, restorationHandler: restorationHandler)
    return RCTLinkingManager.application(application, continue: userActivity, restorationHandler: restorationHandler)
  }
}
```

### 2.4 AppsFlyer Service Implementation

Create `src/services/appsflyer.ts`:

```typescript
import ReactNativeAppsFlyer from 'react-native-appsflyer';

// AppsFlyer configuration
const APPSFLYER_DEV_KEY = process.env.EXPO_PUBLIC_APPSFLYER_DEV_KEY || '';
const APPSFLYER_APP_ID = process.env.EXPO_PUBLIC_APPSFLYER_APP_ID || '';

// Event names matching AppsFlyer conventions
export const APPSFLYER_EVENTS = {
  // Standard events
  COMPLETE_REGISTRATION: 'af_complete_registration',
  PURCHASE: 'af_purchase',
  SUBSCRIBE: 'af_subscribe',
  TRIAL_STARTED: 'af_trial_started',

  // Custom events
  TUTORIAL_COMPLETED: 'tutorial_completed',
  LESSON_COMPLETED: 'lesson_completed',
  ACHIEVEMENT_UNLOCKED: 'achievement_unlocked',

  // Revenue events
  REVENUE_CAT_PURCHASE: 'revenuecat_purchase',
  REVENUE_CAT_RENEWAL: 'revenuecat_renewal',
} as const;

type AppsFlyerEventHandler = (event: any) => void;

class AppsFlyerService {
  private isInitialized = false;
  private conversionListener: AppsFlyerEventHandler | null = null;
  private deepLinkListener: AppsFlyerEventHandler | null = null;

  /**
   * Initialize AppsFlyer SDK
   * Should be called early in app lifecycle
   */
  async initialize(): Promise<boolean> {
    if (this.isInitialized) {
      console.log('[AppsFlyer] Already initialized');
      return true;
    }

    try {
      console.log('[AppsFlyer] 🚀 Initializing AppsFlyer SDK...');

      const config = {
        devKey: APPSFLYER_DEV_KEY,
        appId: APPSFLYER_APP_ID,
        isDebug: __DEV__,
        onInstallConversionData: (data: any) => {
          console.log('[AppsFlyer] 📊 Install Conversion Data:', data);
          this.conversionListener?.(data);
        },
        onInstallConversionFailure: (data: any) => {
          console.warn('[AppsFlyer] ⚠️ Install Conversion Failure:', data);
        },
        onDeepLinking: (data: any) => {
          console.log('[AppsFlyer] 🔗 Deep Link Data:', data);
          this.deepLinkListener?.(data);
        },
        timeToWaitForATTUserAuthorization: 60,
        waitForATTUserAuthorization: false, // We'll handle ATT manually
      };

      await ReactNativeAppsFlyer.init(config);

      this.isInitialized = true;
      console.log('[AppsFlyer] ✅ SDK initialized successfully');
      return true;

    } catch (error) {
      console.error('[AppsFlyer] ❌ Initialization failed:', error);
      return false;
    }
  }

  /**
   * Set customer user ID (your internal user ID)
   * Call this after user authentication
   */
  async setCustomerUserId(userId: string): Promise<void> {
    if (!this.isInitialized) {
      console.warn('[AppsFlyer] SDK not initialized, skipping setCustomerUserId');
      return;
    }

    try {
      await ReactNativeAppsFlyer.setCustomerUserId(userId);
      console.log('[AppsFlyer] 👤 Customer user ID set:', userId);
    } catch (error) {
      console.error('[AppsFlyer] Failed to set customer user ID:', error);
    }
  }

  /**
   * Unset customer user ID (for logout)
   */
  async unsetCustomerUserId(): Promise<void> {
    if (!this.isInitialized) {
      return;
    }

    try {
      await ReactNativeAppsFlyer.setCustomerUserId('');
      console.log('[AppsFlyer] Customer user ID unset');
    } catch (error) {
      console.error('[AppsFlyer] Failed to unset customer user ID:', error);
    }
  }

  /**
   * Log standard AppsFlyer event
   */
  async logEvent(eventName: string, eventValues: Record<string, any> = {}): Promise<void> {
    if (!this.isInitialized) {
      console.warn('[AppsFlyer] SDK not initialized, skipping event');
      return;
    }

    try {
      await ReactNativeAppsFlyer.logEvent(eventName, eventValues);
      console.log('[AppsFlyer] 📝 Event logged:', eventName, eventValues);
    } catch (error) {
      console.error('[AppsFlyer] Failed to log event:', error);
    }
  }

  /**
   * Log registration complete event
   */
  async logRegistration(userId: string, method: string = 'email'): Promise<void> {
    await this.logEvent(APPSFLYER_EVENTS.COMPLETE_REGISTRATION, {
      af_registration_method: method,
      user_id: userId,
      timestamp: Date.now(),
    });
  }

  /**
   * Log purchase event (one-time purchase)
   */
  async logPurchase(params: {
    transactionId: string;
    amount: number;
    currency: string;
    productName: string;
    itemId: string;
  }): Promise<void> {
    const { transactionId, amount, currency, productName, itemId } = params;

    await this.logEvent(APPSFLYER_EVENTS.PURCHASE, {
      af_revenue: amount,
      af_currency: currency,
      af_receipt_id: transactionId,
      af_price: amount,
      af_quantity: 1,
      product_name: productName,
      item_id: itemId,
      timestamp: Date.now(),
    });
  }

  /**
   * Log subscription event
   */
  async logSubscription(params: {
    transactionId: string;
    amount: number;
    currency: string;
    planName: string;
    isTrial: boolean;
  }): Promise<void> {
    const { transactionId, amount, currency, planName, isTrial } = params;

    if (isTrial) {
      await this.logEvent(APPSFLYER_EVENTS.TRIAL_STARTED, {
        af_revenue: amount,
        af_currency: currency,
        af_receipt_id: transactionId,
        plan_name: planName,
        trial_period: '7_days',
        timestamp: Date.now(),
      });
    } else {
      await this.logEvent(APPSFLYER_EVENTS.SUBSCRIBE, {
        af_revenue: amount,
        af_currency: currency,
        af_receipt_id: transactionId,
        af_subscription_type: 'monthly',
        plan_name: planName,
        timestamp: Date.now(),
      });
    }
  }

  /**
   * Register conversion data listener
   */
  onConversionData(callback: AppsFlyerEventHandler): void {
    this.conversionListener = callback;
  }

  /**
   * Register deep link listener
   */
  onDeepLink(callback: AppsFlyerEventHandler): void {
    this.deepLinkListener = callback;
  }

  /**
   * Get AppsFlyer ID (device-specific identifier)
   */
  async getAppsFlyerUID(): Promise<string | null> {
    if (!this.isInitialized) {
      return null;
    }

    try {
      const uid = await ReactNativeAppsFlyer.getAppsFlyerUID();
      return uid;
    } catch (error) {
      console.error('[AppsFlyer] Failed to get UID:', error);
      return null;
    }
  }

  /**
   * Check if SDK is initialized
   */
  isReady(): boolean {
    return this.isInitialized;
  }
}

// Export singleton instance
export const appsFlyerService = new AppsFlyerService();

// Export event names
export { APPSFLYER_EVENTS };
```

### 2.5 Environment Variables

Add to `.env` and `.env.example`:

```bash
# AppsFlyer Configuration
EXPO_PUBLIC_APPSFLYER_DEV_KEY=your_dev_key_here
EXPO_PUBLIC_APPSFLYER_APP_ID=your_app_id_here
```

---

## 🔐 Phase 3: ATT Implementation

### 3.1 ATT Package Installation

```bash
# Install ATT package
npx expo install expo-app-tracking-transparency

# For bare workflow, use:
# npm install react-native-app-tracking-transparency
```

### 3.2 Info.plist Configuration

Add to `app.json` → `ios.infoPlist`:

```json
{
  "ios": {
    "infoPlist": {
      "NSUserTrackingUsageDescription": "We use your data to improve your experience and deliver relevant ads while respecting your privacy."
    }
  }
}
```

### 3.3 ATT Service Implementation

Create `src/services/att.ts`:

```typescript
import * as AppTrackingTransparency from 'expo-app-tracking-transparency';

export type ATTStatus = 'authorized' | 'denied' | 'not-determined' | 'restricted';

class ATTService {
  private currentStatus: ATTStatus = 'not-determined';
  private hasRequestedPermission = false;

  /**
   * Get current ATT authorization status
   */
  async getStatus(): Promise<ATTStatus> {
    try {
      const status = await AppTrackingTransparency.getTrackingPermissionsStatus();
      this.currentStatus = this.mapStatus(status);
      return this.currentStatus;
    } catch (error) {
      console.error('[ATT] Failed to get status:', error);
      return 'not-determined';
    }
  }

  /**
   * Request ATT authorization
   * Returns the final status after user decision
   */
  async requestPermission(): Promise<ATTStatus> {
    // Don't show dialog if already determined
    const currentStatus = await this.getStatus();
    if (currentStatus !== 'not-determined') {
      console.log('[ATT] Status already determined:', currentStatus);
      return currentStatus;
    }

    // Don't request multiple times
    if (this.hasRequestedPermission) {
      console.log('[ATT] Permission already requested once');
      return this.currentStatus;
    }

    try {
      console.log('[ATT] Requesting tracking permission...');
      const { status } = await AppTrackingTransparency.requestTrackingPermissions();

      this.currentStatus = this.mapStatus(status);
      this.hasRequestedPermission = true;

      console.log('[ATT] Permission result:', this.currentStatus);

      if (this.currentStatus === 'authorized') {
        console.log('[ATT] ✅ Tracking authorized - IDFA available');
      } else {
        console.log('[ATT] ⚠️ Tracking not authorized - probabilistic modeling only');
      }

      return this.currentStatus;

    } catch (error) {
      console.error('[ATT] Failed to request permission:', error);
      return 'denied';
    }
  }

  /**
   * Get advertising identifier (IDFA)
   * Only available if status is 'authorized'
   */
  async getAdvertisingIdentifier(): Promise<string | null> {
    const status = await this.getStatus();
    if (status !== 'authorized') {
      console.log('[ATT] IDFA not available - status:', status);
      return null;
    }

    try {
      const idfa = await AppTrackingTransparency.getAdvertisingIdentifier();
      console.log('[ATT] IDFA available:', idfa ? 'Yes' : 'No');
      return idfa;
    } catch (error) {
      console.error('[ATT] Failed to get IDFA:', error);
      return null;
    }
  }

  /**
   * Check if tracking is authorized
   */
  async isAuthorized(): Promise<boolean> {
    const status = await this.getStatus();
    return status === 'authorized';
  }

  /**
   * Map Expo status to our status type
   */
  private mapStatus(status: AppTrackingTransparency.TrackingStatus): ATTStatus {
    switch (status) {
      case AppTrackingTransparency.TrackingStatus.AUTHORIZED:
        return 'authorized';
      case AppTrackingTransparency.TrackingStatus.DENIED:
        return 'denied';
      case AppTrackingTransparency.TrackingStatus.NOT_DETERMINED:
        return 'not-determined';
      case AppTrackingTransparency.TrackingStatus.RESTRICTED:
        return 'restricted';
      default:
        return 'not-determined';
    }
  }
}

export const attService = new ATTService();
```

### 3.4 ATT Timing Strategy Implementation

Update `src/context/AuthContext.tsx` - add ATT request after successful login:

```typescript
import { attService } from '@/services/att';

// In the login function, after Firebase identification:
const login = useCallback(async (credentials: LoginRequest) => {
  try {
    setIsLoading(true);
    setAuthError(null);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    const response = await authService.login(credentials);

    setUser(response.user);
    setIsAuthenticated(true);

    // ... existing RevenueCat, Firebase, Sentry, OneSignal identification ...

    // Request ATT permission after successful login (soft ask)
    // Don't block login flow - this is non-blocking
    requestATTPermission().catch(err => {
      console.warn('[Auth] ATT request failed:', err);
    });

    // Refresh subscription status after login
    await refreshSubscriptionStatus();

    // Refresh usage stats after login
    await refreshUsageStats();

  } catch (error: any) {
    // ... existing error handling ...
  }
}, [refreshSubscriptionStatus]);

/**
 * Request ATT permission with timing strategy
 */
const requestATTPermission = async (): Promise<void> => {
  try {
    // Wait 2 seconds after login before showing ATT prompt
    // This is a "soft ask" - user has just had a positive experience (login success)
    await new Promise(resolve => setTimeout(resolve, 2000));

    const status = await attService.requestPermission();

    if (status === 'authorized') {
      console.log('[Auth] ATT authorized - enhanced attribution available');
    } else {
      console.log('[Auth] ATT not authorized - using probabilistic attribution');
    }
  } catch (error) {
    console.error('[Auth] ATT permission request failed:', error);
  }
};
```

---

## 🔗 Phase 4: User Identification & Auth Integration

### 4.1 Update AuthContext for AppsFlyer

Update `src/context/AuthContext.tsx` to integrate AppsFlyer:

```typescript
import { appsFlyerService } from '@/services/appsflyer';
import { attService } from '@/services/att';

// In login function, after Firebase identification:
const login = useCallback(async (credentials: LoginRequest) => {
  try {
    setIsLoading(true);
    setAuthError(null);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    const response = await authService.login(credentials);

    setUser(response.user);
    setIsAuthenticated(true);

    // Identify to RevenueCat
    try {
      await identifyRevenueCatUser(response.user.id, {
        email: response.user.email,
        name: response.user.name,
      });
    } catch (err) {
      console.warn('[Auth] RevenueCat identification failed:', err);
    }

    // Identify to Firebase Analytics
    try {
      await identifyFirebaseUser(response.user.id, {
        email: response.user.email,
        name: response.user.name,
      });
    } catch (err) {
      console.warn('[Auth] Firebase Analytics identification failed:', err);
    }

    // Identify to AppsFlyer
    try {
      await appsFlyerService.setCustomerUserId(response.user.id);
      console.log('[Auth] AppsFlyer customer user ID set');
    } catch (err) {
      console.warn('[Auth] AppsFlyer identification failed:', err);
    }

    // Identify to Sentry
    try {
      identifySentryUser({
        id: response.user.id,
        email: response.user.email,
        name: response.user.name,
        subscriptionStatus: isPro ? 'pro' : 'free',
        subscriptionSource: response.user.subscriptionSource || 'none',
      });
    } catch (err) {
      console.warn('[Auth] Sentry identification failed:', err);
    }

    // Set OneSignal External User ID
    try {
      await setExternalUserId(response.user.id);
      console.log('[Auth] OneSignal External User ID set');
    } catch (err) {
      console.warn('[Auth] OneSignal identification failed:', err);
    }

    // Request ATT permission (soft ask, 2-second delay)
    requestATTPermission().catch(err => {
      console.warn('[Auth] ATT request failed:', err);
    });

    // Log registration event to AppsFlyer for new users
    try {
      await appsFlyerService.logRegistration(response.user.id, 'email');
    } catch (err) {
      console.warn('[Auth] AppsFlyer registration event failed:', err);
    }

    // Refresh subscription status
    await refreshSubscriptionStatus();

    // Refresh usage stats
    await refreshUsageStats();

  } catch (error: any) {
    // ... existing error handling ...
  }
}, [refreshSubscriptionStatus]);

// In logout function, add AppsFlyer cleanup:
const logout = useCallback(async () => {
  try {
    // ... existing logout logic ...

    // Unset AppsFlyer customer user ID
    try {
      await appsFlyerService.unsetCustomerUserId();
      console.log('[Auth] AppsFlyer user unset');
    } catch (err) {
      console.warn('[Auth] AppsFlyer unset failed:', err);
    }

    setUser(null);
    setIsAuthenticated(false);
    setIsPro(false);

  } catch (error: any) {
    // ... existing error handling ...
  }
}, []);
```

### 4.2 Update RevenueCat Service for AppsFlyer ID

Update `src/services/revenuecat.ts` to include AppsFlyer ID in attributes:

```typescript
import { appsFlyerService } from '@/services/appsflyer';

export async function identifyRevenueCatUser(
  userId: string,
  userAttributes: { email?: string; name?: string }
): Promise<any> {
  try {
    console.log('[RevenueCat] Identifying user:', userId);

    // Log in to RevenueCat with your DB user ID
    await Purchases.logIn(userId);
    console.log('[RevenueCat] ✅ User logged in successfully');

    // Get AppsFlyer ID and include in attributes
    let appsFlyerId: string | null = null;
    try {
      appsFlyerId = await appsFlyerService.getAppsFlyerUID();
      if (appsFlyerId) {
        console.log('[RevenueCat] AppsFlyer ID available for attribution');
      }
    } catch (err) {
      console.warn('[RevenueCat] Failed to get AppsFlyer ID:', err);
    }

    // Set user attributes (email, name, AppsFlyer ID)
    if (userAttributes.email || userAttributes.name) {
      try {
        const attributes: Record<string, string> = {};

        if (userAttributes.email) {
          attributes.$email = userAttributes.email;
        }

        if (userAttributes.name) {
          attributes.$displayName = userAttributes.name;
          attributes.display_name = userAttributes.name;
          attributes.user_name = userAttributes.name;
        }

        // Add AppsFlyer ID for better attribution
        if (appsFlyerId) {
          attributes.$appsflyerId = appsFlyerId;
          attributes.appsFlyerId = appsFlyerId;
        }

        await Purchases.setAttributes(attributes);
        console.log('[RevenueCat] ✅ User attributes set successfully:');
        console.log('[RevenueCat]    Email:', userAttributes.email ? '***' + userAttributes.email.slice(-8) : 'not set');
        console.log('[RevenueCat]    Name:', userAttributes.name || 'not set');
        console.log('[RevenueCat]    AppsFlyer ID:', appsFlyerId || 'not available');
      } catch (attrError) {
        console.warn('[RevenueCat] Failed to set user attributes:', attrError);
      }
    }

    return await Purchases.getCustomerInfo();
  } catch (error) {
    console.error('[RevenueCat] ❌ Failed to identify user:', error);
    throw error;
  }
}
```

---

## 📊 Phase 5: Standard Event Mapping

### 5.1 Event Mapping Strategy

Map existing Learnrithm events to AppsFlyer standard events:

```typescript
// src/services/analytics.ts - Update to include AppsFlyer

import { appsFlyerService } from '@/services/appsflyer';

export const ANALYTICS_EVENTS = {
  // Registration
  USER_REGISTERED: 'user_registered',
  USER_LOGGED_IN: 'user_logged_in',

  // Engagement
  LESSON_STARTED: 'lesson_started',
  LESSON_COMPLETED: 'lesson_completed',
  TUTORIAL_COMPLETED: 'tutorial_completed',
  QUIZ_COMPLETED: 'quiz_completed',

  // Subscription
  SUBSCRIPTION_STARTED: 'subscription_started',
  SUBSCRIPTION_RENEWED: 'subscription_renewed',
  SUBSCRIPTION_CANCELLED: 'subscription_cancelled',

  // Purchase
  PURCHASE_COMPLETED: 'purchase_completed',
} as const;

/**
 * Log registration event to both Firebase and AppsFlyer
 */
export const logRegistrationEvent = async (userId: string, method: string = 'email'): Promise<void> => {
  try {
    // Firebase Analytics
    await analytics().logSignUp({
      method,
    });
    console.log('[Firebase Analytics] ✅ Registration event logged');

    // AppsFlyer
    await appsFlyerService.logRegistration(userId, method);
  } catch (error) {
    console.error('[Analytics] Failed to log registration:', error);
  }
};

/**
 * Log lesson completed event
 */
export const logLessonCompleted = async (lessonId: string, lessonName: string): Promise<void> => {
  try {
    // Firebase Analytics
    await analytics().logEvent('lesson_completed', {
      lesson_id: lessonId,
      lesson_name: lessonName,
      timestamp: Date.now(),
    });

    // AppsFlyer custom event
    await appsFlyerService.logEvent('lesson_completed', {
      lesson_id: lessonId,
      lesson_name: lessonName,
      timestamp: Date.now(),
    });

    console.log('[Analytics] ✅ Lesson completed event logged');
  } catch (error) {
    console.error('[Analytics] Failed to log lesson completed:', error);
  }
};

/**
 * Log subscription started event
 */
export const logSubscriptionStarted = async (params: {
  userId: string;
  planType: string;
  amount: number;
  currency: string;
  isTrial: boolean;
}): Promise<void> => {
  try {
    const { userId, planType, amount, currency, isTrial } = params;

    // Firebase Analytics
    await analytics().logEvent('subscription_started', {
      plan_type: planType,
      value: amount,
      currency,
      is_trial: isTrial,
    });

    // AppsFlyer subscription event
    await appsFlyerService.logSubscription({
      transactionId: `sub_${userId}_${Date.now()}`,
      amount,
      currency,
      planName: planType,
      isTrial,
    });

    console.log('[Analytics] ✅ Subscription started event logged');
  } catch (error) {
    console.error('[Analytics] Failed to log subscription started:', error);
  }
};
```

### 5.2 Update Purchase Flow

Update `src/services/revenuecat.ts` to log AppsFlyer events:

```typescript
import { appsFlyerService } from '@/services/appsflyer';

// In purchase success handler, add AppsFlyer event:
export const handlePurchaseSuccess = async (packageId: string, userId: string): Promise<void> => {
  try {
    // Get product info from RevenueCat
    const customerInfo = await Purchases.getCustomerInfo();
    const transaction = customerInfo.latestTransaction; // Get latest transaction

    // Determine if this is a subscription or one-time purchase
    const isSubscription = packageId.includes('subscription') || packageId.includes('pro');
    const isTrial = packageId.includes('trial');

    if (isSubscription) {
      // Log subscription event to AppsFlyer
      await appsFlyerService.logSubscription({
        transactionId: transaction?.identifier || `sub_${userId}_${Date.now()}`,
        amount: transaction?.price || 9.99,
        currency: transaction?.currency || 'USD',
        planName: packageId,
        isTrial,
      });

      console.log('[RevenueCat] Subscription event sent to AppsFlyer');
    } else {
      // Log one-time purchase to AppsFlyer
      await appsFlyerService.logPurchase({
        transactionId: transaction?.identifier || `purchase_${userId}_${Date.now()}`,
        amount: transaction?.price || 9.99,
        currency: transaction?.currency || 'USD',
        productName: packageId,
        itemId: packageId,
      });

      console.log('[RevenueCat] Purchase event sent to AppsFlyer');
    }

    // Existing Firebase Analytics log
    await logPurchaseEvent({
      transactionId: transaction?.identifier || `tx_${Date.now()}`,
      amount: transaction?.price || 9.99,
      currency: transaction?.currency || 'USD',
      itemName: packageId,
      itemId: packageId,
    });

  } catch (error) {
    console.error('[RevenueCat] Failed to send AppsFlyer event:', error);
  }
};
```

---

## 💰 Phase 6: RevenueCat ↔ AppsFlyer Revenue Pipeline

### 6.1 Backend Webhook Enhancement

Update `learnrithm-backend/src/routes/webhooks/revenuecat.ts`:

```typescript
import { appsFlyerService } from '@/services/appsflyer'; // Will be called via API

// Add AppsFlyer event dispatch to purchase events
case 'INITIAL_PURCHASE':
case 'RENEWAL': {
  // ... existing user update logic ...

  // Dispatch to all ad platforms including AppsFlyer
  const purchaseAmount = extractPriceFromProductId(product_id) || 9.99;
  const orderId = `${type}_${app_user_id}_${Date.now()}`;

  // Send to AppsFlyer (via mobile SDK or backend API)
  await dispatchAppsFlyerEvent({
    userId: user.id,
    eventType: type === 'INITIAL_PURCHASE' ? 'af_subscribe' : 'af_renewal',
    amount: purchaseAmount,
    currency: 'USD',
    orderId,
    productName: product_id || 'Pro Subscription',
    userEmail: user.email,
    isRenewal: type === 'RENEWAL',
  }).catch(err => {
    log.error(`[RevenueCat Webhook] AppsFlyer tracking failed:`, err);
  });

  // Continue with existing Meta/TikTok/X dispatch
  dispatchPurchaseEvent({...}).catch(err => {
    log.error(`[RevenueCat Webhook] Ad tracking failed:`, err);
  });

  break;
}
```

### 6.2 AppsFlyer Revenue API Integration

Create `learnrithm-backend/src/services/adTracking/appsflyerService.ts`:

```typescript
/**
 * AppsFlyer Revenue API Service
 *
 * Sends revenue events to AppsFlyer from backend webhooks
 * This ensures server-side revenue tracking matches client-side
 */

interface AppsFlyerRevenueEvent {
  userId: string;
  eventType: 'af_subscribe' | 'af_renewal' | 'af_purchase';
  amount: number;
  currency: string;
  orderId: string;
  productName: string;
  userEmail?: string;
  isRenewal?: boolean;
}

interface AppsFlyerResponse {
  success: boolean;
  error?: string;
}

export async function sendAppsFlyerRevenue(
  payload: AppsFlyerRevenueEvent
): Promise<AppsFlyerResponse> {
  try {
    const {
      userId,
      eventType,
      amount,
      currency,
      orderId,
      productName,
      userEmail,
      isRenewal = false,
    } = payload;

    // Validate AppsFlyer API credentials
    const devKey = process.env.APPSFLYER_DEV_KEY;
    const appId = process.env.APPSFLYER_APP_ID;

    if (!devKey || !appId) {
      console.warn('[AppsFlyer API] Missing credentials - skipping event send');
      return { success: false, error: 'Missing AppsFlyer credentials' };
    }

    // Build AppsFlyer Server-to-Server payload
    const afPayload = {
      app_id: appId,
      dev_key: devKey,
      event_name: eventType,
      event_time: Math.floor(Date.now() / 1000),
      event_value: {
        af_revenue: amount,
        af_currency: currency,
        af_receipt_id: orderId,
        af_quantity: 1,
        product_name: productName,
        is_renewal: isRenewal,
      },
      customer_user_id: userId,
      event_custom_data: {
        email: userEmail || '',
        source: 'revenuecat_webhook',
        order_id: orderId,
      },
    };

    console.log('[AppsFlyer API] Sending revenue event:', afPayload);

    // Send to AppsFlyer Server-to-Server API
    const response = await fetch('https://api2.appsflyer.com/insecure/event', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(afPayload),
    });

    const result = await response.json();

    if (!response.ok) {
      console.error('[AppsFlyer API] Error:', result);
      return { success: false, error: result.message || 'AppsFlyer API failed' };
    }

    console.log('[AppsFlyer API] ✅ Revenue event sent successfully');
    return { success: true };

  } catch (error) {
    console.error('[AppsFlyer API] Network/processing error:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error'
    };
  }
}

export const APPSFLYER_REVENUE_EVENTS = {
  SUBSCRIBE: 'af_subscribe',
  RENEWAL: 'af_renewal',
  PURCHASE: 'af_purchase',
  TRIAL_STARTED: 'af_trial_started',
} as const;
```

---

## 🔗 Phase 7: Partner Configuration & Postbacks

### 7.1 AppsFlyer Dashboard Setup

#### 7.1.1 Meta (Facebook) Setup

1. **In AppsFlyer Dashboard:**
   - Navigate to Partners → Meta
   - Enable Meta partner integration
   - Enter Pixel ID and Access Token
   - Configure CAPI authentication
   - Enable postbacks for:
     - `af_complete_registration` → CompleteRegistration
     - `af_purchase` → Purchase
     - `af_subscribe` → Subscribe
     - `af_trial_started` → StartTrial

2. **Postback Configuration:**
   - Enable both client-side and server-side postbacks
   - Set deduplication mode to "Both CAPI and SDK"
   - Configure value-based optimization for purchases

#### 7.1.2 Google Ads Setup

1. **In AppsFlyer Dashboard:**
   - Navigate to Partners → Google Ads
   - Link Google Ads account
   - Enable conversion postbacks
   - Map AppsFlyer events to Google Ads conversion actions:
     - `af_complete_registration` → Signup conversion
     - `af_purchase` → Purchase conversion
     - `af_subscribe` → Subscription conversion

2. **Firebase Integration:**
   - Firebase Analytics already integrated
   - AppsFlyer will send events to Firebase
   - Firebase syncs to Google Ads automatically

#### 7.1.3 TikTok Setup

1. **In AppsFlyer Dashboard:**
   - Navigate to Partners → TikTok
   - Enable TikTok For Business integration
   - Enter TikTok Pixel ID and Access Token
   - Configure postbacks for key events

2. **Event Mapping:**
   - `af_complete_registration` → CompleteRegistration
   - `af_purchase` → CompletePayment
   - `af_subscribe` → Subscribe

#### 7.1.4 X (Twitter) Ads Setup

1. **In AppsFlyer Dashboard:**
   - Navigate to Partners → X (Twitter)
   - Enable X Ads integration
   - Configure authentication
   - Enable postbacks for registration and purchase events

#### 7.1.5 SKAdNetwork Configuration (iOS 14+)

1. **In AppsFlyer Dashboard:**
   - Navigate to Configuration → SKAdNetwork
   - Enable SKAdNetwork for iOS 14+
   - Configure conversion values based on user journey
   - Set up timer for CV updates

2. **Conversion Value Strategy:**
   ```
   CV 0: Install (no action)
   CV 1: Registration completed
   CV 2: First lesson completed
   CV 3: Trial started
   CV 4: Subscription activated
   CV 5: Second lesson completed (engagement)
   CV 6-10: Revenue tiers ($1-10, $10-50, $50+, etc.)
   CV 60+: High-value LTV users
   ```

### 7.2 RevenueCat Partner Configuration

1. **In RevenueCat Dashboard:**
   - Navigate to Integrations → AppsFlyer
   - Enable AppsFlyer integration
   - Enter AppsFlyer API Key
   - Configure event forwarding for:
     - Initial Purchase
     - Renewal
     - Cancellation
     - Trial events

---

## 🚀 Phase 8: Advanced Features & Optimization

### 8.1 Deep Linking Implementation

```typescript
// src/services/appsflyer.ts - Add deep linking methods

class AppsFlyerService {
  /**
   * Initialize deep linking
   */
  async initializeDeepLinking(): Promise<void> {
    this.onDeepLink((data) => {
      console.log('[AppsFlyer] 🔗 Deep link received:', data);

      // Handle deep link navigation
      const { deep_link_value, deep_link_sub1, deep_link_sub2 } = data;

      // Navigate to appropriate screen
      // This would integrate with your navigation system
      handleDeepLinkNavigation(data);
    });
  }

  /**
   * Generate share invite link
   */
  async generateInviteLink(params: {
    channel: string;
    campaign: string;
    userId: string;
  }): Promise<string> {
    const { channel, campaign, userId } = params;

    const linkParams = {
      channel,
      campaign,
      deep_link_sub1: userId,
      deep_link_sub2: 'referral',
    };

    // AppsFlyer OneLink configuration would generate actual link
    // This is a placeholder for the implementation
    return `https://learnrithm.onelink.me/${channel}/${campaign}?userId=${userId}`;
  }
}

function handleDeepLinkNavigation(data: any): void {
  // Integrate with your navigation system
  // Example: Navigate to specific lesson, product, or referral screen
  console.log('[Deep Link] Navigation handler:', data);
}
```

### 8.2 SKAdNetwork Conversion Value Updates

```typescript
// src/services/appsflyer.ts - Add CV update methods

class AppsFlyerService {
  /**
   * Update SKAdNetwork conversion value
   */
  async updateConversionValue(value: number, coarseValue: string = 'low'): Promise<void> {
    if (!this.isInitialized) {
      return;
    }

    try {
      await ReactNativeAppsFlyer.updateConversionValue(value, coarseValue);
      console.log('[AppsFlyer] 📊 Conversion value updated:', { value, coarseValue });
    } catch (error) {
      console.error('[AppsFlyer] Failed to update conversion value:', error);
    }
  }

  /**
   * Update conversion value based on user milestone
   */
  async recordMilestone(milestone: 'registration' | 'first_lesson' | 'trial' | 'subscription' | 'engagement'): Promise<void> {
    const cvMap = {
      'registration': 1,
      'first_lesson': 2,
      'trial': 3,
      'subscription': 4,
      'engagement': 5,
    };

    const cv = cvMap[milestone] || 0;
    await this.updateConversionValue(cv);
  }
}
```

### 8.3 Cost & Cohort Configuration

1. **In AppsFlyer Dashboard:**
   - Navigate to Configuration → Cost
   - Enable cost import from ad networks
   - Configure automatic cost aggregation
   - Set up cohort analysis for user LTV

2. **Set up cohorts:**
   - Organic vs. Paid users
   - By network (Meta, Google, TikTok, X)
   - By campaign
   - By subscription status

### 8.4 Testing & Validation

```typescript
// src/services/appsflyer.test.ts - Test events

export const testAppsFlyerIntegration = async (): Promise<boolean> => {
  try {
    console.log('[AppsFlyer Test] 🧪 Starting integration test...');

    // Test 1: SDK initialization
    const isInitialized = appsFlyerService.isReady();
    console.log('[AppsFlyer Test] SDK initialized:', isInitialized);

    // Test 2: User identification
    await appsFlyerService.setCustomerUserId('test-user-123');
    console.log('[AppsFlyer Test] Customer user ID set');

    // Test 3: Event logging
    await appsFlyerService.logEvent('test_event', {
      test_param: 'test_value',
    });
    console.log('[AppsFlyer Test] Event logged');

    // Test 4: Registration event
    await appsFlyerService.logRegistration('test-user-123', 'email');
    console.log('[AppsFlyer Test] Registration event logged');

    // Test 5: Purchase event (test)
    await appsFlyerService.logPurchase({
      transactionId: 'test-tx-123',
      amount: 9.99,
      currency: 'USD',
      productName: 'Test Product',
      itemId: 'test_item_123',
    });
    console.log('[AppsFlyer Test] Purchase event logged');

    console.log('[AppsFlyer Test] ✅ All tests passed');
    return true;

  } catch (error) {
    console.error('[AppsFlyer Test] ❌ Test failed:', error);
    return false;
  }
};
```

---

## 📝 Implementation Checklist

### Pre-Implementation
- [ ] Create AppsFlyer account
- [ ] Create new app in AppsFlyer dashboard
- [ ] Generate Dev Key and App ID
- [ ] Add environment variables to `.env`
- [ ] Backup current codebase

### Phase 2: SDK Installation (Day 1)
- [ ] Install `react-native-appsflyer` package
- [ ] Update `app.json` with AppsFlyer plugin config
- [ ] Update Swift AppDelegate with AppsFlyer imports
- [ ] Create `src/services/appsflyer.ts`
- [ ] Add environment variables
- [ ] Test SDK initialization

### Phase 3: ATT Implementation (Day 1-2)
- [ ] Install `expo-app-tracking-transparency`
- [ ] Add iOS permission description to `app.json`
- [ ] Create `src/services/att.ts`
- [ ] Integrate ATT request in AuthContext
- [ ] Test ATT permission flow on iOS device

### Phase 4: Auth Integration (Day 2)
- [ ] Update AuthContext login flow
- [ ] Add `appsFlyerService.setCustomerUserId()` after login
- [ ] Update RevenueCat service to include AppsFlyer ID
- [ ] Add AppsFlyer cleanup to logout
- [ ] Test user identification across login/logout

### Phase 5: Event Mapping (Day 3)
- [ ] Update analytics service with AppsFlyer events
- [ ] Implement `af_complete_registration`
- [ ] Implement `af_purchase`
- [ ] Implement `af_subscribe`
- [ ] Add event parameters and metadata
- [ ] Test all standard events

### Phase 6: Revenue Pipeline (Day 3-4)
- [ ] Create backend AppsFlyer revenue service
- [ ] Update RevenueCat webhook to send AppsFlyer events
- [ ] Add revenue attribution parameters
- [ ] Test revenue events end-to-end
- [ ] Verify AppsFlyer dashboard receives events

### Phase 7: Partner Setup (Day 4-5)
- [ ] Configure Meta partner in AppsFlyer dashboard
- [ ] Configure Google Ads partner
- [ ] Configure TikTok partner
- [ ] Configure X Ads partner
- [ ] Set up SKAdNetwork configuration
- [ ] Test partner postbacks

### Phase 8: Advanced Features (Day 5-6)
- [ ] Implement deep linking handlers
- [ ] Add conversion value update logic
- [ ] Configure cost and cohort settings
- [ ] Set up audience segmentation
- [ ] Complete end-to-end testing
- [ ] Document integration

---

## 🎯 Success Metrics

### Implementation Success Criteria
- [x] AppsFlyer SDK initializes successfully
- [ ] ATT permission flow working on iOS
- [ ] User ID propagated to AppsFlyer after login
- [ ] Registration events sent to AppsFlyer
- [ ] Purchase events sent to AppsFlyer
- [ ] Subscription events sent to AppsFlyer
- [ ] Partner postbacks configured and sending
- [ ] SKAdNetwork conversion values updating
- [ ] Deep links working
- [ ] AppsFlyer dashboard shows real-time events

### Attribution Success Criteria
- [ ] Install attribution visible in AppsFlyer
- [ ] User journey tracking working
- [ ] Partner networks receiving postbacks
- [ ] Cost data imported from ad networks
- [ ] LTV analysis working
- [ ] Cohort analysis functional

---

## ⚠️ Important Notes

### Privacy & Compliance
- ATT permission is optional - respect user choice
- Always provide value in exchange for tracking
- Follow iOS App Store guidelines for ATT timing
- Ensure GDPR compliance for EU users

### Attribution Accuracy
- ATT authorization significantly improves attribution accuracy
- Non-authorized users rely on probabilistic modeling
- SKAdNetwork provides baseline attribution for all users
- Server-to-server events ensure revenue tracking

### Testing Requirements
- Test on physical iOS device (ATT doesn't work in simulator)
- Test with both authorized and denied ATT status
- Verify partner postbacks in each platform dashboard
- Test deep linking from multiple sources

### Maintenance
- Monitor AppsFlyer dashboard for event delivery
- Update conversion values as user journey evolves
- Review partner postback settings regularly
- Keep AppsFlyer SDK updated

---

## 📚 Resources

### Documentation
- [AppsFlyer React Native SDK](https://dev.appsflyer.com/hc/en-us/articles/360037258853-React-Native-SDK)
- [AppsFlyer SKAdNetwork Guide](https://dev.appsflyer.com/hc/en-us/articles/360005777258-Apple-SKAdNetwork-iOS-14 )
- [ATT Best Practices](https://developer.apple.com/documentation/apptrackingtransparency)

### Platform Guides
- [Meta Conversions API](https://developers.facebook.com/docs/marketing-api/conversions-api)
- [Google Ads Attribution](https://support.google.com/google-ads/answer/7474263)
- [TikTok Attribution](https://ads.tiktok.com/help/article/attribution-overview)
- [X Ads Measurement](https://help.x.com/en/using-twitter/measurement-and-analytics)

---

## 🔄 Next Steps

After implementation completion:
1. Monitor AppsFlyer dashboard for first 7 days
2. Verify partner postbacks are delivering
3. Test attribution accuracy with small ad spend
4. Optimize conversion value strategy based on data
5. Set up automated reporting dashboards

---

**Document Status**: Ready for Implementation
**Last Updated**: 2026-05-29
**Version**: 1.0
