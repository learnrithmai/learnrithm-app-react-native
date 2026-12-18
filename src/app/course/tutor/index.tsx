import '../../../services/anam/setup'; // registerGlobals() runs before createClient() is called — keep first
import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, ActivityIndicator, AppState, Platform, PermissionsAndroid, Linking,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { RTCView, mediaDevices, type MediaStream as RNMediaStream } from 'react-native-webrtc';
import { createClient, AnamEvent, ConnectionClosedCode } from '@anam-ai/js-sdk';
import { Ionicons } from '@expo/vector-icons';
import { avatarApi } from '@/lib/api/avatarApi';
import CreditPackSheet from '@/components/CreditPackSheet';
import { Typography, BorderRadius, Spacing, Colors } from '@/styles/theme';
import Mascot from '@/components/mascot/Mascot';
import { haptic, setHapticsQuiet } from '@/lib/haptics';

type Phase = 'idle' | 'connecting' | 'live' | 'ended' | 'error';

export default function TutorScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [phase, setPhase] = useState<Phase>('connecting');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number>(0);
  // Client clock at the moment the mint response arrived — countdown anchor
  // (immune to device clock skew vs the server timestamp).
  const sessionAnchorRef = useRef<number | null>(null);
  const [videoStreamUrl, setVideoStreamUrl] = useState<string | null>(null);
  const [showPacks, setShowPacks] = useState(false);
  // True while polling for the webhook grant after a purchase — RC delivers
  // NON_RENEWING_PURCHASE seconds after the sale (minutes in sandbox), so the
  // session retry must wait for the balance to actually land.
  const [awaitingCredits, setAwaitingCredits] = useState(false);
  const [attempt, setAttempt] = useState(0); // bump to retry after buying credits

  const clientRef = useRef<any>(null);
  const sessionRef = useRef<{ sessionId: string; sessionStartedAt: number; reservedCredits: number } | null>(null);
  const settledRef = useRef(false);
  // True from successful mint until endSession — gates the AppState listener so
  // backgrounding for the billing sheet during a NO_CREDITS error doesn't trip
  // the settle-once guard and permanently disable settlement (C1).
  const activeRef = useRef(false);
  // Local mic stream — must be released on end or iOS keeps the orange mic dot (I1).
  const inputRef = useRef<any>(null);
  // router.back() debounce timer — cleared on unmount so it can't double-pop (I2).
  const backTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  /** Release the local mic stream (tracks + stream). Guarded — RN webrtc only. */
  const releaseMic = useCallback(() => {
    try {
      inputRef.current?.getAudioTracks?.()?.forEach((t: any) => t?.stop?.());
      inputRef.current?.release?.();
    } catch {}
    inputRef.current = null;
  }, []);

  // iOS audio routing: WebRTC's AVAudioSession re-asserts the earpiece
  // (voiceChat) when its audio unit activates at stream start — it CLOBBERS
  // anything set beforehand (that's why the speaker toggle "didn't work").
  // Strategy: apply before getUserMedia, RE-APPLY after the stream is live
  // (and once more a beat later to win the race), plus a manual toggle so the
  // user can force routing anytime. expo-audio drives the SHARED session:
  // playAndRecord + shouldRouteThroughEarpiece:false = loudspeaker, mic live.
  const [speakerOn, setSpeakerOn] = useState(true);
  const applySpeakerRouting = useCallback(async (speaker: boolean): Promise<boolean> => {
    if (Platform.OS !== 'ios') return true;
    try {
      const { setAudioModeAsync } = require('expo-audio');
      await setAudioModeAsync({
        allowsRecording: true, // keep the mic live (playAndRecord category)
        playsInSilentMode: true, // mute switch must not silence the teacher
        shouldRouteThroughEarpiece: !speaker,
        shouldPlayInBackground: false,
        interruptionMode: 'doNotMix',
      });
      return true;
    } catch (e: any) {
      console.log('[Tutor] speaker routing unavailable:', e?.message);
      return false;
    }
  }, []);

  /** Restore the normal app audio mode when the session ends. */
  const restoreAudioMode = useCallback(async () => {
    if (Platform.OS !== 'ios') return;
    try {
      const { setAudioModeAsync } = require('expo-audio');
      await setAudioModeAsync({
        allowsRecording: false,
        playsInSilentMode: true,
        shouldRouteThroughEarpiece: true,
        shouldPlayInBackground: false,
        interruptionMode: 'mixWithOthers',
      });
    } catch {}
  }, []);

  /** End the session: stop Anam (v4 teardown = stopStreaming only), release the
   *  mic, settle credits once, drop the frozen video frame. Safe to call
   *  repeatedly — a redundant call returns early WITHOUT touching the pending
   *  back timer (which the CONNECTION_CLOSED echo of our own teardown would
   *  otherwise kill). */
  const endSession = useCallback(async (goBack = true) => {
    activeRef.current = false;
    if (settledRef.current) return;
    settledRef.current = true;
    if (backTimerRef.current) { clearTimeout(backTimerRef.current); backTimerRef.current = null; }
    try { await clientRef.current?.stopStreaming?.(); } catch {}
    releaseMic();
    restoreAudioMode(); // give the loudspeaker back to the rest of the app
    const s = sessionRef.current;
    if (s) {
      avatarApi.settleTutorSession(s.sessionId).catch(() => {}); // fire-and-forget: server settles from its ledger row
    }
    setPhase('ended');
    setVideoStreamUrl(null); // placeholder instead of the frozen last frame (C2)
    if (goBack) {
      backTimerRef.current = setTimeout(() => { backTimerRef.current = null; router.back(); }, 600);
    }
  }, [router, releaseMic]);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      // 0. Tear down any PRIOR attempt before minting (settledRef is per-mount,
      //    sessions are per-attempt): stop its stream, settle its reservation if
      //    nothing else did, reset the lifecycle so a post-purchase retry is clean.
      try { await clientRef.current?.stopStreaming?.(); } catch {}
      if (sessionRef.current && !settledRef.current) {
        avatarApi.settleTutorSession(sessionRef.current.sessionId).catch(() => {});
      }
      clientRef.current = null;
      sessionRef.current = null;
      settledRef.current = false;
      activeRef.current = false;
      releaseMic();

      try {
        // 1. Snapshot the current lesson (same source the lesson screen uses)
        const raw = await AsyncStorage.getItem('currentLessonData');
        if (!raw) throw new Error('No current lesson — open a lesson first.');
        const lesson = JSON.parse(raw);
        if (!lesson?.courseId || !lesson?.id) throw new Error('Current lesson is missing course info.');

        // 2. Mint (backend checks credits, reserves minutes)
        const start = await avatarApi.startTutorSession({ courseId: lesson.courseId, lessonId: lesson.id });
        if (cancelled) return;
        sessionRef.current = start;
        activeRef.current = true; // session in flight — AppState listener now armed
        sessionAnchorRef.current = Date.now();
        setSecondsLeft(start.reservedCredits * 60);

        // 3. Connect — pinned mechanics (see unit prompt): android mic permission →
        //    getUserMedia(audio) → client.stream(inputAudio) → outputStreams[0] → RTCView
        if (Platform.OS === 'android') {
          const granted = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.RECORD_AUDIO!);
          if (granted !== PermissionsAndroid.RESULTS.GRANTED) {
            throw new Error('Microphone permission is needed to talk to your teacher.');
          }
        }
        // Route the tutor's voice to the LOUDSPEAKER before the audio unit
        // starts — iOS WebRTC defaults to the earpiece, which users read as
        // "can't hear it". expo-av flips the shared AVAudioSession to
        // playAndRecord + defaultToSpeaker + silent-switch override. Guarded:
        // no-ops until the dev client is rebuilt with expo-av's native module.
        await applySpeakerRouting(true);
        const inputAudio = await mediaDevices.getUserMedia({ audio: true } as any);
        inputRef.current = inputAudio;
        const client = createClient(start.sessionToken);
        clientRef.current = client;
        // Anam ends the stream itself at maxSessionLengthSeconds (the credit
        // cap) — CONNECTION_CLOSED fires for that and any drop. Settle the
        // moment it happens, not when the user notices. Ignore the event when
        // it's just the echo of our own teardown (stale client or already ended).
        client.addListener?.(AnamEvent.CONNECTION_CLOSED, (reason?: ConnectionClosedCode) => {
          if (clientRef.current !== client) return; // stale listener from a prior attempt's teardown
          const wasActive = activeRef.current;
          endSession(false);
          if (!wasActive) return; // our own endSession caused this close — normal 'ended' UI
          setErrorCode(reason ?? null);
          setErrorMsg(
            reason === ConnectionClosedCode.MICROPHONE_PERMISSION_DENIED
              ? 'Microphone access is needed — enable it in Settings'
              : 'The session ended unexpectedly.'
          );
          setPhase('error');
        });
        const outputStreams = await client.stream(inputAudio as unknown as MediaStream);
        if (cancelled) { await client.stopStreaming().catch(() => {}); return; }
        // SDK types declare the DOM MediaStream; at runtime this is an
        // react-native-webrtc MediaStream (toURL/_setVolume live there).
        const stream = outputStreams?.[0] as unknown as RNMediaStream | undefined;
        if (!stream) throw new Error('Tutor video failed to connect.');
        setVideoStreamUrl(stream.toURL());
        // Moderate boost only (0–10 scale): 10 was full digital gain and
        // CLIPPED the audio into cracking on device. Loudness properly comes
        // from speaker routing (enableSpeakerAudio) once expo-av's native
        // module ships in the next dev-client build; until then this is the
        // no-rebuild compromise.
        stream.getAudioTracks?.()[0]?._setVolume?.(2);
        setPhase('live');
        // Re-apply speaker routing AFTER the audio unit activates — WebRTC
        // reconfigures the session to the earpiece at stream start, so the
        // pre-stream call alone loses. Second pass a beat later covers the
        // slow-activation case; activeRef stops it after the session ends.
        applySpeakerRouting(true).catch(() => {});
        setTimeout(() => { if (activeRef.current) applySpeakerRouting(true).catch(() => {}); }, 1200);
      } catch (e: any) {
        // Orphaned reservation: mint succeeded but a later step threw (mic
        // denied, getUserMedia rejection) — settle immediately, don't wait for
        // a retry's effect-top teardown.
        if (sessionRef.current && !settledRef.current) {
          settledRef.current = true;
          activeRef.current = false;
          try { await clientRef.current?.stopStreaming?.(); } catch {}
          releaseMic();
          avatarApi.settleTutorSession(sessionRef.current.sessionId).catch(() => {});
        }
        const code = e?.response?.data?.code;
        if (cancelled) return;
        setErrorCode(code ?? null);
        setErrorMsg(
          code === 'NO_CREDITS' ? 'You are out of tutor credits.' :
          e?.message ?? 'Could not start the session.'
        );
        setPhase('error');
      }
    })();

    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt, endSession, releaseMic]);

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
    if (phase !== 'live' || !sessionRef.current || !sessionAnchorRef.current) return;
    const tick = () => {
      const endsAtMs = sessionAnchorRef.current! + sessionRef.current!.reservedCredits * 60_000;
      setSecondsLeft(Math.max(0, Math.round((endsAtMs - Date.now()) / 1000)));
    };
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [phase]);

  // Settle when the app backgrounds — only while a session is actually in
  // flight (backgrounding for the store's billing sheet must not count);
  // settle on unmount and cancel any pending back-navigation.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      // ONLY 'background' ends the session. iOS also fires 'inactive' for
      // transient overlays — notification banners, Control Center pull-down,
      // Siri, incoming calls — none of those should kill a live lesson (the
      // old `s !== 'active'` check ended sessions abruptly on any banner).
      if (s === 'background' && activeRef.current) endSession(false);
    });
    return () => {
      sub.remove();
      endSession(false);
      if (backTimerRef.current) { clearTimeout(backTimerRef.current); backTimerRef.current = null; }
    };
  }, [endSession]);

  // Dark only while the teacher's video is on screen; waiting and error
  // states use the app's light surface like every other screen.
  const light = !videoStreamUrl;

  return (
    <View style={[styles.root, light && styles.rootLight, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <View style={styles.videoArea}>
        {videoStreamUrl ? (
          <RTCView streamURL={videoStreamUrl} style={styles.video} objectFit="cover" zOrder={0} />
        ) : (
          <View style={styles.placeholder}>
            {phase === 'error'
              ? <><Mascot mood="sad" size={120} /><Text style={[styles.errorText, light && styles.errorTextLight]}>{errorMsg}</Text></>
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
            onPress={async () => {
              const next = !speakerOn;
              if (await applySpeakerRouting(next)) setSpeakerOn(next);
            }}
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
          setPhase('connecting');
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
