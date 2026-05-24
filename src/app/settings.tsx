/**
 * Settings Screen
 *
 * Account settings, preferences, and app information.
 *
 * Apple App Store Compliance Requirements:
 * - Account deletion
 * - Privacy Policy link
 * - Terms of Service link
 * - Data export/access
 * - Contact/Support
 * - App version info
 *
 * Editorial Learning Aesthetic:
 * - Clean, organized layout
 * - Clear sections
 * - Sophisticated typography
 */

import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Alert,
  Linking,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Spacing, Colors } from '@/styles/theme';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useOnboarding } from '@/context/OnboardingContext';
import { useAuth } from '@/context/AuthContext';
import * as Haptics from 'expo-haptics';

export default function Settings() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { state } = useOnboarding();
  const { logout } = useAuth();

  const handleBack = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    // Use router.replace instead of router.back to avoid navigation errors
    router.replace('/dashboard');
  };

  const handleProfile = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.push('/profile');
  };

  const handlePrivacyPolicy = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const privacyPolicyUrl = process.env.EXPO_PUBLIC_PRIVACY_POLICY_URL;
    if (privacyPolicyUrl) {
      Linking.openURL(privacyPolicyUrl).catch(err => {
        Alert.alert('Error', 'Could not open privacy policy. Please visit learnrithm.com/privacy');
      });
    } else {
      Alert.alert('Error', 'Privacy policy URL not configured');
    }
  };

  const handleTermsOfService = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const termsOfServiceUrl = process.env.EXPO_PUBLIC_TERMS_OF_SERVICE_URL;
    if (termsOfServiceUrl) {
      Linking.openURL(termsOfServiceUrl).catch(err => {
        Alert.alert('Error', 'Could not open terms of service. Please visit learnrithm.com/terms');
      });
    } else {
      Alert.alert('Error', 'Terms of service URL not configured');
    }
  };

  const handleContactSupport = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const supportEmail = process.env.EXPO_PUBLIC_SUPPORT_EMAIL || 'support@learnrithm.com';
    Linking.openURL(`mailto:${supportEmail}`).catch(err => {
      Alert.alert('Error', 'Could not open email client');
    });
  };

  const handleRateApp = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const appStoreUrl = process.env.EXPO_PUBLIC_APP_STORE_URL;
    if (appStoreUrl) {
      Linking.openURL(appStoreUrl).catch(err => {
        Alert.alert('Error', 'Could not open App Store. Please search for Learnrithm AI in the App Store');
      });
    } else {
      Alert.alert('Error', 'App Store URL not configured');
    }
  };

  const handleDeleteAccount = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    Alert.alert(
      'Delete Account',
      'This action cannot be undone. All your data including courses, quizzes, and progress will be permanently deleted.\n\nAre you sure you want to delete your account?',
      [
        {
          text: 'Cancel',
          style: 'cancel',
          onPress: () => {},
        },
        {
          text: 'Delete Account',
          style: 'destructive',
          onPress: () => {
            // TODO: Implement actual account deletion API call
            console.log('Delete account for:', state.email);
            Alert.alert('Account Deletion Requested', 'You will receive an email to confirm the deletion of your account.');
          },
        },
      ],
      { cancelable: true }
    );
  };

  const handleExportData = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    // TODO: Implement actual data export functionality
    Alert.alert(
      'Export Data',
      'Your data will be sent to your email address. This may take a few minutes.',
      [
        {
          text: 'OK',
          onPress: () => {
            console.log('Export data for:', state.email);
          },
        },
      ],
      { cancelable: false }
    );
  };

  const handleClearCache = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    // TODO: Implement cache clearing functionality
    Alert.alert(
      'Clear Cache',
      'App cache will be cleared to free up storage space.',
      [
        {
          text: 'Cancel',
          style: 'cancel',
          onPress: () => {},
        },
        {
          text: 'Clear',
          style: 'default',
          onPress: () => {
            console.log('Clear app cache');
          },
        },
      ],
      { cancelable: true }
    );
  };

  const handleSignOut = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    Alert.alert(
      'Sign Out',
      'Are you sure you want to sign out?',
      [
        {
          text: 'Cancel',
          style: 'cancel',
          onPress: () => {},
        },
        {
          text: 'Sign Out',
          style: 'destructive',
          onPress: () => {
            logout();
            router.replace('/auth/WelcomeScreen');
          },
        },
      ],
      { cancelable: true }
    );
  };

  const handleUpgradeToPro = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    router.push('/pricing');
  };

  const renderSettingItem = (icon: any, title: string, subtitle: string | undefined, onPress: () => void, destructive: boolean = false) => (
    <TouchableOpacity
      style={[styles.settingItem, destructive && styles.settingItemDestructive]}
      onPress={onPress}
      activeOpacity={0.6}
    >
      <View style={[styles.settingIcon, destructive && styles.settingIconDestructive]}>
        <Ionicons name={icon} size={22} color={destructive ? '#EF4444' : Colors.text.secondary} />
      </View>
      <View style={styles.settingContent}>
        <Text style={[styles.settingTitle, destructive && styles.settingTitleDestructive]}>{title}</Text>
        {subtitle && <Text style={styles.settingSubtitle}>{subtitle}</Text>}
      </View>
      <Ionicons name="chevron-forward" size={20} color={Colors.text.tertiary} />
    </TouchableOpacity>
  );

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      {/* Back Button */}
      <View style={styles.topBar}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={handleBack}
          activeOpacity={0.6}
          accessibilityLabel="Go back"
          accessibilityRole="button"
        >
          <Ionicons
            name="chevron-back"
            size={24}
            color={Colors.text.primary}
          />
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Account Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Account</Text>
          {renderSettingItem(
            'person-outline',
            'Profile',
            state.name,
            handleProfile
          )}
          {renderSettingItem(
            'mail-outline',
            'Email',
            state.email || 'Not set',
            () => {}
          )}
        </View>

        {/* Upgrade to Pro Banner */}
        <View style={styles.section}>
          <TouchableOpacity
            style={styles.upgradeBanner}
            onPress={handleUpgradeToPro}
            activeOpacity={0.9}
          >
            <View style={styles.upgradeBannerContent}>
              <View style={styles.upgradeIconContainer}>
                <Ionicons name="diamond" size={28} color={Colors.secondary} />
              </View>
              <View style={styles.upgradeTextContainer}>
                <Text style={styles.upgradeTitle}>Upgrade to Pro</Text>
                <Text style={styles.upgradeSubtitle}>
                  Unlock unlimited AI, advanced features, and more!
                </Text>
              </View>
              <View style={styles.upgradeArrow}>
                <Ionicons name="arrow-forward" size={24} color={Colors.secondary} />
              </View>
            </View>
            <View style={styles.upgradeFeatures}>
              <View style={styles.upgradeFeature}>
                <Ionicons name="checkmark-circle" size={16} color={Colors.secondary} />
                <Text style={styles.upgradeFeatureText}>Unlimited AI conversations</Text>
              </View>
              <View style={styles.upgradeFeature}>
                <Ionicons name="checkmark-circle" size={16} color={Colors.secondary} />
                <Text style={styles.upgradeFeatureText}>Advanced quiz analytics</Text>
              </View>
              <View style={styles.upgradeFeature}>
                <Ionicons name="checkmark-circle" size={16} color={Colors.secondary} />
                <Text style={styles.upgradeFeatureText}>Unlimited course creation</Text>
              </View>
            </View>
          </TouchableOpacity>
        </View>

        {/* Learning Preferences Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Learning</Text>
          {renderSettingItem(
            'notifications-outline',
            'Notifications',
            'Enabled',
            () => Alert.alert('Notifications', 'Push notifications for new courses and quizzes are enabled.')
          )}
        </View>

        {/* Data & Privacy Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Data & Privacy</Text>
          {renderSettingItem(
            'download-outline',
            'Export My Data',
            'Download a copy of your data',
            handleExportData
          )}
          {renderSettingItem(
            'trash-outline',
            'Clear Cache',
            'Free up storage space',
            handleClearCache
          )}
        </View>

        {/* Legal Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Legal</Text>
          {renderSettingItem(
            'document-text-outline',
            'Privacy Policy',
            'How we protect your data',
            handlePrivacyPolicy
          )}
          {renderSettingItem(
            'document-outline',
            'Terms of Service',
            'Rules for using the app',
            handleTermsOfService
          )}
        </View>

        {/* Support Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Support</Text>
          {renderSettingItem(
            'chatbubble-outline',
            'Contact Support',
            'Get help with issues',
            handleContactSupport
          )}
          {renderSettingItem(
            'star-outline',
            'Rate This App',
            'Leave a review',
            handleRateApp
          )}
        </View>

        {/* Danger Zone */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Danger Zone</Text>
          {renderSettingItem(
            'person-remove-outline',
            'Delete Account',
            'Permanently delete your account and data',
            handleDeleteAccount,
            true
          )}
          {renderSettingItem(
            'log-out-outline',
            'Sign Out',
            'Sign out of the app',
            handleSignOut,
            true
          )}
        </View>

        {/* About Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>About</Text>
          <View style={styles.aboutCard}>
            <View style={styles.aboutIcon}>
              <Ionicons name="school-outline" size={32} color={Colors.primary} />
            </View>
            <View style={styles.aboutContent}>
              <Text style={styles.appName}>Learnrithm AI</Text>
              <Text style={styles.appVersion}>Version 1.0.0</Text>
              <Text style={styles.appDescription}>
                AI-powered learning companion for creating courses, quizzes, and getting homework help.
              </Text>
            </View>
          </View>
        </View>

        {/* Sign Out Button at Bottom */}
        <View style={styles.section}>
          <TouchableOpacity
            style={[styles.signOutButton, styles.signOutButtonFull]}
            onPress={handleSignOut}
            activeOpacity={0.8}
          >
            <Ionicons name="log-out-outline" size={22} color={Colors.background.secondary} />
            <Text style={styles.signOutButtonText}>Sign Out</Text>
          </TouchableOpacity>
        </View>

        {/* Extra padding for tab bar */}
        <View style={styles.tabSpacer} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.background.primary,
  },

  topBar: {
    paddingHorizontal: Spacing.sm,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.xs,
    height: 50,
  },

  backButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },

  scrollView: {
    flex: 1,
  },

  scrollContent: {
    paddingHorizontal: Spacing.md,
    paddingBottom: Spacing.xl,
  },

  section: {
    marginBottom: Spacing.xl,
  },

  sectionTitle: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 18,
    color: Colors.text.primary,
    marginBottom: Spacing.md,
    marginTop: Spacing.md,
  },

  settingItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.background.secondary,
    borderRadius: 12,
    padding: Spacing.md,
    marginBottom: Spacing.sm,
    borderWidth: 1,
    borderColor: Colors.ui.border,
  },

  settingItemDestructive: {
    borderColor: '#FECACA',
  },

  settingIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#EDF6FC',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.md,
  },

  settingIconDestructive: {
    backgroundColor: '#FEE2E2',
  },

  settingContent: {
    flex: 1,
  },

  settingTitle: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 16,
    color: Colors.text.primary,
    fontWeight: '600',
    marginBottom: Spacing.xs,
  },

  settingTitleDestructive: {
    color: '#EF4444',
  },

  settingSubtitle: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 13,
    color: Colors.text.secondary,
  },

  aboutCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.background.secondary,
    borderRadius: 12,
    padding: Spacing.lg,
    borderWidth: 1,
    borderColor: Colors.ui.border,
  },

  aboutIcon: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#EDF6FC',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.lg,
  },

  aboutContent: {
    flex: 1,
  },

  appName: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 20,
    color: Colors.text.primary,
    marginBottom: Spacing.xs,
  },

  appVersion: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    color: Colors.text.secondary,
    marginBottom: Spacing.md,
  },

  appDescription: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 13,
    color: Colors.text.secondary,
    lineHeight: 18,
  },

  signOutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#EF4444',
    borderRadius: 12,
    padding: Spacing.md,
    marginBottom: Spacing.sm,
  },

  signOutButtonFull: {
    width: '100%',
  },

  signOutButtonText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 16,
    color: Colors.background.secondary,
    fontWeight: '600',
    marginLeft: Spacing.md,
  },

  tabSpacer: {
    height: 80,
  },

  upgradeBanner: {
    backgroundColor: '#FEF3E7',
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: '#FED7AA',
  },

  upgradeBannerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.md,
  },

  upgradeIconContainer: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#FED7AA',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.md,
  },

  upgradeTextContainer: {
    flex: 1,
  },

  upgradeTitle: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 18,
    color: Colors.text.primary,
    marginBottom: Spacing.xs,
  },

  upgradeSubtitle: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 13,
    color: Colors.text.secondary,
    lineHeight: 18,
  },

  upgradeArrow: {
    marginLeft: Spacing.sm,
  },

  upgradeFeatures: {
    backgroundColor: Colors.background.secondary,
    paddingHorizontal: Spacing.md,
    paddingBottom: Spacing.md,
  },

  upgradeFeature: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.xs,
  },

  upgradeFeatureText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 12,
    color: Colors.text.primary,
    marginLeft: Spacing.sm,
    lineHeight: 16,
  },
});
