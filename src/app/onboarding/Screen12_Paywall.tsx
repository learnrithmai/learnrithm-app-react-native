/**
 * Screen 12 - Paywall
 *
 * Full screen RevenueCat paywall component.
 * Handles navigation to dashboard after paywall interaction.
 */

import React, { useEffect, useRef, useState } from 'react';
import { View, StyleSheet, Alert } from 'react-native';
import { router } from 'expo-router';
import { Colors } from '@/styles/theme';
import { useAuth } from '@/context/AuthContext';
import * as Haptics from 'expo-haptics';
import RevenueCatUI from 'react-native-purchases-ui';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  logSubscriptionEvent,
  getPurchaseErrorMessage,
  PARAM_VALUES,
} from '@/services/analytics';
import { getRevenueCatConfigStatus } from '@/services/revenuecat';

export default function Screen12_Paywall() {
  const { refreshSubscriptionStatus } = useAuth();
  const configChecked = useRef(false);
  // Don't mount the RevenueCat paywall until we've confirmed RC is configured,
  // otherwise it fetches the offering with a fallback/test key and throws (P-7).
  const [rcReady, setRcReady] = useState(false);

  const navigateToDashboard = () => {
    try {
      router.replace('/dashboard');
    } catch (error) {
      router.push('/dashboard');
    }
  };

  const handleDismiss = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    logSubscriptionEvent('PAYWALL_DISMISSED', {
      trigger_source: PARAM_VALUES.PAYWALL_TRIGGER.ONBOARDING,
    }).catch(console.error);
    logSubscriptionEvent('PAYWALL_DECISION_MADE', { outcome: 'dismissed' }).catch(console.error);
    navigateToDashboard();
  };

  const handlePurchaseCompleted = async () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    logSubscriptionEvent('SUBSCRIPTION_PURCHASE_COMPLETED').catch(console.error);
    logSubscriptionEvent('PAYWALL_DECISION_MADE', { outcome: 'purchased' }).catch(console.error);
    await refreshSubscriptionStatus();
    navigateToDashboard();
  };

  const handlePurchaseError = (error: any) => {
    console.error('[Paywall] Purchase error:', error);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    logSubscriptionEvent('SUBSCRIPTION_PURCHASE_FAILED').catch(console.error);
    Alert.alert('Purchase Failed', getPurchaseErrorMessage(error), [
      { text: 'OK', onPress: () => {} },
    ]);
  };

  const handlePurchaseCancelled = () => {
    logSubscriptionEvent('SUBSCRIPTION_PURCHASE_FAILED', { reason: 'cancelled' }).catch(console.error);
  };

  const handleRestoreCompleted = async () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    await refreshSubscriptionStatus();
    navigateToDashboard();
  };

  // Mark onboarding complete on mount (independent of paywall config)
  useEffect(() => {
    const markOnboardingComplete = async () => {
      try {
        await AsyncStorage.setItem('@learnrithm/onboarding_complete', 'true');
      } catch (error) {
        console.error('[Onboarding] Failed to mark completion:', error);
      }
    };
    markOnboardingComplete();
  }, []);

  // Config guard: only mount + count a view when RC is actually configured.
  // On misconfig, surface an error and route to dashboard (Screen12 is terminal
  // onboarding — router.back() would re-enter the same broken screen).
  useEffect(() => {
    if (configChecked.current) return;
    configChecked.current = true;

    const configStatus = getRevenueCatConfigStatus();
    if (configStatus.isConfigured) {
      setRcReady(true);
      logSubscriptionEvent('PAYWALL_VIEWED', {
        trigger_source: PARAM_VALUES.PAYWALL_TRIGGER.ONBOARDING,
      }).catch(console.error);
    } else {
      console.error('[Paywall] RevenueCat not configured properly');
      Alert.alert(
        'Configuration Error',
        'In-app purchases are not properly configured. Please contact support.',
        [{ text: 'OK', onPress: () => navigateToDashboard() }]
      );
    }
  }, []);

  // While unchecked or misconfigured, render an empty screen instead of the Paywall.
  if (!rcReady) {
    return <View style={styles.screen} />;
  }

  return (
    <View style={styles.screen}>
      {/* Full screen RevenueCat Paywall */}
      <View style={styles.paywallContainer}>
        <RevenueCatUI.Paywall
          onPurchaseCompleted={handlePurchaseCompleted}
          onPurchaseError={handlePurchaseError}
          onPurchaseCancelled={handlePurchaseCancelled}
          onRestoreCompleted={handleRestoreCompleted}
          onRestoreError={handlePurchaseError}
          onDismiss={handleDismiss}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.background.primary,
  },
  paywallContainer: {
    flex: 1,
  },
});
