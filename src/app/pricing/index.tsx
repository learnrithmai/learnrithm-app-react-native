import React from 'react';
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

export default function Pricing() {
  const router = useRouter();
  const { refreshSubscriptionStatus } = useAuth();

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
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.background.primary,
  },
});