/**
 * App Tracking Transparency (ATT) Service
 *
 * Handles iOS 14+ ATT permission requests for IDFA access.
 * ATT is required for accurate mobile attribution on iOS 14+.
 *
 * Documentation: https://docs.expo.dev/versions/latest/sdk/tracking-transparency/
 */

import * as TrackingTransparency from 'expo-tracking-transparency';

export type ATTStatus = 'authorized' | 'denied' | 'not-determined' | 'restricted';

/**
 * ATT Service Class
 *
 * Singleton service for managing ATT permissions.
 * Handles permission requests, status checking, and IDFA access.
 */
class ATTService {
  private currentStatus: ATTStatus = 'not-determined';
  private hasRequestedPermission = false;

  /**
   * Get current ATT authorization status
   */
  async getStatus(): Promise<ATTStatus> {
    try {
      const status = await TrackingTransparency.getTrackingPermissionsStatus();
      this.currentStatus = this.mapStatus(status);
      return this.currentStatus;
    } catch (error) {
      console.error('[ATT] Failed to get status:', error);
      return 'not-determined';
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
    if (currentStatus !== 'not-determined') {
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
      const { status } = await TrackingTransparency.requestTrackingPermissions();

      this.currentStatus = this.mapStatus(status);
      this.hasRequestedPermission = true;

      console.log('[ATT] Permission result:', this.currentStatus);

      if (this.currentStatus === 'authorized') {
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
    if (status !== 'authorized') {
      console.log('[ATT] IDFA not available - status:', status);
      return null;
    }

    try {
      const idfa = await TrackingTransparency.getAdvertisingIdentifier();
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
    return status === 'authorized';
  }

  /**
   * Check if permission can be requested
   * Returns true if status is 'not-determined' and not previously requested
   */
  async canRequestPermission(): Promise<boolean> {
    const status = await this.getStatus();
    return status === 'not-determined' && !this.hasRequestedPermission;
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
      idfaAvailable: this.currentStatus === 'authorized',
    };
  }

  /**
   * Map Expo status to our status type
   */
  private mapStatus(status: TrackingTransparency.TrackingStatus): ATTStatus {
    switch (status) {
      case TrackingTransparency.TrackingStatus.AUTHORIZED:
        return 'authorized';
      case TrackingTransparency.TrackingStatus.DENIED:
        return 'denied';
      case TrackingTransparency.TrackingStatus.NOT_DETERMINED:
        return 'not-determined';
      case TrackingTransparency.TrackingStatus.RESTRICTED:
        return 'restricted';
      default:
        return 'not-determined';
    }
  }

  /**
   * Get human-readable status description
   */
  getStatusDescription(status: ATTStatus): string {
    switch (status) {
      case 'authorized':
        return 'User authorized tracking - IDFA available for accurate attribution';
      case 'denied':
        return 'User denied tracking - Using probabilistic attribution';
      case 'not-determined':
        return 'User has not been prompted yet - Can request permission';
      case 'restricted':
        return 'Tracking restricted (e.g., parental controls) - Limited attribution';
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

  } catch (error) {
    console.error('[ATT] Initialization failed:', error);
    return 'denied';
  }
};