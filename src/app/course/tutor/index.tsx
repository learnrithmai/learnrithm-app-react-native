import '../../../services/anam/setup'; // registerGlobals() runs before createClient() is called — keep first
import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, ActivityIndicator, AppState, Linking,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { RTCView } from 'react-native-webrtc';
import { ConnectionClosedCode } from '@anam-ai/js-sdk';
import { Ionicons } from '@expo/vector-icons';
import { avatarApi } from '@/lib/api/avatarApi';
import CreditPackSheet from '@/components/CreditPackSheet';
import { Typography, BorderRadius, Spacing, Colors } from '@/styles/theme';
import Mascot from '@/components/mascot/Mascot';
import { getOliviaNative } from '@/lib/olivia/native';
import { createOliviaSession, isOliviaPipSupported } from '@/lib/olivia/runtime';
import { getActiveOliviaSession, type OliviaSession, type OliviaState } from '@/lib/olivia/session';
import { courseRoute } from '@/lib/widgets/constants';
import { getWidgetData } from '@/lib/widgets/widgetData';
import { haptic, setHapticsQuiet } from '@/lib/haptics';

const IDLE_STATE: OliviaState = {
  phase: 'connecting', activity: 'listening', muted: false, speakerOn: true, backgrounded: false,
  videoUrl: null, errorCode: null, errorMsg: null, endReason: null, reservedCredits: 0,
};

/**
 * Live lesson with Olivia. The session itself (connect, mute, end, credit
 * guard, background/foreground) lives in src/lib/olivia/session.ts so the
 * Live Activity / notification controls drive the same state as this screen.
 *
 * Params: `source=shortcut|siri` (opened from a quick action or Siri: a
 * missing lesson sends the student to their course, no credits opens the
 * credit packs), `resume=1` (tapped the Live Activity / notification: never
 * starts a new paid session).
 */
export default function TutorScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ source?: string; resume?: string }>();
  const fromShortcut = params.source === 'shortcut' || params.source === 'siri';
  const isResume = params.resume === '1';

  const [state, setState] = useState<OliviaState>(IDLE_STATE);
  const [localError, setLocalError] = useState<string | null>(null);
  const [resumeMissed, setResumeMissed] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState<number>(0);
  const [showPacks, setShowPacks] = useState(false);
  // True while polling for the webhook grant after a purchase — RC delivers
  // NON_RENEWING_PURCHASE seconds after the sale (minutes in sandbox), so the
  // session retry must wait for the balance to actually land.
  const [awaitingCredits, setAwaitingCredits] = useState(false);
  const [attempt, setAttempt] = useState(0); // bump to retry after buying credits

  const sessionRef = useRef<OliviaSession | null>(null);
  // A second copy of this screen (the Live Activity deep link pushed while the
  // first is still mounted) must not start or end anything.
  const duplicateRef = useRef(false);
  // router.back() debounce timer — cleared on unmount so it can't double-pop.
  const backTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const phase = localError ? 'error' : resumeMissed ? 'ended' : state.phase === 'idle' ? 'connecting' : state.phase;
  const errorMsg = localError ?? state.errorMsg;
  const errorCode = state.errorCode;
  const videoStreamUrl = state.videoUrl;
  const [pip] = useState(() => isOliviaPipSupported(Boolean(getOliviaNative())));

  /** End the session (settles once inside the controller) and optionally pop. */
  const endSession = useCallback((goBack = true) => {
    sessionRef.current?.end('user');
    if (goBack && !backTimerRef.current) {
      backTimerRef.current = setTimeout(() => { backTimerRef.current = null; router.back(); }, 600);
    }
  }, [router]);

  useEffect(() => {
    let cancelled = false;
    let unsubscribe: (() => void) | null = null;

    (async () => {
      // A session owned by another mounted copy of this screen: step aside.
      const running = getActiveOliviaSession();
      if (running && running !== sessionRef.current) {
        duplicateRef.current = true;
        if (router.canGoBack()) router.back();
        return;
      }
      // Tapped the Live Activity after the session was over: never start a
      // new paid session from a "resume" link.
      if (isResume && attempt === 0) {
        setResumeMissed(true);
        return;
      }
      // Each attempt is its own session; the previous one (if any) has ended
      // and settled itself.
      sessionRef.current?.end('user');
      setLocalError(null);

      try {
        // Snapshot the current lesson (same source the lesson screen uses)
        const raw = await AsyncStorage.getItem('currentLessonData');
        const lesson = raw ? JSON.parse(raw) : null;
        if (!lesson?.courseId || !lesson?.id) {
          if (fromShortcut) {
            // No lesson on this device yet: take them to their course to pick one.
            const course = getWidgetData().course;
            router.replace((course?.id ? courseRoute(course.id) : '/courses') as any);
            return;
          }
          throw new Error(raw ? 'Current lesson is missing course info.' : 'No current lesson — open a lesson first.');
        }
        if (cancelled) return;
        const course = getWidgetData().course;
        const courseTitle = course?.id === String(lesson.courseId) ? course.title : null;
        const topic = [courseTitle, lesson.title].filter(Boolean).join(': ');

        const session = createOliviaSession();
        sessionRef.current = session;
        unsubscribe = session.subscribe((s) => {
          setState(s);
          if (s.phase === 'error' && s.errorCode === 'NO_CREDITS' && fromShortcut) setShowPacks(true);
        });
        setState({ ...session.getState(), phase: 'connecting' });
        await session.connect({ courseId: lesson.courseId, lessonId: lesson.id, topic });
      } catch (e: any) {
        if (!cancelled) setLocalError(e?.message ?? 'Could not start the session.');
      }
    })();

    return () => { cancelled = true; unsubscribe?.(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt]);

  // Live session countdown, ticking every second (UI only — the server clock
  // is authoritative at settle). Anchored to the CLIENT clock at mint receipt
  // so device clock skew can't make the timer jump; counts down to the same
  // reserved×60 cap Anam enforces server-side.
  // No vibration may land on Olivia's voice: hold the app-wide quiet flag for
  // as long as her session is connecting or live, and release it on the way
  // out (ended / error / unmount).
  useEffect(() => {
    setHapticsQuiet(phase === 'connecting' || phase === 'live');
    if (phase === 'error') haptic.error();
    return () => setHapticsQuiet(false);
  }, [phase]);

  useEffect(() => {
    if (phase !== 'live' || !sessionRef.current) return;
    const tick = () => setSecondsLeft(sessionRef.current?.secondsLeft() ?? 0);
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [phase]);

  // Leaving the app. With the native background pieces the session carries
  // on (Live Activity / notification, credit guard); without them the
  // controller ends it, as before. ONLY 'background' counts: iOS also fires
  // 'inactive' for banners, Control Center, Siri and incoming calls.
  // Unmount always ends the session and cancels any pending back-navigation.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (duplicateRef.current) return;
      if (s === 'background') sessionRef.current?.onBackground();
      else if (s === 'active') sessionRef.current?.onForeground();
    });
    return () => {
      sub.remove();
      if (!duplicateRef.current) sessionRef.current?.end('unmount');
      if (backTimerRef.current) { clearTimeout(backTimerRef.current); backTimerRef.current = null; }
    };
  }, []);

  // Dark only while the teacher's video is on screen; waiting and error
  // states use the app's light surface like every other screen.
  const light = !videoStreamUrl;
  const speakerOn = state.speakerOn;

  return (
    <View style={[styles.root, light && styles.rootLight, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <View style={styles.videoArea}>
        {videoStreamUrl ? (
          <RTCView
            streamURL={videoStreamUrl}
            style={styles.video}
            objectFit="cover"
            zOrder={0}
            // Her video floats in Picture in Picture when the app is left (iOS).
            {...(pip
              ? { iosPIP: { enabled: true, startAutomatically: true, stopAutomatically: true, preferredSize: { width: 320, height: 480 } } }
              : {})}
          />
        ) : (
          <View style={styles.placeholder}>
            {phase === 'error'
              ? <><Mascot mood="sad" size={120} /><Text style={[styles.errorText, light && styles.errorTextLight]}>{errorMsg}</Text></>
              : phase === 'ended' ? null
              : <><ActivityIndicator size="large" color={Colors.primary} />
                 <Text style={[styles.connectingText, light && styles.textLight]}>
                   {awaitingCredits ? 'Adding your purchased credits…' : 'Connecting you to your teacher…'}
                 </Text>
                 <Text style={[styles.subText, light && styles.subTextLight]}>
                   {awaitingCredits ? 'This can take a short while' : 'This can take a few seconds'}
                 </Text></>}
          </View>
        )}
      </View>

      <View style={styles.controls}>
        {phase === 'live' ? (
          // Live countdown "9:42 left" — MM:SS sidesteps min/minutes grammar;
          // amber in the last minute, red in the last 15s (she wraps up then).
          <Text style={[styles.creditText, secondsLeft <= 15 ? { color: '#FF8A80' } : secondsLeft <= 60 ? { color: '#FFC66D' } : null]}>
            {`${Math.floor(secondsLeft / 60)}:${String(secondsLeft % 60).padStart(2, '0')} left`}
          </Text>
        ) : phase === 'ended' ? (
          <Text style={[styles.creditText, light && styles.textLight]}>Session ended</Text>
        ) : null}
        {phase !== 'error' && (
          <TouchableOpacity
            style={styles.endButton}
            onPress={() => {
              haptic.tap();
              if (phase === 'ended') router.back();
              else endSession();
            }}
          >
            <Text style={styles.endButtonText}>
              {phase === 'live' ? 'End session' : phase === 'connecting' ? 'Cancel' : 'Close'}
            </Text>
          </TouchableOpacity>
        )}
        {/* Manual audio-output toggle — WebRTC keeps re-asserting the earpiece
            on iOS, so the user gets the final say (call-UI style). */}
        {(phase === 'live' || phase === 'ended') && (
          <TouchableOpacity
            style={styles.audioToggle}
            activeOpacity={0.7}
            disabled={phase !== 'live'}
            onPress={() => { sessionRef.current?.setSpeaker(!speakerOn); }}
          >
            <Ionicons
              name={speakerOn ? 'volume-high' : 'volume-mute'}
              size={20}
              color={speakerOn ? '#4ADE80' : 'rgba(255,255,255,0.6)'}
            />
            <Text style={[styles.audioToggleText, { color: speakerOn ? '#4ADE80' : 'rgba(255,255,255,0.6)' }]}>
              {speakerOn ? 'Speaker on' : 'Earpiece'}
            </Text>
          </TouchableOpacity>
        )}
        {/* Mic mute — the same switch the Live Activity / notification flips. */}
        {phase === 'live' && (
          <TouchableOpacity
            style={styles.audioToggle}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel={state.muted ? 'Unmute microphone' : 'Mute microphone'}
            onPress={() => sessionRef.current?.toggleMute()}
          >
            <Ionicons
              name={state.muted ? 'mic-off' : 'mic'}
              size={20}
              color={state.muted ? '#FF8A80' : 'rgba(255,255,255,0.6)'}
            />
            <Text style={[styles.audioToggleText, { color: state.muted ? '#FF8A80' : 'rgba(255,255,255,0.6)' }]}>
              {state.muted ? 'Mic muted' : 'Mic on'}
            </Text>
          </TouchableOpacity>
        )}
        {phase === 'error' && errorCode === 'NO_CREDITS' && (
          <TouchableOpacity style={styles.buyButton} onPress={() => { haptic.tap(); setShowPacks(true); }}>
            <Text style={styles.buyButtonText}>Get tutor credits</Text>
          </TouchableOpacity>
        )}
        {phase === 'error' && errorCode === ConnectionClosedCode.MICROPHONE_PERMISSION_DENIED && (
          <TouchableOpacity
            style={styles.settingsButton}
            onPress={() => { haptic.tap(); Linking.openSettings().catch(() => {}); }}
          >
            <Text style={styles.settingsButtonText}>Open settings</Text>
          </TouchableOpacity>
        )}
        {phase === 'error' && (
          <TouchableOpacity style={styles.backButton} onPress={() => { haptic.tap(); router.back(); }}>
            <Text style={styles.backButtonText}>BACK TO LESSON</Text>
          </TouchableOpacity>
        )}
      </View>

      <CreditPackSheet
        visible={showPacks}
        onClose={() => setShowPacks(false)}
        onPurchased={async () => {
          setShowPacks(false);
          setLocalError(null);
          setState(IDLE_STATE);
          // Wait for the RC webhook to grant the credits before retrying —
          // an immediate mint would 402 on the stale balance. Poll up to ~45s
          // (sandbox delivery can lag minutes; production lands in seconds).
          setAwaitingCredits(true);
          try {
            for (let i = 0; i < 15; i++) {
              const bal = await avatarApi.getCredits().catch(() => 0);
              if (bal >= 1) break;
              await new Promise((r) => setTimeout(r, 3000));
            }
          } finally {
            setAwaitingCredits(false);
          }
          setAttempt((a) => a + 1); // retry the session with the new balance
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#0B1210' },
  videoArea: { flex: 1 },
  video: { flex: 1, backgroundColor: '#000' },
  placeholder: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.sm },
  connectingText: { color: '#fff', fontSize: Typography.fontSize.md, fontWeight: '600' },
  subText: { color: 'rgba(255,255,255,0.6)', fontSize: Typography.fontSize.sm },
  errorText: { color: '#FF8A80', fontSize: Typography.fontSize.md, textAlign: 'center', paddingHorizontal: 32 },
  controls: { padding: Spacing.lg, gap: Spacing.sm, alignItems: 'center' },
  // fontVariant tabular-nums: fixed-width digits so the ticking timer doesn't
  // visibly jiggle every second as 1s→0s digits change width.
  creditText: {
    color: 'rgba(255,255,255,0.85)',
    fontSize: Typography.fontSize.md,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  endButton: {
    backgroundColor: '#E5484D', borderRadius: BorderRadius.pill,
    paddingVertical: 14, paddingHorizontal: 40,
  },
  endButtonText: { color: '#fff', fontSize: Typography.fontSize.md, fontWeight: '700' },
  audioToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    paddingVertical: Spacing.xs,
    paddingHorizontal: Spacing.md,
  },
  audioToggleText: { fontSize: Typography.fontSize.sm, fontWeight: '600' },
  rootLight: { backgroundColor: Colors.background.primary },
  textLight: { color: Colors.text.primary },
  subTextLight: { color: Colors.text.secondary },
  errorTextLight: { color: Colors.text.primary, fontFamily: 'Urbanist_600SemiBold' },
  backButton: {
    alignSelf: 'stretch', alignItems: 'center',
    backgroundColor: Colors.primary, borderRadius: BorderRadius.lg,
    borderBottomWidth: 5, borderBottomColor: Colors.primaryDark,
    paddingVertical: 14, marginTop: Spacing.sm,
  },
  backButtonText: { color: '#fff', fontFamily: 'Urbanist_700Bold', fontSize: 15, letterSpacing: 1 },
  buyButton: {
    backgroundColor: '#4ADE80', borderRadius: BorderRadius.pill,
    paddingVertical: 12, paddingHorizontal: 32, marginTop: Spacing.sm,
  },
  buyButtonText: { color: '#0B1210', fontSize: Typography.fontSize.md, fontWeight: '700' },
  settingsButton: {
    borderWidth: 1, borderColor: 'rgba(74,222,128,0.6)', borderRadius: BorderRadius.pill,
    paddingVertical: 12, paddingHorizontal: 32, marginTop: Spacing.sm,
  },
  settingsButtonText: { color: '#4ADE80', fontSize: Typography.fontSize.md, fontWeight: '600' },
});
