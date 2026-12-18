/**
 * Signup Step D: Country
 *
 * Collects user's country from a searchable picker modal.
 *
 * Editorial Learning Aesthetic:
 * - Bottom sheet modal with smooth animation
 * - Flag display with country name
 * - Searchable country list
 */

import MascotSays from '@/components/mascot/MascotSays';
import KitoChatRecap from '@/components/mascot/KitoChatRecap';
import { recordOnboardingAnswer } from '@/lib/ads/onboardingChat';
import React, { useState } from 'react';
import {
  View,
  Text,
  Modal,
  FlatList,
  TextInput,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Pressable,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { copy } from '@/constants/copy';
import { Spacing, Colors } from '@/styles/theme';
import { countries } from '@/constants/countries';
import { useOnboarding } from '@/context/OnboardingContext';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { getStepNumber } from '@/utils/signupStepUtils';
import { useMemo } from 'react';
import AppButton from '@/components/AppButton';
import PersonalisedAdsCheckbox from '@/components/PersonalisedAdsCheckbox';
import { needsAdConsent } from '@/lib/ads/holaIdentity';
import { setAdsConsent, useAdsConsent } from '@/lib/ads/adsConsent';
import { PERSONALISED_ADS_CHECKBOX_OPTIONAL } from '@/config/adsConsent';

export default function SignupStepCountry() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { state, update } = useOnboarding();

  // Calculate step number dynamically based on auth method
  const { stepNumber, totalSteps } = useMemo(() => {
    const method = state.authMethod || 'email';
    return getStepNumber('SignupStepCountry', method);
  }, [state.authMethod]);

  const [showModal, setShowModal] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const selectedCountry = state.country;
  // Personalised-ads choice (shown only where GDPR-style consent applies).
  const askAdsConsent = needsAdConsent(selectedCountry?.code) || needsAdConsent(selectedCountry?.name);
  const adsConsent = useAdsConsent();
  const [adsError, setAdsError] = useState<string | null>(null);

  const filteredCountries = countries.filter(country =>
    country.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleSelectCountry = (country: typeof countries[0]) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    update('country', country);
    setShowModal(false);
  };

  const handleContinue = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    if (!selectedCountry) return;
    if (askAdsConsent && !PERSONALISED_ADS_CHECKBOX_OPTIONAL && adsConsent !== true) {
      setAdsError('Please agree to personalised ads to continue');
      return;
    }
    recordOnboardingAnswer(copy.signup.step4.title, selectedCountry.name, { flow: 'signup' });
    router.push('/auth/signup/SignupStepWhoAreYou');
  };

  const handleBack = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.back();
  };

  const renderCountry = ({ item }: { item: typeof countries[0] }) => (
    <TouchableOpacity
      style={styles.countryItem}
      onPress={() => handleSelectCountry(item)}
      activeOpacity={0.8}
    >
      <Text style={styles.countryFlag}>{item.flag}</Text>
      <Text style={styles.countryName}>{item.name}</Text>
      {item === selectedCountry && (
        <Ionicons
          name="checkmark"
          size={20}
          color={Colors.secondary}
          style={styles.countryCheckmark}
        />
      )}
    </TouchableOpacity>
  );

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      {/* Top Bar with Back Button */}
      <View style={styles.topBar}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={handleBack}
          activeOpacity={0.6}
          accessibilityLabel="Close"
          accessibilityRole="button"
        >
          <Ionicons
            name="close"
            size={24}
            color={Colors.text.primary}
          />
        </TouchableOpacity>
      </View>

      {/* Scrollable middle: the auth layout brackets this screen with ad
          docks, and without a ScrollView a squeezed viewport clips the
          bottom bar (same fix as SignupStepWhoAreYou / pattern of the other
          signup steps). */}
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Progress Bar */}
        <View style={styles.progressContainer}>
          <Text style={styles.progressText}>
            Step {stepNumber} of {totalSteps}
          </Text>
          <View style={styles.progressBarContainer}>
            <View style={styles.progressBar} />
            <View style={[styles.progressBarFill, { width: `${(stepNumber / totalSteps) * 100}%` }]} />
          </View>
        </View>

        {/* Header */}
        {/* The signup chat so far: the last answer and Kito's reply. */}
        <KitoChatRecap flow="signup" />
        <MascotSays
          text={copy.signup.step4.title}
          detail={copy.signup.step4.subtitle}
          mood="talk"
        />

        {/* Country Selector Button */}
        <TouchableOpacity
          style={styles.countrySelector}
          onPress={() => setShowModal(true)}
          activeOpacity={0.8}
        >
          <Text style={styles.countrySelectorText}>
            {selectedCountry ? selectedCountry.name : copy.signup.step4.selectButton}
          </Text>
          {selectedCountry && <Text style={styles.countrySelectorFlag}>{selectedCountry.flag}</Text>}
          <Ionicons
            name="chevron-down"
            size={20}
            color={Colors.text.primary}
            style={styles.countrySelectorIcon}
          />
        </TouchableOpacity>

        {askAdsConsent && (
          <PersonalisedAdsCheckbox
            checked={adsConsent === true}
            onChange={(checked) => {
              setAdsConsent(checked);
              setAdsError(null);
            }}
            error={adsError}
          />
        )}
      </ScrollView>

      {/* Country Picker Modal */}
      <Modal
        visible={showModal}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setShowModal(false)}
      >
        <Pressable
          style={styles.modalOverlay}
          onPress={() => setShowModal(false)}
        >
          <View style={[styles.modalContent, { paddingBottom: insets.bottom }]}>
            {/* Modal Header */}
            <View style={styles.modalHeader}>
              <TouchableOpacity
                style={styles.modalClose}
                onPress={() => setShowModal(false)}
                activeOpacity={0.6}
              >
                <Ionicons name="close" size={24} color={Colors.text.primary} />
              </TouchableOpacity>
              <Text style={styles.modalTitle}>Select Country</Text>
            </View>

            {/* Search Input */}
            <View style={styles.searchContainer}>
              <Ionicons name="search" size={20} color={Colors.text.tertiary} style={styles.searchIcon} />
              <TextInput
                style={styles.searchInput}
                placeholder="Search countries..."
                placeholderTextColor={Colors.text.tertiary}
                value={searchQuery}
                onChangeText={setSearchQuery}
                selectionColor={Colors.primary}
              />
            </View>

            {/* Country List */}
            <FlatList
              data={filteredCountries}
              renderItem={renderCountry}
              keyExtractor={(item) => item.code}
              style={styles.countryList}
              showsVerticalScrollIndicator={true}
            />
          </View>
        </Pressable>
      </Modal>

      {/* Continue Button - Fixed at bottom */}
      <View style={[styles.bottomBar, { paddingBottom: insets.bottom }]}>
        <AppButton
          title={copy.signup.step4.continue}
          onPress={handleContinue}
          disabled={!selectedCountry}
          accessibilityLabel={copy.signup.step4.continue}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.background.primary,
  },

  scrollView: {
    flex: 1,
  },

  scrollContent: {
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.xl,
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

  progressContainer: {
    paddingHorizontal: Spacing.md,
    marginBottom: Spacing.lg,
  },

  progressText: {
    fontFamily: 'Syne_400Regular',
    fontSize: 13,
    color: Colors.text.secondary,
    marginBottom: Spacing.xs,
    marginLeft: Spacing.xs,
  },

  progressBarContainer: {
    height: 6,
    width: '100%',
    backgroundColor: Colors.ui.divider,
    borderRadius: 1000,
    overflow: 'hidden',
  },

  progressBar: {
    height: '100%',
    backgroundColor: 'transparent',
    borderRadius: 1000,
  },

  progressBarFill: {
    height: '100%',
    backgroundColor: Colors.secondary,
    borderRadius: 1000,
  },

  headerContainer: {
    paddingHorizontal: Spacing.md,
    marginBottom: Spacing.xl,
  },

  title: {
    fontFamily: 'Urbanist_600SemiBold',
    fontSize: 22,
    color: Colors.text.primary,
    lineHeight: 28,
    marginBottom: Spacing.sm,
  },

  subtitle: {
    fontFamily: 'Syne_400Regular',
    fontSize: 14,
    color: Colors.text.secondary,
    lineHeight: 20,
  },

  countrySelector: {
    paddingHorizontal: Spacing.md,
    backgroundColor: Colors.background.secondary,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: Colors.ui.border,
    paddingVertical: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 48,
  },

  countrySelectorText: {
    fontFamily: 'Syne_400Regular',
    fontSize: 16,
    color: Colors.text.primary,
    flex: 1,
    textAlign: 'left',
  },

  countrySelectorFlag: {
    fontSize: 20,
    marginLeft: Spacing.sm,
  },

  countrySelectorIcon: {
    marginLeft: Spacing.sm,
  },

  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },

  modalContent: {
    backgroundColor: Colors.background.secondary,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: Spacing.lg,
    marginTop: 'auto',
    maxHeight: '80%',
  },

  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.lg,
  },

  modalClose: {
    padding: Spacing.sm,
  },

  modalTitle: {
    fontFamily: 'Urbanist_600SemiBold',
    fontSize: 18,
    color: Colors.text.primary,
  },

  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.background.primary,
    borderRadius: 10,
    padding: Spacing.md,
    marginBottom: Spacing.lg,
  },

  searchInput: {
    flex: 1,
    marginLeft: Spacing.sm,
    fontFamily: 'Syne_400Regular',
    fontSize: 16,
    color: Colors.text.primary,
  },

  searchIcon: {
    marginRight: Spacing.sm,
  },

  countryList: {
    maxHeight: 300,
  },

  countryItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.ui.divider,
  },

  countryFlag: {
    fontSize: 20,
    marginRight: Spacing.md,
  },

  countryName: {
    fontFamily: 'Syne_400Regular',
    fontSize: 16,
    color: Colors.text.primary,
    flex: 1,
  },

  countryCheckmark: {
    marginLeft: Spacing.sm,
  },

  bottomBar: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
    backgroundColor: Colors.background.primary,
    borderTopWidth: 1,
    borderTopColor: Colors.ui.divider,
  },
});
