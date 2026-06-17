/**
 * Notification Permission Wrapper
 *
 * Integrates the notification permission modal into the app startup flow.
 * This component should be placed in the root layout to show permission
 * requests at strategic moments (app startup, after signup, etc.)
 */

import React from 'react';
import { useOneSignal } from '@/hooks/useOneSignal';
import { NotificationPermissionModal } from '@/components/NotificationPermissionModal';

export function NotificationPermissionWrapper() {
  const {
    showPermissionModal,
    permissionMessage,
    permissionStatus,
    handlePermissionGranted,
    handlePermissionDeclined,
    handlePermissionDismissed,
  } = useOneSignal();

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