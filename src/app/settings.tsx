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

import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Alert,
  Linking,
  Modal,
  TextInput,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Spacing, Colors } from '@/styles/theme';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useOnboarding } from '@/context/OnboardingContext';
import { useAuth } from '@/context/AuthContext';
import {
  Haptics,
  haptic,
  isHapticsEnabled,
  refreshHapticSettings,
  setHapticsEnabled,
  subscribeHapticsEnabled,
} from '@/lib/haptics';
import authService from '@/lib/api/authService';
import oauthService from '@/lib/api/oauthService';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import PersonalisedAdsSetting from '@/components/PersonalisedAdsSetting';
import ProBadge from '@/components/ProBadge';
import AppButton from '@/components/AppButton';
import WhatsAppJoinCard from '@/components/WhatsAppJoinCard';
import { restorePurchases } from '@/services/revenuecat';
import { logSubscriptionEvent } from '@/services/analytics';
import { requestAppReview } from '@/services/appReview';

export default function Settings() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { state } = useOnboarding();
  const { logout, user, isPro, refreshSubscriptionStatus } = useAuth();

  // Delete account confirmation states
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [confirmationText, setConfirmationText] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);
  const [textError, setTextError] = useState('');
  // Restore-purchase flow (App Review 3.1.1)
  const [isRestoring, setIsRestoring] = useState(false);

  // Vibration on/off — the one switch every haptic in the app obeys.
  const [hapticsOn, setHapticsOn] = useState(isHapticsEnabled());
  useEffect(() => {
    const unsubscribe = subscribeHapticsEnabled(setHapticsOn);
    refreshHapticSettings().then(() => setHapticsOn(isHapticsEnabled()));
    return unsubscribe;
  }, []);

  const handleToggleHaptics = async () => {
    const next = !hapticsOn;
    setHapticsOn(next);
    await setHapticsEnabled(next);
    if (next) haptic.success(); // feel it come back on
  };

  const handleBack = () => {
    haptic.tap();
    // Use router.replace instead of router.back to avoid navigation errors
    router.replace('/dashboard');
  };

  const handleProfile = () => {
    haptic.tap();
    router.push('/profile');
  };

  const handlePrivacyPolicy = () => {
    haptic.tap();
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
    haptic.tap();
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
    haptic.tap();
    const supportEmail = process.env.EXPO_PUBLIC_SUPPORT_EMAIL || 'support@learnrithm.com';
    Linking.openURL(`mailto:${supportEmail}`).catch(err => {
      Alert.alert('Error', 'Could not open email client');
    });
  };

  // Live chat with the support team (Zoho SalesIQ) — lives HERE in Settings,
  // not as a floating bubble on every screen (BUG-001/009 follow-up).
  const handleChatWithSupport = async () => {
    haptic.tap();
    try {
      const { openZohoSalesIQChat } = await import('@/services/zohoSalesIQ');
      await openZohoSalesIQChat();
    } catch (err) {
      Alert.alert(
        'Chat unavailable',
        'Live chat could not be opened right now. Reach us at ' +
          (process.env.EXPO_PUBLIC_SUPPORT_EMAIL || 'support@learnrithm.com'),
      );
    }
  };

  const handleRateApp = async () => {
    haptic.tap();
    // Native in-app review dialog when available (user stays in the app),
    // otherwise fall back to the store listing.
    const result = await requestAppReview();
    if (result === 'none') {
      Alert.alert(
        'Error',
        `Could not open the store. Please search for Learnrithm AI in the ${
          Platform.OS === 'android' ? 'Play Store' : 'App Store'
        }`
      );
    }
  };

  const handleLinkGoogleAccount = async () => {
    haptic.tap();
    try {
      const result = await oauthService.linkGoogleAccount();
      if (result.error) {
        Alert.alert('Error', result.error);
      } else {
        Alert.alert('Success', 'Google account linked successfully');
        // Refresh user data
        await authService.fetchUserData();
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to link Google account');
    }
  };

  const handleUnlinkGoogleAccount = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    Alert.alert(
      'Unlink Google Account',
      'Are you sure you want to unlink your Google account? You will need to use your password to sign in.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Unlink',
          style: 'destructive',
          onPress: async () => {
            try {
              if (!user?.id) {
                Alert.alert('Error', 'User ID not found');
                return;
              }
              await oauthService.unlinkGoogleAccount(user.id);
              Alert.alert('Success', 'Google account unlinked successfully');
              await authService.fetchUserData();
            } catch (error) {
              Alert.alert('Error', 'Failed to unlink Google account');
            }
          },
        },
      ]
    );
  };

  const handleDeleteAccount = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    setShowDeleteModal(true);
  };

  const performAccountDeletion = async () => {
    // Validate confirmation text
    if (confirmationText.trim().toLowerCase() !== 'delete account') {
      setTextError('Please type "delete account" exactly');
      haptic.error();
      return;
    }

    setIsDeleting(true);
    setTextError('');

    try {
      const userEmail = user?.email;
      if (!userEmail) {
        throw new Error('User email not found');
      }

      // Get API URL and auth token
      const apiUrl = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:5000/api/v2';
      const authToken = await authService.getAccessToken();

      if (!authToken) {
        throw new Error('Authentication token missing');
      }

      // Call delete account API
      const response = await fetch(`${apiUrl}/user/delete-user/${encodeURIComponent(userEmail)}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${authToken}`,
        },
        body: JSON.stringify({ 
          email: userEmail,
          confirmationText: confirmationText.trim()
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || data.message || `Failed to delete account (${response.status})`);
      }

      // Success - navigate first, then clear auth state to avoid flash of unmatched route
      haptic.success();
      setShowDeleteModal(false);
      setConfirmationText('');
      // Navigate to welcome screen before calling logout to avoid navigation conflicts
      router.replace('/auth/WelcomeScreen');
      // Small delay so navigation completes before auth state clears
      setTimeout(() => {
        logout();
      }, 100);
      Alert.alert(
        'Account Deleted',
        'Your account has been successfully deleted.',
        [{ text: 'OK' }]
      );
    } catch (error) {
      console.error('Delete account error:', error);
      haptic.error();
      Alert.alert(
        'Deletion Failed',
        error instanceof Error ? error.message : 'Failed to delete account. Please try again.',
        [{ text: 'OK' }]
      );
    } finally {
      setIsDeleting(false);
    }
  };

  const handleExportData = async () => {
    haptic.tap();

    Alert.alert(
      'Export My Data',
      'Your data will be compiled and sent to your email address. This may take a few minutes.',
      [
        {
          text: 'Cancel',
          style: 'cancel',
          onPress: () => {},
        },
        {
          text: 'Export',
          style: 'default',
          onPress: async () => {
            try {
              const apiUrl = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:5000/api/v2';
              const accessToken = await authService.getAccessToken();

              const userEmail = user?.email || state.email;

              if (!userEmail) {
                console.error('[Settings] No user email found for export. User:', user, 'State:', state);
                throw new Error('User email not found. Please log in again.');
              }

              const response = await fetch(`${apiUrl}/user/export-data/${encodeURIComponent(userEmail)}`, {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  'Authorization': `Bearer ${accessToken}`,
                },
              });

              if (response.ok) {
                Alert.alert(
                  'Export Requested',
                  'Your data export has been requested. You will receive an email with your data within 24 hours.'
                );
              } else {
                const errorData = await response.json();
                throw new Error(errorData.errorMsg || 'Export request failed');
              }
            } catch (error) {
              console.error('Export data error:', error);
              Alert.alert('Error', 'Failed to request data export. Please try again.');
            }
          },
        },
      ],
      { cancelable: true }
    );
  };

  const handleClearCache = async () => {
    haptic.tap();

    Alert.alert(
      'Clear Cache',
      'App cache will be cleared to free up storage space. Your authentication will be preserved, but some temporary data may be cleared.',
      [
        {
          text: 'Cancel',
          style: 'cancel',
          onPress: () => {},
        },
        {
          text: 'Clear',
          style: 'destructive',
          onPress: async () => {
            try {
              // Get all keys
              const keys = await AsyncStorage.getAllKeys();

              // Define authentication keys to preserve
              const authKeys = [
                'auth_access_token',
                'auth_refresh_token',
                'auth_user_data',
                'auth_token_expires'
              ];

              // Filter keys to remove (exclude auth keys)
              const keysToRemove = keys.filter(key => !authKeys.includes(key));

              // Remove all non-auth keys
              if (keysToRemove.length > 0) {
                await AsyncStorage.multiRemove(keysToRemove);
              }

              Alert.alert(
                'Cache Cleared',
                'App cache has been cleared successfully. Your authentication is preserved.',
                [
                  {
                    text: 'OK',
                    onPress: () => {
                      // Optionally refresh user data from backend
                      if (state.email) {
                        // Cache cleared for user
                      }
                    }
                  }
                ]
              );
            } catch (error) {
              console.error('Clear cache error:', error);
              Alert.alert('Error', 'Failed to clear cache. Please try again.');
            }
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

  // App Review 3.1.1: users must be able to restore previous purchases and
  // manage their subscription without leaving the app's ecosystem.
  const handleRestorePurchases = async () => {
    haptic.tap();
    if (isRestoring) return;
    try {
      setIsRestoring(true);
      const result = await restorePurchases();
      // Refresh AuthContext's subscription snapshot so isPro stays in sync.
      await refreshSubscriptionStatus().catch(console.error);

      if (result.success && result.isPro) {
        Alert.alert(
          'Purchases Restored',
          'Your Pro subscription has been restored.'
        );
        logSubscriptionEvent('SUBSCRIPTION_RESTORED').catch(console.error);
      } else if (result.success && !result.isPro) {
        Alert.alert(
          'No Purchases Found',
          'No previous Pro purchases were found for this Apple ID / Google account.'
        );
      } else {
        Alert.alert(
          'Restore Failed',
          'We could not restore your purchases. Please try again later.'
        );
      }
    } catch (error: any) {
      console.error('[Settings] Restore failed:', error);
      Alert.alert(
        'Restore Failed',
        error?.message || 'Please try again later.'
      );
    } finally {
      setIsRestoring(false);
    }
  };

  const handleManageSubscription = () => {
    haptic.tap();
    // Open the platform-native subscription management page.
    const url =
      Platform.OS === 'ios'
        ? 'https://apps.apple.com/account/subscriptions'
        : 'https://play.google.com/store/account/subscriptions';
    Linking.openURL(url).catch((err) => {
      console.error('[Settings] Could not open subscription management:', err);
      Alert.alert('Error', 'Could not open subscription management.');
    });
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
          <View style={styles.accountHeader}>
            <View style={styles.accountInfo}>
              <View style={styles.nameRow}>
                <Text style={styles.userName}>{user?.name || state.name || 'User'}</Text>
                {isPro && <ProBadge size="small" variant="featured" />}
              </View>
              <Text style={styles.userEmail}>{user?.email || state.email || 'Not set'}</Text>
            </View>
            <TouchableOpacity
              style={styles.profileButton}
              onPress={handleProfile}
              activeOpacity={0.7}
            >
              <Ionicons name="chevron-forward" size={20} color={Colors.text.tertiary} />
            </TouchableOpacity>
          </View>
        </View>

        {/* WhatsApp community — right after Account, TOP of Settings so
            nobody has to scroll. Same one-tap native WhatsApp open. */}
        <WhatsAppJoinCard compact />

        {/* Pro Member Status or Upgrade Banner */}
        {!isPro ? (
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
        ) : (
          <View style={styles.section}>
            <View style={styles.proMemberBanner}>
              <View style={styles.proMemberBannerContent}>
                <View style={styles.proIconContainer}>
                  <Ionicons name="diamond" size={32} color={Colors.secondary} />
                </View>
                <View style={styles.proMemberTextContainer}>
                  <Text style={styles.proMemberTitle}>Pro Member</Text>
                  <Text style={styles.proMemberSubtitle}>
                    You have access to all premium features!
                  </Text>
                </View>
                <View style={styles.proBadgeContainer}>
                  <ProBadge size="medium" variant="featured" showIcon={true} text="full" />
                </View>
              </View>
              <View style={styles.proFeatures}>
                <View style={styles.proFeature}>
                  <Ionicons name="checkmark-circle" size={16} color={Colors.secondary} />
                  <Text style={styles.proFeatureText}>Unlimited AI conversations</Text>
                </View>
                <View style={styles.proFeature}>
                  <Ionicons name="checkmark-circle" size={16} color={Colors.secondary} />
                  <Text style={styles.proFeatureText}>Advanced quiz analytics</Text>
                </View>
                <View style={styles.proFeature}>
                  <Ionicons name="checkmark-circle" size={16} color={Colors.secondary} />
                  <Text style={styles.proFeatureText}>Unlimited course creation</Text>
                </View>
              </View>
            </View>
          </View>
        )}

        {/* Subscription Section - App Review 3.1.1 */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Subscription</Text>
          {renderSettingItem(
            'refresh-circle-outline',
            isRestoring ? 'Restoring…' : 'Restore Purchases',
            'Restore previous Pro purchases',
            handleRestorePurchases
          )}
          {renderSettingItem(
            'create-outline',
            'Manage Subscription',
            Platform.OS === 'ios' ? 'Manage in the App Store' : 'Manage in Google Play',
            handleManageSubscription
          )}
        </View>

        {/* Language Section — BUG A1: this control did not exist, so the
            supported languages (en/fr/es/ar) were unreachable in-app.
            LanguageSwitcher persists locally (AsyncStorage) and
            LanguageContext syncs the choice to the backend profile, where
            attachUserLanguage feeds it into AI prompts. */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Language</Text>
          <LanguageSwitcher />
          <Text style={styles.languageHint}>
            Translates quiz screens. Your lessons, quizzes and AI answers also
            follow this language.
          </Text>
        </View>

        {/* Vibration Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Vibration</Text>
          {renderSettingItem(
            hapticsOn ? 'phone-portrait-outline' : 'notifications-off-outline',
            hapticsOn ? 'Vibration: On' : 'Vibration: Off',
            hapticsOn ? 'Tap to turn off taps and celebration buzzes' : 'Tap to turn vibration back on',
            handleToggleHaptics
          )}
        </View>

        {/* Linked Accounts Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Linked Accounts</Text>
          {user?.method === 'google' ? (
            renderSettingItem(
              'logo-google',
              'Unlink Google Account',
              'Remove Google Sign-In',
              handleUnlinkGoogleAccount,
              false
            )
          ) : (
            renderSettingItem(
              'logo-google',
              'Link Google Account',
              'Add Google Sign-In',
              handleLinkGoogleAccount,
              false
            )
          )}
        </View>

        {/* Data & Privacy Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Data & Privacy</Text>
          <PersonalisedAdsSetting />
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
            'chatbubbles-outline',
            'Chat with Customer Support',
            'Live chat with our support team',
            handleChatWithSupport
          )}
          {renderSettingItem(
            'mail-outline',
            'Contact Support',
            'Email the team',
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
            'Delete your account and data',
            handleDeleteAccount,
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
          <AppButton
            title="Sign Out"
            onPress={handleSignOut}
            variant="danger"
            style={styles.signOutButton}
          />
        </View>

        {/* Extra padding for tab bar */}
        <View style={styles.tabSpacer} />
      </ScrollView>

      {/* Delete Account Modal */}
      <Modal
        visible={showDeleteModal}
        transparent
        animationType="slide"
        onRequestClose={() => {
          setShowDeleteModal(false);
        }}
        accessibilityLabel="Delete account confirmation"
        accessibilityRole="alert"
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalOverlay}
        >
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <TouchableOpacity
                onPress={() => {
                  setShowDeleteModal(false);
                  setConfirmationText('');
                  setTextError('');
                }}
                style={styles.modalCloseButton}
                accessibilityLabel="Close modal"
                accessibilityRole="button"
              >
                <Ionicons name="close" size={24} color={Colors.text.primary} />
              </TouchableOpacity>
              <Ionicons name="warning" size={32} color="#FF3B30" />
              <Text style={styles.modalTitle}>Delete Account</Text>
            </View>

            <ScrollView
              style={styles.modalScroll}
              contentContainerStyle={styles.modalScrollContent}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              <Text style={styles.modalWarningText}>
                This will permanently delete your account and all data.
              </Text>

              <View style={styles.deletionList} accessibilityRole="list" accessibilityLabel="Items that will be deleted">
                <View style={styles.deletionItem}>
                  <Ionicons name="close-circle" size={18} color="#FF3B30" />
                  <Text style={styles.deletionItemText}>Courses &amp; progress</Text>
                </View>
                <View style={styles.deletionItem}>
                  <Ionicons name="close-circle" size={18} color="#FF3B30" />
                  <Text style={styles.deletionItemText}>Quiz history &amp; scores</Text>
                </View>
                <View style={styles.deletionItem}>
                  <Ionicons name="close-circle" size={18} color="#FF3B30" />
                  <Text style={styles.deletionItemText}>Account settings &amp; data</Text>
                </View>
              </View>

              <View style={styles.warningBox}>
                <Ionicons name="alert-circle" size={18} color="#FF9500" />
                <Text style={styles.warningBoxText}>
                  Cannot be undone. Cancel subscriptions via Apple ID first.
                </Text>
              </View>

              <View style={styles.confirmationSection}>
                <Text style={styles.confirmationLabel}>
                  Type <Text style={styles.confirmationHighlight}>&quot;delete account&quot;</Text> to confirm:
                </Text>

                <TextInput
                  style={styles.confirmationInput}
                  placeholder="delete account"
                  placeholderTextColor={Colors.text.tertiary}
                  value={confirmationText}
                  onChangeText={(text) => {
                    setConfirmationText(text);
                    if (textError) setTextError('');
                  }}
                  autoCapitalize="none"
                  autoCorrect={false}
                  editable={!isDeleting}
                  accessibilityLabel="Type delete account to confirm"
                  accessibilityHint="Type the phrase delete account to confirm account deletion"
                />

                {textError ? (
                  <Text style={styles.errorText} accessibilityRole="alert">{textError}</Text>
                ) : null}

                <Text style={styles.hintText}>
                  {confirmationText.trim().toLowerCase() === 'delete account' ? '✓ Ready to delete' : 'Type: delete account'}
                </Text>
              </View>
            </ScrollView>

            <View style={styles.modalButtons}>
              <AppButton
                title="Cancel"
                onPress={() => {
                  setShowDeleteModal(false);
                  setConfirmationText('');
                  setTextError('');
                  haptic.tap();
                }}
                variant="secondary"
                disabled={isDeleting}
                style={styles.modalButton}
                accessibilityLabel="Cancel account deletion"
              />

              <AppButton
                title="Delete Account"
                onPress={performAccountDeletion}
                variant="danger"
                disabled={isDeleting || confirmationText.trim().toLowerCase() !== 'delete account'}
                loading={isDeleting}
                style={styles.modalButton}
                accessibilityLabel="Delete account permanently"
              />
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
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
    fontFamily: 'Urbanist_600SemiBold',
    fontSize: 18,
    color: Colors.text.primary,
    marginBottom: Spacing.md,
    marginTop: Spacing.md,
  },
  languageHint: {
    fontFamily: 'Urbanist_400Regular',
    fontSize: 13,
    color: Colors.text.tertiary,
    marginTop: Spacing.sm,
  },

  accountHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.background.secondary,
    borderRadius: 12,
    padding: Spacing.md,
    marginBottom: Spacing.sm,
    borderWidth: 2,
    borderBottomWidth: 5,
    borderColor: Colors.ui.border,
  },

  accountInfo: {
    flex: 1,
  },

  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginBottom: Spacing.xs,
  },

  userName: {
    fontFamily: 'Syne_400Regular',
    fontSize: 16,
    color: Colors.text.primary,
    fontWeight: '600',
  },

  userEmail: {
    fontFamily: 'Syne_400Regular',
    fontSize: 13,
    color: Colors.text.secondary,
  },

  profileButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: Spacing.sm,
  },

  settingItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.background.secondary,
    borderRadius: 12,
    padding: Spacing.md,
    marginBottom: Spacing.sm,
    borderWidth: 2,
    borderBottomWidth: 5,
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
    fontFamily: 'Syne_400Regular',
    fontSize: 16,
    color: Colors.text.primary,
    fontWeight: '600',
    marginBottom: Spacing.xs,
  },

  settingTitleDestructive: {
    color: '#EF4444',
  },

  settingSubtitle: {
    fontFamily: 'Syne_400Regular',
    fontSize: 13,
    color: Colors.text.secondary,
  },

  aboutCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.background.secondary,
    borderRadius: 12,
    padding: Spacing.lg,
    borderWidth: 2,
    borderBottomWidth: 5,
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
    fontFamily: 'Urbanist_600SemiBold',
    fontSize: 20,
    color: Colors.text.primary,
    marginBottom: Spacing.xs,
  },

  appVersion: {
    fontFamily: 'Syne_400Regular',
    fontSize: 14,
    color: Colors.text.secondary,
    marginBottom: Spacing.md,
  },

  appDescription: {
    fontFamily: 'Syne_400Regular',
    fontSize: 13,
    color: Colors.text.secondary,
    lineHeight: 18,
  },

  signOutButton: {
    marginBottom: Spacing.sm,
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
    fontFamily: 'Urbanist_600SemiBold',
    fontSize: 18,
    color: Colors.text.primary,
    marginBottom: Spacing.xs,
  },

  upgradeSubtitle: {
    fontFamily: 'Syne_400Regular',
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
    fontFamily: 'Syne_400Regular',
    fontSize: 12,
    color: Colors.text.primary,
    marginLeft: Spacing.sm,
    lineHeight: 16,
  },

  // Pro Member Banner Styles
  proMemberBanner: {
    backgroundColor: '#D6F6E7',
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: '#B5EAD7',
  },

  proMemberBannerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.md,
  },

  proIconContainer: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#B5EAD7',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.md,
  },

  proMemberTextContainer: {
    flex: 1,
  },

  proMemberTitle: {
    fontFamily: 'Urbanist_600SemiBold',
    fontSize: 18,
    color: Colors.text.primary,
    marginBottom: Spacing.xs,
  },

  proMemberSubtitle: {
    fontFamily: 'Syne_400Regular',
    fontSize: 13,
    color: Colors.text.secondary,
    lineHeight: 18,
  },

  proBadgeContainer: {
    marginLeft: Spacing.sm,
  },

  proFeatures: {
    backgroundColor: Colors.background.secondary,
    paddingHorizontal: Spacing.md,
    paddingBottom: Spacing.md,
  },

  proFeature: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.xs,
  },

  proFeatureText: {
    fontFamily: 'Syne_400Regular',
    fontSize: 12,
    color: Colors.text.primary,
    marginLeft: Spacing.sm,
    lineHeight: 16,
  },

  // Modal Styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.md,
  },

  modalContent: {
    backgroundColor: Colors.background.primary,
    borderRadius: 20,
    width: '100%',
    maxWidth: 400,
    alignSelf: 'center',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: Colors.ui.border,
    maxHeight: '85%',
    flexShrink: 1,
  },

  modalHeader: {
    padding: Spacing.md,
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: Colors.ui.border,
    backgroundColor: Colors.background.secondary,
    position: 'relative',
    minHeight: 60,
  },

  modalCloseButton: {
    position: 'absolute',
    right: Spacing.sm,
    top: Spacing.sm,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: Colors.ui.divider,
    alignItems: 'center',
    justifyContent: 'center',
  },

  modalTitle: {
    fontFamily: 'Urbanist_600SemiBold',
    fontSize: 18,
    color: Colors.text.primary,
    marginTop: Spacing.xs,
  },

  modalScroll: {
    flexShrink: 1,
  },

  modalScrollContent: {
    padding: Spacing.md,
  },

  modalWarningText: {
    fontFamily: 'Syne_400Regular',
    fontSize: 14,
    color: Colors.text.primary,
    lineHeight: 20,
    marginBottom: Spacing.sm,
    textAlign: 'center',
  },

  deletionList: {
    marginBottom: Spacing.sm,
  },

  deletionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.xs,
  },

  deletionItemText: {
    fontFamily: 'Syne_400Regular',
    fontSize: 13,
    color: Colors.text.primary,
    marginLeft: Spacing.sm,
  },

  warningBox: {
    flexDirection: 'row',
    backgroundColor: '#FEF3E7',
    borderRadius: 8,
    padding: Spacing.sm,
    marginBottom: Spacing.sm,
    borderWidth: 1,
    borderColor: '#FED7AA',
  },

  warningBoxText: {
    fontFamily: 'Syne_400Regular',
    fontSize: 12,
    color: Colors.text.primary,
    marginLeft: Spacing.sm,
    flex: 1,
    lineHeight: 16,
  },

  modalButtons: {
    flexDirection: 'row',
    padding: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: Colors.ui.border,
    backgroundColor: Colors.background.secondary,
    gap: Spacing.sm,
  },

  modalButton: {
    flex: 1,
  },

  confirmationSection: {
    padding: Spacing.md,
    backgroundColor: Colors.background.secondary,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: Colors.ui.border,
  },

  confirmationLabel: {
    fontFamily: 'Syne_400Regular',
    fontSize: 13,
    color: Colors.text.primary,
    lineHeight: 18,
    marginBottom: Spacing.sm,
    textAlign: 'center',
  },

  confirmationHighlight: {
    fontFamily: 'Urbanist_700Bold',
    color: '#FF3B30',
  },

  confirmationInput: {
    backgroundColor: Colors.background.primary,
    borderRadius: 8,
    padding: Spacing.sm,
    borderWidth: 1,
    borderColor: Colors.ui.border,
    fontFamily: 'Syne_400Regular',
    fontSize: 14,
    color: Colors.text.primary,
    marginBottom: Spacing.xs,
    textAlign: 'center',
  },

  hintText: {
    fontFamily: 'Syne_400Regular',
    fontSize: 11,
    color: Colors.text.secondary,
    marginTop: Spacing.xs,
    textAlign: 'center',
  },

  errorText: {
    fontFamily: 'Syne_400Regular',
    fontSize: 11,
    color: '#FF3B30',
    marginTop: Spacing.xs,
    textAlign: 'center',
  },
});
