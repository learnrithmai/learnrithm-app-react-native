/**
 * Sound Toggle Component
 *
 * Simple mute/unmute toggle button for quick sound control.
 * Shows current sound state with visual feedback.
 */

import React from 'react';
import {
  TouchableOpacity,
  StyleSheet,
  View,
  Animated,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSimpleSoundControl } from '@/hooks/useSoundPreferences';
import { Colors, Spacing, BorderRadius } from '@/styles/theme';
import * as Haptics from 'expo-haptics';

interface SoundToggleProps {
  size?: number;
  style?: any;
  showLabel?: boolean;
  accessibilityLabel?: string;
}

export const SoundToggle: React.FC<SoundToggleProps> = ({
  size = 44,
  style,
  showLabel = false,
  accessibilityLabel = 'Toggle sound effects',
}) => {
  const { isMuted, toggleMute } = useSimpleSoundControl();
  const scaleAnim = React.useRef(new Animated.Value(1)).current;

  const handleToggle = async () => {
    // Haptic feedback
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    // Animate button press
    Animated.sequence([
      Animated.timing(scaleAnim, {
        toValue: 0.9,
        duration: 100,
        useNativeDriver: true,
      }),
      Animated.timing(scaleAnim, {
        toValue: 1,
        duration: 100,
        useNativeDriver: true,
      }),
    ]).start();

    // Toggle mute
    await toggleMute();
  };

  return (
    <TouchableOpacity
      style={[
        styles.container,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
        },
        isMuted && styles.mutedContainer,
        style,
      ]}
      onPress={handleToggle}
      activeOpacity={0.8}
      accessible={true}
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ checked: !isMuted }}
      accessibilityRole="switch"
    >
      <Animated.View style={{ transform: [{ scale: scaleAnim }] }}>
        <Ionicons
          name={isMuted ? 'volume-mute' : 'volume-high'}
          size={size * 0.4}
          color={isMuted ? Colors.text.tertiary : Colors.primary.main}
        />
      </Animated.View>

      {showLabel && (
        <View style={styles.labelContainer}>
          <Ionicons
            name={isMuted ? 'volume-mute' : 'volume-high'}
            size={16}
            color={isMuted ? Colors.text.tertiary : Colors.primary.main}
          />
        </View>
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: Colors.background.secondary,
    borderWidth: 1,
    borderColor: Colors.ui.border,
    alignItems: 'center',
    justifyContent: 'center',
    ...Colors.shadows.small,
  },
  mutedContainer: {
    backgroundColor: Colors.gray.light,
    borderColor: Colors.gray.medium,
  },
  labelContainer: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    backgroundColor: Colors.primary.main,
    borderRadius: 8,
    padding: 2,
  },
});