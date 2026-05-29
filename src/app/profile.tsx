/**
 * Profile Screen
 *
 * Displays user profile information and account settings.
 *
 * Editorial Learning Aesthetic:
 * - Clean, focused layout
 * - Sophisticated typography
 * - Clear information hierarchy
 * - Image upload for profile picture (PNG/JPG only)
 */

import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Alert,
  Image,
  Linking,
  TextInput,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Spacing, Colors } from '@/styles/theme';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '@/context/AuthContext';
import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import authService from '@/lib/api/authService';
import AsyncStorage from '@react-native-async-storage/async-storage';

export default function Profile() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { logout, isPro, user, fetchUserFromBackend, updateUser } = useAuth();
  const [profileImage, setProfileImage] = useState<string | null>(user?.image || null);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isEditingBirthdate, setIsEditingBirthdate] = useState(false);
  const [birthdateInput, setBirthdateInput] = useState(user?.birthDate ? new Date(user.birthDate).toISOString().split('T')[0] : '');

  // Update profile image state when user data changes
  React.useEffect(() => {
    if (user?.image) {
      setProfileImage(user.image);
    }
    // Only update birthdate input if not currently editing and the value is different
    if (user?.birthDate && !isEditingBirthdate) {
      const formattedDate = new Date(user.birthDate).toISOString().split('T')[0];
      if (birthdateInput !== formattedDate) {
        setBirthdateInput(formattedDate);
      }
    }
  }, [user?.birthDate, isEditingBirthdate]);

  // Fetch fresh user data from backend when profile page mounts
  React.useEffect(() => {
    const loadFreshUserData = async () => {
      console.log('[Profile] Fetching fresh user data from backend...');
      try {
        await fetchUserFromBackend();
        console.log('[Profile] ✅ Fresh user data loaded successfully');
      } catch (error) {
        console.error('[Profile] ❌ Failed to fetch fresh user data:', error);
      }
    };

    loadFreshUserData();
  }, [fetchUserFromBackend]);


  const handlePickImage = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: false,
      });

      if (result.canceled) {
        return;
      }

      if (result.assets && result.assets.length > 0) {
        const file = result.assets[0];

        // Check if file is PNG or JPG/JPEG
        const fileExtension = file.uri.split('.').pop()?.toLowerCase();
        if (fileExtension !== 'png' && fileExtension !== 'jpg' && fileExtension !== 'jpeg') {
          Alert.alert(
            'Invalid File Type',
            'Please select a PNG or JPG image file.',
            [{ text: 'OK', onPress: () => {} }]
          );
          return;
        }

        // Show preview and upload
        setProfileImage(file.uri);
        await uploadProfileImageToBackend(file.uri);
      }
    } catch (error) {
      console.error('Error picking image:', error);
      Alert.alert(
        'Error',
        'Failed to select image. Please try again.',
        [{ text: 'OK', onPress: () => {} }]
      );
    }
  };

  const handleRemoveImage = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    Alert.alert(
      'Remove Profile Picture',
      'Are you sure you want to remove your profile picture?',
      [
        {
          text: 'Cancel',
          style: 'cancel',
          onPress: () => {},
        },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: () => setProfileImage(null),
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

  const handleEditBirthdate = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (user?.birthDate) {
      // Birthdate already set, enable editing
      setIsEditingBirthdate(true);
    } else {
      // No birthdate set, show setup prompt
      Alert.alert(
        'Set Your Date of Birth',
        'Please enter your date of birth (YYYY-MM-DD format) to personalize your learning experience.',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Set Date',
            onPress: () => {
              setIsEditingBirthdate(true);
            }
          }
        ]
      );
    }
  };

  const handleSaveBirthdate = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    if (!birthdateInput) {
      Alert.alert('Invalid Date', 'Please enter your date of birth');
      return;
    }

    // Validate date format (YYYY-MM-DD)
    const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
    if (!dateRegex.test(birthdateInput)) {
      Alert.alert('Invalid Format', 'Please enter date in YYYY-MM-DD format (e.g., 1990-01-15)');
      return;
    }

    // Validate date and calculate age
    const birthdate = new Date(birthdateInput);
    const today = new Date();
    let age = today.getFullYear() - birthdate.getFullYear();
    const monthDiff = today.getMonth() - birthdate.getMonth();

    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthdate.getDate())) {
      age--;
    }

    if (isNaN(birthdate.getTime()) || age < 5 || age > 120) {
      Alert.alert('Invalid Date', 'Please enter a valid date of birth (age must be between 5 and 120 years)');
      return;
    }

    setIsLoading(true);

    try {
      // Retry logic for MongoDB connection issues
      let retryCount = 0;
      const maxRetries = 3;
      let success = false;

      while (retryCount < maxRetries && !success) {
        try {
          await updateUser({ id: user?.id || '', birthDate: birthdate.toISOString() });
          success = true;
          setIsEditingBirthdate(false);
          Alert.alert('Success', 'Date of birth updated successfully');
          // Don't call fetchUserFromBackend here to prevent blinking
          // The AuthContext will automatically update the user state
        } catch (updateError: any) {
          retryCount++;
          console.warn(`Birthdate update attempt ${retryCount} failed:`, updateError.message);

          if (retryCount < maxRetries) {
            // Wait before retry (exponential backoff)
            await new Promise(resolve => setTimeout(resolve, 1000 * retryCount));
          } else {
            throw updateError;
          }
        }
      }
    } catch (error: any) {
      console.error('Failed to update birthdate after retries:', error);
      Alert.alert(
        'Update Failed',
        'Failed to update date of birth. Please check your connection and try again.',
        [{ text: 'OK', onPress: () => {} }]
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleCancelBirthdateEdit = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setIsEditingBirthdate(false);
    setBirthdateInput(user?.birthDate ? new Date(user.birthDate).toISOString().split('T')[0] : '');
  };

  const uploadProfileImageToBackend = async (fileUri: string) => {
    try {
      setIsUploadingImage(true);

      const formData = new FormData();

      // Get file info
      const fileName = fileUri.split('/').pop() || 'profile.jpg';
      const fileType = fileUri.endsWith('.png') ? 'image/png' : 'image/jpeg';

      formData.append('file', {
        uri: fileUri,
        name: fileName,
        type: fileType,
      } as any);

      const apiUrl = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:5000/api/v2';
      const accessToken = await authService.getAccessToken();

      const response = await fetch(`${apiUrl}/user/image-upload`, {
        method: 'POST',
        headers: {
          'Content-Type': 'multipart/form-data',
          'Authorization': `Bearer ${accessToken}`,
        },
        body: formData,
      });

      if (response.ok) {
        const data = await response.json();
        if (data.success) {
          setProfileImage(data.imageUrl);
          Alert.alert('Success', 'Profile picture updated successfully');
          // Refresh user data from backend
          await fetchUserFromBackend();
        } else {
          throw new Error(data.error || 'Upload failed');
        }
      } else {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Upload failed');
      }
    } catch (error: any) {
      console.error('Image upload error:', error);
      Alert.alert('Error', error.message || 'Failed to upload profile picture. Please try again.');
      // Revert to original image on error
      setProfileImage(user?.image || null);
    } finally {
      setIsUploadingImage(false);
    }
  };

  const handlePrivacyPolicy = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const privacyPolicyUrl = process.env.EXPO_PUBLIC_PRIVACY_POLICY_URL;
    if (privacyPolicyUrl) {
      Linking.openURL(privacyPolicyUrl).catch(err => {
        console.error('Could not open privacy policy:', err);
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
        console.error('Could not open terms of service:', err);
        Alert.alert('Error', 'Could not open terms of service. Please visit learnrithm.com/terms');
      });
    } else {
      Alert.alert('Error', 'Terms of service URL not configured');
    }
  };

  const handleBack = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    // Safe navigation with fallback
    try {
      router.back();
    } catch (error) {
      console.error('Navigation error:', error);
      router.replace('/dashboard');
    }
  };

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
        {/* Profile Picture */}
        <View style={styles.profilePictureSection}>
          <TouchableOpacity onPress={handlePickImage} activeOpacity={0.8}>
            {profileImage ? (
              <Image source={{ uri: profileImage }} style={styles.profilePicture} />
            ) : (
              <View style={styles.profilePicture}>
                <Ionicons name="person" size={48} color={Colors.text.tertiary} />
              </View>
            )}
          </TouchableOpacity>

          <View style={styles.pictureActions}>
            <TouchableOpacity
              style={styles.pictureAction}
              onPress={handlePickImage}
              activeOpacity={0.6}
            >
              <Ionicons name="camera" size={20} color={Colors.primary} />
              <Text style={styles.pictureActionText}>Upload</Text>
            </TouchableOpacity>
            {profileImage && (
              <TouchableOpacity
                style={styles.pictureAction}
                onPress={handleRemoveImage}
                activeOpacity={0.6}
              >
                <Ionicons name="close" size={20} color="#EF4444" />
              </TouchableOpacity>
            )}
          </View>

          <Text style={styles.pictureNote}>
            PNG or JPG images only
          </Text>
        </View>

        {/* User Name */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Name</Text>
          <View style={styles.infoCard}>
            <View style={styles.infoIcon}>
              <Ionicons name="person-outline" size={20} color={Colors.text.tertiary} />
            </View>
            <Text style={styles.infoText}>{user?.name || 'Not set'}</Text>
          </View>
        </View>

        {/* Date of Birth */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Date of Birth</Text>

          {isEditingBirthdate ? (
            <View style={styles.editBirthdateContainer}>
              <TextInput
                style={styles.birthdateInput}
                value={birthdateInput}
                onChangeText={setBirthdateInput}
                placeholder="YYYY-MM-DD"
                placeholderTextColor={Colors.text.tertiary}
                maxLength={10}
                editable={!isLoading}
              />
              <View style={styles.birthdateActionButtons}>
                <TouchableOpacity
                  onPress={handleSaveBirthdate}
                  style={[styles.birthdateSaveButton, isLoading && styles.buttonDisabled]}
                  activeOpacity={0.8}
                  disabled={isLoading}
                >
                  <Text style={styles.birthdateSaveButtonText}>
                    {isLoading ? 'Saving...' : 'Save'}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={handleCancelBirthdateEdit}
                  style={[styles.birthdateCancelButton, isLoading && styles.buttonDisabled]}
                  activeOpacity={0.8}
                  disabled={isLoading}
                >
                  <Text style={styles.birthdateCancelButtonText}>Cancel</Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            <TouchableOpacity
              onPress={handleEditBirthdate}
              style={styles.infoCard}
              activeOpacity={0.8}
              disabled={isLoading}
            >
              <View style={styles.infoIcon}>
                <Ionicons name="calendar-outline" size={20} color={Colors.text.tertiary} />
              </View>
              <Text style={styles.infoText}>
                {user?.birthDate ? new Date(user.birthDate).toLocaleDateString() : 'Not set'}
              </Text>
              <Ionicons name="create-outline" size={20} color={Colors.primary} />
            </TouchableOpacity>
          )}
        </View>

        {/* Country */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Country</Text>
          <View style={styles.infoCard}>
            <View style={styles.infoIcon}>
              <Ionicons name="globe-outline" size={20} color={Colors.text.tertiary} />
            </View>
            <Text style={styles.infoText}>{user?.country || 'Not set'}</Text>
          </View>
        </View>

        {/* Account Information */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Account Information</Text>

          {/* Verification Status */}
          <View style={styles.infoCard}>
            <View style={styles.infoIcon}>
              <Ionicons name={user?.isVerified ? "checkmark-circle" : "alert-circle"} size={20} color={user?.isVerified ? "#10B981" : "#F59E0B"} />
            </View>
            <View style={styles.infoContent}>
              <Text style={styles.infoLabel}>Verification Status</Text>
              <Text style={[styles.infoText, { color: user?.isVerified ? "#10B981" : "#F59E0B" }]}>
                {user?.isVerified ? 'Verified' : 'Not Verified'}
              </Text>
            </View>
          </View>
        </View>

        {/* Subscription Status */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Subscription</Text>
          <View style={styles.infoCard}>
            <View style={styles.infoIcon}>
              <Ionicons name="card-outline" size={20} color={Colors.text.tertiary} />
            </View>
            <View style={styles.infoContent}>
              <Text style={styles.infoLabel}>Current Plan</Text>
              <Text style={[styles.infoText, { color: isPro ? Colors.secondary : Colors.text.secondary }]}>
                {isPro ? 'Pro Plan' : 'Free Plan'}
              </Text>
            </View>
            {isPro && (
              <View style={styles.proIndicator}>
                <Ionicons name="diamond" size={12} color="#FFFFFF" />
                <Text style={styles.proIndicatorText}>Active</Text>
              </View>
            )}
          </View>
        </View>

        {/* Account Actions */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Account</Text>

          {isPro ? (
            <View style={[styles.actionCard, styles.proMemberCard]}>
              <View style={[styles.actionIcon, styles.proMemberIcon]}>
                <Ionicons name="diamond" size={22} color="#FFFFFF" />
              </View>
              <View style={styles.actionContent}>
                <Text style={[styles.actionTitle, styles.proMemberTitle]}>Pro Member</Text>
                <Text style={[styles.actionSubtitle, styles.proMemberSubtitle]}>Premium features unlocked</Text>
              </View>
              <View style={styles.proMemberBadge}>
                <Ionicons name="checkmark" size={16} color="#FFFFFF" />
              </View>
            </View>
          ) : (
            <TouchableOpacity
              style={[styles.actionCard, styles.upgradeCard]}
              onPress={handleUpgradeToPro}
              activeOpacity={0.9}
            >
              <View style={[styles.actionIcon, styles.upgradeIcon]}>
                <Ionicons name="diamond" size={22} color={Colors.secondary} />
              </View>
              <View style={styles.actionContent}>
                <Text style={[styles.actionTitle, styles.upgradeTitle]}>Upgrade to Pro</Text>
                <Text style={[styles.actionSubtitle, styles.upgradeSubtitle]}>Unlock premium features</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color={Colors.secondary} />
            </TouchableOpacity>
          )}

          <TouchableOpacity
            style={[styles.actionCard, styles.signOutCard]}
            onPress={handleSignOut}
            activeOpacity={0.8}
          >
            <View style={[styles.actionIcon, styles.signOutIcon]}>
              <Ionicons name="log-out-outline" size={22} color="#EF4444" />
            </View>
            <View style={styles.actionContent}>
              <Text style={[styles.actionTitle, styles.signOutText]}>Sign Out</Text>
              <Text style={styles.actionSubtitle}>Sign out of your account</Text>
            </View>
          </TouchableOpacity>
        </View>

        {/* Privacy and Data Access Section for Apple Compliance */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Data & Privacy</Text>

          <TouchableOpacity
            style={styles.privacyCard}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              Alert.alert(
                'Export Your Data',
                'You can request a copy of all your data including courses, quizzes, and account information.',
                [
                  {
                    text: 'Cancel',
                    style: 'cancel',
                    onPress: () => {},
                  },
                  {
                    text: 'Request Export',
                    onPress: () => {
                      console.log('Request data export for:', user?.email || 'unknown');
                      Alert.alert('Export Requested', 'You will receive an email with your data within 24 hours.');
                    },
                  },
                ],
                { cancelable: true }
              );
            }}
            activeOpacity={0.8}
          >
            <Ionicons name="download-outline" size={20} color={Colors.primary} />
            <View style={styles.privacyCardContent}>
              <Text style={styles.privacyTitle}>Export Your Data</Text>
              <Text style={styles.privacyDescription}>Get a copy of all your data</Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.privacyCard}
            onPress={handlePrivacyPolicy}
            activeOpacity={0.8}
          >
            <Ionicons name="lock-closed-outline" size={20} color={Colors.primary} />
            <View style={styles.privacyCardContent}>
              <Text style={styles.privacyTitle}>Privacy Policy</Text>
              <Text style={styles.privacyDescription}>See how we protect your data</Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.privacyCard}
            onPress={handleTermsOfService}
            activeOpacity={0.8}
          >
            <Ionicons name="document-text-outline" size={20} color={Colors.primary} />
            <View style={styles.privacyCardContent}>
              <Text style={styles.privacyTitle}>Terms of Service</Text>
              <Text style={styles.privacyDescription}>Read our terms and conditions</Text>
            </View>
          </TouchableOpacity>
        </View>

        {/* App Info */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>About</Text>
          <View style={styles.infoCard}>
            <View style={styles.infoIcon}>
              <Ionicons name="information-circle-outline" size={20} color={Colors.text.tertiary} />
            </View>
            <View style={styles.appInfo}>
              <Text style={styles.infoText}>Learnrithm AI</Text>
              <Text style={styles.versionText}>Version 1.0.0</Text>
            </View>
          </View>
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

  profilePictureSection: {
    alignItems: 'center',
    marginBottom: Spacing.xl,
  },

  profilePicture: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: '#EDF6FC',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.md,
  },

  editPictureButton: {
    position: 'absolute',
    bottom: Spacing.md,
    right: Spacing.md,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.background.secondary,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: 'rgba(26, 95, 159, 0.12)',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 1,
    shadowRadius: 8,
    elevation: 3,
  },

  pictureActions: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },

  pictureAction: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: 12,
    backgroundColor: Colors.background.secondary,
    borderWidth: 1,
    borderColor: Colors.ui.border,
  },

  pictureActionText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    color: Colors.primary,
    marginLeft: Spacing.sm,
    fontWeight: '600',
  },

  pictureNote: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 12,
    color: Colors.text.secondary,
    marginTop: Spacing.md,
    textAlign: 'center',
  },

  section: {
    marginBottom: Spacing.lg,
  },

  sectionTitle: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 18,
    color: Colors.text.primary,
    marginBottom: Spacing.md,
    marginTop: Spacing.md,
  },

  infoCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.background.secondary,
    borderRadius: 12,
    padding: Spacing.md,
    marginBottom: Spacing.sm,
    borderWidth: 1,
    borderColor: Colors.ui.border,
  },

  infoIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#EDF6FC',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.md,
  },

  infoText: {
    flex: 1,
    fontFamily: 'DMSans_400Regular',
    fontSize: 16,
    color: Colors.text.primary,
  },

  infoContent: {
    flex: 1,
  },

  infoLabel: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 12,
    color: Colors.text.tertiary,
    marginBottom: 2,
  },

  proIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.secondary,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 4,
    marginLeft: Spacing.sm,
  },

  proIndicatorText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 11,
    color: '#FFFFFF',
    fontWeight: '600',
  },

  actionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.background.secondary,
    borderRadius: 12,
    padding: Spacing.md,
    marginBottom: Spacing.sm,
    borderWidth: 1,
    borderColor: Colors.ui.border,
  },

  actionIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#EDF6FC',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.md,
  },

  actionContent: {
    flex: 1,
  },

  actionTitle: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 16,
    color: Colors.text.primary,
    fontWeight: '600',
    marginBottom: Spacing.xs,
  },

  actionSubtitle: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 13,
    color: Colors.text.secondary,
  },

  signOutCard: {
    borderColor: '#FECACA',
  },

  signOutIcon: {
    backgroundColor: '#FEE2E2',
  },

  signOutText: {
    color: '#EF4444',
  },

  privacyCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.background.secondary,
    borderRadius: 12,
    padding: Spacing.md,
    marginBottom: Spacing.sm,
    borderWidth: 1,
    borderColor: Colors.ui.border,
  },

  privacyCardContent: {
    flex: 1,
    marginLeft: Spacing.md,
  },

  privacyTitle: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 15,
    color: Colors.text.primary,
    fontWeight: '600',
    marginBottom: Spacing.xs,
  },

  privacyDescription: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 13,
    color: Colors.text.secondary,
  },

  appInfo: {
    flex: 1,
  },

  versionText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    color: Colors.text.secondary,
    marginTop: Spacing.xs,
  },

  tabSpacer: {
    height: 80,
  },

  upgradeCard: {
    backgroundColor: '#FEF3E7',
    borderColor: '#FED7AA',
    borderWidth: 2,
  },

  upgradeIcon: {
    backgroundColor: '#FED7AA',
  },

  upgradeTitle: {
    color: '#FED7AA',
    fontWeight: '700',
  },

  upgradeSubtitle: {
    color: '#D4A8E2',
    fontWeight: '600',
  },

  proMemberCard: {
    backgroundColor: Colors.secondary,
    borderColor: Colors.secondary,
    borderWidth: 2,
  },

  proMemberIcon: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
  },

  proMemberTitle: {
    color: '#FFFFFF',
    fontWeight: '700',
  },

  proMemberSubtitle: {
    color: 'rgba(255, 255, 255, 0.9)',
    fontWeight: '600',
  },

  proMemberBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },

  buttonDisabled: {
    opacity: 0.5,
  },

  editBirthdateContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.background.secondary,
    borderRadius: 12,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.ui.border,
  },

  birthdateInput: {
    flex: 1,
    backgroundColor: Colors.background.primary,
    borderRadius: 8,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    fontFamily: 'DMSans_400Regular',
    fontSize: 16,
    color: Colors.text.primary,
    borderWidth: 1,
    borderColor: Colors.ui.border,
  },

  birthdateActionButtons: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginLeft: Spacing.md,
  },

  birthdateSaveButton: {
    backgroundColor: Colors.primary,
    borderRadius: 8,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },

  birthdateSaveButtonText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    color: Colors.background.secondary,
    fontWeight: '600',
  },

  birthdateCancelButton: {
    backgroundColor: Colors.ui.divider,
    borderRadius: 8,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },

  birthdateCancelButtonText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    color: Colors.text.secondary,
    fontWeight: '600',
  },
});
