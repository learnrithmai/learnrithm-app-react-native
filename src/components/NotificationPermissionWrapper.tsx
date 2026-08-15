/**
 * Notification Permission Wrapper
 *
 * Integrates the notification permission modal into the app startup flow.
 * This component should be placed in the root layout to show permission
 * requests at strategic moments (app startup, after signup, etc.)
 */

import React, { useState, useEffect } from 'react';
import { Platform, AppState } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useExpoNotifications } from '@/hooks/useExpoNotifications';
import { NotificationPermissionModal } from '@/components/NotificationPermissionModal';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { loadPermissionData, shouldShowPermissionRequest, PermissionData } from '@/services/notificationPermissionManager';
import { useAuth } from '@/context/AuthContext';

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
  const [isShowingModal, setIsShowingModal] = useState(false);
  const [showModalTimeout, setShowModalTimeout] = useState<NodeJS.Timeout | null>(null);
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

  useFocusEffect(() => {
    // Check for first action completion each time screen comes into focus
    checkPermissionStatus();
    checkFirstActionCompleted();

    // Cleanup timeout on blur
    return () => {
      if (showModalTimeout) {
        clearTimeout(showModalTimeout);
      }
    };
  });

  // Also check when app state changes (foreground/background)
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextAppState) => {
      if (nextAppState === 'active') {
        console.log('[NotificationWrapper] App came to foreground, checking permissions');
        checkPermissionStatus();
        checkFirstActionCompleted();
      }
    });

    return () => {
      subscription?.remove();
    };
  }, []);

  // Periodic check every 5 seconds when authenticated (to catch first action completion)
  useEffect(() => {
    if (!isAuthenticated || !user?.id) {
      return;
    }

    console.log('[NotificationWrapper] Setting up periodic permission checks');
    const interval = setInterval(() => {
      checkPermissionStatus();
      checkFirstActionCompleted();
    }, 5000); // Check every 5 seconds

    return () => {
      clearInterval(interval);
      console.log('[NotificationWrapper] Cleared periodic permission checks');
    };
  }, [isAuthenticated, user?.id]);

  useEffect(() => {
    if (token) {
      console.log('[Expo] Permission granted, token:', token);
      setPermissionStatus('granted');
      setShowPermissionModal(false);
      // Persist the granted status so shouldShowPermissionRequest() stops re-showing the modal
      import('@/services/notificationPermissionManager')
        .then(({ recordPermissionGranted }) => recordPermissionGranted())
        .catch((e) => console.error('[NotificationWrapper] Failed to record granted status:', e));
    }
  }, [token]);

  useEffect(() => {
    if (error) {
      console.error('[Expo] Permission error:', error);
      setPermissionStatus('declined');
    }
  }, [error]);

  useEffect(() => {
    if (isAuthenticated && user?.id) {
      checkPermissionStatus();
      checkFirstActionCompleted();
    }
  }, [isAuthenticated, user?.id]);

  // Multi-user protection: Clear first action data on logout
  useEffect(() => {
    const cleanup = async () => {
      if (!isAuthenticated) {
        // Clear local permission-related storage
        await AsyncStorage.removeItem('expo_token');
        await AsyncStorage.removeItem('pending_token_upload');

        // Also clear first action completion to prevent cross-user leakage
        try {
          const { clearFirstActionCompletion } = await import('@/services/notificationPermissionManager');
          await clearFirstActionCompletion();
          console.log('[NotificationWrapper] Cleared first action data on logout');
        } catch (error) {
          console.error('[NotificationWrapper] Failed to clear first action:', error);
        }
      }
    };

    cleanup();
  }, [isAuthenticated]);

  const checkPermissionStatus = async () => {
    try {
      const dismissed = await AsyncStorage.getItem(PERMISSION_DISMISSED_KEY);
      if (dismissed === 'true' && permissionStatus !== 'dismissed') {
        setPermissionStatus('dismissed');
        return;
      }

      const savedState = await AsyncStorage.getItem(PERMISSION_MODAL_STORAGE_KEY);
      if (savedState) {
        const state = JSON.parse(savedState);
        const newStatus = state.status || 'not_requested';
        if (newStatus !== permissionStatus) {
          setPermissionStatus(newStatus);
        }
      }
    } catch (error) {
      console.error('[Expo] Failed to check permission status:', error);
    }
  };

  const checkFirstActionCompleted = async () => {
    try {
      // Clear any existing timeout first to prevent duplicate modal displays
      if (showModalTimeout) {
        clearTimeout(showModalTimeout);
        setShowModalTimeout(null);
      }

      // Guard against duplicate modal displays
      if (isShowingModal) {
        console.log('[NotificationWrapper] Modal already showing, skipping duplicate display');
        return;
      }

      // Check both permission data and first action status
      const [data, shouldShow] = await Promise.all([
        loadPermissionData(),
        shouldShowPermissionRequest()
      ]);

      // Only update state if data actually changed (prevent infinite loop)
      const dataChanged = JSON.stringify(data) !== JSON.stringify(permissionData);
      if (dataChanged) {
        setPermissionData(data);
      }

      // Show modal if first action completed AND timing logic allows AND not already granted
      if (data.firstActionCompleted && shouldShow && permissionStatus !== 'granted') {
        // Also check for dismissed state
        const dismissed = await AsyncStorage.getItem(PERMISSION_DISMISSED_KEY);
        if (dismissed !== 'true' && permissionStatus !== 'dismissed') {
          // Platform-specific delay for better UX
          // iOS: immediate (0ms), Android: 500ms delay for smoother transition
          const showDelay = Platform.OS === 'ios' ? 0 : 500;

          const timeout = setTimeout(() => {
            setShowPermissionModal(true);
            setIsShowingModal(false); // Reset flag after modal shows
            console.log('[NotificationWrapper] Showing permission modal after first action with platform-specific delay:', showDelay, 'ms');
          }, showDelay);

          setShowModalTimeout(timeout);
        }
      }
    } catch (error) {
      console.error('[NotificationWrapper] Failed to check first action:', error);
    }
  };

  const handlePermissionGranted = async () => {
    const result = await requestPermissions();
    if (result.granted && result.token) {
      // Token will be registered automatically via auth state in _layout.tsx
      console.log('[Expo] Permission granted, token:', result.token);
      await AsyncStorage.setItem(PERMISSION_MODAL_STORAGE_KEY, JSON.stringify({ status: 'granted' }));
      setShowPermissionModal(false);
      setIsShowingModal(false); // Reset flag
      setIsPermanentlyDenied(false);
    } else if (result.reason === 'permanently_denied') {
      // Permissions were permanently denied, show special modal
      console.log('[Expo] Permissions permanently denied');
      setIsPermanentlyDenied(true);
      await AsyncStorage.setItem(PERMISSION_MODAL_STORAGE_KEY, JSON.stringify({ status: 'declined' }));
      // Keep modal open with special UI
    } else {
      setPermissionStatus('declined');
      await AsyncStorage.setItem(PERMISSION_MODAL_STORAGE_KEY, JSON.stringify({ status: 'declined' }));
      setShowPermissionModal(false);
      setIsShowingModal(false); // Reset flag
      setIsPermanentlyDenied(false);
    }
  };

  const handlePermissionDeclined = async () => {
    console.log('[Expo] Permission declined by user');
    setPermissionStatus('declined');
    setShowPermissionModal(false);
    setIsShowingModal(false); // Reset flag
    await AsyncStorage.setItem(PERMISSION_MODAL_STORAGE_KEY, JSON.stringify({ status: 'declined' }));
  };

  const handlePermissionDismissed = async () => {
    console.log('[Expo] Permission modal dismissed');
    setPermissionStatus('dismissed');
    setShowPermissionModal(false);
    setIsShowingModal(false); // Reset flag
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