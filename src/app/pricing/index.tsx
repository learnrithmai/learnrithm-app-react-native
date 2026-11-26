import React, { useEffect, useState, useRef } from 'react';
import {
  View,
  StyleSheet,
  Alert,
  ActivityIndicator,
  Text,
  Platform,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Colors } from '@/styles/theme';
import { useAuth } from '@/context/AuthContext';
import * as Haptics from 'expo-haptics';
import RevenueCatUI from 'react-native-purchases-ui';
import Purchases from 'react-native-purchases';
import { initializeRevenueCat, getRevenueCatConfigStatus } from '@/services/revenuecat';
import {
  logSubscriptionEvent,
  getPurchaseErrorMessage,
  ANALYTICS_PARAMS,
  PARAM_VALUES,
} from '@/services/analytics';
import { logPurchaseEvent } from '@/services/firebaseAnalytics';

export default function Pricing() {
  const router = useRouter();
  const { refreshSubscriptionStatus, user } = useAuth();
  const [isInitializing, setIsInitializing] = useState(true);
  const [revenueCatStatus, setRevenueCatStatus] = useState<any>(null);
  const initializationChecked = useRef(false);
  // Paywall dwell time — captured on mount, read when the user acts.
  const paywallViewedAt = useRef(Date.now());

  const { trigger } = useLocalSearchParams<{ trigger?: string }>();

  // RC-3 | Paywall viewed — fire once on mount. Limit-triggered opens are
  // tagged separately so limit-paywall conversion can be measured.
  useEffect(() => {
    logSubscriptionEvent('PAYWALL_VIEWED', {
      [ANALYTICS_PARAMS.TRIGGER_SOURCE]:
        trigger === PARAM_VALUES.PAYWALL_TRIGGER.LIMIT_REACHED
          ? PARAM_VALUES.PAYWALL_TRIGGER.LIMIT_REACHED
          : PARAM_VALUES.PAYWALL_TRIGGER.MANUAL,
    }).catch(console.error);
  }, []);

  // Ensure RevenueCat is properly initialized before showing paywall
  useEffect(() => {
    const checkRevenueCatInitialization = async () => {
      if (initializationChecked.current) return;

      try {
        console.log('[Pricing] Checking RevenueCat initialization...');
        const configStatus = getRevenueCatConfigStatus();
        setRevenueCatStatus(configStatus);

        if (!configStatus.isConfigured) {
          console.error('[Pricing] RevenueCat not configured properly');
          Alert.alert(
            'Configuration Error',
            'In-app purchases are not properly configured. Please contact support.',
            [{ text: 'OK', onPress: () => router.back() }]
          );
          setIsInitializing(false);
          return;
        }

        // Double-check initialization
        initializeRevenueCat();

        // Small delay to ensure RevenueCat is fully ready
        await new Promise(resolve => setTimeout(resolve, 500));
        setIsInitializing(false);
        console.log('[Pricing] RevenueCat ready for paywall');

      } catch (error) {
        console.error('[Pricing] RevenueCat initialization check failed:', error);
        Alert.alert(
          'Initialization Error',
          'Unable to initialize purchase system. Please try again later.',
          [
            {
              text: 'Retry',
              onPress: () => {
                initializationChecked.current = false;
                setIsInitializing(true);
                checkRevenueCatInitialization();
              }
            },
            {
              text: 'Go Back',
              onPress: () => router.back()
            }
          ]
        );
        setIsInitializing(false);
      }

      initializationChecked.current = true;
    };

    checkRevenueCatInitialization();
  }, []);

  const handleDismiss = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const dwellMs = Date.now() - paywallViewedAt.current;
    logSubscriptionEvent('PAYWALL_DISMISSED', {
      [ANALYTICS_PARAMS.TRIGGER_SOURCE]: PARAM_VALUES.PAYWALL_TRIGGER.MANUAL,
      [ANALYTICS_PARAMS.DWELL_SECONDS]: Math.round(dwellMs / 1000),
    }).catch(console.error);
    try {
      router.dismiss();
    } catch (error) {
      router.replace('/dashboard');
    }
  };

  const handlePurchaseCompleted = async () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    const dwellMs = Date.now() - paywallViewedAt.current;
    logSubscriptionEvent('SUBSCRIPTION_PURCHASE_COMPLETED', {
      method: user?.method || 'paywall',
      [ANALYTICS_PARAMS.DWELL_SECONDS]: Math.round(dwellMs / 1000),
    }).catch(console.error);
    logSubscriptionEvent('PAYWALL_DECISION_MADE', { outcome: 'purchased' }).catch(console.error);
    // Attribute the purchase revenue: resolve the price of the presented
    // (current) offering's first package. If RC can't resolve an offering or a
    // price, skip the purchase event rather than fabricate an amount.
    try {
      const offerings = await Purchases.getOfferings();
      const product = offerings.current?.availablePackages?.[0]?.product;
      if (product && product.price > 0) {
        logPurchaseEvent({
          transactionId: `purchase_${Date.now()}`,
          amount: product.price,
          currency: product.currencyCode || 'USD',
        }).catch(console.error);
      }
    } catch (error) {
      console.error('[Pricing] Failed to log purchase revenue event:', error);
    }
    await refreshSubscriptionStatus();
    try {
      router.dismiss();
    } catch (error) {
      router.replace('/dashboard');
    }
  };

  const handlePurchaseError = (error: any) => {
    console.error('[Pricing] Purchase error:', error);
    if (error?.message) {
      console.error('[Pricing] Error details:', error.message);
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);

    const dwellMs = Date.now() - paywallViewedAt.current;
    logSubscriptionEvent('SUBSCRIPTION_PURCHASE_FAILED', {
      error_code: error?.code || error?.underlyingError?.code || 'unknown',
      error_message: (error?.message || 'unknown').slice(0, 100),
      platform: Platform.OS,
      [ANALYTICS_PARAMS.DWELL_SECONDS]: Math.round(dwellMs / 1000),
    }).catch(console.error);

    Alert.alert(
      'Purchase Failed',
      getPurchaseErrorMessage(error),
      [{ text: 'OK', onPress: () => {} }]
    );
  };

  const handleRestoreCompleted = async () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    logSubscriptionEvent('SUBSCRIPTION_RESTORED').catch(console.error);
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
              router.push('/dashboard');
            }
          }
        }
      ]
    );
  };

  const handleRestoreError = (error: any) => {
    console.error('[Pricing] Restore error:', error);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);

    let errorMessage = 'Could not restore your purchases. Please check your connection and try again.';

    if (error?.message) {
      if (error.message.includes('network') || error.message.includes('connection')) {
        errorMessage = 'Network error. Please check your internet connection and try again.';
      } else if (error.message.includes('No purchases')) {
        errorMessage = 'No previous purchases found for this account.';
      }
    }

    Alert.alert(
      'Restore Failed',
      errorMessage,
      [{ text: 'OK', onPress: () => {} }]
    );
  };

  // Show loading state while initializing
  if (isInitializing) {
    return (
      <View style={styles.screen}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={Colors.primary} />
          <Text style={styles.loadingText}>Loading subscriptions...</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <RevenueCatUI.Paywall
        onPurchaseCompleted={handlePurchaseCompleted}
        onPurchaseError={handlePurchaseError}
        onPurchaseCancelled={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          logSubscriptionEvent('SUBSCRIPTION_PURCHASE_FAILED', { reason: 'cancelled' }).catch(console.error);
        }}
        onRestoreCompleted={handleRestoreCompleted}
        onRestoreError={handleRestoreError}
        onDismiss={handleDismiss}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.background.primary,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.background.primary,
    gap: 16,
  },
  loadingText: {
    fontSize: 16,
    color: Colors.text.primary,
    marginTop: 12,
  },
});