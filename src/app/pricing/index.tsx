import React, { useEffect, useState, useRef } from 'react';
import {
  View,
  StyleSheet,
  Alert,
  ActivityIndicator,
  Text,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Colors } from '@/styles/theme';
import { useAuth } from '@/context/AuthContext';
import * as Haptics from 'expo-haptics';
import RevenueCatUI from 'react-native-purchases-ui';
import { initializeRevenueCat, getRevenueCatConfigStatus } from '@/services/revenuecat';

export default function Pricing() {
  const router = useRouter();
  const { refreshSubscriptionStatus, user } = useAuth();
  const [isInitializing, setIsInitializing] = useState(true);
  const [revenueCatStatus, setRevenueCatStatus] = useState<any>(null);
  const initializationChecked = useRef(false);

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
    try {
      router.dismiss();
    } catch (error) {
      router.replace('/dashboard');
    }
  };

  const handlePurchaseCompleted = async () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    await refreshSubscriptionStatus();
    try {
      router.dismiss();
    } catch (error) {
      router.replace('/dashboard');
    }
  };

  const handlePurchaseError = (error: any) => {
    console.error('[Pricing] Purchase error:', error);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);

    // Enhanced error messaging for debugging
    let errorMessage = 'There was an error processing your purchase. Please try again.';

    if (error?.message) {
      console.error('[Pricing] Error details:', error.message);

      // Check for specific error types
      if (error.message.includes('network') || error.message.includes('connection')) {
        errorMessage = 'Network connection error. Please check your internet connection and try again.';
      } else if (error.message.includes('StoreKit') || error.message.includes('In-App Purchase')) {
        errorMessage = 'App Store error. Please ensure In-App Purchases are enabled in your device settings.';
      } else if (error.message.includes('product')) {
        errorMessage = 'Product configuration error. Please contact support.';
      }
    }

    Alert.alert(
      'Purchase Failed',
      errorMessage,
      [{ text: 'OK', onPress: () => {} }]
    );
  };

  const handleRestoreCompleted = async () => {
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