/**
 * ExplanationVideo — the inline YouTube explanation played under a quiz
 * question the learner FAILED.
 *
 * Renders exactly like the course lesson video page (the known-working
 * WebView embed combo). Designed to be impossible to render invisibly:
 *   - A visible header ("VIDEO EXPLANATION") precedes it.
 *   - The player area is a fixed-height BLACK box — if the embed is slow or
 *     blank, you still see the box, not empty space.
 *   - A "Loading video…" state shows until the WebView reports onLoad.
 *   - On embed failure (restricted video, network, WebView http error) it
 *     degrades to an "Open in YouTube App" fallback + in-app retry.
 *
 * Shared by the three quiz-taking surfaces, all gated to WRONG answers.
 */
import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View, ActivityIndicator } from 'react-native';
import { Linking } from 'react-native';
import WebView from 'react-native-webview';
import { Colors } from '@/styles/theme';

// Normalize a raw explanation video (bare ID or full YouTube URL) down to a
// bare video ID for the embed URL. null means "no video".
export function getYouTubeId(value?: string): string | null {
  if (!value || typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  const match = trimmed.match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/|v\/|shorts\/)|youtu\.be\/)([^&?/\s]{6,})/
  );
  if (match && match[1]) return match[1];
  if (/^[a-zA-Z0-9_-]{6,12}$/.test(trimmed)) return trimmed;
  return null;
}

export interface ExplanationVideoProps {
  /** YouTube video id or full URL (normalized internally). */
  videoId: string;
  testID?: string;
}

export default function ExplanationVideo({ videoId, testID }: ExplanationVideoProps) {
  const id = getYouTubeId(videoId);
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);

  if (!id) return null;

  return (
    <View style={styles.wrap} testID={testID}>
      <Text style={styles.header}>VIDEO EXPLANATION</Text>
      {failed ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>Unable to play video in-app</Text>
          <TouchableOpacity
            style={styles.fallbackButton}
            activeOpacity={0.85}
            onPress={() => Linking.openURL(`https://www.youtube.com/watch?v=${id}`)}
            accessible={true}
            accessibilityLabel="Open explanation video in YouTube"
            accessibilityHint="Double tap to open this explanation in the YouTube app"
            accessibilityRole="button"
          >
            <Text style={styles.fallbackButtonText}>📺 Open in YouTube App</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.retryButton}
            activeOpacity={0.85}
            onPress={() => {
              setFailed(false);
              setLoaded(false);
            }}
            accessible={true}
            accessibilityLabel="Retry in-app video player"
            accessibilityHint="Double tap to retry loading the in-app video"
            accessibilityRole="button"
          >
            <Text style={styles.retryButtonText}>Retry In-App Player</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <View style={styles.videoWrap}>
          {!loaded && (
            <View style={styles.loadingBox} pointerEvents="none">
              <ActivityIndicator color="#FFFFFF" />
              <Text style={styles.loadingText}>Loading video…</Text>
            </View>
          )}
          {/* Identical embed URL + props to the course lesson page's
              known-working player. */}
          <WebView
            style={styles.webView}
            source={{
              uri: `https://www.youtube.com/embed/${id}?rel=0&modestbranding=1&playsinline=1&autoplay=1&controls=1&showinfo=1&iv_load_policy=3&hl=en`,
              headers: { Referer: 'com.learnrithm.learnrithmai' },
            }}
            allowsFullscreenVideo={true}
            javaScriptEnabled={true}
            domStorageEnabled={true}
            mediaPlaybackRequiresUserAction={false}
            allowsInlineMediaPlayback={true}
            scalesPageToFit={true}
            bounces={false}
            onError={() => setFailed(true)}
            onLoad={() => setLoaded(true)}
            onHttpError={() => setFailed(true)}
          />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    width: '100%',
    alignItems: 'center',
    marginTop: 12,
  },
  header: {
    fontFamily: 'Urbanist_600SemiBold',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1.2,
    color: Colors.primary,
    marginBottom: 6,
  },
  videoWrap: {
    width: '100%',
    height: 200,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#000000',
  },
  webView: {
    flex: 1,
  },
  loadingBox: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#000000',
  },
  loadingText: {
    fontFamily: 'Syne_400Regular',
    fontSize: 12,
    color: '#FFFFFF',
  },
  errorBox: {
    width: '100%',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.ui.border,
    backgroundColor: Colors.background.secondary,
    alignItems: 'center',
    padding: 14,
    gap: 10,
  },
  errorText: {
    fontFamily: 'Syne_400Regular',
    fontSize: 13,
    color: Colors.text.secondary,
  },
  fallbackButton: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 999,
    backgroundColor: Colors.primary,
  },
  fallbackButtonText: {
    fontFamily: 'Urbanist_600SemiBold',
    fontSize: 13,
    fontWeight: '700',
    color: Colors.text.inverse,
  },
  retryButton: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: Colors.primary,
  },
  retryButtonText: {
    fontFamily: 'Urbanist_600SemiBold',
    fontSize: 12,
    fontWeight: '700',
    color: Colors.primary,
  },
});
