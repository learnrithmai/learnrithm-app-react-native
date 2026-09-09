/**
 * Notification Permission Wrapper
 *
 * Integrates the notification permission modal into the app startup flow.
 * This component should be placed in the root layout to show permission
 * requests at strategic moments (app startup, after signup, etc.)
 */

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Platform, AppState } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useExpoNotifications } from '@/hooks/useExpoNotifications';
import { NotificationPermissionModal } from '@/components/NotificationPermissionModal';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  loadPermissionData,
  shouldShowPermissionRequest,
  recordPermissionGranted,
  recordPermissionDeclined,
  recordPermissionDismissed,
  PermissionData,
} from '@/services/notificationPermissionManager';
import { useAuth } from '@/context/AuthContext';

let NotificationsModule: any = null;
try {
  NotificationsModule = require('expo-notifications');
} catch {}

const PERMISSION_MODAL_STORAGE_KEY = '@notification_permission_modal_state';
const PERMISSION_DISMISSED_KEY = '@notification_permission_dismissed';

export function NotificationPermissionWrapper({ children }: { children: React.ReactNode }) {
  const {
    requestPermissions,
    token,
    error,
  } = useExpoNotifications();
  const { isAuthenticated, user } = useAuth();

  const [showPermissionModal, setShowPermissionModal] = useState(false);
  const isSchedulingModalRef = useRef(false);
  const showModalTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const [permissionStatus, setPermissionStatus] = useState<'granted' | 'declined' | 'dismissed' | 'not_requested'>('not_requested');
  const [permissionMessage] = useState('Stay in the loop with notifications about your courses, quizzes, and learning progress!');
  const [isPermanentlyDenied, setIsPermanentlyDenied] = useState(false);
  const [permissionData, setPermissionData] = useState<PermissionData>({
    firstActionCompleted: false,
    firstActionType: undefined,
    firstActionTimestamp: undefined,
    firstActionId: undefined,
    showOnStartup: true,
    showAfterSignup: true,
    lastRequestTime: 0,
    requestCount: 0,
    userResponse: 'not_requested',
    lastDeclinedTime: 0,
  });

  const checkNativePermissionGranted = async (): Promise<boolean> => {
    try {
      if (NotificationsModule?.getPermissionsAsync) {
        const perms = await NotificationsModule.getPermissionsAsync();
        if (perms?.granted || perms?.status === 'granted') {
          return true;
        }
      }
    } catch {}
    return false;
  };

  const checkPermissionStatus = useCallback(async () => {
    try {
      // 1. Check native OS permissions first
      const isNativeGranted = await checkNativePermissionGranted();
      if (isNativeGranted) {
        setPermissionStatus('granted');
        await recordPermissionGranted();
        await AsyncStorage.setItem(PERMISSION_MODAL_STORAGE_KEY, JSON.stringify({ status: 'granted' }));
        return 'granted';
      }

      const dismissed = await AsyncStorage.getItem(PERMISSION_DISMISSED_KEY);
      if (dismissed === 'true') {
        setPermissionStatus('dismissed');
        return 'dismissed';
      }

      const savedState = await AsyncStorage.getItem(PERMISSION_MODAL_STORAGE_KEY);
      if (savedState) {
        const state = JSON.parse(savedState);
        const newStatus = state.status || 'not_requested';
        setPermissionStatus(newStatus);
        return newStatus;
      }
    } catch (error) {
      console.error('[Expo] Failed to check permission status:', error);
    }
    return 'not_requested';
  }, []);

  const checkFirstActionCompleted = useCallback(async () => {
    try {
      // Guard: If modal is currently displayed or scheduled, skip
      if (showPermissionModal || isSchedulingModalRef.current) {
        return;
      }

      // 1. Check native OS permission
      const isNativeGranted = await checkNativePermissionGranted();
      if (isNativeGranted) {
        setPermissionStatus('granted');
        await recordPermissionGranted();
        return;
      }

      // 2. Check permission data and timing
      const [data, shouldShow] = await Promise.all([
        loadPermissionData(),
        shouldShowPermissionRequest(),
      ]);

      if (data.userResponse === 'granted') {
        setPermissionStatus('granted');
        return;
      }

      setPermissionData(data);

      // Show modal if first action completed AND timing logic allows AND not granted/dismissed
      if (data.firstActionCompleted && shouldShow && permissionStatus !== 'granted') {
        const dismissed = await AsyncStorage.getItem(PERMISSION_DISMISSED_KEY);
        if (dismissed === 'true') {
          setPermissionStatus('dismissed');
          return;
        }

        isSchedulingModalRef.current = true;
        if (showModalTimeoutRef.current) {
          clearTimeout(showModalTimeoutRef.current);
        }

        const showDelay = Platform.OS === 'ios' ? 0 : 500;
        showModalTimeoutRef.current = setTimeout(() => {
          setShowPermissionModal(true);
          isSchedulingModalRef.current = false;
          console.log('[NotificationWrapper] Showing permission modal after first action');
        }, showDelay);
      }
    } catch (error) {
      isSchedulingModalRef.current = false;
      console.error('[NotificationWrapper] Failed to check first action:', error);
    }
  }, [showPermissionModal, permissionStatus]);

  // Memoized focus effect so it only runs on actual screen focus, NOT every render
  useFocusEffect(
    useCallback(() => {
      checkPermissionStatus();
      checkFirstActionCompleted();

      return () => {
        if (showModalTimeoutRef.current) {
          clearTimeout(showModalTimeoutRef.current);
          showModalTimeoutRef.current = null;
        }
        isSchedulingModalRef.current = false;
      };
    }, [checkPermissionStatus, checkFirstActionCompleted])
  );

  // Check when app state changes (foreground/background)
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextAppState) => {
      if (nextAppState === 'active') {
        checkPermissionStatus();
        checkFirstActionCompleted();
      }
    });

    return () => {
      subscription?.remove();
    };
  }, [checkPermissionStatus, checkFirstActionCompleted]);

  // Check when user logs in
  useEffect(() => {
    if (isAuthenticated && user?.id) {
      checkPermissionStatus();
      checkFirstActionCompleted();
    }
  }, [isAuthenticated, user?.id, checkPermissionStatus, checkFirstActionCompleted]);

  // Update status when token is received
  useEffect(() => {
    if (token) {
      console.log('[Expo] Permission granted, token received');
      setPermissionStatus('granted');
      setShowPermissionModal(false);
      recordPermissionGranted().catch((e) =>
        console.error('[NotificationWrapper] Failed to record granted status:', e)
      );
    }
  }, [token]);

  useEffect(() => {
    if (error) {
      console.error('[Expo] Permission error:', error);
      setPermissionStatus('declined');
    }
  }, [error]);

  // Clear first action data on logout
  useEffect(() => {
    const cleanup = async () => {
      if (!isAuthenticated) {
        await AsyncStorage.removeItem('expo_token');
        await AsyncStorage.removeItem('pending_token_upload');

        try {
          const { clearFirstActionCompletion } = await import('@/services/notificationPermissionManager');
          await clearFirstActionCompletion();
        } catch (error) {
          console.error('[NotificationWrapper] Failed to clear first action:', error);
        }
      }
    };

    cleanup();
  }, [isAuthenticated]);

  const handlePermissionGranted = async () => {
    const result = await requestPermissions();
    if (result.granted) {
      console.log('[Expo] Permission granted');
      setPermissionStatus('granted');
      await recordPermissionGranted();
      await AsyncStorage.setItem(PERMISSION_MODAL_STORAGE_KEY, JSON.stringify({ status: 'granted' }));
      setShowPermissionModal(false);
      setIsPermanentlyDenied(false);
    } else if (result.reason === 'permanently_denied') {
      console.log('[Expo] Permissions permanently denied');
      setIsPermanentlyDenied(true);
      await recordPermissionDeclined();
      await AsyncStorage.setItem(PERMISSION_MODAL_STORAGE_KEY, JSON.stringify({ status: 'declined' }));
    } else {
      setPermissionStatus('declined');
      await recordPermissionDeclined();
      await AsyncStorage.setItem(PERMISSION_MODAL_STORAGE_KEY, JSON.stringify({ status: 'declined' }));
      setShowPermissionModal(false);
      setIsPermanentlyDenied(false);
    }
  };

  const handlePermissionDeclined = async () => {
    console.log('[Expo] Permission declined by user');
    setPermissionStatus('declined');
    setShowPermissionModal(false);
    await recordPermissionDeclined();
    await AsyncStorage.setItem(PERMISSION_MODAL_STORAGE_KEY, JSON.stringify({ status: 'declined' }));
  };

  const handlePermissionDismissed = async () => {
    console.log('[Expo] Permission modal dismissed');
    setPermissionStatus('dismissed');
    setShowPermissionModal(false);
    await recordPermissionDismissed();
    await AsyncStorage.setItem(PERMISSION_DISMISSED_KEY, 'true');
  };

  return (
    <>
      {children}
      <NotificationPermissionModal
        visible={showPermissionModal}
        onEnable={handlePermissionGranted}
        onDisable={handlePermissionDeclined}
        onDismiss={handlePermissionDismissed}
        message={permissionMessage}
        permissionStatus={permissionStatus}
        firstActionType={permissionData.firstActionType}
        firstActionId={permissionData.firstActionId}
        isPermanentlyDenied={isPermanentlyDenied}
      />
    </>
  );
}