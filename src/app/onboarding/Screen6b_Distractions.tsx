/**
 * Screen 6b - Distractions
 *
 * Kito asks which apps pull the student away. On an iOS build with the study
 * lock module this opens Apple's own app picker (the choice never leaves the
 * device — the app only ever sees how many were picked). Everywhere else it
 * is a tappable list of common apps.
 *
 * Privacy: the answer is recorded as a PRIVATE chat turn — shown in the chat,
 * stored on this device, never sent to the backend, analytics or ad networks.
 */

import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeInUp } from 'react-native-reanimated';
import OptionTile, { type OptionIcon } from '@/components/OptionTile';
import MascotSays from '@/components/mascot/MascotSays';
import KitoChatRecap from '@/components/mascot/KitoChatRecap';
import AppButton from '@/components/AppButton';
import { XPBar } from '@/components/XPBar';
import { recordOnboardingAnswer } from '@/lib/ads/onboardingChat';
import { Colors, Spacing } from '@/styles/theme';
import { useScreenTimeTracking } from '@/hooks/useScreenTimeTracking';
import { chooseAppsToBlock, describeSelection, getStudyLockCapabilities, type SelectionSummary } from '@/lib/studyLock';
import { distractionsReply } from '@/lib/studyFlow/copy';
import { COMMON_DISTRACTING_APPS, storeDistractingApps } from '@/lib/studyFlow/onboardingCarryOver';

export const DISTRACTIONS_QUESTION = 'Which apps distract you most?';
const NEXT_ROUTE = '/onboarding/Screen6c_FirstSession';

const APP_ICONS: Record<string, OptionIcon> = {
  TikTok: { name: 'musical-notes', tint: '#0A0910' },
  Instagram: { name: 'camera', tint: '#E5533D' },
  YouTube: { name: 'play-circle', tint: '#E5533D' },
  WhatsApp: { name: 'chatbubble-ellipses', tint: '#198754' },
  Snapchat: { name: 'happy', tint: '#E39B00' },
  'X (Twitter)': { name: 'at', tint: '#0A0910' },
  Games: { name: 'game-controller', tint: '#0269E0' },
  Netflix: { name: 'film', tint: '#E5533D' },
};

export default function Screen6b_Distractions() {
  const insets = useSafeAreaInsets();
  useScreenTimeTracking(6, 'distractions');
  const [caps] = useState(getStudyLockCapabilities);
  const [selected, setSelected] = useState<string[]>([]);
  const [picked, setPicked] = useState<SelectionSummary | null>(null);
  const [useList, setUseList] = useState(!caps.appBlocking);

  const pickedCount = picked ? picked.apps + picked.categories + picked.websites : 0;

  const toggle = (app: string) =>
    setSelected((prev) => (prev.includes(app) ? prev.filter((a) => a !== app) : [...prev, app]));

  const finish = async (answer: string, apps: string[]) => {
    await storeDistractingApps(apps);
    // private: stays on the device (see the file comment).
    // Apps are only blocked when they were chosen in Apple's picker (Screen
    // Time). A plain list is just a note, so the reply must not promise more.
    const willBlock = caps.appBlocking && !useList && pickedCount > 0;
    recordOnboardingAnswer(DISTRACTIONS_QUESTION, answer, { private: true, reply: distractionsReply(willBlock) });
    router.push(NEXT_ROUTE);
  };

  const openPicker = async () => {
    const result = await chooseAppsToBlock();
    if (result && result !== 'denied') {
      setPicked(result);
      return;
    }
    // Screen Time refused or unavailable: the plain list still works.
    setUseList(true);
  };

  const canContinue = useList ? selected.length > 0 : pickedCount > 0;

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.xpBarContainer}>
          <XPBar progress={54} xpEarned={0} />
        </View>

        <KitoChatRecap />
        <MascotSays text={DISTRACTIONS_QUESTION} detail="This stays on your phone." mood="think" />

        {useList ? (
          <>
            <Animated.Text entering={FadeInUp.delay(200).duration(400)} style={styles.instructions}>
              Tap all that apply.
            </Animated.Text>
            <View style={styles.optionsGrid}>
              {COMMON_DISTRACTING_APPS.map((app, index) => (
                <Animated.View key={app} entering={FadeInUp.delay(260 + index * 50).duration(400)} style={styles.gridItem}>
                  <OptionTile
                    layout="grid"
                    label={app}
                    icon={APP_ICONS[app] ?? { name: 'apps', tint: '#0269E0' }}
                    selected={selected.includes(app)}
                    onPress={() => toggle(app)}
                    accessibilityRole="checkbox"
                  />
                </Animated.View>
              ))}
            </View>
          </>
        ) : (
          <Animated.View entering={FadeInUp.delay(200).duration(400)} style={styles.pickerBlock}>
            <OptionTile
              layout="row"
              label={pickedCount > 0 ? describeSelection(picked) : 'Choose apps to block'}
              sublabel="Opens Apple's app picker. Only you see the list."
              icon={{ name: 'apps', tint: '#0269E0' }}
              selected={pickedCount > 0}
              onPress={openPicker}
              accessibilityRole="button"
            />
            <Text style={styles.switchLink} onPress={() => setUseList(true)} accessibilityRole="button">
              Pick from a list instead
            </Text>
          </Animated.View>
        )}
      </ScrollView>

      <View style={[styles.bottomBar, { paddingBottom: insets.bottom }]}>
        <AppButton
          title="Continue"
          onPress={() => (useList ? finish(selected.join(', '), selected) : finish(describeSelection(picked), []))}
          disabled={!canContinue}
          style={styles.continueButton}
          testID="onboarding-distractions-continue"
        />
        <AppButton
          title="Nothing distracts me"
          variant="secondary"
          onPress={() => finish('Nothing much', [])}
          style={styles.skipButton}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.background.primary },
  scrollView: { flex: 1 },
  scrollContent: { paddingHorizontal: Spacing.md, paddingTop: Spacing.lg, paddingBottom: Spacing.xl },
  xpBarContainer: { marginBottom: Spacing.xl },
  instructions: {
    fontFamily: 'Syne_400Regular',
    fontSize: 14,
    color: Colors.text.secondary,
    textAlign: 'center',
    marginBottom: Spacing.lg,
  },
  optionsGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', marginBottom: -Spacing.md },
  gridItem: { width: '48%', marginBottom: Spacing.md },
  pickerBlock: { gap: Spacing.md },
  switchLink: {
    fontFamily: 'Syne_400Regular',
    fontSize: 14,
    color: Colors.primary,
    textAlign: 'center',
    textDecorationLine: 'underline',
  },
  bottomBar: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
    backgroundColor: Colors.background.primary,
    borderTopWidth: 1,
    borderTopColor: Colors.ui.divider,
  },
  continueButton: { minHeight: 56 },
  skipButton: { marginTop: Spacing.sm },
});
