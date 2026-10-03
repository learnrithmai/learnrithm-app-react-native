/**
 * Screen 12 - Paywall
 *
 * Full screen RevenueCat paywall component.
 * Handles navigation to dashboard after paywall interaction.
 */

import React, { useEffect, useRef, useState } from 'react';
import { View, StyleSheet, Alert, Platform } from 'react-native';
import { router } from 'expo-router';
import { Colors } from '@/styles/theme';
import { useAuth } from '@/context/AuthContext';
import Purchases from 'react-native-purchases';
import { useCourseCreation } from '@/context/CourseCreationContext';
import { useGamifiedOnboarding } from '@/context/GamifiedOnboardingContext';
import * as Haptics from 'expo-haptics';
import RevenueCatUI from 'react-native-purchases-ui';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  logSubscriptionEvent,
  getPurchaseErrorMessage,
  ANALYTICS_PARAMS,
  PARAM_VALUES,
} from '@/services/analytics';
import { logPurchaseEvent } from '@/services/firebaseAnalytics';
import { getRevenueCatConfigStatus } from '@/services/revenuecat';
import { isHardPaywall } from '@/services/remoteConfig';
import { facebookService } from '@/services/facebook';

// Map the onboarding study level to the education level the course-generation
// endpoint expects. The onboarding collects subject + study level (not the full
// 8-step course-creation wizard), so we seed sensible defaults for the rest.
const mapEducationLevel = (studyLevel: string): string => {
  switch (studyLevel) {
    case 'primary-school':
      return 'Primary School';
    case 'secondary-school':
      return 'High School';
    case 'university':
      return 'University';
    case 'professional-exam':
      return 'Professional';
    default:
      return 'High School';
  }
};

export default function Screen12_Paywall() {
  const { refreshSubscriptionStatus, user } = useAuth();
  const courseCreation = useCourseCreation();
  const { data: gamifiedData } = useGamifiedOnboarding();
  const configChecked = useRef(false);
  // Paywall dwell time — captured on mount, read when the user acts.
  const paywallViewedAt = useRef(Date.now());
  // Don't mount the RevenueCat paywall until we've confirmed RC is configured,
  // otherwise it fetches the offering with a fallback/test key and throws (P-7).
  const [rcReady, setRcReady] = useState(false);
  // 'hard' = force subscribe (no dismiss to dashboard); 'soft' = X → dashboard.
  const hardPaywall = isHardPaywall();

  const navigateToDashboard = () => {
    try {
      router.replace('/dashboard');
    } catch (error) {
      router.push('/dashboard');
    }
  };

  // Purchase → create the learner's full course → land on its detail page.
  // Seeds the shared CourseCreationContext with the onboarding subject (plus
  // sensible defaults for the wizard fields we don't collect in onboarding)
  // and hands off to the existing course-creation flow, which runs the AI
  // generation job, persists the course, and navigates to /course/detail/[id].
  const navigateToCourseCreation = (subject: string, studyLevel: string) => {
    try {
      courseCreation.reset();
      courseCreation.updateMultiple({
        courseSubject: subject,
        focusAreas: [subject],
        educationLevel: mapEducationLevel(studyLevel),
        difficultyLevel: 'Intermediate',
        country: null,
        schoolName: '',
        curriculum: null,
        learningMaterials: null,
        selectedSubtopics: [],
      });
      router.replace('/course/create/CourseCreatedSuccess');
    } catch (error) {
      console.error('[Paywall] Failed to route to course creation:', error);
      navigateToDashboard();
    }
  };

  const handleDismiss = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const dwellMs = Date.now() - paywallViewedAt.current;
    logSubscriptionEvent('PAYWALL_DISMISSED', {
      trigger_source: PARAM_VALUES.PAYWALL_TRIGGER.ONBOARDING,
      [ANALYTICS_PARAMS.DWELL_SECONDS]: Math.round(dwellMs / 1000),
    }).catch(console.error);
    logSubscriptionEvent('PAYWALL_DECISION_MADE', { outcome: 'dismissed' }).catch(console.error);
    // Hard paywall: never let dismissal reach the dashboard — the user must
    // subscribe or restore to continue.
    if (hardPaywall) {
      Alert.alert(
        'Subscription required',
        'Subscribe to continue using Learnrithm. You can cancel anytime.',
        [{ text: 'OK' }]
      );
      return;
    }
    // Soft paywall: mark onboarding complete on dismiss so a returning user
    // lands on the dashboard instead of re-hitting the paywall.
    AsyncStorage.setItem('@learnrithm/onboarding_complete', 'true').catch((error) => {
      console.error('[Paywall] Failed to mark onboarding complete on dismiss:', error);
    });
    navigateToDashboard();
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
      console.error('[Paywall] Failed to log purchase revenue event:', error);
    }
    // Client-side Meta SDK: fire StartTrial for trial purchases (the backend
    // CAPI fires it too — Meta deduplicates on matching event_id).
    try {
      const offerings = await Purchases.getOfferings();
      const pkg = offerings.current?.availablePackages?.[0];
      if (pkg?.product) {
        facebookService.logTrialStarted({
          transactionId: `purchase_${Date.now()}`,
          value: pkg.product.price,
          currency: pkg.product.currencyCode || 'USD',
          productId: pkg.product.identifier,
        }).catch(() => {});
      }
    } catch {}
    try {
      await AsyncStorage.setItem('@learnrithm/onboarding_complete', 'true');
    } catch (error) {
      console.error('[Paywall] Failed to mark onboarding complete:', error);
    }
    await refreshSubscriptionStatus();

    // storyline payoff: create the learner's course for their onboarding subject
    // and land them on its detail page. Falls back to the dashboard if no
    // subject was captured (defensive — should not normally happen).
    const subject = gamifiedData?.subject?.trim();
    if (subject) {
      navigateToCourseCreation(subject, gamifiedData?.studyLevel || '');
    } else {
      navigateToDashboard();
    }
  };

  const handlePurchaseError = (error: any) => {
    console.error('[Paywall] Purchase error:', error);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    const dwellMs = Date.now() - paywallViewedAt.current;
    logSubscriptionEvent('SUBSCRIPTION_PURCHASE_FAILED', {
      error_code: error?.code || error?.underlyingError?.code || 'unknown',
      error_message: (error?.message || 'unknown').slice(0, 100),
      platform: Platform.OS,
      [ANALYTICS_PARAMS.DWELL_SECONDS]: Math.round(dwellMs / 1000),
    }).catch(console.error);
    Alert.alert('Purchase Failed', getPurchaseErrorMessage(error), [
      { text: 'OK', onPress: () => {} },
    ]);
  };

  const handlePurchaseCancelled = () => {
    logSubscriptionEvent('SUBSCRIPTION_PURCHASE_FAILED', { reason: 'cancelled' }).catch(console.error);
  };

  const handleRestoreCompleted = async () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    try {
      await AsyncStorage.setItem('@learnrithm/onboarding_complete', 'true');
    } catch (error) {
      console.error('[Paywall] Failed to mark onboarding complete:', error);
    }
    await refreshSubscriptionStatus();
    navigateToDashboard();
  };

  // Mark onboarding complete on mount (independent of paywall config).
  // In hard mode this is deferred until a successful purchase/restore so the
  // paywall gate stays enforced across app restarts.
  useEffect(() => {
    const markOnboardingComplete = async () => {
      try {
        if (!hardPaywall) {
          await AsyncStorage.setItem('@learnrithm/onboarding_complete', 'true');
        }
      } catch (error) {
        console.error('[Onboarding] Failed to mark completion:', error);
      }
    };
    markOnboardingComplete();
  }, [hardPaywall]);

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
          options={{ displayCloseButton: !hardPaywall }}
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
