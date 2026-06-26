/**
 * NetworkStatusIndicator Component
 *
 * Visual indicator for network status and quality
 * Shows different colors and animations based on connection quality
 */

import React, { useState, useEffect } from 'react';
import { View, StyleSheet, Text, TouchableOpacity, Animated } from 'react-native';
import { Wifi, WifiOff, Signal, AlertCircle } from 'lucide-react-native';
import { useNetworkStatus, NetworkQuality } from '@/hooks/useNetworkStatus';

const NETWORK_COLORS: Record<NetworkQuality, string> = {
  excellent: '#10B981', // green-500
  good: '#3B82F6',      // blue-500
  fair: '#F59E0B',      // amber-500
  poor: '#EF4444',      // red-500
  offline: '#6B7280',   // gray-500
};

const NETWORK_LABELS: Record<NetworkQuality, string> = {
  excellent: 'Excellent',
  good: 'Good',
  fair: 'Fair',
  poor: 'Poor',
  offline: 'Offline',
};

interface NetworkStatusIndicatorProps {
  showLabel?: boolean;
  showDetails?: boolean;
  compact?: boolean;
  onPress?: () => void;
  position?: 'top' | 'bottom';
}

export function NetworkStatusIndicator({
  showLabel = true,
  showDetails = false,
  compact = false,
  onPress,
  position = 'top',
}: NetworkStatusIndicatorProps) {
  const { isOnline, quality, connectionType, getQualityMetrics, refresh } = useNetworkStatus(10000);
  const [showModal, setShowModal] = useState(false);
  const [pulseAnim] = useState(new Animated.Value(1));

  const metrics = getQualityMetrics();

  // Animate pulse effect for poor connections
  useEffect(() => {
    if (quality === 'poor' || quality === 'offline') {
      const pulse = Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.2,
          duration: 500,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 500,
          useNativeDriver: true,
        }),
      ]);

      Animated.loop(pulse).start();
    } else {
      pulseAnim.setValue(1);
    }
  }, [quality, pulseAnim]);

  const handlePress = () => {
    if (onPress) {
      onPress();
    } else {
      setShowModal(!showModal);
      refresh();
    }
  };

  const getIcon = () => {
    if (!isOnline) {
      return <WifiOff size={compact ? 16 : 20} color={NETWORK_COLORS[quality]} />;
    }

    switch (connectionType) {
      case 'wifi':
        return <Wifi size={compact ? 16 : 20} color={NETWORK_COLORS[quality]} />;
      case 'cellular':
        return <Signal size={compact ? 16 : 20} color={NETWORK_COLORS[quality]} />;
      default:
        return <AlertCircle size={compact ? 16 : 20} color={NETWORK_COLORS[quality]} />;
    }
  };

  if (compact) {
    return (
      <TouchableOpacity
        onPress={handlePress}
        style={[
          styles.compactContainer,
          { backgroundColor: `${NETWORK_COLORS[quality]}20` },
        ]}
        activeOpacity={0.7}
      >
        <Animated.View style={{ transform: [{ scale: pulseAnim }] }}>
          {getIcon()}
        </Animated.View>
      </TouchableOpacity>
    );
  }

  return (
    <>
      <TouchableOpacity
        onPress={handlePress}
        style={[
          styles.container,
          position === 'top' ? styles.topPosition : styles.bottomPosition,
          { backgroundColor: `${NETWORK_COLORS[quality]}20`, borderColor: NETWORK_COLORS[quality] },
        ]}
        activeOpacity={0.7}
      >
        <View style={styles.content}>
          <Animated.View style={{ transform: [{ scale: pulseAnim }] }}>
            {getIcon()}
          </Animated.View>
          {showLabel && (
            <Text style={[styles.label, { color: NETWORK_COLORS[quality] }]}>
              {NETWORK_LABELS[quality]}
            </Text>
          )}
        </View>
      </TouchableOpacity>

      {showModal && showDetails && (
        <View style={styles.modal}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Network Status</Text>
            <View style={styles.modalRow}>
              <Text style={styles.modalLabel}>Status:</Text>
              <Text style={styles.modalValue}>{isOnline ? 'Connected' : 'Offline'}</Text>
            </View>
            <View style={styles.modalRow}>
              <Text style={styles.modalLabel}>Quality:</Text>
              <Text style={styles.modalValue}>{NETWORK_LABELS[quality]}</Text>
            </View>
            <View style={styles.modalRow}>
              <Text style={styles.modalLabel}>Type:</Text>
              <Text style={styles.modalValue}>{connectionType.toUpperCase()}</Text>
            </View>
            <View style={styles.modalRow}>
              <Text style={styles.modalLabel}>Latency:</Text>
              <Text style={styles.modalValue}>~{metrics.estimatedLatency}ms</Text>
            </View>
            <View style={styles.modalRow}>
              <Text style={styles.modalLabel}>Bandwidth:</Text>
              <Text style={styles.modalValue}>~{metrics.estimatedBandwidth}Mbps</Text>
            </View>
            <TouchableOpacity
              style={styles.closeButton}
              onPress={() => setShowModal(false)}
            >
              <Text style={styles.closeButtonText}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    zIndex: 1000,
    elevation: 5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
  },
  topPosition: {
    top: 50,
    left: 16,
    right: 16,
    alignSelf: 'center',
  },
  bottomPosition: {
    bottom: 16,
    left: 16,
    right: 16,
    alignSelf: 'center',
  },
  compactContainer: {
    padding: 6,
    borderRadius: 12,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
  },
  modal: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 2000,
  },
  modalContent: {
    backgroundColor: 'white',
    borderRadius: 16,
    padding: 20,
    width: '80%',
    maxWidth: 400,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 16,
    textAlign: 'center',
  },
  modalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  modalLabel: {
    fontSize: 14,
    color: '#666',
  },
  modalValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#000',
  },
  closeButton: {
    backgroundColor: '#3B82F6',
    borderRadius: 8,
    paddingVertical: 12,
    marginTop: 16,
    alignItems: 'center',
  },
  closeButtonText: {
    color: 'white',
    fontWeight: '600',
    fontSize: 16,
  },
});

export default NetworkStatusIndicator;