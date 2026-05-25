/**
 * OneSignal Custom Hook
 *
 * Provides easy access to OneSignal functionality across components.
 * Includes permission request management and strategic timing.
 */

import { useEffect, useState, useCallback } from 'react';
import * as OneSignal from 'react-native-onesignal';
import {
  initializeOneSignal,
  requestNotificationPermission,
  setExternalUserId,
  removeExternalUserId,
  getPlayerId,
  areNotificationsEnabled,
  disableNotifications,
  enableNotifications,
} from '@/services/oneSignal';
import { useAuth } from '@/context/AuthContext';
import {
  shouldShowPermissionRequest,
  shouldShowOnStartup,
  shouldShowAfterSignup,
  recordPermissionGranted,
  recordPermissionDeclined,
  recordPermissionDismissed,
  markStartupShown,
  markSignupShown,
  getPermissionReminderMessage,
  type PermissionStatus,
} from '@/services/notificationPermissionManager';

export function useOneSignal() {
  const { user, isAuthenticated } = useAuth();
  const [isInitialized, setIsInitialized] = useState(false);
  const [playerId, setPlayerId] = useState<string | null>(null);
  const [notificationsEnabled, setNotificationsEnabled] = useState<boolean>(false);
  const [isPro, setIsPro] = useState(false); // For pro user targeting
  const [showPermissionModal, setShowPermissionModal] = useState(false);
  const [permissionMessage, setPermissionMessage] = useState<string>('');
  const [permissionStatus, setPermissionStatus] = useState<PermissionStatus>('not_requested');

  // Initialize OneSignal on mount
  useEffect(() => {
    const init = async () => {
      try {
        await initializeOneSignal();
        setIsInitialized(true);

        // Check current notification status
        const enabled = await areNotificationsEnabled();
        setNotificationsEnabled(enabled);

        // Get Player ID
        const id = await getPlayerId();
        setPlayerId(id);

        // Check if we should show permission request on startup
        const showOnStartup = await shouldShowOnStartup();
        if (showOnStartup && !enabled) {
          const shouldShow = await shouldShowPermissionRequest();
          if (shouldShow) {
            const message = await getPermissionReminderMessage();
            setPermissionMessage(message);
            setShowPermissionModal(true);
            setPermissionStatus('not_requested');
            await markStartupShown();
          }
        }

        console.log('[useOneSignal] ✅ Initialization complete:', { enabled, playerId: id });
      } catch (error) {
        console.error('[useOneSignal] ❌ Initialization failed:', error);
      }
    };

    init();
  }, []);

  // Sync user ID when authentication state changes
  useEffect(() => {
    const syncUser = async () => {
      if (isAuthenticated && user?.id) {
        console.log('[useOneSignal] Syncing External User ID:', user.id);
        await setExternalUserId(user.id);
      } else if (!isAuthenticated) {
        console.log('[useOneSignal] Removing External User ID (logged out)');
        await removeExternalUserId();
      }
    };

    syncUser();
  }, [isAuthenticated, user?.id]);

  // Update pro status for targeting
  useEffect(() => {
    setIsPro(user?.isPro || false);
  }, [user?.isPro]);

  const requestPermission = useCallback(async () => {
    console.log('[useOneSignal] Requesting notification permission...');
    const result = await requestNotificationPermission();

    if (result.granted) {
      setNotificationsEnabled(true);
      setPlayerId(result.playerId || null);
      await recordPermissionGranted();
    } else {
      await recordPermissionDeclined();
    }

    return result;
  }, []);

  const handlePermissionGranted = useCallback(async () => {
    await requestPermission();
    setShowPermissionModal(false);
  }, [requestPermission]);

  const handlePermissionDeclined = useCallback(async () => {
    await recordPermissionDeclined();
    setShowPermissionModal(false);
  }, []);

  const handlePermissionDismissed = useCallback(async () => {
    await recordPermissionDismissed();
    setShowPermissionModal(false);
  }, []);

  const showPermissionRequest = useCallback(async () => {
    const shouldShow = await shouldShowPermissionRequest();
    if (shouldShow) {
      const message = await getPermissionReminderMessage();
      setPermissionMessage(message);
      setShowPermissionModal(true);
      return true;
    }
    return false;
  }, []);

  const showAfterSignup = useCallback(async () => {
    const show = await shouldShowAfterSignup();
    if (show) {
      const shouldRequest = await shouldShowPermissionRequest();
      if (shouldRequest) {
        const message = await getPermissionReminderMessage();
        setPermissionMessage(message);
        setShowPermissionModal(true);
        setPermissionStatus('not_requested');
        await markSignupShown();
        return true;
      }
    }
    return false;
  }, []);

  const toggleNotifications = useCallback(async () => {
    try {
      if (notificationsEnabled) {
        await disableNotifications();
        setNotificationsEnabled(false);
      } else {
        await enableNotifications();
        setNotificationsEnabled(true);
      }
    } catch (error) {
      console.error('[useOneSignal] Error toggling notifications:', error);
    }
  }, [notificationsEnabled]);

  return {
    // State
    isInitialized,
    playerId,
    notificationsEnabled,
    isPro,
    showPermissionModal,
    permissionMessage,
    permissionStatus,

    // Actions
    requestPermission,
    toggleNotifications,
    disableNotifications,
    enableNotifications,
    handlePermissionGranted,
    handlePermissionDeclined,
    handlePermissionDismissed,
    showPermissionRequest,
    showAfterSignup,

    // Device state
    getDeviceState: () => OneSignal.User.getSubscription(),
    addSubscription: (callback: any) => OneSignal.Notifications.addEventListener('click', callback),
  };
}