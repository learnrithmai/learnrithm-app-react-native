/**
 * Network Testing Screen
 *
 * Development screen for testing network scenarios and connection quality
 * This should only be available in development builds
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { useNetworkStatus } from '@/hooks/useNetworkStatus';
import { useNetworkQualityMonitor } from '@/hooks/useNetworkQualityMonitor';
import { networkTester, NetworkQualityReport } from '@/utils/networkTesting';
import { useNetworkContext } from '@/context/NetworkContext';
import { RefreshCw, Wifi, WifiOff, Signal, AlertCircle } from 'lucide-react-native';

export default function NetworkTestScreen() {
  const { isOnline, quality, connectionType, getQualityMetrics, refresh } = useNetworkStatus(2000);
  const { metrics, alerts, runDiagnostics, clearAlerts, isMonitoring } = useNetworkQualityMonitor(15000);
  const { offlineStatus, queueStats } = useNetworkContext();

  const [isRunningTests, setIsRunningTests] = useState(false);
  const [testReport, setTestReport] = useState<NetworkQualityReport | null>(null);
  const [manualTests, setManualTests] = useState({
    offlineMode: false,
    slowNetwork: false,
    packetLoss: false,
  });

  const qualityMetrics = getQualityMetrics();

  useEffect(() => {
    loadLastReport();
  }, []);

  const loadLastReport = async () => {
    const lastReport = await networkTester.getLastReport();
    setTestReport(lastReport);
  };

  const handleRunDiagnostics = async () => {
    setIsRunningTests(true);
    try {
      const report = await runDiagnostics();
      setTestReport(report);
    } catch (error) {
      console.error('Diagnostics error:', error);
    } finally {
      setIsRunningTests(false);
    }
  };

  const handleSimulateOffline = async () => {
    // This would integrate with the offline manager
    setManualTests(prev => ({ ...prev, offlineMode: !prev.offlineMode }));
  };

  const getNetworkColor = () => {
    switch (quality) {
      case 'excellent': return '#10B981';
      case 'good': return '#3B82F6';
      case 'fair': return '#F59E0B';
      case 'poor': return '#EF4444';
      case 'offline': return '#6B7280';
      default: return '#6B7280';
    }
  };

  const getNetworkIcon = () => {
    if (!isOnline) return <WifiOff size={24} color={getNetworkColor()} />;
    if (connectionType === 'wifi') return <Wifi size={24} color={getNetworkColor()} />;
    if (connectionType === 'cellular') return <Signal size={24} color={getNetworkColor()} />;
    return <AlertCircle size={24} color={getNetworkColor()} />;
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Network Testing</Text>
        <TouchableOpacity onPress={refresh} style={styles.refreshButton}>
          <RefreshCw size={20} color="#3B82F6" />
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.content}>
        {/* Current Status */}
        <View style={[styles.section, { borderColor: getNetworkColor() }]}>
          <View style={styles.sectionHeader}>
            {getNetworkIcon()}
            <Text style={[styles.sectionTitle, { color: getNetworkColor() }]}>
              Current Status
            </Text>
          </View>
          <View style={styles.statusGrid}>
            <View style={styles.statusItem}>
              <Text style={styles.statusLabel}>Status</Text>
              <Text style={styles.statusValue}>{isOnline ? 'Online' : 'Offline'}</Text>
            </View>
            <View style={styles.statusItem}>
              <Text style={styles.statusLabel}>Quality</Text>
              <Text style={styles.statusValue}>{quality.toUpperCase()}</Text>
            </View>
            <View style={styles.statusItem}>
              <Text style={styles.statusLabel}>Type</Text>
              <Text style={styles.statusValue}>{connectionType.toUpperCase()}</Text>
            </View>
            <View style={styles.statusItem}>
              <Text style={styles.statusLabel}>Latency</Text>
              <Text style={styles.statusValue}>~{qualityMetrics.estimatedLatency}ms</Text>
            </View>
            <View style={styles.statusItem}>
              <Text style={styles.statusLabel}>Bandwidth</Text>
              <Text style={styles.statusValue}>~{qualityMetrics.estimatedBandwidth}Mbps</Text>
            </View>
            <View style={styles.statusItem}>
              <Text style={styles.statusLabel}>Reliability</Text>
              <Text style={styles.statusValue}>{Math.round(qualityMetrics.reliability * 100)}%</Text>
            </View>
          </View>
        </View>

        {/* Alerts */}
        {alerts.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Active Alerts</Text>
            {alerts.map((alert, index) => (
              <View key={index} style={styles.alertItem}>
                <Text style={styles.alertType}>{alert.type.replace('_', ' ').toUpperCase()}</Text>
                <Text style={styles.alertMessage}>{alert.message}</Text>
                <Text style={styles.alertSeverity}>Severity: {alert.severity}</Text>
              </View>
            ))}
            <TouchableOpacity onPress={clearAlerts} style={styles.clearButton}>
              <Text style={styles.clearButtonText}>Clear Alerts</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Diagnostics */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Network Diagnostics</Text>
          <TouchableOpacity
            onPress={handleRunDiagnostics}
            disabled={isRunningTests}
            style={[styles.actionButton, isRunningTests && styles.disabledButton]}
          >
            {isRunningTests ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.buttonText}>Run Full Diagnostics</Text>
            )}
          </TouchableOpacity>
          {isMonitoring && (
            <Text style={styles.monitoringStatus}>Monitoring active (15s intervals)</Text>
          )}
        </View>

        {/* Test Results */}
        {testReport && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Latest Test Results</Text>
            <View style={styles.resultItem}>
              <Text style={styles.resultLabel}>Overall Quality</Text>
              <Text style={styles.resultValue}>{testReport.overallQuality.toUpperCase()}</Text>
            </View>
            <View style={styles.resultItem}>
              <Text style={styles.resultLabel}>Latency</Text>
              <Text style={styles.resultValue}>{testReport.latency}ms</Text>
            </View>
            <View style={styles.resultItem}>
              <Text style={styles.resultLabel}>Bandwidth</Text>
              <Text style={styles.resultValue}>{testReport.bandwidth}Mbps</Text>
            </View>
            <View style={styles.resultItem}>
              <Text style={styles.resultLabel}>Reliability</Text>
              <Text style={styles.resultValue}>{testReport.reliability}%</Text>
            </View>
            <Text style={styles.testTime}>
              Tested: {new Date(testReport.timestamp).toLocaleString()}
            </Text>
          </View>
        )}

        {/* Offline Status */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Offline Mode Status</Text>
          {offlineStatus && (
            <>
              <View style={styles.resultItem}>
                <Text style={styles.resultLabel}>Queue Size</Text>
                <Text style={styles.resultValue}>{offlineStatus.queueSize}</Text>
              </View>
              <View style={styles.resultItem}>
                <Text style={styles.resultLabel}>Cached Quizzes</Text>
                <Text style={styles.resultValue}>{offlineStatus.cachedQuizzes}</Text>
              </View>
              {offlineStatus.lastSyncTime && (
                <View style={styles.resultItem}>
                  <Text style={styles.resultLabel}>Last Sync</Text>
                  <Text style={styles.resultValue}>
                    {new Date(offlineStatus.lastSyncTime).toLocaleString()}
                  </Text>
                </View>
              )}
            </>
          )}
        </View>

        {/* Manual Tests */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Manual Simulation Tests</Text>
          <TouchableOpacity
            onPress={handleSimulateOffline}
            style={[styles.actionButton, manualTests.offlineMode && styles.activeButton]}
          >
            <Text style={styles.buttonText}>
              {manualTests.offlineMode ? 'Disable Offline Mode' : 'Enable Offline Mode'}
            </Text>
          </TouchableOpacity>
          <Text style={styles.note}>
            Note: These simulations are for testing purposes
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F9FAFB',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#111827',
  },
  refreshButton: {
    padding: 8,
  },
  content: {
    flex: 1,
    padding: 16,
  },
  section: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#111827',
  },
  statusGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  statusItem: {
    flex: 1,
    minWidth: '45%',
    backgroundColor: '#F9FAFB',
    padding: 12,
    borderRadius: 8,
  },
  statusLabel: {
    fontSize: 12,
    color: '#6B7280',
    marginBottom: 4,
  },
  statusValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#111827',
  },
  alertItem: {
    backgroundColor: '#FEF2F2',
    padding: 12,
    borderRadius: 8,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  alertType: {
    fontSize: 12,
    fontWeight: '600',
    color: '#DC2626',
    marginBottom: 4,
  },
  alertMessage: {
    fontSize: 14,
    color: '#111827',
    marginBottom: 4,
  },
  alertSeverity: {
    fontSize: 12,
    color: '#6B7280',
  },
  clearButton: {
    backgroundColor: '#3B82F6',
    borderRadius: 8,
    padding: 12,
    alignItems: 'center',
    marginTop: 8,
  },
  clearButtonText: {
    color: '#FFFFFF',
    fontWeight: '600',
  },
  actionButton: {
    backgroundColor: '#3B82F6',
    borderRadius: 8,
    padding: 16,
    alignItems: 'center',
    marginBottom: 12,
  },
  disabledButton: {
    backgroundColor: '#9CA3AF',
  },
  activeButton: {
    backgroundColor: '#10B981',
  },
  buttonText: {
    color: '#FFFFFF',
    fontWeight: '600',
    fontSize: 16,
  },
  monitoringStatus: {
    fontSize: 12,
    color: '#10B981',
    textAlign: 'center',
    marginTop: 8,
  },
  resultItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  resultLabel: {
    fontSize: 14,
    color: '#6B7280',
  },
  resultValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#111827',
  },
  testTime: {
    fontSize: 12,
    color: '#9CA3AF',
    textAlign: 'center',
    marginTop: 8,
  },
  note: {
    fontSize: 12,
    color: '#9CA3AF',
    textAlign: 'center',
    marginTop: 8,
  },
});