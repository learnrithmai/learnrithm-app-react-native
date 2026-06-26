/**
 * NetworkAwareButton Component
 *
 * Example component that demonstrates network-aware functionality
 * Automatically adapts behavior based on network status
 */

import React, { useState } from 'react';
import { TouchableOpacity, Text, StyleSheet, ActivityIndicator, Alert } from 'react-native';
import { useNetworkContext } from '@/context/NetworkContext';
import { OfflineQueueType } from '@/utils/offlineManager';

interface NetworkAwareButtonProps {
  onPress: () => Promise<void>;
  children: React.ReactNode;
  operationType?: OfflineQueueType;
  operationData?: any;
  disabled?: boolean;
  style?: any;
}

export function NetworkAwareButton({
  onPress,
  children,
  operationType,
  operationData,
  disabled = false,
  style,
}: NetworkAwareButtonProps) {
  const { isOnline, networkQuality, addToQueue, queueStats } = useNetworkContext();
  const [isLoading, setIsLoading] = useState(false);
  const [isQueued, setIsQueued] = useState(false);

  const handlePress = async () => {
    if (disabled) return;

    // Check if network quality is too poor for immediate action
    if (!isOnline || networkQuality === 'poor' || networkQuality === 'offline') {
      if (operationType && operationData) {
        // Queue the operation for later
        setIsLoading(true);
        try {
          await addToQueue({
            type: operationType,
            data: operationData,
            priority: networkQuality === 'offline' ? 'high' : 'medium',
          });
          setIsQueued(true);
          Alert.alert(
            'Offline Mode',
            'Your action has been queued and will be completed when you\'re back online.'
          );
          setTimeout(() => setIsQueued(false), 3000);
        } catch (error) {
          Alert.alert('Error', 'Failed to queue operation. Please try again.');
        } finally {
          setIsLoading(false);
        }
      } else {
        Alert.alert(
          'Offline',
          'You\'re currently offline. Please connect to the internet to perform this action.'
        );
      }
      return;
    }

    // Proceed with normal action
    setIsLoading(true);
    try {
      await onPress();
    } catch (error) {
      Alert.alert('Error', 'Operation failed. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const getButtonColor = () => {
    if (disabled) return '#9CA3AF';
    if (isQueued) return '#10B981';
    if (!isOnline || networkQuality === 'poor') return '#F59E0B';
    return '#3B82F6';
  };

  const getButtonText = () => {
    if (isLoading) return 'Processing...';
    if (isQueued) return 'Queued ✓';
    if (!isOnline) return 'Offline';
    if (networkQuality === 'poor') return 'Poor Connection';
    return children;
  };

  return (
    <TouchableOpacity
      onPress={handlePress}
      disabled={disabled || isLoading}
      style={[styles.button, { backgroundColor: getButtonColor() }, style]}
    >
      {isLoading ? (
        <ActivityIndicator color="#FFFFFF" />
      ) : (
        <Text style={styles.text}>{getButtonText()}</Text>
      )}
      {queueStats && queueStats.totalOperations > 0 && (
        <Text style={styles.queueBadge}>
          {queueStats.totalOperations}
        </Text>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  button: {
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 50,
    position: 'relative',
  },
  text: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  queueBadge: {
    position: 'absolute',
    top: -8,
    right: -8,
    backgroundColor: '#EF4444',
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: 'bold',
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    textAlign: 'center',
    lineHeight: 20,
  },
});