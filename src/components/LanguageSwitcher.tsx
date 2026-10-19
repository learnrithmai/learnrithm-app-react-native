/**
 * LanguageSwitcher — bottom-sheet language picker.
 *
 * Redesigned (Peter, 2026-10-19: "the ui of that popup not making sense"):
 * the old centered modal floated mid-screen with no anchor. Native pickers
 * anchor to the bottom — this now slides up as a sheet with a grabber, a
 * clear title/subtitle ("App interface and AI answers" — so users know what
 * the choice affects), and one row per language with the native name first.
 *
 * testIDs and rendered texts are unchanged — LanguageSwitcher.test.tsx pins
 * them. The trigger button's backgroundColor bug (passed the Colors.background
 * OBJECT — an invalid style value) is fixed to a real color.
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
} from 'react-native';
import { useLanguage } from '@/context/LanguageContext';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Typography, Spacing, BorderRadius } from '@/styles/theme';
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
        activeOpacity={0.8}
      >
        <View style={styles.triggerIcon}>
          <Ionicons name="globe-outline" size={16} color={Colors.primary} />
        </View>
        <Text style={styles.languageText}>{getCurrentLanguageName()}</Text>
        <Ionicons name="chevron-down" size={15} color={Colors.text.tertiary} />
      </TouchableOpacity>

      <Modal
        testID="language-selector-modal"
        visible={isModalVisible}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setIsModalVisible(false)}
      >
        {/* Tap the dimmed area to dismiss — standard sheet behaviour */}
        <TouchableOpacity
          style={styles.overlay}
          activeOpacity={1}
          onPress={() => setIsModalVisible(false)}
          accessibilityLabel="Close language selector"
        >
          <TouchableOpacity
            activeOpacity={1}
            onPress={() => {}}
            style={styles.sheet}
          >
            {/* Grabber */}
            <View style={styles.grabberWrapper} pointerEvents="none">
              <View style={styles.grabber} />
            </View>

            {/* Header */}
            <View style={styles.header}>
              <View style={{ flex: 1 }}>
                <Text style={styles.title}>{t('language.selectLanguage')}</Text>
                <Text style={styles.subtitle}>App interface and AI answers</Text>
              </View>
              <TouchableOpacity
                onPress={() => setIsModalVisible(false)}
                style={styles.closeButton}
                accessibilityLabel="Close language selector"
                accessibilityRole="button"
              >
                <Ionicons name="close" size={20} color={Colors.text.secondary} />
              </TouchableOpacity>
            </View>

            {/* Language rows */}
            <ScrollView
              style={styles.list}
              contentContainerStyle={styles.listContent}
              showsVerticalScrollIndicator={false}
              bounces={false}
            >
              {supportedLanguages.map((language) => {
                const isSelected = language.code === currentLanguage;
                const isRTL = language.isRTL;

                return (
                  <TouchableOpacity
                    key={language.code}
                    style={[
                      styles.row,
                      isSelected && styles.rowSelected,
                      isRTL && styles.rowRTL,
                    ]}
                    onPress={() => handleLanguageSelect(language.code)}
                    accessibilityLabel={`Switch to ${language.name}`}
                    accessibilityRole="button"
                    accessibilityState={{ selected: isSelected }}
                    activeOpacity={0.7}
                  >
                    <View style={[styles.rowText, isRTL && styles.rowTextRTL]}>
                      <Text
                        style={[
                          styles.nativeName,
                          isSelected && styles.nativeNameSelected,
                        ]}
                      >
                        {language.nativeName}
                      </Text>
                      <Text style={styles.englishName}>{language.name}</Text>
                    </View>
                    <View
                      style={[
                        styles.checkRing,
                        isSelected && styles.checkRingSelected,
                      ]}
                    >
                      {isSelected && (
                        <Ionicons name="checkmark" size={15} color={Colors.primary} />
                      )}
                    </View>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'stretch',
  },
  // Trigger — a quiet pill, not a card
  languageButton: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: Colors.background.secondary,
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: Spacing.xs + 2,
    borderRadius: BorderRadius.pill,
    borderWidth: 1,
    borderColor: Colors.ui.border,
    gap: Spacing.xs,
  },
  triggerIcon: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: `${Colors.primary}14`,
  },
  languageText: {
    fontSize: Typography.sizes.sm,
    fontWeight: '500',
    color: Colors.text.primary,
    maxWidth: 120,
  },

  // Sheet
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(10, 9, 16, 0.45)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: Colors.background.secondary,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '72%',
    paddingBottom: 28,
  },
  grabberWrapper: {
    alignItems: 'center',
    paddingTop: 10,
    paddingBottom: 2,
  },
  grabber: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.ui.border,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.xs,
  },
  title: {
    fontSize: Typography.sizes.lg,
    fontWeight: '600',
    color: Colors.text.primary,
  },
  subtitle: {
    fontSize: Typography.sizes.xs,
    color: Colors.text.tertiary,
    marginTop: 2,
  },
  closeButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.background.primary,
  },

  // Rows
  list: {
    flexGrow: 0,
  },
  listContent: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
    gap: Spacing.xs,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: Spacing.sm + 2,
    paddingHorizontal: Spacing.md,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.background.primary,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  rowSelected: {
    backgroundColor: Colors.primaryLight,
    borderColor: Colors.primary,
  },
  rowRTL: {
    flexDirection: 'row-reverse',
  },
  rowText: {
    flex: 1,
  },
  rowTextRTL: {
    alignItems: 'flex-end',
  },
  nativeName: {
    fontSize: Typography.sizes.md,
    fontWeight: '500',
    color: Colors.text.primary,
  },
  nativeNameSelected: {
    color: Colors.primary,
    fontWeight: '600',
  },
  englishName: {
    fontSize: Typography.sizes.xs,
    color: Colors.text.tertiary,
    marginTop: 1,
  },
  checkRing: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: Colors.ui.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkRingSelected: {
    borderColor: Colors.primary,
    backgroundColor: Colors.background.secondary,
  },
});
