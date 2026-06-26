/**
 * useNetworkStatus Hook
 *
 * Comprehensive network status monitoring hook that provides:
 * - Connection state (online/offline)
 * - Network quality indicators
 * - Connection type details
 * - Real-time network updates
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import NetInfo, {
  NetInfoState,
  NetInfoCellularGeneration,
} from '@react-native-community/netinfo';

export type NetworkQuality = 'excellent' | 'good' | 'fair' | 'poor' | 'offline';
export type ConnectionType = 'none' | 'wifi' | 'cellular' | 'unknown';

export interface NetworkStatus {
  isOnline: boolean;
  isConnected: boolean;
  quality: NetworkQuality;
  connectionType: ConnectionType;
  isConnectionExpensive: boolean;
  cellularGeneration?: CellularGeneration | null;
  details: NetInfoState | null;
  lastChecked: number;
}

export interface NetworkQualityMetrics {
  quality: NetworkQuality;
  estimatedLatency: number;
  estimatedBandwidth: number;
  reliability: number;
}

const NETWORK_QUALITY_THRESHOLDS = {
  excellent: { latency: 50, bandwidth: 10 }, // < 50ms, > 10 Mbps
  good: { latency: 100, bandwidth: 5 },     // < 100ms, > 5 Mbps
  fair: { latency: 200, bandwidth: 1 },     // < 200ms, > 1 Mbps
  poor: { latency: 500, bandwidth: 0.5 },   // < 500ms, > 0.5 Mbps
};

const CELLULAR_GENERATION_SPEED: Record<CellularGeneration, { bandwidth: number; latency: number }> = {
  '2g': { bandwidth: 0.05, latency: 600 },
  '3g': { bandwidth: 2, latency: 200 },
  '4g': { bandwidth: 20, latency: 50 },
  '5g': { bandwidth: 100, latency: 20 },
  null: { bandwidth: 1, latency: 200 },
};

export function useNetworkStatus(updateInterval: number = 5000): NetworkStatus & {
  refresh: () => Promise<void>;
  getQualityMetrics: () => NetworkQualityMetrics;
} {
  const [networkStatus, setNetworkStatus] = useState<NetworkStatus>({
    isOnline: true,
    isConnected: true,
    quality: 'good',
    connectionType: 'unknown',
    isConnectionExpensive: false,
    cellularGeneration: null,
    details: null,
    lastChecked: Date.now(),
  });

  const unsubscribeRef = useRef<(() => void) | null>(null);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const isInitializedRef = useRef(false);

  // Calculate network quality from NetInfo state
  const calculateNetworkQuality = useCallback((state: NetInfoState): NetworkQuality => {
    if (!state.isConnected) {
      return 'offline';
    }

    if (!state.details) {
      return 'fair';
    }

    const { isConnectionExpensive, type } = state.details;

    // If connection is expensive (cellular), it's likely not excellent
    if (isConnectionExpensive && type === 'cellular') {
      const cellularGen = state.details.cellularGeneration;
      const speeds = CELLULAR_GENERATION_SPEED[cellularGen || '3g'];

      if (cellularGen === '5g' && speeds.bandwidth > 50) {
        return 'excellent';
      } else if (cellularGen === '4g' || speeds.bandwidth > 5) {
        return 'good';
      } else if (cellularGen === '3g' || speeds.bandwidth > 1) {
        return 'fair';
      } else {
        return 'poor';
      }
    }

    // For WiFi or wired connections
    if (type === 'wifi') {
      return 'excellent';
    }

    // For unknown connection types, assume fair
    return 'fair';
  }, []);

  // Get detailed quality metrics
  const getQualityMetrics = useCallback((): NetworkQualityMetrics => {
    const { quality, connectionType, cellularGeneration } = networkStatus;

    let estimatedLatency = 100;
    let estimatedBandwidth = 5;
    let reliability = 0.95;

    if (connectionType === 'cellular' && cellularGeneration) {
      const speeds = CELLULAR_GENERATION_SPEED[cellularGeneration];
      estimatedLatency = speeds.latency;
      estimatedBandwidth = speeds.bandwidth;
      reliability = cellularGeneration === '5g' ? 0.98 : 0.90;
    } else if (connectionType === 'wifi') {
      estimatedLatency = 20;
      estimatedBandwidth = 50;
      reliability = 0.99;
    } else if (quality === 'poor') {
      estimatedLatency = 400;
      estimatedBandwidth = 0.5;
      reliability = 0.70;
    }

    return {
      quality,
      estimatedLatency,
      estimatedBandwidth,
      reliability,
    };
  }, [networkStatus]);

  // Update network status from NetInfo state
  const updateNetworkStatus = useCallback((state: NetInfoState) => {
    const quality = calculateNetworkQuality(state);
    const connectionType: ConnectionType = state.type
      ? (['none', 'wifi', 'cellular'].includes(state.type) ? state.type as ConnectionType : 'unknown')
      : 'unknown';

    setNetworkStatus({
      isOnline: state.isConnected ?? false,
      isConnected: state.isConnected ?? false,
      quality,
      connectionType,
      isConnectionExpensive: state.details?.isConnectionExpensive ?? false,
      cellularGeneration: state.details?.cellularGeneration || null,
      details: state,
      lastChecked: Date.now(),
    });
  }, [calculateNetworkQuality]);

  // Manual refresh function
  const refresh = useCallback(async () => {
    try {
      const state = await NetInfo.fetch();
      updateNetworkStatus(state);
    } catch (error) {
      console.error('[useNetworkStatus] Error refreshing network status:', error);
    }
  }, [updateNetworkStatus]);

  // Initialize network monitoring
  useEffect(() => {
    if (isInitializedRef.current) {
      return;
    }

    isInitializedRef.current = true;

    // Initial fetch
    NetInfo.fetch().then((state) => {
      updateNetworkStatus(state);
    }).catch((error) => {
      console.error('[useNetworkStatus] Error fetching initial network state:', error);
    });

    // Subscribe to network state changes
    unsubscribeRef.current = NetInfo.addEventListener((state) => {
      updateNetworkStatus(state);
    });

    // Set up periodic updates
    if (updateInterval > 0) {
      intervalRef.current = setInterval(() => {
        NetInfo.fetch().then((state) => {
          updateNetworkStatus(state);
        }).catch((error) => {
          console.error('[useNetworkStatus] Error in periodic update:', error);
        });
      }, updateInterval);
    }

    // Cleanup
    return () => {
      if (unsubscribeRef.current) {
        unsubscribeRef.current();
        unsubscribeRef.current = null;
      }
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      isInitializedRef.current = false;
    };
  }, [updateInterval, updateNetworkStatus]);

  return {
    ...networkStatus,
    refresh,
    getQualityMetrics,
  };
}

export default useNetworkStatus;