/**
 * Enhanced LanguageSwitcher Component
 * UI component for switching between supported languages with:
 * - Improved visual design
 * - Better accessibility
 * - Language preview functionality
 * - Smooth animations
 */

import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Modal,
  ScrollView,
  StyleSheet,
  I18nManager,
  Platform,
  Dimensions,
} from 'react-native';
import { useLanguage } from '@/context/LanguageContext';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Typography, Spacing, BorderRadius, Shadows } from '@/styles/theme';
import * as Haptics from 'expo-haptics';

export const LanguageSwitcher: React.FC = () => {
  const { currentLanguage, supportedLanguages, changeLanguage, t } = useLanguage();
  const [isModalVisible, setIsModalVisible] = useState(false);

  const handleLanguageSelect = async (languageCode: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    await changeLanguage(languageCode);
    setIsModalVisible(false);

    // Update RTL layout if needed
    const isRTL = supportedLanguages.find(lang => lang.code === languageCode)?.isRTL;
    if (isRTL !== undefined && isRTL !== I18nManager.isRTL) {
      I18nManager.allowRTL(isRTL);
      I18nManager.forceRTL(isRTL);
    }
  };

  const getCurrentLanguageName = () => {
    const currentLang = supportedLanguages.find(lang => lang.code === currentLanguage);
    return currentLang?.nativeName || currentLanguage;
  };

  return (
    <View style={styles.container}>
      <TouchableOpacity
        testID="language-switcher-button"
        style={styles.languageButton}
        onPress={() => setIsModalVisible(true)}
        accessibilityLabel={`Current language: ${getCurrentLanguageName()}. Tap to change language.`}
        accessibilityRole="button"
        accessibilityHint="Opens language selection menu"
      >
        <Ionicons name="globe" size={20} color={Colors.primary} />
        <Text style={styles.languageText}>{getCurrentLanguageName()}</Text>
        <Ionicons name="chevron-down" size={16} color={Colors.text} />
      </TouchableOpacity>

      <Modal
        testID="language-selector-modal"
        visible={isModalVisible}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setIsModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {t('language.selectLanguage')}
              </Text>
              <TouchableOpacity
                onPress={() => setIsModalVisible(false)}
                accessibilityLabel="Close language selector"
                accessibilityRole="button"
              >
                <Ionicons name="close" size={24} color={Colors.text} />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.languageList} showsVerticalScrollIndicator={false}>
              {supportedLanguages.map((language) => {
                const isSelected = language.code === currentLanguage;
                const isRTL = language.isRTL;

                return (
                  <TouchableOpacity
                    key={language.code}
                    style={[
                      styles.languageOption,
                      isSelected && styles.selectedOption,
                      isRTL && styles.rtlOption,
                    ]}
                    onPress={() => handleLanguageSelect(language.code)}
                    accessibilityLabel={`Switch to ${language.name}`}
                    accessibilityRole="button"
                    accessibilityState={{ selected: isSelected }}
                  >
                    <View style={[
                      styles.languageInfo,
                      isRTL && styles.rtlText
                    ]}>
                      <Text style={[
                        styles.languageName,
                        isSelected && styles.selectedText
                      ]}>
                        {language.nativeName}
                      </Text>
                      <Text style={[
                        styles.languageSubtitle,
                        isSelected && styles.selectedSubtext
                      ]}>
                        {language.name}
                      </Text>
                    </View>
                    {isSelected && (
                      <Ionicons
                        name="checkmark"
                        size={20}
                        color={Colors.primary}
                      />
                    )}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
  },
  languageButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.background,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: Spacing.xs,
    ...Shadows.sm,
  },
  languageText: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.medium,
    color: Colors.text,
    maxWidth: 100,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.lg,
  },
  modalContent: {
    backgroundColor: Colors.background,
    borderRadius: BorderRadius.lg,
    width: '100%',
    maxWidth: 400,
    maxHeight: '80%',
    ...Shadows.lg,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  modalTitle: {
    fontSize: Typography.sizes.lg,
    fontWeight: Typography.weights.semibold,
    color: Colors.text,
    flex: 1,
  },
  languageList: {
    paddingVertical: Spacing.sm,
  },
  languageOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: Spacing.md,
    marginHorizontal: Spacing.sm,
    marginVertical: Spacing.xs,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  selectedOption: {
    backgroundColor: Colors.primaryLight,
    borderColor: Colors.primary,
  },
  rtlOption: {
    flexDirection: 'row-reverse',
  },
  languageInfo: {
    flex: 1,
  },
  rtlText: {
    textAlign: 'right',
  },
  languageName: {
    fontSize: Typography.sizes.md,
    fontWeight: Typography.weights.medium,
    color: Colors.text,
    marginBottom: 2,
  },
  languageSubtitle: {
    fontSize: Typography.sizes.sm,
    color: Colors.textSecondary,
  },
  selectedText: {
    color: Colors.primary,
    fontWeight: Typography.weights.semibold,
  },
  selectedSubtext: {
    color: Colors.primary,
  },
});