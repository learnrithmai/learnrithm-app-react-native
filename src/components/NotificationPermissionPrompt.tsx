/**
 * Pre-Permission Notification Prompt
 *
 * This component provides a user-friendly explanation of why the app requests
 * push notification permissions before showing the system dialog. This follows
 * Apple's Human Interface Guidelines for permission requests and improves
 * the user experience by explaining the value before asking.
 *
 * Apple HIG Recommendation: Explain why your app needs permissions and
 * what value users will get before showing the system permission dialog.
 */

import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Image,
  Linking,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Spacing } from '@/styles/theme';
import * as Haptics from 'expo-haptics';

interface NotificationPermissionPromptProps {
  visible: boolean;
  onEnable: () => void;
  onNotNow: () => void;
  onLearnMore?: () => void;
}

export function NotificationPermissionPrompt({
  visible,
  onEnable,
  onNotNow,
  onLearnMore,
}: NotificationPermissionPromptProps) {
  if (!visible) return null;

  const handleEnable = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    onEnable();
  };

  const handleNotNow = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onNotNow();
  };

  const handleLearnMore = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (onLearnMore) {
      onLearnMore();
    } else {
      // Default: Link to privacy policy section about notifications
      const privacyPolicyUrl = process.env.EXPO_PUBLIC_PRIVACY_POLICY_URL;
      if (privacyPolicyUrl) {
        Linking.openURL(privacyPolicyUrl).catch(err => {
          console.error('[Notification Permission] Error opening privacy policy:', err);
        });
      }
    }
  };

  return (
    <View style={styles.overlay}>
      <View style={styles.modal}>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.iconContainer}>
            <Ionicons name="notifications" size={48} color={Colors.primary} />
          </View>
          <Text style={styles.title}>Stay on Track with Notifications</Text>
          <Text style={styles.subtitle}>
            Get timely reminders and updates to enhance your learning experience
          </Text>
        </View>

        {/* Benefits */}
        <View style={styles.content}>
          <Text style={styles.sectionTitle}>You&apos;ll receive notifications for:</Text>

          <View style={styles.benefitItem}>
            <View style={styles.benefitIcon}>
              <Ionicons name="school" size={24} color={Colors.primary} />
            </View>
            <View style={styles.benefitTextContainer}>
              <Text style={styles.benefitTitle}>Course Ready Alerts</Text>
              <Text style={styles.benefitDescription}>
                Get notified when your AI-generated courses are ready to study
              </Text>
            </View>
          </View>

          <View style={styles.benefitItem}>
            <View style={styles.benefitIcon}>
              <Ionicons name="calendar" size={24} color={Colors.primary} />
            </View>
            <View style={styles.benefitTextContainer}>
              <Text style={styles.benefitTitle}>Daily Study Reminders</Text>
              <Text style={styles.benefitDescription}>
                Stay consistent with personalized study reminders at your preferred time
              </Text>
            </View>
          </View>

          <View style={styles.benefitItem}>
            <View style={styles.benefitIcon}>
              <Ionicons name="trophy" size={24} color={Colors.primary} />
            </View>
            <View style={styles.benefitTextContainer}>
              <Text style={styles.benefitTitle}>Achievement Updates</Text>
              <Text style={styles.benefitDescription}>
                Celebrate milestones and track your learning progress
              </Text>
            </View>
          </View>

          <View style={styles.benefitItem}>
            <View style={styles.benefitIcon}>
              <Ionicons name="help-circle" size={24} color={Colors.primary} />
            </View>
            <View style={styles.benefitTextContainer}>
              <Text style={styles.benefitTitle}>Quiz & Assignment Reminders</Text>
              <Text style={styles.benefitDescription}>
                Never miss deadlines with timely reminders for quizzes and assignments
              </Text>
            </View>
          </View>

          {/* Privacy Notice */}
          <View style={styles.privacyNotice}>
            <Ionicons name="shield-checkmark" size={20} color="#10B981" />
            <Text style={styles.privacyText}>
              We respect your privacy. You can change notification preferences anytime in Settings.
            </Text>
          </View>

          {/* Learn More Link */}
          <TouchableOpacity style={styles.learnMoreLink} onPress={handleLearnMore}>
            <Text style={styles.learnMoreText}>Learn how we use notifications</Text>
            <Ionicons name="arrow-forward" size={16} color={Colors.primary} />
          </TouchableOpacity>
        </View>

        {/* Action Buttons */}
        <View style={styles.actions}>
          <TouchableOpacity
            style={[styles.button, styles.notNowButton]}
            onPress={handleNotNow}
          >
            <Text style={styles.notNowButtonText}>Not Now</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.button, styles.enableButton]}
            onPress={handleEnable}
          >
            <Text style={styles.enableButtonText}>Enable Notifications</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.lg,
    zIndex: 1000,
  },

  modal: {
    backgroundColor: Colors.background.primary,
    borderRadius: 20,
    width: '100%',
    maxWidth: 400,
    borderWidth: 1,
    borderColor: Colors.ui.border,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 8,
  },

  header: {
    padding: Spacing.xl,
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: Colors.ui.border,
  },

  iconContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#EDF6FC',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.md,
  },

  title: {
    fontFamily: 'Urbanist_600SemiBold',
    fontSize: 22,
    color: Colors.text.primary,
    textAlign: 'center',
    marginBottom: Spacing.sm,
  },

  subtitle: {
    fontFamily: 'Syne_400Regular',
    fontSize: 15,
    color: Colors.text.secondary,
    textAlign: 'center',
    lineHeight: 22,
  },

  content: {
    padding: Spacing.xl,
  },

  sectionTitle: {
    fontFamily: 'Urbanist_700Bold',
    fontSize: 16,
    color: Colors.text.primary,
    marginBottom: Spacing.lg,
  },

  benefitItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: Spacing.lg,
  },

  benefitIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#EDF6FC',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.md,
    flexShrink: 0,
  },

  benefitTextContainer: {
    flex: 1,
  },

  benefitTitle: {
    fontFamily: 'Urbanist_700Bold',
    fontSize: 15,
    color: Colors.text.primary,
    marginBottom: 4,
  },

  benefitDescription: {
    fontFamily: 'Syne_400Regular',
    fontSize: 13,
    color: Colors.text.secondary,
    lineHeight: 18,
  },

  privacyNotice: {
    flexDirection: 'row',
    backgroundColor: '#ECFDF5',
    borderRadius: 12,
    padding: Spacing.md,
    marginTop: Spacing.lg,
    borderWidth: 1,
    borderColor: '#D1FAE5',
  },

  privacyText: {
    fontFamily: 'Syne_400Regular',
    fontSize: 12,
    color: '#065F46',
    marginLeft: Spacing.sm,
    flex: 1,
    lineHeight: 16,
  },

  learnMoreLink: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    marginTop: Spacing.md,
    paddingVertical: Spacing.sm,
  },

  learnMoreText: {
    fontFamily: 'Syne_400Regular',
    fontSize: 14,
    color: Colors.primary,
    marginRight: 4,
  },

  actions: {
    flexDirection: 'row',
    padding: Spacing.lg,
    borderTopWidth: 1,
    borderTopColor: Colors.ui.divider,
    gap: Spacing.sm,
  },

  button: {
    flex: 1,
    paddingVertical: Spacing.md,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },

  notNowButton: {
    backgroundColor: Colors.ui.divider,
    borderWidth: 1,
    borderColor: Colors.ui.border,
  },

  notNowButtonText: {
    fontFamily: 'Urbanist_600SemiBold',
    fontSize: 15,
    color: Colors.text.primary,
  },

  enableButton: {
    backgroundColor: Colors.primary,
  },

  enableButtonText: {
    fontFamily: 'Urbanist_600SemiBold',
    fontSize: 15,
    color: Colors.background.secondary,
  },
});