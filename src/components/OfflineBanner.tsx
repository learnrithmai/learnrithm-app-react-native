/**
 * OfflineBanner Component
 *
 * Prominent banner that appears when offline
 * Provides feedback about offline mode and pending operations
 */

import React, { useEffect, useState } from 'react';
import { View, StyleSheet, Text, TouchableOpacity, Animated } from 'react-native';
import { WifiOff, AlertTriangle, RefreshCw, X } from 'lucide-react-native';
import { useNetworkStatus } from '@/hooks/useNetworkStatus';
import { useOfflineMode } from '@/hooks/useOfflineMode';

interface OfflineBannerProps {
  onDismiss?: () => void;
  showQueueInfo?: boolean;
  autoHide?: boolean;
}

export function OfflineBanner({
  onDismiss,
  showQueueInfo = true,
  autoHide = false,
}: OfflineBannerProps) {
  const { isOnline, isConnectionExpensive } = useNetworkStatus(5000);
  const { offlineStatus, queueStats } = useOfflineMode();
  const [visible, setVisible] = useState(!isOnline);
  const [slideAnim] = useState(new Animated.Value(-100));
  const [isRefreshing, setIsRefreshing] = useState(false);

  useEffect(() => {
    if (!isOnline) {
      setVisible(true);
      Animated.spring(slideAnim, {
        toValue: 0,
        useNativeDriver: true,
        tension: 65,
        friction: 11,
      }).start();
    } else {
      Animated.spring(slideAnim, {
        toValue: -100,
        useNativeDriver: true,
        tension: 65,
        friction: 11,
      }).start(() => {
        if (autoHide) {
          setVisible(false);
        }
      });
    }
  }, [isOnline, slideAnim, autoHide]);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    // Trigger a refresh of network status
    await new Promise(resolve => setTimeout(resolve, 1000));
    setIsRefreshing(false);
  };

  const handleDismiss = () => {
    Animated.spring(slideAnim, {
      toValue: -100,
      useNativeDriver: true,
      tension: 65,
      friction: 11,
    }).start(() => {
      setVisible(false);
      if (onDismiss) {
        onDismiss();
      }
    });
  };

  if (!visible) {
    return null;
  }

  return (
    <Animated.View
      style={[
        styles.container,
        {
          transform: [{ translateY: slideAnim }],
        },
      ]}
    >
      <View style={styles.content}>
        <View style={styles.iconContainer}>
          {!isOnline ? (
            <WifiOff size={20} color="#FFFFFF" />
          ) : isConnectionExpensive ? (
            <AlertTriangle size={20} color="#FFFFFF" />
          ) : (
            <WifiOff size={20} color="#FFFFFF" />
          )}
        </View>

        <View style={styles.textContainer}>
          <Text style={styles.title}>
            {!isOnline ? 'You\'re Offline' : isConnectionExpensive ? 'Using Data' : 'Connection Issues'}
          </Text>

          {!isOnline && showQueueInfo && offlineStatus && queueStats ? (
            <Text style={styles.message}>
              {queueStats.totalOperations > 0
                ? `${queueStats.totalOperations} actions pending sync`
                : 'Some features may be limited'}
            </Text>
          ) : isConnectionExpensive ? (
            <Text style={styles.message}>
              Using cellular data - WiFi recommended for large downloads
            </Text>
          ) : (
            <Text style={styles.message}>
              Please check your internet connection
            </Text>
          )}
        </View>

        <View style={styles.actions}>
          {!isOnline && (
            <TouchableOpacity
              style={styles.refreshButton}
              onPress={handleRefresh}
              disabled={isRefreshing}
            >
              <RefreshCw
                size={16}
                color="#FFFFFF"
                style={isRefreshing ? styles.spinning : undefined}
              />
            </TouchableOpacity>
          )}

          <TouchableOpacity
            style={styles.dismissButton}
            onPress={handleDismiss}
          >
            <X size={20} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    backgroundColor: '#EF4444',
    paddingTop: 50, // Account for status bar
    paddingBottom: 16,
    paddingHorizontal: 16,
    zIndex: 2000,
    elevation: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 4.65,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconContainer: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    borderRadius: 20,
    padding: 8,
  },
  textContainer: {
    flex: 1,
  },
  title: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 4,
  },
  message: {
    color: 'rgba(255, 255, 255, 0.9)',
    fontSize: 12,
    lineHeight: 16,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  refreshButton: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    borderRadius: 16,
    padding: 8,
  },
  dismissButton: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    borderRadius: 16,
    padding: 8,
  },
  spinning: {
    // This would require additional animation setup
  },
});

export default OfflineBanner;