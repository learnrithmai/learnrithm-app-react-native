/**
 * Screen 6c - First session
 *
 * Kito says the first session is ready and asks when to start:
 *  - "Start now": remembered, and the dashboard opens the session once the
 *    account exists (the session needs the account to be planned and saved);
 *  - "Remind me tonight at 7": a local notification at 7pm.
 */

import React, { useEffect, useState } from 'react';
import { View, StyleSheet, ScrollView } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeInUp } from 'react-native-reanimated';
import OptionTile from '@/components/OptionTile';
import MascotSays from '@/components/mascot/MascotSays';
import KitoChatRecap from '@/components/mascot/KitoChatRecap';
import { XPBar } from '@/components/XPBar';
import { recordOnboardingAnswer } from '@/lib/ads/onboardingChat';
import { Colors, Spacing } from '@/styles/theme';
import { useGamifiedOnboarding } from '@/context/GamifiedOnboardingContext';
import { useScreenTimeTracking } from '@/hooks/useScreenTimeTracking';
import {
  readPendingExam,
  scheduleFirstSessionReminder,
  storeFirstSessionIntent,
  type PendingExam,
} from '@/lib/studyFlow/onboardingCarryOver';
import { examCountdownLine } from '@/lib/studyFlow/examMath';

export const FIRST_SESSION_QUESTION = 'Your first session is ready. When do you want to start?';
const NEXT_ROUTE = '/onboarding/Screen7_SocialProof';

export default function Screen6c_FirstSession() {
  const insets = useSafeAreaInsets();
  useScreenTimeTracking(6, 'first_session');
  const { data } = useGamifiedOnboarding();
  const [exam, setExam] = useState<PendingExam | null>(null);
  const [choice, setChoice] = useState<'now' | 'tonight' | null>(null);

  useEffect(() => {
    readPendingExam().then(setExam).catch(() => {});
  }, []);

  const subject = exam?.subject || data.subject || '';
  const minutes = data.dailyGoalMinutes >= 25 ? 25 : 10;
  const detail = exam
    ? `${examCountdownLine(exam)}. ${minutes} minutes: learn it, practise it, prove it.`
    : `${minutes} minutes${subject ? ` on ${subject}` : ''}: learn it, practise it, prove it.`;

  const choose = async (picked: 'now' | 'tonight') => {
    if (choice) return;
    setChoice(picked);
    await storeFirstSessionIntent(picked);
    if (picked === 'tonight') {
      const at = await scheduleFirstSessionReminder(subject);
      recordOnboardingAnswer(FIRST_SESSION_QUESTION, at ? 'Remind me tonight at 7' : 'Tonight at 7');
    } else {
      recordOnboardingAnswer(FIRST_SESSION_QUESTION, 'Start now');
    }
    router.push(NEXT_ROUTE);
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.xpBarContainer}>
          <XPBar progress={56} xpEarned={0} />
        </View>

        <KitoChatRecap />
        <MascotSays text={FIRST_SESSION_QUESTION} detail={detail} mood={choice ? 'cheer' : 'talk'} />

        <View style={styles.options}>
          <Animated.View entering={FadeInUp.delay(200).duration(400)}>
            <OptionTile
              layout="row"
              label="Start now"
              sublabel="Right after your account is set up"
              icon={{ name: 'play', tint: '#0269E0' }}
              selected={choice === 'now'}
              disabled={!!choice}
              onPress={() => choose('now')}
              accessibilityRole="radio"
            />
          </Animated.View>
          <Animated.View entering={FadeInUp.delay(280).duration(400)}>
            <OptionTile
              layout="row"
              label="Remind me tonight at 7"
              sublabel="One notification, at 7pm"
              icon={{ name: 'notifications', tint: '#E39B00' }}
              selected={choice === 'tonight'}
              disabled={!!choice}
              onPress={() => choose('tonight')}
              accessibilityRole="radio"
            />
          </Animated.View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.background.primary },
  scrollView: { flex: 1 },
  scrollContent: { paddingHorizontal: Spacing.md, paddingTop: Spacing.lg, paddingBottom: Spacing.xl },
  xpBarContainer: { marginBottom: Spacing.xl },
  options: { gap: Spacing.md },
});
