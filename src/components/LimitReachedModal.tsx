import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Modal,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Typography, Spacing, BorderRadius, Shadows } from '@/styles/theme';
import AppButton from '@/components/AppButton';

type LimitType = 'course' | 'quiz';

interface LimitReachedModalProps {
  visible: boolean;
  limitType: LimitType;
  usedAmount: number;
  totalLimit: number;
  onDismiss: () => void;
}

export default function LimitReachedModal({
  visible,
  limitType,
  usedAmount,
  totalLimit,
  onDismiss,
}: LimitReachedModalProps) {
  const router = useRouter();

  // Hitting a free-tier limit is the moment of highest intent — open the
  // paywall directly instead of an intermediate "Upgrade?" dialog that
  // most users cancel out of. The modal UI below is kept only as a
  // fallback should navigation fail.
  const openedPaywall = useRef(false);
  useEffect(() => {
    if (!visible) {
      openedPaywall.current = false;
      return;
    }
    if (openedPaywall.current) return;
    openedPaywall.current = true;
    try {
      router.push({ pathname: '/pricing', params: { trigger: 'limit_reached', limit: limitType } });
      onDismiss();
    } catch (error) {
      console.error('[LimitReachedModal] Failed to open paywall:', error);
    }
  }, [visible]);

  const handleUpgrade = () => {
    router.push({ pathname: '/pricing', params: { trigger: 'limit_reached', limit: limitType } });
    onDismiss();
  };

  const getTitle = () => {
    return limitType === 'course'
      ? 'Course Limit Reached'
      : 'Question Limit Reached';
  };

  const getMessage = () => {
    if (limitType === 'course') {
      return `You've generated ${usedAmount} of ${totalLimit} free courses.`;
    } else {
      return `You've used ${usedAmount} of ${totalLimit} free quiz questions.`;
    }
  };

  const getBenefitText = () => {
    return limitType === 'course'
      ? 'unlimited course generation.'
      : 'unlimited quiz generation.';
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onDismiss}
    >
      <View style={styles.overlay}>
        <View style={styles.content}>
          <View style={styles.iconContainer}>
            <Ionicons name="warning" size={48} color={Colors.warning} />
          </View>

          <Text style={styles.title}>{getTitle()}</Text>
          <Text style={styles.message}>{getMessage()}</Text>

          <View style={styles.benefitBox}>
            <Ionicons name="checkmark-circle" size={16} color={Colors.primary} />
            <Text style={styles.benefitText}>
              Upgrade to Pro for {getBenefitText()}
            </Text>
          </View>

          <AppButton
            title="Upgrade to Pro"
            onPress={handleUpgrade}
            style={styles.upgradeButton}
          />

          <TouchableOpacity style={styles.cancelButton} onPress={onDismiss}>
            <Text style={styles.cancelButtonText}>Cancel</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.lg,
  },
  content: {
    backgroundColor: Colors.background.primary,
    borderRadius: BorderRadius.lg,
    padding: Spacing.xl,
    width: '100%',
    maxWidth: 400,
    alignItems: 'center',
    ...Shadows.medium,
  },
  iconContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: Colors.warning + '20',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  title: {
    fontFamily: Typography.display.fontFamily,
    fontSize: Typography.display.fontSize.title,
    color: Colors.text.primary,
    textAlign: 'center',
    marginBottom: Spacing.sm,
  },
  message: {
    fontFamily: Typography.body.fontFamily,
    fontSize: Typography.body.fontSize.regular,
    color: Colors.text.secondary,
    textAlign: 'center',
    marginBottom: Spacing.md,
  },
  benefitBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.primary + '10',
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
    marginBottom: Spacing.lg,
    gap: Spacing.sm,
  },
  benefitText: {
    fontFamily: Typography.body.fontFamily,
    fontSize: Typography.body.fontSize.regular,
    color: Colors.text.primary,
    flex: 1,
  },
  upgradeButton: {
    marginBottom: Spacing.sm,
  },
  cancelButton: {
    paddingVertical: Spacing.sm,
  },
  cancelButtonText: {
    fontFamily: Typography.body.fontFamily,
    fontSize: Typography.body.fontSize.regular,
    color: Colors.text.secondary,
  },
});