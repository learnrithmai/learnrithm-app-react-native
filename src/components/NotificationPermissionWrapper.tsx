/**
 * Notification Permission Wrapper
 *
 * Integrates the notification permission modal into the app startup flow.
 * This component should be placed in the root layout to show permission
 * requests at strategic moments (app startup, after signup, etc.)
 */

import React, { useState, useEffect } from 'react';
import { useExpoNotifications } from '@/hooks/useExpoNotifications';
import { NotificationPermissionModal } from '@/components/NotificationPermissionModal';
import AsyncStorage from '@react-native-async-storage/async-storage';

const PERMISSION_MODAL_STORAGE_KEY = '@notification_permission_modal_state';
const PERMISSION_DISMISSED_KEY = '@notification_permission_dismissed';

export function NotificationPermissionWrapper() {
  const {
    requestPermissions,
    token,
    error,
  } = useExpoNotifications();

  const [showPermissionModal, setShowPermissionModal] = useState(false);
  const [permissionStatus, setPermissionStatus] = useState<'granted' | 'declined' | 'dismissed' | 'not_requested'>('not_requested');
  const [permissionMessage] = useState('Stay in the loop with notifications about your courses, quizzes, and learning progress!');

  useEffect(() => {
    checkPermissionStatus();
  }, []);

  useEffect(() => {
    if (token) {
      console.log('[Expo] Permission granted, token:', token);
      setPermissionStatus('granted');
      setShowPermissionModal(false);
    }
  }, [token]);

  useEffect(() => {
    if (error) {
      console.error('[Expo] Permission error:', error);
      setPermissionStatus('declined');
    }
  }, [error]);

  const checkPermissionStatus = async () => {
    try {
      const dismissed = await AsyncStorage.getItem(PERMISSION_DISMISSED_KEY);
      if (dismissed === 'true') {
        setPermissionStatus('dismissed');
        return;
      }

      const savedState = await AsyncStorage.getItem(PERMISSION_MODAL_STORAGE_KEY);
      if (savedState) {
        const state = JSON.parse(savedState);
        setPermissionStatus(state.status || 'not_requested');
      }
    } catch (error) {
      console.error('[Expo] Failed to check permission status:', error);
    }
  };

  const handlePermissionGranted = async () => {
    const result = await requestPermissions();
    if (result.granted && result.token) {
      // Token will be registered automatically via auth state in _layout.tsx
      console.log('[Expo] Permission granted, token:', result.token);
      await AsyncStorage.setItem(PERMISSION_MODAL_STORAGE_KEY, JSON.stringify({ status: 'granted' }));
    } else {
      setPermissionStatus('declined');
      await AsyncStorage.setItem(PERMISSION_MODAL_STORAGE_KEY, JSON.stringify({ status: 'declined' }));
    }
    setShowPermissionModal(false);
  };

  const handlePermissionDeclined = async () => {
    console.log('[Expo] Permission declined by user');
    setPermissionStatus('declined');
    setShowPermissionModal(false);
    await AsyncStorage.setItem(PERMISSION_MODAL_STORAGE_KEY, JSON.stringify({ status: 'declined' }));
  };

  const handlePermissionDismissed = async () => {
    console.log('[Expo] Permission modal dismissed');
    setPermissionStatus('dismissed');
    setShowPermissionModal(false);
    await AsyncStorage.setItem(PERMISSION_DISMISSED_KEY, 'true');
  };

  return (
    <NotificationPermissionModal
      visible={showPermissionModal}
      onEnable={handlePermissionGranted}
      onDisable={handlePermissionDeclined}
      onDismiss={handlePermissionDismissed}
      message={permissionMessage}
      permissionStatus={permissionStatus}
    />
  );
}