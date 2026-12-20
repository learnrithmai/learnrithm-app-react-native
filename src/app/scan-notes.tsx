/**
 * Snap notes → quiz, in one flow. Opened from the dashboard quick action,
 * the home-screen shortcut and Siri ("Snap my notes in Learnrithm").
 * Opens the scanner straight away, then shows progress while the notes are
 * read and the quiz is written, and lands in the quiz.
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AppButton from '@/components/AppButton';
import HolaAdSlot from '@/components/HolaAdSlot';
import KitoScreenChat from '@/components/mascot/KitoScreenChat';
import type { TpcMessage } from '@/components/chatAdHtml';
import { useAuth } from '@/context/AuthContext';
import { Colors, Spacing } from '@/styles/theme';
import { isScannerAvailable, scanNotesToQuiz, NO_TEXT_MESSAGE, type ScanQuizStage } from '@/lib/scan';

type Phase = ScanQuizStage | 'idle' | 'no_text' | 'error' | 'limit';

const QUESTIONS = 10;

export default function ScanNotesScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { isAuthenticated, isPro, usageStats } = useAuth();
  const [phase, setPhase] = useState<Phase>('idle');
  const [kitoMessages, setKitoMessages] = useState<TpcMessage[]>([]);
  const building = phase === 'reading' || phase === 'generating';
  const running = useRef(false);
  const nativeScanner = isScannerAvailable();

  const close = useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace('/dashboard');
  }, [router]);

  const start = useCallback(async () => {
    if (running.current) return;
    running.current = true;
    try {
      const outcome = await scanNotesToQuiz({
        numberOfQuestions: QUESTIONS,
        onStage: setPhase,
        // Missing usage data never blocks: the backend enforces the real limit.
        beforeGenerate: () => {
          if (isPro || !usageStats || usageStats.remainingQuizQuestions >= QUESTIONS) return true;
          setPhase('limit');
          return false;
        },
      });
      if (outcome.status === 'created') {
        router.replace(outcome.route as any);
      } else if (outcome.status === 'no_text') {
        setPhase('no_text');
      } else {
        setPhase((current) => (current === 'limit' ? current : 'idle'));
      }
    } catch (error) {
      console.error('[scan-notes] failed:', error);
      setPhase('error');
    } finally {
      running.current = false;
    }
  }, [isPro, usageStats, router]);

  // Open the camera immediately: the learner asked for exactly this.
  const autoStarted = useRef(false);
  useEffect(() => {
    if (!isAuthenticated) {
      router.replace('/auth' as any);
      return;
    }
    if (autoStarted.current) return;
    autoStarted.current = true;
    start();
  }, [isAuthenticated, router, start]);

  const busy = phase === 'scanning' || phase === 'reading' || phase === 'generating';
  const title =
    phase === 'reading'
      ? 'Reading your notes...'
      : phase === 'generating'
        ? 'Writing your quiz...'
        : phase === 'no_text'
          ? 'No text found'
          : phase === 'error'
            ? 'Something went wrong'
            : phase === 'limit'
              ? "You've used today's free quiz questions"
              : 'Snap your notes';
  const detail =
    phase === 'reading' || phase === 'generating'
      ? 'This usually takes less than a minute.'
      : phase === 'no_text'
        ? NO_TEXT_MESSAGE
        : phase === 'error'
          ? 'We could not turn those notes into a quiz. Please try again.'
          : phase === 'limit'
            ? 'Upgrade to Pro to keep turning notes into quizzes.'
            : nativeScanner
              ? 'Point the camera at a page. Edges are found automatically, and you can add more pages before you finish.'
              : 'Choose a PDF, Word or text file of your notes and we will build a quiz from it.';

  return (
    <View style={[styles.screen, { paddingTop: insets.top, paddingBottom: insets.bottom + Spacing.md }]}>
      <TouchableOpacity
        style={styles.close}
        onPress={close}
        accessibilityRole="button"
        accessibilityLabel="Close"
        hitSlop={12}
      >
        <Ionicons name="close" size={26} color={Colors.text.primary} />
      </TouchableOpacity>

      <View style={styles.body}>
        {busy && phase !== 'scanning' ? (
          <ActivityIndicator size="large" color={Colors.primary} />
        ) : (
          <Ionicons name="scan" size={64} color={Colors.primary} />
        )}
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.detail}>{detail}</Text>
      </View>

      {/* Kito chats while the quiz is being built (one tap, never blocking). */}
      {building && (
        <KitoScreenChat
          kind="scan"
          data={{ source: nativeScanner ? 'scanned handwritten notes' : 'uploaded notes file', quiz_questions: QUESTIONS }}
          fallbackQuestion={`While I write your ${QUESTIONS}-question quiz: what are these notes for?`}
          chips={['An upcoming exam', 'Homework', 'Just revising']}
          onMessages={setKitoMessages}
        />
      )}

      {!busy && (
        <View style={styles.actions}>
          {phase === 'limit' ? (
            <AppButton title="See Pro" onPress={() => router.push('/pricing')} />
          ) : (
            <AppButton
              title={nativeScanner ? (phase === 'idle' ? 'Scan notes' : 'Scan again') : 'Choose a file'}
              onPress={start}
            />
          )}
        </View>
      )}

      {/* Ad only while the quiz is being built (not camera / limit / error). */}
      {building && (
        <HolaAdSlot
          messages={kitoMessages}
          context={
            phase === 'reading'
              ? 'student scanned their handwritten study notes and is waiting while the app reads the pages'
              : `student is waiting while AI writes a ${QUESTIONS}-question practice quiz from their scanned study notes`
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#FAF9F6', paddingHorizontal: Spacing.lg },
  close: { alignSelf: 'flex-end', padding: Spacing.sm },
  body: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.md },
  title: { fontSize: 22, fontWeight: '700', color: Colors.text.primary, textAlign: 'center' },
  detail: { fontSize: 15, lineHeight: 22, color: Colors.text.secondary, textAlign: 'center', maxWidth: 320 },
  actions: { gap: Spacing.sm },
});
