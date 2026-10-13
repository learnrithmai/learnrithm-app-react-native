/**
 * RevenueCat Service
 *
 * Centralized RevenueCat integration service.
 * Handles initialization, user identification, subscription management,
 * and purchase operations for the Learnrithm app.
 */

import { Platform } from 'react-native';
import Purchases, {
  LOG_LEVEL,
  PurchasesPackage,
  CustomerInfo,
  PurchasesError,
  CustomerInfoUpdateListener,
} from 'react-native-purchases';
import { logPurchaseEvent } from './firebaseAnalytics';
import { appsFlyerService } from './appsflyer';
import { sendProUpgradeNotification } from './usageLimitNotifications';

// Define Offerings type since it's not exported
interface Offerings {
  all: Record<string, any>;
  current: any | null;
}

// ─── REVENUECAT API KEYS ───────
// Get these from: https://app.revenuecat.com/dashboard/[your-project]/settings/api-keys
// These are loaded from environment variables (configured in app.json plugin as fallback)
const REVENUECAT_API_KEY_IOS = process.env.EXPO_PUBLIC_REVENUECAT_IOS_API_KEY || 'test_wcpESZoebcpTwPjSXzPWXNxtwgn';
const REVENUECAT_API_KEY_ANDROID = process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_API_KEY || 'test_wcpESZoebcpTwPjSXzPWXNxtwgn';
// ─────────────────────────────────────────────────────────────────────────────

// The entitlement identifier you created in the RevenueCat dashboard
// Dashboard → Entitlements → (your entitlement identifier)
export const PRO_ENTITLEMENT_ID = process.env.EXPO_PUBLIC_REVENUECAT_ENTITLEMENT_ID || 'pro'; // ← Replace with your actual entitlement ID from RevenueCat

/**
 * Check RevenueCat configuration status.
 * Returns detailed information about the setup.
 */
export function getRevenueCatConfigStatus() {
  const iosKey = REVENUECAT_API_KEY_IOS;
  const androidKey = REVENUECAT_API_KEY_ANDROID;
  const currentPlatform = Platform.OS;

  return {
    platform: currentPlatform,
    hasIOSKey: !!iosKey && iosKey.length > 0,
    hasAndroidKey: !!androidKey && androidKey.length > 0,
    iosKeyPrefix: iosKey ? iosKey.substring(0, 8) + '...' : 'NOT SET',
    androidKeyPrefix: androidKey ? androidKey.substring(0, 8) + '...' : 'NOT SET',
    activeKeyPrefix: (currentPlatform === 'ios' ? iosKey : androidKey)?.substring(0, 8) + '...' || 'NOT SET',
    entitlementId: PRO_ENTITLEMENT_ID,
    isConfigured: !!(currentPlatform === 'ios' ? iosKey : androidKey),
  };
}

/**
 * Initialize RevenueCat.
 * Call this once when the app starts, BEFORE identifying the user.
 * Do NOT pass a userId here — call identifyUser() after auth.
 */
export function initializeRevenueCat(): void {
  try {
    if (__DEV__) {
      Purchases.setLogLevel(LOG_LEVEL.VERBOSE);
    }

    const apiKey = Platform.OS === 'ios' ? REVENUECAT_API_KEY_IOS : REVENUECAT_API_KEY_ANDROID;
    const configStatus = getRevenueCatConfigStatus();

    console.log('[RevenueCat] Initializing with config:', configStatus);

    if (!apiKey) {
      console.error('[RevenueCat] API key is missing for', Platform.OS);
      console.error('[RevenueCat] Please set EXPO_PUBLIC_REVENUECAT_' + Platform.OS.toUpperCase() + '_API_KEY in .env');
      return;
    }

    // 🔍 Validate API key format - allow test keys and production keys
    const invalidKeyPatterns = [
      'your_production_ios_key_here',
      'your_production_android_key_here',
      'your_apple_key_here',
      'your_google_key_here',
    ];

    // Check for placeholder keys
    const isInvalidKey = invalidKeyPatterns.some(pattern => apiKey.includes(pattern));

    // Valid formats: appl_* (iOS), goog_* (Android), test_* (test keys)
    const isValidApiKeyFormat = apiKey.startsWith('appl_') ||
                                 apiKey.startsWith('goog_') ||
                                 apiKey.startsWith('test_');

    if (isInvalidKey || !isValidApiKeyFormat) {
      console.error('[RevenueCat] The specified API Key is not recognized.');
      console.error('[RevenueCat] Ensure that you are using the public app-specific API key, which should look like \'appl_1a2b3c4d5e6f7h\'');
      console.error('[RevenueCat] See https://rev.cat/auth for more details.');

      if (isInvalidKey) {
        console.error('[RevenueCat] ERROR: Placeholder API key detected in configuration!');
        console.error('[RevenueCat] Current value:', apiKey);
        console.error('[RevenueCat] Please update your .env file with real RevenueCat API keys.');
        console.error('[RevenueCat] Get your API keys from: https://app.revenuecat.com/dashboard/[your-project]/settings/api-keys');
      }

      // Don't throw error - allow app to continue with fallback pricing
      console.warn('[RevenueCat] The app will use fallback pricing');
      return;
    }

    console.log('[RevenueCat] Configuring with API key:', configStatus.activeKeyPrefix);
    Purchases.configure({ apiKey });

    // Test the connection by trying to get offerings (async test, fire and forget)
    testRevenueCatConnection().then(testResult => {
      if (testResult.success) {
        console.log('[RevenueCat] ✅ Connection test successful - Found', testResult.packages.length, 'packages');
        if (testResult.packages.length === 0) {
          console.warn('[RevenueCat] WARNING: No packages found in current offering');
          console.warn('[RevenueCat] Make sure you have added packages to your offering in RevenueCat dashboard');
        } else {
          console.log('[RevenueCat] Available packages:', testResult.packages.map(p => p.title).join(', '));
        }
      } else {
        console.error('[RevenueCat] ❌ CONNECTION TEST FAILED:', testResult.error);
        console.warn('[RevenueCat] The app will use fallback pricing');
      }
    }).catch(err => {
      console.error('[RevenueCat] Connection test error:', err);
    });

  } catch (error) {
    console.error('\n[RevenueCat] ❌ Failed to initialize:', error);
    console.error('[RevenueCat] ❌ Error details:', error instanceof Error ? error.message : String(error));
  }
}

/**
 * Test RevenueCat connection by fetching offerings.
 * This is an async test to verify the SDK is working.
 */
async function testRevenueCatConnection(): Promise<{
  success: boolean;
  offeringsCount: number;
  packages: { identifier: string; title: string; price: string }[];
  error: string | null;
}> {
  try {
    const offerings = await getOfferings();
    if (offerings?.current) {
      return {
        success: true,
        offeringsCount: Object.keys(offerings.all).length,
        packages: offerings.current.availablePackages.map(p => ({
          identifier: p.identifier,
          title: p.product.title,
          price: p.product.priceString,
        })),
        error: null,
      };
    }
    return {
      success: false,
      offeringsCount: 0,
      packages: [],
      error: 'No current offering found',
    };
  } catch (error) {
    return {
      success: false,
      offeringsCount: 0,
      packages: [],
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

/**
 * Identify the logged-in user to RevenueCat.
 * Call this immediately after the user logs in.
 * Use your database user ID as the appUserID so webhooks can match the user.
 *
 * @param {string} userId — Your database user ID
 * @param {Object} userAttributes — User details for RevenueCat dashboard
 * @param {string} userAttributes.email — User email
 * @param {string} userAttributes.name — User display name
 */
export async function identifyUser(
  userId: string,
  userAttributes?: { email?: string; name?: string }
): Promise<CustomerInfo> {
  try {
    const { customerInfo } = await Purchases.logIn(userId);


    // Set user attributes for better RevenueCat dashboard experience
    if (userAttributes?.email || userAttributes?.name) {
      try {
        const attributes: Record<string, string> = {};

        if (userAttributes.email) {
          attributes.$email = userAttributes.email;
        }

        if (userAttributes.name) {
          attributes.$displayName = userAttributes.name;
          // Also set as custom attribute for better dashboard visibility
          attributes.display_name = userAttributes.name;
          attributes.user_name = userAttributes.name;
        }

        // Get AppsFlyer ID and include in attributes for better attribution
        let appsFlyerId: string | null = null;
        try {
          appsFlyerId = await appsFlyerService.getAppsFlyerUID();
          if (appsFlyerId) {
            attributes.$appsflyerId = appsFlyerId;
            attributes.appsFlyerId = appsFlyerId;
          }
        } catch (err) {
          console.warn('[RevenueCat] Failed to get AppsFlyer ID:', err);
        }

        await Purchases.setAttributes(attributes);
      } catch (attrError) {
        console.warn('[RevenueCat] Failed to set user attributes:', attrError);
        // Continue even if attributes fail - the user is still identified
      }
    } else {
    }

    return customerInfo;
  } catch (error) {
    console.error('[RevenueCat] ❌ Failed to identify user:', error);
    throw error;
  }
}

/**
 * Log out the current user from RevenueCat.
 * Call this when the user logs out of your app.
 */
export async function logOutRevenueCat(): Promise<void> {
  try {
    await Purchases.logOut();
  } catch (error) {
    console.error('[RevenueCat] Failed to log out:', error);
  }
}

/**
 * Update user attributes in RevenueCat.
 * Call this when user updates their profile information.
 *
 * @param {Object} userAttributes — User details to update
 * @param {string} userAttributes.email — User email (optional)
 * @param {string} userAttributes.name — User display name (optional)
 */
export async function updateUserAttributes(
  userAttributes: { email?: string; name?: string }
): Promise<void> {
  try {
    const attributes: Record<string, string> = {};

    if (userAttributes.email) {
      attributes.$email = userAttributes.email;
    }

    if (userAttributes.name) {
      attributes.$displayName = userAttributes.name;
    }

    if (Object.keys(attributes).length > 0) {
      await Purchases.setAttributes(attributes);
    }
  } catch (error) {
    console.error('[RevenueCat] ❌ Failed to update user attributes:', error);
    throw error;
  }
}

/**
 * Get the current customer's subscription info.
 * Check entitlements to determine pro status.
 *
 * @returns {Promise<{isPro: boolean, customerInfo: CustomerInfo | null}>}
 */
export async function getSubscriptionStatus(): Promise<{
  isPro: boolean;
  customerInfo: CustomerInfo | null;
}> {
  try {
    const customerInfo = await Purchases.getCustomerInfo();
    const isPro = typeof customerInfo.entitlements.active[PRO_ENTITLEMENT_ID] !== 'undefined';
    return { isPro, customerInfo };
  } catch (error) {
    console.error('[RevenueCat] Failed to get subscription status:', error);
    return { isPro: false, customerInfo: null };
  }
}

/**
 * Subscribe to RevenueCat customer info changes.
 *
 * The SDK fires the listener whenever the user's entitlements change —
 * purchases on this device, renewals, cancellations, refunds, restores and
 * cross-device transfers. Screens can use this to re-evaluate Pro status
 * reactively instead of only at login (BUG-022).
 *
 * @param {Function} callback — receives the updated CustomerInfo
 * @returns {Function} Unsubscribe function (always safe to call, even if
 *                     subscription failed).
 */
export function subscribeToCustomerInfo(
  callback: (customerInfo: CustomerInfo) => void
): () => void {
  try {
    const listener: CustomerInfoUpdateListener = (customerInfo) => {
      try {
        callback(customerInfo);
      } catch (callbackError) {
        // A throwing callback must never break the SDK's own dispatch.
        console.error('[RevenueCat] customerInfo listener callback failed:', callbackError);
      }
    };

    Purchases.addCustomerInfoUpdateListener(listener);

    return () => {
      try {
        Purchases.removeCustomerInfoUpdateListener(listener);
      } catch (error) {
        console.warn('[RevenueCat] Failed to remove customerInfo listener:', error);
      }
    };
  } catch (error) {
    console.error('[RevenueCat] Failed to subscribe to customerInfo updates:', error);
    return () => {};
  }
}

/**
 * Get available offerings (packages/products) to display on the paywall.
 *
 * @returns {Promise<Offerings | null>}
 */
export async function getOfferings(): Promise<Offerings | null> {
  try {
    const offerings = await Purchases.getOfferings();

    if (!offerings) {
      console.warn('[RevenueCat] No offerings returned from RevenueCat');
      return null;
    }

    if (!offerings.current) {
      console.warn('[RevenueCat] No current offering found. Available offerings:', Object.keys(offerings.all));
      return null;
    }

    if (!offerings.current.availablePackages || offerings.current.availablePackages.length === 0) {
      console.warn('[RevenueCat] No packages available in current offering:', offerings.current.identifier);
      console.warn('[RevenueCat] Make sure you have created products in App Store Connect/Google Play Console and configured offerings in RevenueCat dashboard');
      return null;
    }

    return offerings;
  } catch (error) {
    console.error('[RevenueCat] Failed to get offerings:', error);
    console.error('[RevenueCat] Error details:', error instanceof Error ? error.message : String(error));

    // Check if it's a common RevenueCat error
    if (error instanceof Error) {
      if (error.message.includes('network') || error.message.includes('connection')) {
        console.error('[RevenueCat] Network error - check internet connection');
      } else if (error.message.includes('api') || error.message.includes('API')) {
        console.error('[RevenueCat] API error - check if API key is valid and platform matches');
      }
    }

    return null;
  }
}

/**
 * Purchase a specific package.
 *
 * @param {PurchasesPackage} pkg — Package object from getOfferings()
 * @returns {Promise<{success: boolean, isPro: boolean, customerInfo: CustomerInfo | null, error: string | null}>}
 */
export async function purchasePackage(
  pkg: PurchasesPackage
): Promise<{
  success: boolean;
  isPro: boolean;
  customerInfo: CustomerInfo | null;
  error: string | null;
}> {
  try {
    const { customerInfo } = await Purchases.purchasePackage(pkg);
    const isPro = typeof customerInfo.entitlements.active[PRO_ENTITLEMENT_ID] !== 'undefined';

    // Send pro upgrade notification if user just upgraded
    if (isPro) {
      sendProUpgradeNotification().catch(error => {
        console.warn('[RevenueCat] Failed to send pro upgrade notification:', error);
        // Don't throw - purchase is still successful even if notification fails
      });
    }

    // Log purchase event to Firebase Analytics for Google Ads
    // This runs asynchronously and won't block the purchase flow
    if (isPro) {
      const transactionId = `purchase_${Date.now()}`; // Generate unique transaction ID

      // Firebase Analytics
      logPurchaseEvent({
        transactionId,
        amount: pkg.product.price,
        currency: pkg.product.currencyCode || 'USD',
        itemName: pkg.product.title.replace('Learnrithm ', ''),
        itemId: pkg.product.identifier,
      }).catch(error => {
        console.warn('[RevenueCat] Firebase Analytics logging failed:', error);
        // Don't throw - purchase is still successful even if analytics fails
      });

      // AppsFlyer - Determine if subscription or one-time purchase
      const isSubscription = pkg.product.identifier.includes('subscription') ||
                           pkg.product.identifier.includes('pro') ||
                           pkg.product.identifier.includes('premium');
      const isTrial = pkg.product.identifier.includes('trial');

      if (isSubscription) {
        // Log subscription event to AppsFlyer
        appsFlyerService.logSubscription({
          transactionId: `sub_${Date.now()}`,
          amount: pkg.product.price,
          currency: pkg.product.currencyCode || 'USD',
          planName: pkg.product.identifier,
          isTrial,
        }).catch(error => {
          console.warn('[RevenueCat] AppsFlyer subscription event failed:', error);
        });
      } else {
        // Log one-time purchase to AppsFlyer
        appsFlyerService.logPurchase({
          transactionId,
          amount: pkg.product.price,
          currency: pkg.product.currencyCode || 'USD',
          productName: pkg.product.title.replace('Learnrithm ', ''),
          itemId: pkg.product.identifier,
        }).catch(error => {
          console.warn('[RevenueCat] AppsFlyer purchase event failed:', error);
        });
      }
    }

    return { success: true, isPro, customerInfo, error: null };
  } catch (error) {
    const purchasesError = error as PurchasesError;
    if (purchasesError.userCancelled) {
      return { success: false, isPro: false, customerInfo: null, error: 'cancelled' };
    }
    console.error('[RevenueCat] Purchase failed:', error);
    return {
      success: false,
      isPro: false,
      customerInfo: null,
      error: purchasesError.message || 'Purchase failed',
    };
  }
}

/**
 * Restore previous purchases (required by App Store / Play Store policies).
 *
 * @returns {Promise<{success: boolean, isPro: boolean, customerInfo: CustomerInfo | null}>}
 */
export async function restorePurchases(): Promise<{
  success: boolean;
  isPro: boolean;
  customerInfo: CustomerInfo | null;
}> {
  try {
    const customerInfo = await Purchases.restorePurchases();
    const isPro = typeof customerInfo.entitlements.active[PRO_ENTITLEMENT_ID] !== 'undefined';
    return { success: true, isPro, customerInfo };
  } catch (error) {
    console.error('[RevenueCat] Restore failed:', error);
    return { success: false, isPro: false, customerInfo: null };
  }
}

/**
 * Get formatted package information for UI display.
 *
 * @param {PurchasesPackage} pkg — Package object from getOfferings()
 * @returns {Object} Formatted package data for UI
 */
export function getPackageInfo(pkg: PurchasesPackage) {
  const product = pkg.product;
  return {
    identifier: pkg.identifier,
    title: product.title.replace('Learnrithm ', ''), // Remove app name prefix
    description: product.description,
    priceString: product.priceString,
    price: product.price,
    currencyCode: product.currencyCode,
    packageType: pkg.packageType,
    productIdentifier: product.identifier,
    isPopular: pkg.identifier.includes('monthly'), // Example logic - adjust based on your offerings
  };
}

/**
 * Check if user has active pro entitlement.
 * @returns {Promise<boolean>}
 */
export async function isUserPro(): Promise<boolean> {
  try {
    const { isPro } = await getSubscriptionStatus();
    return isPro;
  } catch (error) {
    console.error('[RevenueCat] Failed to check pro status:', error);
    return false;
  }
}

/**
 * Get active subscription expiration date.
 * @returns {Promise<Date | null>}
 */
export async function getSubscriptionExpiration(): Promise<Date | null> {
  try {
    const { customerInfo } = await getSubscriptionStatus();
    const activeEntitlement = customerInfo?.entitlements.active[PRO_ENTITLEMENT_ID];

    if (!activeEntitlement || !activeEntitlement.expirationDate) {
      return null;
    }

    return new Date(Number(activeEntitlement.expirationDate) * 1000); // Convert to milliseconds
  } catch (error) {
    console.error('[RevenueCat] Failed to get expiration date:', error);
    return null;
  }
}