/**
 * YouTube Video Player Component
 *
 * Handles YouTube video playback with:
 * - Auto-play when course section is shown
 * - Progress tracking
 * - Playback controls
 * - Fullscreen support
 */

import React, { useRef, useState, useEffect, useMemo } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native';
import { YoutubeIframe } from 'react-native-youtube-iframe';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/styles/theme';

interface YouTubePlayerProps {
  videoId: string;
  autoPlay?: boolean;
  onProgress?: (progress: number) => void;
  onReady?: () => void;
  onError?: (error: any) => void;
}

export default function YouTubeVideoPlayer({
  videoId,
  autoPlay = false,
  onProgress,
  onReady,
  onError,
}: YouTubePlayerProps) {
  const playerRef = useRef<YoutubeIframe>(null);

  const [playing, setPlaying] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);

  const togglePlay = () => {
    if (!playerRef.current) return;

    if (playing) {
      playerRef.current?.pauseVideo();
    } else {
      playerRef.current?.playVideo();
    }
    setPlaying(!playing);
  };

  const handleProgress = (data: { playbackRate: number, playedSeconds: number, playableDuration: number, isPlaying: boolean }) => {
    setProgress(data.playedSeconds);
    setDuration(data.playableDuration);
    setPlaying(data.isPlaying);
    onProgress?.(data.playedSeconds);
  };

  const handleReady = () => {
    setLoading(false);
  };

  const handleError = (error: any) => {
    setError(error?.message || 'Failed to load video');
    setLoading(false);
  };

  useEffect(() => {
    if (autoPlay && videoId) {
      // Auto-play when section is shown
      playerRef.current?.playVideo();
    }
  }, [autoPlay, videoId]);

  useEffect(() => {
    return () => {
      // Cleanup: pause video when component unmounts
      if (playerRef.current) {
        playerRef.current.pauseVideo();
      }
    };
  }, []);

  return (
    <View style={styles.container}>
      {loading && (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={Colors.primary} />
          <Text style={styles.loadingText}>Loading video...</Text>
        </View>
      )}

      {error && (
        <View style={styles.errorContainer}>
          <Ionicons name="alert-circle" size={40} color={Colors.error} />
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity style={styles.retryButton} onPress={() => setError(null)}>
            <Text style={styles.retryButtonText}>Retry</Text>
          </TouchableOpacity>
        </View>
      )}

      <YoutubeIframe
        ref={playerRef}
        videoId={videoId}
        style={styles.player}
        onReady={handleReady}
        onChangeState={handleProgress}
        onError={handleError}
        onProgress={(data) => console.log('Progress:', data)}
        webViewProps={{
          android: {
            forceFullAndroidOpaque: false,
          allowsFullscreenVideo: false,
            allowsInlineVideoPreview: false,
            mediaPlaybackRequiresUserAction: false,
            allowsPictureInPicture: false,
            saveControlsRequested: false,
          },
          ios: {
            playerParams: {
              playsinline: 1,
              controls: 1,
              modestbranding: 2,
            },
          },
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    minHeight: 200,
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: Colors.text.secondary,
  },
  errorContainer: {
    flex: 1,
    alignItems: 'center',
    padding: 20,
  },
  errorText: {
    fontSize: 14,
    color: Colors.error,
    textAlign: 'center',
    marginTop: 8,
  },
  retryButton: {
    marginTop: 16,
    paddingHorizontal: 20,
    paddingVertical: 10,
    backgroundColor: Colors.primary,
    borderRadius: 8,
  },
  retryButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  player: {
    height: 200,
  },
});