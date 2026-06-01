/**
 * App Tracking Transparency (ATT) Service
 *
 * Handles iOS 14+ ATT permission requests for IDFA access.
 * ATT is required for accurate mobile attribution on iOS 14+.
 *
 * Documentation: https://docs.expo.dev/versions/latest/sdk/tracking-transparency/
 */

import * as TrackingTransparency from 'expo-tracking-transparency';
import { PermissionStatus } from 'expo-modules-core';

export type ATTStatus = 'granted' | 'denied' | 'undetermined';

/**
 * ATT Service Class
 *
 * Singleton service for managing ATT permissions.
 * Handles permission requests, status checking, and IDFA access.
 */
class ATTService {
  private currentStatus: ATTStatus = 'undetermined';
  private hasRequestedPermission = false;

  /**
   * Get current ATT authorization status
   */
  async getStatus(): Promise<ATTStatus> {
    try {
      const response = await TrackingTransparency.getTrackingPermissionsAsync();
      this.currentStatus = this.mapStatus(response.status);
      return this.currentStatus;
    } catch (error) {
      console.error('[ATT] Failed to get status:', error);
      return 'undetermined';
    }
  }

  /**
   * Request ATT authorization
   * Returns the final status after user decision
   *
   * IMPORTANT: iOS only allows ONE permission request per app install.
   * Handle timing carefully - recommend "soft ask" after positive user experience.
   */
  async requestPermission(): Promise<ATTStatus> {
    // Don't show dialog if already determined
    const currentStatus = await this.getStatus();
    if (currentStatus !== 'undetermined') {
      console.log('[ATT] Status already determined:', currentStatus);
      return currentStatus;
    }

    // Don't request multiple times (iOS requirement)
    if (this.hasRequestedPermission) {
      console.log('[ATT] Permission already requested once');
      return this.currentStatus;
    }

    try {
      console.log('[ATT] Requesting tracking permission...');
      const response = await TrackingTransparency.requestTrackingPermissionsAsync();

      this.currentStatus = this.mapStatus(response.status);
      this.hasRequestedPermission = true;

      console.log('[ATT] Permission result:', this.currentStatus);

      if (this.currentStatus === 'granted') {
        console.log('[ATT] ✅ Tracking authorized - IDFA available');
      } else {
        console.log('[ATT] ⚠️ Tracking not authorized - probabilistic modeling only');
      }

      return this.currentStatus;

    } catch (error) {
      console.error('[ATT] Failed to request permission:', error);
      return 'denied';
    }
  }

  /**
   * Get advertising identifier (IDFA)
   * Only available if status is 'authorized'
   */
  async getAdvertisingIdentifier(): Promise<string | null> {
    const status = await this.getStatus();
    if (status !== 'granted') {
      console.log('[ATT] IDFA not available - status:', status);
      return null;
    }

    try {
      const idfa = await TrackingTransparency.getAdvertisingId();
      console.log('[ATT] IDFA available:', idfa ? 'Yes' : 'No');
      return idfa;
    } catch (error) {
      console.error('[ATT] Failed to get IDFA:', error);
      return null;
    }
  }

  /**
   * Check if tracking is authorized
   */
  async isAuthorized(): Promise<boolean> {
    const status = await this.getStatus();
    return status === 'granted';
  }

  /**
   * Check if permission can be requested
   * Returns true if status is 'not-determined' and not previously requested
   */
  async canRequestPermission(): Promise<boolean> {
    const status = await this.getStatus();
    return status === 'undetermined' && !this.hasRequestedPermission;
  }

  /**
   * Get ATT status for analytics/logging
   */
  getStatusInfo(): {
    currentStatus: ATTStatus;
    hasRequestedPermission: boolean;
    idfaAvailable: boolean;
  } {
    return {
      currentStatus: this.currentStatus,
      hasRequestedPermission: this.hasRequestedPermission,
      idfaAvailable: this.currentStatus === 'granted',
    };
  }

  /**
   * Map Expo status to our status type
   */
  private mapStatus(status: PermissionStatus): ATTStatus {
    switch (status) {
      case PermissionStatus.GRANTED:
        return 'granted';
      case PermissionStatus.DENIED:
        return 'denied';
      case PermissionStatus.UNDETERMINED:
        return 'undetermined';
      default:
        return 'undetermined';
    }
  }

  /**
   * Get human-readable status description
   */
  getStatusDescription(status: ATTStatus): string {
    switch (status) {
      case 'granted':
        return 'User authorized tracking - IDFA available for accurate attribution';
      case 'denied':
        return 'User denied tracking - Using probabilistic attribution';
      case 'undetermined':
        return 'User has not been prompted yet - Can request permission';
      default:
        return 'Unknown status';
    }
  }
}

// Export singleton instance
export const attService = new ATTService();

/**
 * Initialize ATT with optimal timing
 * Call this after user completes a positive action (e.g., login, purchase)
 */
export const initializeATT = async (): Promise<ATTStatus> => {
  try {
    const canRequest = await attService.canRequestPermission();

    if (!canRequest) {
      const currentStatus = await attService.getStatus();
      console.log('[ATT] Cannot request permission:', attService.getStatusDescription(currentStatus));
      return currentStatus;
    }

    // Wait 2 seconds before requesting (soft ask timing)
    await new Promise(resolve => setTimeout(resolve, 2000));

    const status = await attService.requestPermission();
    console.log('[ATT] Final status:', attService.getStatusDescription(status));

    return status;

    return status;

  } catch (error) {
    console.error('[ATT] Initialization failed:', error);
    return 'denied';
  }
};