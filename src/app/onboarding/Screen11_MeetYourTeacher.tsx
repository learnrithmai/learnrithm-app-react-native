/**
 * Screen 11 — "Meet your teacher" (the Olivia taste, before the paywall).
 *
 * Plays the pre-rendered Olivia intro (portrait 768×1152, bundled at
 * src/assets/onboarding/olivia-intro.mp4 — rendered via Anam's Avatar Videos
 * API, so playback costs zero marginal minutes and works offline). She ends
 * on "Ready? Tap Teach Me Now" — the CTA appears exactly then and routes to
 * the paywall, making the paywall the answer to the student's own tap.
 *
 * End-of-video detection (expo-video has NO onEnd prop — an earlier version
 * passed one that silently never fired and the button never appeared):
 *   1. poll currentTime >= duration (fires within 0.25s of the real end)
 *   2. statusChange → 'error' shows the CTA immediately
 *   3. a 50s hard timeout as the final fallback (the render is ~44s)
 * The funnel must never be blocked by a media asset.
 */
import React, { useEffect, useRef, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { VideoView, useVideoPlayer } from 'expo-video';
import { Spacing, BorderRadius } from '@/styles/theme';
import { useGamifiedOnboarding } from '@/context/GamifiedOnboardingContext';
import { logOnboardingEvent } from '@/services/analytics';
import { ANALYTICS_PARAMS } from '@/constants/analyticsEvents';
import { haptic } from '@/lib/haptics';

const VIDEO = require('../../assets/onboarding/olivia-intro.mp4');
/** Video is portrait 768×1152 — the card keeps that aspect so she is framed
 *  like a video call, not zoom-cropped edge to edge. */
const VIDEO_ASPECT = 768 / 1152;

export default function Screen11_MeetYourTeacher() {
  const insets = useSafeAreaInsets();
  const { data: gamifiedData } = useGamifiedOnboarding();
  const name = gamifiedData?.name?.trim() || 'there';
  const subject = gamifiedData?.subject?.trim() || 'your course';
  const [showCta, setShowCta] = useState(false);
  // Guards the terminal video event: poll / error / timeout can race each
  // other (e.g. an error right before the timeout fires) and the CTA state
  // alone doesn't stop duplicate analytics — the ref fires it exactly once.
  const terminalEventFired = useRef(false);

  const player = useVideoPlayer(VIDEO, (p) => {
    p.loop = false;
    p.play();
  });

  // Playback starts with the screen (autoplay above) — log the funnel start.
  useEffect(() => {
    logOnboardingEvent('VIDEO_STARTED', {
      [ANALYTICS_PARAMS.VIDEO_NAME]: 'olivia_intro',
    }).catch(console.error);
  }, []);

  useEffect(() => {
    // reason rides into analytics: 'completed' for a natural end (poll or the
    // timeout fallback), 'error' when the player itself gave up.
    const finish = (reason: 'completed' | 'error') => {
      setShowCta(true);
      if (terminalEventFired.current) return;
      terminalEventFired.current = true;
      logOnboardingEvent(reason === 'error' ? 'VIDEO_ERROR' : 'VIDEO_COMPLETED', {
        [ANALYTICS_PARAMS.VIDEO_NAME]: 'olivia_intro',
      }).catch(console.error);
    };

    // 1. Poll playback position — the only reliable "video ended" signal.
    const poll = setInterval(() => {
      try {
        const d = player.duration ?? 0;
        const t = player.currentTime ?? 0;
        if (d > 0 && t >= d - 0.25) finish('completed');
      } catch {}
    }, 500);

    // 2. Media errors surface the CTA immediately.
    const sub = player.addListener('statusChange', ({ status }: any) => {
      if (status === 'error') finish('error');
    });

    // 3. Hard timeout fallback (~44s render + grace).
    const timeout = setTimeout(() => finish('completed'), 50_000);

    // 4. Surface the CTA early so users aren't forced to sit through the whole
    // video (many read the hidden button as a frozen screen and quit before
    // the paywall). The video keeps playing; analytics still wait for the
    // real end/error/timeout above.
    const earlyCta = setTimeout(() => setShowCta(true), 5_000);

    return () => {
      clearInterval(poll);
      sub.remove();
      clearTimeout(timeout);
      clearTimeout(earlyCta);
    };
  }, [player]);

  const handleTeachMeNow = () => {
    haptic.tap();
    router.push('/onboarding/Screen12_Paywall');
  };

  return (
    <View style={styles.screen}>
      {/* Identity overlay — the personalization lives here (the video is
          universal): their name, their subject, her assignment. */}
      <View style={{ paddingTop: insets.top + Spacing.md, paddingHorizontal: Spacing.lg }}>
        <Text style={styles.overlayTitle}>{name}, meet your teacher</Text>
        <Text style={styles.overlaySubtitle}>Olivia · assigned to your {subject} course</Text>
      </View>

      {/* Video-call card: portrait frame, rounded, centered — she looks like a
          teacher on a call, not a cropped fullscreen wallpaper. */}
      <View style={styles.videoCardWrap}>
        <VideoView
          style={styles.videoCard}
          player={player}
          contentFit="cover"
          allowsFullscreen={false}
          allowsPictureInPicture={false}
          nativeControls={false}
        />
      </View>

      {showCta ? (
        <View style={[styles.ctaWrap, { paddingBottom: insets.bottom + Spacing.lg }]}>
          <TouchableOpacity style={styles.ctaButton} onPress={handleTeachMeNow} activeOpacity={0.85}>
            <Text style={styles.ctaText}>Teach me now →</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.skipLink} onPress={handleTeachMeNow}>
            <Text style={styles.skipText}>Skip</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <View style={[styles.ctaWrap, { paddingBottom: insets.bottom + Spacing.lg }]}>
          <Text style={styles.listeningText}>Olivia is talking…</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#0B1210',
  },
  overlayTitle: {
    color: '#fff',
    fontSize: 22,
    fontWeight: '700',
    textAlign: 'center',
  },
  overlaySubtitle: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 14,
    marginTop: 4,
    textAlign: 'center',
  },
  videoCardWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.lg,
  },
  videoCard: {
    width: '100%',
    aspectRatio: VIDEO_ASPECT,
    maxHeight: '100%',
    borderRadius: BorderRadius.xl,
    overflow: 'hidden',
    backgroundColor: '#000',
  },
  ctaWrap: {
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    gap: Spacing.sm,
  },
  ctaButton: {
    backgroundColor: '#4ADE80',
    borderRadius: BorderRadius.pill,
    paddingVertical: 16,
    paddingHorizontal: 48,
    width: '100%',
    alignItems: 'center',
  },
  ctaText: {
    color: '#0B1210',
    fontSize: 18,
    fontWeight: '800',
  },
  skipLink: {
    paddingVertical: Spacing.xs,
  },
  skipText: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: 14,
  },
  listeningText: {
    color: 'rgba(255,255,255,0.45)',
    fontSize: 14,
    fontStyle: 'italic',
  },
});
