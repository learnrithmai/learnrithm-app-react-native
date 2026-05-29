import React, { useEffect, useState } from 'react';
import {
  View,
  StyleSheet,
  Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Colors } from '@/styles/theme';
import { useAuth } from '@/context/AuthContext';
import * as Haptics from 'expo-haptics';
import RevenueCatUI from 'react-native-purchases-ui';
import { useOneSignal } from '@/hooks/useOneSignal';
import { NotificationPermissionModal } from '@/components/NotificationPermissionModal';
import { NotificationPermissionPrompt } from '@/components/NotificationPermissionPrompt';

export default function Pricing() {
  const router = useRouter();
  const { refreshSubscriptionStatus, user } = useAuth();
  const {
    showPermissionModal,
    permissionMessage,
    permissionStatus,
    handlePermissionGranted,
    handlePermissionDeclined,
    handlePermissionDismissed,
    showPermissionRequest,
  } = useOneSignal();

  const [showPrePermissionPrompt, setShowPrePermissionPrompt] = useState(false);

  const handleDismiss = () => {
    console.log('[Pricing] Paywall dismissed');
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    // Use dismiss for fullScreenModal instead of back
    try {
      router.dismiss();
    } catch (error) {
      // Fallback to navigating to dashboard if dismiss fails
      console.log('[Pricing] Dismiss failed, navigating to dashboard');
      router.replace('/(tabs)');
    }
  };

  const handlePurchaseCompleted = async () => {
    console.log('[Pricing] Purchase completed');
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    await refreshSubscriptionStatus();
    // Navigate back immediately after successful purchase
    try {
      router.dismiss();
    } catch (error) {
      console.log('[Pricing] Dismiss failed, navigating to dashboard');
      router.replace('/(tabs)');
    }
  };

  const handlePurchaseError = (error: any) => {
    console.error('[Pricing] Purchase error:', error);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    Alert.alert(
      'Purchase Failed',
      'There was an error processing your purchase. Please try again.',
      [{ text: 'OK', onPress: () => {} }]
    );
  };

  const handleRestoreCompleted = async () => {
    console.log('[Pricing] Restore completed');
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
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
              router.push('/(tabs)');
            }
          }
        }
      ]
    );
  };

  const handleRestoreError = (error: any) => {
    console.error('[Pricing] Restore error:', error);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    Alert.alert(
      'Restore Failed',
      'Could not restore your purchases. Please check your connection and try again.',
      [{ text: 'OK', onPress: () => {} }]
    );
  };

  // Show pre-permission prompt when user visits pricing page
  useEffect(() => {
    if (user?.id) {
      // Show the pre-permission explanation screen first
      setShowPrePermissionPrompt(true);
    }
  }, [user?.id]);

  const handlePrePermissionEnable = () => {
    setShowPrePermissionPrompt(false);
    // After user accepts pre-permission, show the actual system dialog
    showPermissionRequest();
  };

  const handlePrePermissionNotNow = () => {
    setShowPrePermissionPrompt(false);
    // User can still use the app without enabling notifications
  };

  return (
    <View style={styles.screen}>
      <RevenueCatUI.Paywall
        onPurchaseCompleted={handlePurchaseCompleted}
        onPurchaseError={handlePurchaseError}
        onPurchaseCancelled={() => {
          console.log('[Pricing] Purchase cancelled');
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        }}
        onRestoreCompleted={handleRestoreCompleted}
        onRestoreError={handleRestoreError}
        onDismiss={handleDismiss}
      />

      {/* Pre-Permission Notification Prompt */}
      <NotificationPermissionPrompt
        visible={showPrePermissionPrompt}
        onEnable={handlePrePermissionEnable}
        onNotNow={handlePrePermissionNotNow}
      />

      {/* Notification Permission Modal */}
      <NotificationPermissionModal
        visible={showPermissionModal}
        message={permissionMessage}
        permissionStatus={permissionStatus}
        onEnable={handlePermissionGranted}
        onDisable={handlePermissionDeclined}
        onDismiss={handlePermissionDismissed}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.background.primary,
  },
});