/**
 * NetworkContext
 *
 * Global context for network status and offline mode management
 * Integrates network monitoring with offline capabilities
 */

import React, { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { useNetworkStatus } from '@/hooks/useNetworkStatus';
import { offlineManager, OfflineStatus, QueueStatistics } from '@/utils/offlineManager';
import { OfflineOperation, generateOperationId } from '@/utils/offlineManager';

interface NetworkContextType {
  // Network Status
  isOnline: boolean;
  isConnectionExpensive: boolean;
  networkQuality: string;
  connectionType: string;

  // Offline Mode
  offlineStatus: OfflineStatus | null;
  queueStats: QueueStatistics | null;

  // Actions
  refreshNetwork: () => Promise<void>;
  addToQueue: (operation: Omit<OfflineOperation, 'id' | 'timestamp' | 'retryCount'>) => Promise<void>;
  processQueue: () => Promise<void>;
  clearQueue: () => Promise<void>;

  // Initialization
  isInitialized: boolean;
}

const NetworkContext = createContext<NetworkContextType | undefined>(undefined);

interface NetworkProviderProps {
  children: ReactNode;
  enableOfflineMode?: boolean;
  updateInterval?: number;
}

export function NetworkProvider({
  children,
  enableOfflineMode = true,
  updateInterval = 5000,
}: NetworkProviderProps) {
  const networkStatus = useNetworkStatus(updateInterval);
  const [isInitialized, setIsInitialized] = useState(false);
  const [offlineStatus, setOfflineStatus] = useState<OfflineStatus | null>(null);
  const [queueStats, setQueueStats] = useState<QueueStatistics | null>(null);

  // Initialize offline manager
  useEffect(() => {
    if (!enableOfflineMode) {
      setIsInitialized(true);
      return;
    }

    const init = async () => {
      try {
        await offlineManager.initialize();

        // Get initial status
        const status = await offlineManager.getOfflineStatus();
        setOfflineStatus(status);

        const stats = await offlineManager.getQueueStats();
        setQueueStats(stats);

        // Set up queue status monitoring
        offlineManager.onQueueStatusChange((newStats) => {
          setQueueStats(newStats);
          offlineManager.getOfflineStatus().then(setOfflineStatus);
        });

        setIsInitialized(true);
        console.log('[NetworkProvider] Initialized successfully');
      } catch (error) {
        console.error('[NetworkProvider] Initialization error:', error);
        setIsInitialized(true); // Still mark as initialized to prevent blocking
      }
    };

    init();

    return () => {
      offlineManager.cleanup();
    };
  }, [enableOfflineMode]);

  // Sync network status with offline manager
  useEffect(() => {
    if (!enableOfflineMode || !isInitialized) return;

    // Update offline manager when network status changes
    if (networkStatus.isOnline && offlineStatus?.isOnline === false) {
      // We just came back online, try to process queue
      offlineManager.forceProcessQueue();
    }
  }, [networkStatus.isOnline, enableOfflineMode, isInitialized]);

  const refreshNetwork = async () => {
    await networkStatus.refresh();
    if (enableOfflineMode) {
      const status = await offlineManager.getOfflineStatus();
      setOfflineStatus(status);
      const stats = await offlineManager.getQueueStats();
      setQueueStats(stats);
    }
  };

  const addToQueue = async (operation: Omit<OfflineOperation, 'id' | 'timestamp' | 'retryCount'>) => {
    if (!enableOfflineMode) {
      throw new Error('Offline mode is not enabled');
    }

    const fullOperation: OfflineOperation = {
      ...operation,
      id: generateOperationId(),
      timestamp: Date.now(),
      retryCount: 0,
    };

    await offlineManager.addToQueue(fullOperation);
    const stats = await offlineManager.getQueueStats();
    setQueueStats(stats);
  };

  const processQueue = async () => {
    if (!enableOfflineMode) {
      throw new Error('Offline mode is not enabled');
    }

    await offlineManager.forceProcessQueue();
    const stats = await offlineManager.getQueueStats();
    setQueueStats(stats);
  };

  const clearQueue = async () => {
    if (!enableOfflineMode) {
      throw new Error('Offline mode is not enabled');
    }

    await offlineManager.clearQueue();
    const stats = await offlineManager.getQueueStats();
    setQueueStats(stats);
  };

  const value: NetworkContextType = {
    // Network Status
    isOnline: networkStatus.isOnline,
    isConnectionExpensive: networkStatus.isConnectionExpensive,
    networkQuality: networkStatus.quality,
    connectionType: networkStatus.connectionType,

    // Offline Mode
    offlineStatus,
    queueStats,

    // Actions
    refreshNetwork,
    addToQueue,
    processQueue,
    clearQueue,

    // Initialization
    isInitialized,
  };

  return (
    <NetworkContext.Provider value={value}>
      {children}
    </NetworkContext.Provider>
  );
}

export function useNetworkContext(): NetworkContextType {
  const context = useContext(NetworkContext);
  if (context === undefined) {
    throw new Error('useNetworkContext must be used within a NetworkProvider');
  }
  return context;
}

export default NetworkContext;