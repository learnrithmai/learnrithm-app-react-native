/**
 * Firebase Analytics Service for React Native (Expo)
 *
 * Handles Firebase Analytics initialization and event logging.
 * Integrates with Google Ads for conversion tracking.
 *
 * Note: Firebase Analytics does NOT work in Expo Go.
 * You must use a development build: `eas build --profile development`
 */

import analytics from '@react-native-firebase/analytics';

// Types
interface PurchaseEvent {
  transactionId: string;
  amount: number;
  currency?: string;
  itemName?: string;
  itemId?: string;
}

interface AdEvent {
  name: string;
  properties?: Record<string, string | number | boolean>;
}

/**
 * Log purchase event for Google Ads conversion tracking
 *
 * This function sends purchase events to Firebase Analytics,
 * which automatically syncs with Google Ads when properly linked.
 *
 * @param params - Purchase event parameters
 */
export async function logPurchaseEvent({
  transactionId,
  amount,
  currency = 'USD',
  itemName = 'Pro Subscription',
  itemId = 'pro_subscription'
}: PurchaseEvent): Promise<void> {
  try {
    await analytics().logPurchase({
      transaction_id: transactionId,
      value: amount,
      currency,
      items: [{
        item_id: itemId,
        item_name: itemName,
        price: amount,
        quantity: 1,
      }],
    });

    console.log('[Firebase Analytics] ✅ Purchase event logged:', {
      transactionId,
      amount,
      currency,
      itemName,
    });
  } catch (error) {
    console.error('[Firebase Analytics] ❌ Failed to log purchase:', error);
    // Don't throw - Firebase failures shouldn't block user experience
  }
}

/**
 * log app open event
 *
 * Tracks when users open the app, useful for engagement metrics
 * and first_open conversion tracking in Google Ads.
 */
export async function logAppOpen(): Promise<void> {
  try {
    await analytics().logAppOpen();
    console.log('[Firebase Analytics] ✅ App open event logged');
  } catch (error) {
    console.error('[Firebase Analytics] ❌ Failed to log app open:', error);
  }
}

/**
 * Log registration/complete signup event
 *
 * Tracks user registrations for Google Ads conversion tracking.
 */
export async function logRegistrationEvent(): Promise<void> {
  try {
    await analytics().logSignUp({
      method: 'app', // Can be 'app', 'email', 'google', 'apple', etc.
    });
    console.log('[Firebase Analytics] ✅ Registration event logged');
  } catch (error) {
    console.error('[Firebase Analytics] ❌ Failed to log registration:', error);
  }
}

/**
 * Log custom event for advanced tracking
 *
 * @param eventName - Custom event name (max 40 characters, alphanumeric + underscore)
 * @param properties - Event properties
 */
export async function logCustomEvent({ name, properties }: AdEvent): Promise<void> {
  try {
    await analytics().logEvent(name, properties);
    console.log('[Firebase Analytics] ✅ Custom event logged:', { name, properties });
  } catch (error) {
    console.error('[Firebase Analytics] ❌ Failed to log custom event:', error);
  }
}

/**
 * Set user ID for enhanced analytics
 *
 * Associates all subsequent events with a specific user ID.
 * Useful for cross-device attribution and user journey analysis.
 *
 * @param userId - Unique user identifier
 */
export async function setUserId(userId: string): Promise<void> {
  try {
    await analytics().setUserId(userId);
    console.log('[Firebase Analytics] ✅ User ID set:', userId);
  } catch (error) {
    console.error('[Firebase Analytics] ❌ Failed to set user ID:', error);
  }
}

/**
 * Set user properties for enhanced segmentation
 *
 * @param properties - User properties to set
 */
export async function setUserProperties(properties: Record<string, string>): Promise<void> {
  try {
    await analytics().setUserProperties(properties);
    console.log('[Firebase Analytics] ✅ User properties set:', properties);
  } catch (error) {
    console.error('[Firebase Analytics] ❌ Failed to set user properties:', error);
  }
}

/**
 * Check if Firebase Analytics is available
 *
 * Returns true if Firebase Analytics is properly initialized
 * and ready to log events.
 */
export async function isAnalyticsAvailable(): Promise<boolean> {
  try {
    // Simple check - try to get app instance ID
    const appId = await analytics().getAppInstanceId();
    return !!appId;
  } catch (error) {
    console.warn('[Firebase Analytics] Not available:', error);
    return false;
  }
}