/**
 * useNetworkQualityMonitor Hook
 *
 * Advanced network monitoring with quality detection,
 * performance tracking, and optimization recommendations
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import { useNetworkStatus, NetworkQuality } from '@/hooks/useNetworkStatus';
import { networkTester, NetworkQualityReport } from '@/utils/networkTesting';

export interface NetworkMetrics {
  quality: NetworkQuality;
  latency: number;
  bandwidth: number;
  reliability: number;
  packetLoss: number;
  jitter: number;
  lastTestTime: number;
}

export interface NetworkAlert {
  type: 'quality_degraded' | 'connection_lost' | 'connection_restored' | 'expensive_connection';
  severity: 'low' | 'medium' | 'high';
  message: string;
  timestamp: number;
}

export interface UseNetworkQualityMonitorResult {
  metrics: NetworkMetrics | null;
  alerts: NetworkAlert[];
  isMonitoring: boolean;
  runDiagnostics: () => Promise<NetworkQualityReport>;
  clearAlerts: () => void;
  getLastReport: () => Promise<NetworkQualityReport | null>;
}

export function useNetworkQualityMonitor(
  monitorInterval: number = 30000, // 30 seconds
  alertThreshold: NetworkQuality = 'fair'
): UseNetworkQualityMonitorResult {
  const { isOnline, quality, connectionType, isConnectionExpensive } = useNetworkStatus(5000);
  const [metrics, setMetrics] = useState<NetworkMetrics | null>(null);
  const [alerts, setAlerts] = useState<NetworkAlert[]>([]);
  const [isMonitoring, setIsMonitoring] = useState(false);
  const [previousQuality, setPreviousQuality] = useState<NetworkQuality | null>(null);
  const monitorIntervalRef = useRef<NodeJS.Timeout | null>(null);

  // Initialize metrics on mount
  useEffect(() => {
    const init = async () => {
      const lastReport = await networkTester.getLastReport();
      if (lastReport) {
        setMetrics({
          quality: lastReport.overallQuality,
          latency: lastReport.latency,
          bandwidth: lastReport.bandwidth,
          reliability: lastReport.reliability,
          packetLoss: 0, // Not implemented yet
          jitter: 0, // Not implemented yet
          lastTestTime: lastReport.timestamp,
        });
      } else {
        // Run initial test if no previous report
        await runDiagnostics();
      }
    };

    init();
  }, []);

  // Monitor network quality changes
  useEffect(() => {
    if (previousQuality && previousQuality !== quality) {
      const timestamp = Date.now();

      if (quality === 'offline' && previousQuality !== 'offline') {
        // Connection lost
        addAlert({
          type: 'connection_lost',
          severity: 'high',
          message: 'Internet connection lost. Some features may be limited.',
          timestamp,
        });
      } else if (quality !== 'offline' && previousQuality === 'offline') {
        // Connection restored
        addAlert({
          type: 'connection_restored',
          severity: 'low',
          message: 'Internet connection restored.',
          timestamp,
        });
      } else if (quality === 'poor' && previousQuality !== 'poor') {
        // Quality degraded
        addAlert({
          type: 'quality_degraded',
          severity: 'medium',
          message: 'Network quality has degraded. Performance may be affected.',
          timestamp,
        });
      }

      setPreviousQuality(quality);
    } else if (!previousQuality) {
      setPreviousQuality(quality);
    }
  }, [quality, previousQuality]);

  // Monitor expensive connections
  useEffect(() => {
    if (isConnectionExpensive) {
      addAlert({
        type: 'expensive_connection',
        severity: 'low',
        message: 'Using cellular data. WiFi recommended for large downloads.',
        timestamp: Date.now(),
      });
    }
  }, [isConnectionExpensive]);

  // Continuous monitoring
  useEffect(() => {
    if (monitorInterval > 0 && isOnline) {
      setIsMonitoring(true);
      monitorIntervalRef.current = setInterval(async () => {
        await runDiagnostics();
      }, monitorInterval);

      return () => {
        if (monitorIntervalRef.current) {
          clearInterval(monitorIntervalRef.current);
          monitorIntervalRef.current = null;
        }
        setIsMonitoring(false);
      };
    }
  }, [monitorInterval, isOnline]);

  // Add alert helper
  const addAlert = useCallback((alert: NetworkAlert) => {
    setAlerts(prev => [...prev, alert]);

    // Auto-dismiss low severity alerts after 10 seconds
    if (alert.severity === 'low') {
      setTimeout(() => {
        setAlerts(prev => prev.filter(a => a.timestamp !== alert.timestamp));
      }, 10000);
    }
  }, []);

  // Run diagnostics
  const runDiagnostics = useCallback(async (): Promise<NetworkQualityReport> => {
    try {
      const report = await networkTester.runNetworkTest();

      setMetrics({
        quality: report.overallQuality,
        latency: report.latency,
        bandwidth: report.bandwidth,
        reliability: report.reliability,
        packetLoss: 0,
        jitter: 0,
        lastTestTime: report.timestamp,
      });

      return report;
    } catch (error) {
      console.error('[useNetworkQualityMonitor] Diagnostics error:', error);
      throw error;
    }
  }, []);

  // Clear alerts
  const clearAlerts = useCallback(() => {
    setAlerts([]);
  }, []);

  // Get last report
  const getLastReport = useCallback(async (): Promise<NetworkQualityReport | null> => {
    return await networkTester.getLastReport();
  }, []);

  return {
    metrics,
    alerts,
    isMonitoring,
    runDiagnostics,
    clearAlerts,
    getLastReport,
  };
}

export default useNetworkQualityMonitor;