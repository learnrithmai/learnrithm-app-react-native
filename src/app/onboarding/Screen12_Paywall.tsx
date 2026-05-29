/**
 * Screen 12 - Paywall
 *
 * Full screen RevenueCat paywall component.
 * Handles navigation to dashboard after paywall interaction.
 * IMPORTANT: Checks for AI consent before allowing AI-powered features to proceed.
 */

import React, { useEffect, useState } from 'react';
import { View, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { Colors } from '@/styles/theme';
import { useAuth } from '@/context/AuthContext';
import * as Haptics from 'expo-haptics';
import RevenueCatUI from 'react-native-purchases-ui';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AIConsentModal } from '@/components/AIConsentModal';

export default function Screen12_Paywall() {
  const { refreshSubscriptionStatus, aiConsentRequired, grantAIConsent } = useAuth();
  const [showAIConsent, setShowAIConsent] = useState(false);

  const handleDismiss = () => {
    console.log('[Paywall] Paywall dismissed');
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    navigateToDashboard();
  };

  const handlePurchaseCompleted = async () => {
    console.log('[Paywall] Purchase completed');
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    await refreshSubscriptionStatus();
    navigateToDashboard();
  };

  const handlePurchaseError = (error: any) => {
    console.error('[Paywall] Purchase error:', error);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    // Allow user to continue even on error
  };

  const handleRestoreCompleted = async () => {
    console.log('[Paywall] Restore completed');
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    await refreshSubscriptionStatus();
    navigateToDashboard();
  };

  const navigateToDashboard = () => {
    try {
      router.replace('/dashboard');
    } catch (error) {
      console.log('[Paywall] Navigate error, trying alternative:', error);
      router.push('/dashboard');
    }
  };

  // Ensure onboarding is marked complete when reaching this screen
  useEffect(() => {
    const markOnboardingComplete = async () => {
      try {
        await AsyncStorage.setItem('@learnrithm/onboarding_complete', 'true');
        console.log('[Onboarding] Marked as complete at paywall screen');
      } catch (error) {
        console.error('[Onboarding] Failed to mark completion:', error);
      }
    };

    markOnboardingComplete();
  }, []);

  // Check if AI consent is required and show modal
  useEffect(() => {
    if (aiConsentRequired) {
      console.log('[Paywall] AI consent required, showing consent modal');
      setShowAIConsent(true);
    }
  }, [aiConsentRequired]);

  const handleAIConsentAccept = async () => {
    console.log('[Paywall] User accepted AI consent');
    await grantAIConsent();
    setShowAIConsent(false);
  };

  const handleAIConsentDecline = () => {
    console.log('[Paywall] User declined AI consent - may limit AI features');
    setShowAIConsent(false);
    // User can still proceed but with limited AI functionality
  };

  return (
    <View style={styles.screen}>
      {/* Full screen RevenueCat Paywall */}
      <View style={styles.paywallContainer}>
        <RevenueCatUI.Paywall
          onPurchaseCompleted={handlePurchaseCompleted}
          onPurchaseError={handlePurchaseError}
          onPurchaseCancelled={() => {
            console.log('[Paywall] Purchase cancelled');
          }}
          onRestoreCompleted={handleRestoreCompleted}
          onRestoreError={handlePurchaseError}
          onDismiss={handleDismiss}
        />
      </View>

      {/* AI Data Disclosure Consent Modal */}
      <AIConsentModal
        visible={showAIConsent}
        onAccept={handleAIConsentAccept}
        onDecline={handleAIConsentDecline}
      />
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