/**
 * Cheat Warning Modal Component
 *
 * Modal component to display warnings to users when cheating is detected
 * Shows severity-appropriate messaging and UI elements
 */

import React, { useEffect, useState } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Animated,
  Dimensions
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Typography, Spacing, BorderRadius } from '@/styles/theme';
import type { CheatWarning } from '@/types/cheatDetection';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

interface CheatWarningModalProps {
  visible: boolean;
  warning: CheatWarning;
  onDismiss: () => void;
  autoDismiss?: boolean;
  autoDismissDelay?: number;
}

export function CheatWarningModal({
  visible,
  warning,
  onDismiss,
  autoDismiss = false,
  autoDismissDelay = 5000
}: CheatWarningModalProps) {
  const [fadeAnim] = useState(new Animated.Value(0));

  useEffect(() => {
    if (visible) {
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 300,
        useNativeDriver: true
      }).start();

      if (autoDismiss && warning.severity === 'LOW') {
        const timer = setTimeout(() => {
          onDismiss();
        }, autoDismissDelay);

        return () => clearTimeout(timer);
      }
    } else {
      Animated.timing(fadeAnim, {
        toValue: 0,
        duration: 200,
        useNativeDriver: true
      }).start();
    }
  }, [visible, autoDismiss, autoDismissDelay, warning.severity, fadeAnim, onDismiss]);

  const getSeverityIcon = () => {
    switch (warning.severity) {
      case 'LOW':
        return '⚠️';
      case 'MEDIUM':
        return '⚠️';
      case 'HIGH':
        return '🚨';
      case 'CRITICAL':
        return '🛑';
      default:
        return '⚠️';
    }
  };

  const getSeverityColor = () => {
    switch (warning.severity) {
      case 'LOW':
        return Colors.warning;
      case 'MEDIUM':
        return Colors.warning;
      case 'HIGH':
        return Colors.error;
      case 'CRITICAL':
        return '#FF0000';
      default:
        return Colors.warning;
    }
  };

  const getSeverityText = () => {
    switch (warning.severity) {
      case 'LOW':
        return 'Notice';
      case 'MEDIUM':
        return 'Warning';
      case 'HIGH':
        return 'Serious Warning';
      case 'CRITICAL':
        return 'Critical Violation';
      default:
        return 'Warning';
    }
  };

  const getCheatTypeText = () => {
    switch (warning.cheatType) {
      case 'TAB_SWITCH':
        return 'Tab Switching Detected';
      case 'SCREENSHOT':
        return 'Screenshot Attempt Detected';
      case 'SCREEN_RECORDING':
        return 'Screen Recording Detected';
      case 'TIME_PATTERN':
        return 'Suspicious Timing Detected';
      case 'RAPID_SELECTION':
        return 'Rapid Selection Detected';
      case 'ANSWER_PATTERN':
        return 'Suspicious Pattern Detected';
      default:
        return 'Suspicious Activity';
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onDismiss}
    >
      <View style={styles.modalOverlay}>
        <Animated.View style={[styles.modalContent, { opacity: fadeAnim }]}>
          {/* Header */}
          <View style={[styles.header, { borderLeftColor: getSeverityColor() }]}>
            <Text style={styles.icon}>{getSeverityIcon()}</Text>
            <View style={styles.headerText}>
              <Text style={[styles.title, { color: getSeverityColor() }]}>
                {getSeverityText()}
              </Text>
              <Text style={styles.subtitle}>{getCheatTypeText()}</Text>
            </View>
          </View>

          {/* Body */}
          <View style={styles.body}>
            <Text style={styles.message}>{warning.message}</Text>

            {warning.questionIndex !== undefined && (
              <View style={styles.questionInfo}>
                <Ionicons name="information-circle-outline" size={16} color={Colors.textSecondary} />
                <Text style={styles.questionText}>
                  Question {warning.questionIndex + 1}
                </Text>
              </View>
            )}

            {/* Severity-specific information */}
            {warning.severity === 'HIGH' && (
              <View style={styles.infoBox}>
                <Text style={styles.infoText}>
                  Repeated violations will result in point deductions and potential quiz cancellation.
                </Text>
              </View>
            )}

            {warning.severity === 'CRITICAL' && (
              <View style={[styles.infoBox, styles.criticalBox]}>
                <Text style={styles.infoText}>
                  This is a critical violation. Your quiz may be cancelled if this behavior continues.
                </Text>
              </View>
            )}
          </View>

          {/* Footer */}
          <View style={styles.footer}>
            <TouchableOpacity
              style={[styles.button, styles.primaryButton]}
              onPress={onDismiss}
            >
              <Text style={styles.buttonText}>I Understand</Text>
            </TouchableOpacity>

            {warning.severity === 'HIGH' || warning.severity === 'CRITICAL' ? (
              <TouchableOpacity
                style={[styles.button, styles.secondaryButton]}
                onPress={() => {
                  // Could open a help/support screen
                  onDismiss();
                }}
              >
                <Text style={[styles.buttonText, styles.secondaryButtonText]}>
                  Learn More
                </Text>
              </TouchableOpacity>
            ) : null}
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.lg
  },
  modalContent: {
    backgroundColor: Colors.background,
    borderRadius: BorderRadius.lg,
    width: '100%',
    maxWidth: SCREEN_WIDTH * 0.85,
    maxHeight: SCREEN_WIDTH * 0.7,
    elevation: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 10
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    borderLeftWidth: 4,
    borderLeftColor: Colors.warning
  },
  icon: {
    fontSize: 32,
    marginRight: Spacing.md
  },
  headerText: {
    flex: 1
  },
  title: {
    fontSize: Typography.fontSize.lg,
    fontWeight: Typography.fontWeight.bold,
    color: Colors.warning
  },
  subtitle: {
    fontSize: Typography.fontSize.sm,
    color: Colors.textSecondary,
    marginTop: 2
  },
  body: {
    padding: Spacing.lg
  },
  message: {
    fontSize: Typography.fontSize.base,
    color: Colors.text,
    lineHeight: Typography.fontSize.base * 1.5
  },
  questionInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: Spacing.md,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
    backgroundColor: Colors.backgroundSecondary,
    borderRadius: BorderRadius.md,
    alignSelf: 'flex-start'
  },
  questionText: {
    fontSize: Typography.fontSize.sm,
    color: Colors.textSecondary,
    marginLeft: Spacing.xs
  },
  infoBox: {
    marginTop: Spacing.md,
    padding: Spacing.md,
    backgroundColor: Colors.warningLight,
    borderRadius: BorderRadius.md,
    borderLeftWidth: 3,
    borderLeftColor: Colors.warning
  },
  criticalBox: {
    backgroundColor: '#FFEBEE',
    borderLeftColor: '#FF0000'
  },
  infoText: {
    fontSize: Typography.fontSize.sm,
    color: Colors.text,
    lineHeight: Typography.fontSize.sm * 1.4
  },
  footer: {
    flexDirection: 'row',
    padding: Spacing.lg,
    gap: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: Colors.border
  },
  button: {
    flex: 1,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.md,
    alignItems: 'center',
    justifyContent: 'center'
  },
  primaryButton: {
    backgroundColor: Colors.primary
  },
  secondaryButton: {
    backgroundColor: Colors.backgroundSecondary,
    borderWidth: 1,
    borderColor: Colors.border
  },
  buttonText: {
    fontSize: Typography.fontSize.base,
    fontWeight: Typography.fontWeight.semibold,
    color: Colors.buttonText
  },
  secondaryButtonText: {
    color: Colors.text
  }
});
