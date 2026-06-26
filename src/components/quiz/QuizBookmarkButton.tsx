/**
 * Quiz Bookmark Button Component
 *
 * Displays a bookmark button for quiz questions with animated state changes.
 * Supports bookmarked/unbookmarked states with visual feedback.
 */

import React, { useState, useEffect, memo, useCallback } from 'react';
import { TouchableOpacity, StyleSheet, Animated } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Spacing, BorderRadius } from '@/styles/theme';

interface QuizBookmarkButtonProps {
  isBookmarked: boolean;
  onPress: () => void;
  size?: number;
  color?: string;
  disabled?: boolean;
  testID?: string;
}

const QuizBookmarkButtonComponent: React.FC<QuizBookmarkButtonProps> = ({
  isBookmarked,
  onPress,
  size = 24,
  color = Colors.primary,
  disabled = false,
  testID = 'bookmark-button',
}) => {
  const [bookmarkAnimation] = useState(new Animated.Value(0));

  useEffect(() => {
    // Animate bookmark icon when state changes
    Animated.timing(bookmarkAnimation, {
      toValue: isBookmarked ? 1 : 0,
      duration: 200,
      useNativeDriver: true,
    }).start();
  }, [isBookmarked, bookmarkAnimation]);

  const handlePress = useCallback(() => {
    if (!disabled) {
      onPress();
    }
  }, [disabled, onPress]);

  const scale = bookmarkAnimation.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [1, 1.3, 1],
  });

  const rotation = bookmarkAnimation.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  const animatedStyle = {
    transform: [
      { scale },
      { rotate: rotation },
    ],
  };

  return (
    <TouchableOpacity
      testID={testID}
      onPress={handlePress}
      disabled={disabled}
      style={[
        styles.container,
        disabled && styles.disabled,
      ]}
      accessible={true}
      accessibilityLabel={isBookmarked ? 'Remove bookmark' : 'Add bookmark'}
      accessibilityHint={isBookmarked ? 'Remove this question from bookmarks' : 'Bookmark this question for later review'}
      accessibilityRole="button"
      accessibilityState={{ selected: isBookmarked, disabled }}
    >
      <Animated.View style={animatedStyle}>
        <Ionicons
          name={isBookmarked ? 'bookmark' : 'bookmark-outline'}
          size={size}
          color={disabled ? Colors.textDisabled : color}
          accessible={false}
        />
      </Animated.View>
    </TouchableOpacity>
  );
};

// Memoized component to prevent unnecessary re-renders
export const QuizBookmarkButton = memo(QuizBookmarkButtonComponent, (prevProps, nextProps) => {
  return (
    prevProps.isBookmarked === nextProps.isBookmarked &&
    prevProps.disabled === nextProps.disabled &&
    prevProps.size === nextProps.size &&
    prevProps.color === nextProps.color &&
    prevProps.onPress === nextProps.onPress
  );
});

const styles = StyleSheet.create({
  container: {
    padding: Spacing.sm,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.surface,
  },
  disabled: {
    opacity: 0.5,
  },
});
