/**
 * OfflineStatusIndicator Component
 *
 * Visual indicator showing online/offline status and pending operations
 */

import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Wifi, WifiOff, AlertCircle, CheckCircle } from 'lucide-react-native';
import { useOfflineMode } from '@/hooks/useOfflineMode';

export interface OfflineStatusIndicatorProps {
  position?: 'top' | 'bottom';
  showDetails?: boolean;
  onPress?: () => void;
  style?: any;
}

export function OfflineStatusIndicator({
  position = 'top',
  showDetails = false,
  onPress,
  style,
}: OfflineStatusIndicatorProps) {
  const { isOnline, offlineStatus, queueStats } = useOfflineMode();
  const [isVisible, setIsVisible] = useState(false);

  // Show indicator when offline or when there are pending operations
  useEffect(() => {
    const shouldShow = !isOnline || (queueStats && queueStats.totalOperations > 0);
    setIsVisible(shouldShow);
  }, [isOnline, queueStats]);

  if (!isVisible || !offlineStatus) {
    return null;
  }

  const hasPendingOperations = queueStats && queueStats.totalOperations > 0;
  const pendingCount = queueStats?.totalOperations || 0;

  const statusColor = isOnline ? '#10B981' : '#EF4444';
  const statusIcon = isOnline ? (
    <Wifi size={16} color={statusColor} />
  ) : (
    <WifiOff size={16} color={statusColor} />
  );

  const positionStyles = position === 'top'
    ? styles.topContainer
    : styles.bottomContainer;

  return (
    <TouchableOpacity
      style={[styles.container, positionStyles, style]}
      onPress={onPress}
      activeOpacity={0.8}
      accessibilityLabel={`Network status: ${isOnline ? 'Online' : 'Offline'}`}
      accessibilityRole="button"
    >
      <View style={styles.content}>
        <View style={styles.iconContainer}>
          {statusIcon}
          {!isOnline && <AlertCircle size={12} color="#EF4444" style={styles.alertIcon} />}
        </View>

        <View style={styles.textContainer}>
          <Text style={[styles.statusText, { color: statusColor }]}>
            {isOnline ? 'Online' : 'Offline'}
          </Text>

          {showDetails && hasPendingOperations && (
            <Text style={styles.detailsText}>
              {pendingCount} pending {pendingCount === 1 ? 'operation' : 'operations'}
            </Text>
          )}

          {showDetails && isOnline && hasPendingOperations && (
            <Text style={styles.syncingText}>
              Syncing...
            </Text>
          )}
        </View>

        {hasPendingOperations && (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{pendingCount}</Text>
          </View>
        )}
      </View>
    </TouchableOpacity>
  );
}

// ============================================================================
// FULL-SCREEN OFFLINE BANNER
// ============================================================================

export interface OfflineBannerProps {
  visible?: boolean;
  message?: string;
  onDismiss?: () => void;
  showRetryButton?: boolean;
  onRetry?: () => void;
}

export function OfflineBanner({
  visible = true,
  message = 'You appear to be offline. Some features may be limited.',
  onDismiss,
  showRetryButton = true,
  onRetry,
}: OfflineBannerProps) {
  if (!visible) {
    return null;
  }

  return (
    <View style={styles.bannerContainer}>
      <View style={styles.bannerContent}>
        <WifiOff size={20} color="#FFFFFF" />
        <View style={styles.bannerTextContainer}>
          <Text style={styles.bannerTitle}>Offline Mode</Text>
          <Text style={styles.bannerMessage}>{message}</Text>
        </View>
      </View>

      <View style={styles.bannerActions}>
        {showRetryButton && (
          <TouchableOpacity
            style={styles.retryButton}
            onPress={onRetry}
            activeOpacity={0.8}
          >
            <Text style={styles.retryButtonText}>Retry</Text>
          </TouchableOpacity>
        )}

        {onDismiss && (
          <TouchableOpacity
            style={styles.dismissButton}
            onPress={onDismiss}
            activeOpacity={0.8}
          >
            <Text style={styles.dismissButtonText}>Dismiss</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

// ============================================================================
// QUIZ OFFLINE NOTICE
// ============================================================================

export interface QuizOfflineNoticeProps {
  hasCachedQuestions: boolean;
  onGoOnline?: () => void;
  onViewCached?: () => void;
}

export function QuizOfflineNotice({
  hasCachedQuestions,
  onGoOnline,
  onViewCached,
}: QuizOfflineNoticeProps) {
  return (
    <View style={styles.noticeContainer}>
      <AlertCircle size={24} color="#F59E0B" />
      <View style={styles.noticeContent}>
        <Text style={styles.noticeTitle}>You're Offline</Text>
        <Text style={styles.noticeMessage}>
          {hasCachedQuestions
            ? 'You can still take quizzes with cached questions.'
            : 'Quiz questions require an internet connection.'}
        </Text>

        <View style={styles.noticeActions}>
          {hasCachedQuestions && onViewCached && (
            <TouchableOpacity
              style={styles.cachedButton}
              onPress={onViewCached}
              activeOpacity={0.8}
            >
              <Text style={styles.cachedButtonText}>View Cached Quizzes</Text>
            </TouchableOpacity>
          )}

          {onGoOnline && (
            <TouchableOpacity
              style={styles.goOnlineButton}
              onPress={onGoOnline}
              activeOpacity={0.8}
            >
              <Text style={styles.goOnlineButtonText}>Go Online</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    </View>
  );
}

// ============================================================================
// PENDING OPERATIONS MODAL
// ============================================================================

export interface PendingOperationsModalProps {
  visible: boolean;
  onClose: () => void;
  operations: Array<{
    id: string;
    type: string;
    timestamp: number;
  }>;
  onClear?: () => void;
}

export function PendingOperationsModal({
  visible,
  onClose,
  operations,
  onClear,
}: PendingOperationsModalProps) {
  if (!visible) {
    return null;
  }

  return (
    <View style={styles.modalOverlay}>
      <View style={styles.modalContainer}>
        <View style={styles.modalHeader}>
          <AlertCircle size={24} color="#F59E0B" />
          <Text style={styles.modalTitle}>Pending Operations</Text>
        </View>

        <View style={styles.modalContent}>
          <Text style={styles.modalMessage}>
            {operations.length} {operations.length === 1 ? 'operation is' : 'operations are'} queued
            and will be processed when you're back online.
          </Text>

          <View style={styles.operationsList}>
            {operations.map((op) => (
              <View key={op.id} style={styles.operationItem}>
                <Text style={styles.operationType}>{op.type}</Text>
                <Text style={styles.operationTime}>
                  {new Date(op.timestamp).toLocaleTimeString()}
                </Text>
              </View>
            ))}
          </View>
        </View>

        <View style={styles.modalActions}>
          {onClear && (
            <TouchableOpacity
              style={styles.clearButton}
              onPress={onClear}
              activeOpacity={0.8}
            >
              <Text style={styles.clearButtonText}>Clear All</Text>
            </TouchableOpacity>
          )}

          <TouchableOpacity
            style={styles.closeButton}
            onPress={onClose}
            activeOpacity={0.8}
          >
            <Text style={styles.closeButtonText}>Close</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

// ============================================================================
// STYLES
// ============================================================================

const styles = StyleSheet.create({
  // Status Indicator
  container: {
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  topContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 1000,
  },
  bottomContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    zIndex: 1000,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  iconContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 12,
  },
  alertIcon: {
    marginLeft: 4,
  },
  textContainer: {
    flex: 1,
  },
  statusText: {
    fontSize: 14,
    fontWeight: '600',
  },
  detailsText: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: 2,
  },
  syncingText: {
    fontSize: 12,
    color: '#10B981',
    marginTop: 2,
  },
  badge: {
    backgroundColor: '#EF4444',
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 2,
    minWidth: 24,
    alignItems: 'center',
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
  },

  // Offline Banner
  bannerContainer: {
    backgroundColor: '#1F2937',
    padding: 16,
  },
  bannerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  bannerTextContainer: {
    flex: 1,
    marginLeft: 12,
  },
  bannerTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  bannerMessage: {
    fontSize: 14,
    color: '#9CA3AF',
  },
  bannerActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
  },
  retryButton: {
    backgroundColor: '#3B82F6',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
  },
  retryButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  dismissButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#6B7280',
  },
  dismissButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
  },

  // Quiz Offline Notice
  noticeContainer: {
    flexDirection: 'row',
    backgroundColor: '#FEF3C7',
    borderLeftWidth: 4,
    borderLeftColor: '#F59E0B',
    padding: 16,
    margin: 16,
    borderRadius: 8,
  },
  noticeContent: {
    flex: 1,
    marginLeft: 12,
  },
  noticeTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 4,
  },
  noticeMessage: {
    fontSize: 14,
    color: '#4B5563',
    marginBottom: 12,
  },
  noticeActions: {
    flexDirection: 'row',
    gap: 8,
  },
  cachedButton: {
    backgroundColor: '#3B82F6',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
  },
  cachedButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  goOnlineButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#3B82F6',
  },
  goOnlineButtonText: {
    color: '#3B82F6',
    fontSize: 14,
    fontWeight: '600',
  },

  // Pending Operations Modal
  modalOverlay: {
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
  modalContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 24,
    width: '90%',
    maxWidth: 400,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1F2937',
    marginLeft: 12,
  },
  modalContent: {
    marginBottom: 20,
  },
  modalMessage: {
    fontSize: 14,
    color: '#4B5563',
    marginBottom: 12,
  },
  operationsList: {
    backgroundColor: '#F3F4F6',
    borderRadius: 8,
    padding: 8,
  },
  operationItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  operationType: {
    fontSize: 14,
    color: '#1F2937',
    fontWeight: '500',
  },
  operationTime: {
    fontSize: 12,
    color: '#6B7280',
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
  },
  clearButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#EF4444',
  },
  clearButtonText: {
    color: '#EF4444',
    fontSize: 14,
    fontWeight: '600',
  },
  closeButton: {
    backgroundColor: '#3B82F6',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
  },
  closeButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
});

export default OfflineStatusIndicator;
