/**
 * Notification Permission Hook
 *
 * Provides simple functions to show notification permission requests
 * after specific user actions like signup, course creation, etc.
 */

import { useEffect, useState } from 'react';
import { useOneSignal } from '@/hooks/useOneSignal';

export function useNotificationPermission() {
  const {
    showPermissionModal,
    permissionMessage,
    permissionStatus,
    handlePermissionGranted,
    handlePermissionDeclined,
    handlePermissionDismissed,
    showAfterSignup,
    showPermissionRequest,
  } = useOneSignal();

  const [hasShownAfterSignup, setHasShownAfterSignup] = useState(false);

  /**
   * Show permission request immediately after signup
   * This should be called in the signup completion flow
   */
  const showAfterSignupAction = async () => {
    if (!hasShownAfterSignup) {
      const shown = await showAfterSignup();
      if (shown) {
        setHasShownAfterSignup(true);
      }
      return shown;
    }
    return false;
  };

  /**
   * Show permission request on a specific page/feature
   * Use this for strategic placement (pricing, course creation, etc.)
   */
  const showOnPage = async () => {
    return await showPermissionRequest();
  };

  return {
    // State
    showPermissionModal,
    permissionMessage,
    permissionStatus,
    hasShownAfterSignup,

    // Actions
    showAfterSignupAction,
    showOnPage,
    handlePermissionGranted,
    handlePermissionDeclined,
    handlePermissionDismissed,
  };
}