/**
 * AI Data Disclosure Consent Modal
 *
 * Mandatory consent screen for Apple App Store compliance with AI data sharing requirements.
 * This modal must be shown before any AI-powered features are used and must:
 * - Identify the specific AI provider (OpenAI) by name
 * - List what user data is shared with the AI service
 * - Obtain explicit user consent before proceeding
 * - Log consent status to prevent repeated prompts
 * - Provide access to privacy policy and terms of service
 *
 * Apple Guideline: AI apps must clearly disclose data sharing with third-party AI services
 */

import React, { useState, useEffect } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Linking,
  Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Spacing } from '@/styles/theme';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';

const AI_CONSENT_STORAGE_KEY = '@learnrithm/ai_consent';
const SCREEN_HEIGHT = Dimensions.get('window').height;

interface AIConsentModalProps {
  visible: boolean;
  onAccept: () => void;
  onDecline: () => void;
  onLearnMore?: () => void;
}

export function AIConsentModal({
  visible,
  onAccept,
  onDecline,
  onLearnMore,
}: AIConsentModalProps) {
  const [isLoading, setIsLoading] = useState(false);

  const handleAccept = async () => {
    try {
      setIsLoading(true);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

      // Store consent in AsyncStorage to prevent repeated prompts
      await AsyncStorage.setItem(AI_CONSENT_STORAGE_KEY, JSON.stringify({
        consented: true,
        timestamp: new Date().toISOString(),
        version: '1.0',
      }));

      console.log('[AI Consent] User accepted AI data disclosure');

      // Call parent callback
      onAccept();
    } catch (error) {
      console.error('[AI Consent] Error storing consent:', error);
      // Still allow proceeding even if storage fails
      onAccept();
    } finally {
      setIsLoading(false);
    }
  };

  const handleDecline = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    console.log('[AI Consent] User declined AI data disclosure');
    onDecline();
  };

  const handleLearnMore = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (onLearnMore) {
      onLearnMore();
    } else {
      // Default to opening privacy policy
      const privacyPolicyUrl = process.env.EXPO_PUBLIC_PRIVACY_POLICY_URL;
      if (privacyPolicyUrl) {
        Linking.openURL(privacyPolicyUrl).catch(err => {
          console.error('[AI Consent] Error opening privacy policy:', err);
        });
      }
    }
  };

  const openPrivacyPolicy = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const privacyPolicyUrl = process.env.EXPO_PUBLIC_PRIVACY_POLICY_URL;
    if (privacyPolicyUrl) {
      Linking.openURL(privacyPolicyUrl).catch(err => {
        console.error('[AI Consent] Error opening privacy policy:', err);
      });
    }
  };

  const openTermsOfService = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const termsOfServiceUrl = process.env.EXPO_PUBLIC_TERMS_OF_SERVICE_URL;
    if (termsOfServiceUrl) {
      Linking.openURL(termsOfServiceUrl).catch(err => {
        console.error('[AI Consent] Error opening terms of service:', err);
      });
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      statusBarTranslucent
    >
      <View style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.iconContainer}>
              <Ionicons name="sparkles" size={32} color={Colors.primary} />
            </View>
            <Text style={styles.title}>AI-Powered Features</Text>
            <Text style={styles.subtitle}>
              Learnrithm uses artificial intelligence to enhance your learning experience
            </Text>
          </View>

          {/* Scrollable Content */}
          <ScrollView style={styles.scrollContent} showsVerticalScrollIndicator={false}>
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>How We Use AI</Text>
              <Text style={styles.sectionText}>
                This app uses advanced AI technology powered by <Text style={styles.boldText}>OpenAI</Text> to:
              </Text>
              <View style={styles.bulletPoints}>
                <View style={styles.bulletItem}>
                  <Ionicons name="checkmark-circle" size={20} color={Colors.primary} />
                  <Text style={styles.bulletText}>Generate personalized course content</Text>
                </View>
                <View style={styles.bulletItem}>
                  <Ionicons name="checkmark-circle" size={20} color={Colors.primary} />
                  <Text style={styles.bulletText}>Create quiz questions and explanations</Text>
                </View>
                <View style={styles.bulletItem}>
                  <Ionicons name="checkmark-circle" size={20} color={Colors.primary} />
                  <Text style={styles.bulletText}>Provide homework help and explanations</Text>
                </View>
                <View style={styles.bulletItem}>
                  <Ionicons name="checkmark-circle" size={20} color={Colors.primary} />
                  <Text style={styles.bulletText}>Adapt learning material to your needs</Text>
                </View>
              </View>
            </View>

            <View style={styles.section}>
              <Text style={styles.sectionTitle}>What Information We Share</Text>
              <Text style={styles.sectionText}>
                To provide these AI features, we share the following information with <Text style={styles.boldText}>OpenAI</Text>:
              </Text>
              <View style={styles.dataSharingList}>
                <View style={styles.dataItem}>
                  <Ionicons name="book-outline" size={18} color={Colors.text.secondary} />
                  <Text style={styles.dataText}>Subject topics you enter</Text>
                </View>
                <View style={styles.dataItem}>
                  <Ionicons name="create-outline" size={18} color={Colors.text.secondary} />
                  <Text style={styles.dataText}>Course content and requests</Text>
                </View>
                <View style={styles.dataItem}>
                  <Ionicons name="help-circle-outline" size={18} color={Colors.text.secondary} />
                  <Text style={styles.dataText}>Quiz questions and answers</Text>
                </View>
                <View style={styles.dataItem}>
                  <Ionicons name="chatbubble-outline" size={18} color={Colors.text.secondary} />
                  <Text style={styles.dataText}>Homework questions you submit</Text>
                </View>
              </View>
              <Text style={styles.noteText}>
                <Ionicons name="information-circle" size={16} color={Colors.text.tertiary} />
                {' '}
                Your personal information like name, email, and account details are NOT shared with AI services.
              </Text>
            </View>

            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Your Privacy Matters</Text>
              <Text style={styles.sectionText}>
                We are committed to protecting your privacy. Here's how we handle AI-generated content:
              </Text>
              <View style={styles.privacyPoints}>
                <View style={styles.privacyItem}>
                  <Ionicons name="shield-checkmark" size={20} color="#10B981" />
                  <View style={styles.privacyTextContainer}>
                    <Text style={styles.privacyTitle}>No Training on Your Data</Text>
                    <Text style={styles.privacyText}>
                      OpenAI does not use your data to train or improve their AI models
                    </Text>
                  </View>
                </View>
                <View style={styles.privacyItem}>
                  <Ionicons name="time-outline" size={20} color="#10B981" />
                  <View style={styles.privacyTextContainer}>
                    <Text style={styles.privacyTitle}>Data Retention</Text>
                    <Text style={styles.privacyText}>
                      Your data is retained only as long as needed to provide the service
                    </Text>
                  </View>
                </View>
                <View style={styles.privacyItem}>
                  <Ionicons name="lock-closed" size={20} color="#10B981" />
                  <View style={styles.privacyTextContainer}>
                    <Text style={styles.privacyTitle}>Secure Processing</Text>
                    <Text style={styles.privacyText}>
                      All data is transmitted securely using industry-standard encryption
                    </Text>
                  </View>
                </View>
              </View>
            </View>

            <View style={styles.section}>
              <View style={styles.consentBox}>
                <Ionicons name="alert-circle" size={20} color={Colors.secondary} />
                <Text style={styles.consentText}>
                  By using AI features in this app, you acknowledge that you have read and understood our data practices.
                </Text>
              </View>
            </View>

            {/* Legal Links */}
            <View style={styles.legalLinks}>
              <TouchableOpacity style={styles.legalLink} onPress={openPrivacyPolicy}>
                <Text style={styles.legalLinkText}>Privacy Policy</Text>
                <Ionicons name="open-outline" size={16} color={Colors.primary} />
              </TouchableOpacity>
              <TouchableOpacity style={styles.legalLink} onPress={openTermsOfService}>
                <Text style={styles.legalLinkText}>Terms of Service</Text>
                <Ionicons name="open-outline" size={16} color={Colors.primary} />
              </TouchableOpacity>
            </View>

            <View style={styles.bottomSpacing} />
          </ScrollView>

          {/* Action Buttons */}
          <View style={styles.actionButtons}>
            <TouchableOpacity
              style={[styles.button, styles.declineButton]}
              onPress={handleDecline}
              disabled={isLoading}
            >
              <Text style={styles.declineButtonText}>Decline</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.button, styles.acceptButton]}
              onPress={handleAccept}
              disabled={isLoading}
            >
              <Text style={styles.acceptButtonText}>
                {isLoading ? 'Processing...' : 'I Agree & Continue'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

/**
 * Check if user has previously given AI consent
 * Returns the consent status and timestamp if available
 */
export async function hasAIConsent(): Promise<{ consented: boolean; timestamp?: string }> {
  try {
    const consentData = await AsyncStorage.getItem(AI_CONSENT_STORAGE_KEY);
    if (consentData) {
      const parsed = JSON.parse(consentData);
      return {
        consented: parsed.consented === true,
        timestamp: parsed.timestamp,
      };
    }
  } catch (error) {
    console.error('[AI Consent] Error checking consent status:', error);
  }
  return { consented: false };
}

/**
 * Reset AI consent (for testing or user-requested consent renewal)
 */
export async function resetAIConsent(): Promise<void> {
  try {
    await AsyncStorage.removeItem(AI_CONSENT_STORAGE_KEY);
    console.log('[AI Consent] Consent status reset');
  } catch (error) {
    console.error('[AI Consent] Error resetting consent:', error);
  }
}

/**
 * Check and show AI consent modal if not previously consented
 * Returns true if consent is needed, false otherwise
 */
export async function checkAIConsentRequired(): Promise<boolean> {
  const { consented } = await hasAIConsent();
  return !consented;
}

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.md,
  },

  modalContent: {
    backgroundColor: Colors.background.primary,
    borderRadius: 24,
    width: '100%',
    maxHeight: SCREEN_HEIGHT * 0.85,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: Colors.ui.border,
  },

  header: {
    padding: Spacing.xl,
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: Colors.ui.border,
    backgroundColor: Colors.background.secondary,
  },

  iconContainer: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#EDF6FC',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.md,
  },

  title: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 24,
    color: Colors.text.primary,
    textAlign: 'center',
    marginBottom: Spacing.sm,
  },

  subtitle: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    color: Colors.text.secondary,
    textAlign: 'center',
    lineHeight: 20,
  },

  scrollContent: {
    flex: 1,
  },

  section: {
    padding: Spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: Colors.ui.border,
  },

  sectionTitle: {
    fontFamily: 'PlayfairDisplay_700Bold',
    fontSize: 18,
    color: Colors.text.primary,
    marginBottom: Spacing.sm,
  },

  sectionText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 15,
    color: Colors.text.primary,
    lineHeight: 22,
    marginBottom: Spacing.md,
  },

  boldText: {
    fontFamily: 'DMSans_700Bold',
    fontWeight: '700',
    color: Colors.primary,
  },

  bulletPoints: {
    marginTop: Spacing.sm,
  },

  bulletItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: Spacing.sm,
  },

  bulletText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 15,
    color: Colors.text.primary,
    marginLeft: Spacing.sm,
    flex: 1,
    lineHeight: 20,
  },

  dataSharingList: {
    marginTop: Spacing.sm,
    backgroundColor: Colors.background.secondary,
    borderRadius: 12,
    padding: Spacing.md,
  },

  dataItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },

  dataText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    color: Colors.text.primary,
    marginLeft: Spacing.sm,
  },

  noteText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 13,
    color: Colors.text.tertiary,
    marginTop: Spacing.md,
    fontStyle: 'italic',
    lineHeight: 18,
  },

  privacyPoints: {
    marginTop: Spacing.sm,
  },

  privacyItem: {
    flexDirection: 'row',
    marginBottom: Spacing.md,
  },

  privacyTextContainer: {
    flex: 1,
    marginLeft: Spacing.md,
  },

  privacyTitle: {
    fontFamily: 'DMSans_700Bold',
    fontSize: 15,
    color: Colors.text.primary,
    marginBottom: 2,
  },

  privacyText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 13,
    color: Colors.text.secondary,
    lineHeight: 18,
  },

  consentBox: {
    flexDirection: 'row',
    backgroundColor: '#FEF3E7',
    borderRadius: 12,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: '#FED7AA',
  },

  consentText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 13,
    color: Colors.text.primary,
    marginLeft: Spacing.sm,
    flex: 1,
    lineHeight: 18,
  },

  legalLinks: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: Spacing.lg,
  },

  legalLink: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  legalLinkText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    color: Colors.primary,
    marginRight: 4,
  },

  bottomSpacing: {
    height: Spacing.xl,
  },

  actionButtons: {
    flexDirection: 'row',
    padding: Spacing.lg,
    borderTopWidth: 1,
    borderTopColor: Colors.ui.border,
    backgroundColor: Colors.background.secondary,
  },

  button: {
    flex: 1,
    paddingVertical: Spacing.md,
    borderRadius: 12,
    alignItems: 'center',
    marginHorizontal: Spacing.xs,
  },

  declineButton: {
    backgroundColor: Colors.ui.divider,
    borderWidth: 1,
    borderColor: Colors.ui.border,
  },

  declineButtonText: {
    fontFamily: 'DMSans_700Bold',
    fontSize: 16,
    color: Colors.text.primary,
  },

  acceptButton: {
    backgroundColor: Colors.primary,
  },

  acceptButtonText: {
    fontFamily: 'DMSans_700Bold',
    fontSize: 16,
    color: Colors.background.secondary,
  },
});