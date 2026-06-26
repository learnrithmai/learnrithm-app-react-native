/**
 * FocusableWrapper Component
 *
 * A wrapper component that makes any React Native component keyboard navigable.
 * Features:
 * - Focus management
 * - Visual focus indicators
 * - Keyboard event handling
 * - Accessibility support
 * - Customizable focus styles
 * - Platform-specific optimizations
 */

import React, { useRef, useEffect, useCallback, useState } from 'react';
import {
  View,
  StyleSheet,
  AccessibilityInfo,
  Platform,
} from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

interface FocusableWrapperProps {
  children: React.ReactNode;
  id: string;
  onPress?: () => void;
  onFocus?: () => void;
  onBlur?: () => void;
  onKeyPress?: (key: string) => void;
  disabled?: boolean;
  focusable?: boolean;
  focusIndex?: number;
  focusIndicator?: boolean;
  focusIndicatorColor?: string;
  focusIndicatorWidth?: number;
  focusIndicatorStyle?: 'solid' | 'dashed';
  style?: any;
  focusedStyle?: any;
  disabledStyle?: any;
  testID?: string;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  accessibilityRole?: string;
  preventDefault?: boolean;
}

export const FocusableWrapper: React.FC<FocusableWrapperProps> = ({
  children,
  id,
  onPress,
  onFocus,
  onBlur,
  onKeyPress,
  disabled = false,
  focusable = true,
  focusIndex,
  focusIndicator = true,
  focusIndicatorColor = '#2196F3',
  focusIndicatorWidth = 2,
  focusIndicatorStyle = 'solid',
  style,
  focusedStyle,
  disabledStyle,
  testID,
  accessibilityLabel,
  accessibilityHint,
  accessibilityRole = 'button',
  preventDefault = false,
}) => {
  const [isFocused, setIsFocused] = useState(false);
  const [isPressed, setIsPressed] = useState(false);
  const wrapperRef = useRef<View>(null);

  // Animated values for focus indicator
  const focusScale = useSharedValue(1);
  const focusOpacity = useSharedValue(0);
  const borderScale = useSharedValue(0);

  // Animated styles
  const animatedStyle = useAnimatedStyle(() => {
    return {
      transform: [{ scale: focusScale.value }],
      opacity: focusOpacity.value,
    };
  });

  const borderAnimatedStyle = useAnimatedStyle(() => {
    return {
      transform: [{ scale: borderScale.value }],
    };
  });

  // Handle focus gain
  const handleFocus = useCallback(() => {
    if (!focusable || disabled) return;

    setIsFocused(true);

    // Animate focus indicator
    focusScale.value = withSpring(1.05, {
      damping: 15,
      stiffness: 150,
    });
    focusOpacity.value = withTiming(1, { duration: 200 });
    borderScale.value = withSpring(1, {
      damping: 15,
      stiffness: 150,
    });

    // Set accessibility focus
    if (wrapperRef.current && AccessibilityInfo.setAccessibilityFocus) {
      try {
        AccessibilityInfo.setAccessibilityFocus(wrapperRef.current);
      } catch (error) {
        console.warn('Failed to set accessibility focus:', error);
      }
    }

    // Announce focus for screen readers
    if (AccessibilityInfo.announceForAccessibility && accessibilityLabel) {
      try {
        AccessibilityInfo.announceForAccessibility(`Focused on ${accessibilityLabel}`);
      } catch (error) {
        console.warn('Failed to announce focus:', error);
      }
    }

    if (onFocus) {
      onFocus();
    }
  }, [focusable, disabled, accessibilityLabel, onFocus]);

  // Handle focus loss
  const handleBlur = useCallback(() => {
    if (!focusable || disabled) return;

    setIsFocused(true);

    // Animate focus indicator removal
    focusScale.value = withSpring(1, {
      damping: 15,
      stiffness: 150,
    });
    focusOpacity.value = withTiming(0, { duration: 150 });
    borderScale.value = withTiming(0, { duration: 150 });

    if (onBlur) {
      onBlur();
    }
  }, [focusable, disabled, onBlur]);

  // Handle keyboard events
  const handleKeyDown = useCallback(
    (event: KeyboardEvent) => {
      if (!focusable || disabled) return;

      const { key } = event;

      if (onKeyPress) {
        onKeyPress(key);
      }

      // Handle activation keys
      if ((key === 'Enter' || key === ' ') && onPress) {
        if (preventDefault) {
          event.preventDefault();
        }
        onPress();
      }

      // Handle arrow keys
      if (key === 'ArrowDown' || key === 'ArrowUp' || key === 'ArrowLeft' || key === 'ArrowRight') {
        if (preventDefault) {
          event.preventDefault();
        }
      }
    },
    [focusable, disabled, onKeyPress, onPress, preventDefault]
  );

  // Handle press/activation
  const handlePress = useCallback(() => {
    if (!disabled && onPress) {
      setIsPressed(true);
      setTimeout(() => setIsPressed(false), 150);
      onPress();
    }
  }, [disabled, onPress]);

  // Register keyboard event listeners (web only)
  useEffect(() => {
    if (Platform.OS === 'web' && focusable && !disabled) {
      const element = wrapperRef.current as any;

      if (element && typeof element.addEventListener === 'function') {
        element.addEventListener('keydown', handleKeyDown as any);
        element.addEventListener('focus', handleFocus as any);
        element.addEventListener('blur', handleBlur as any);

        return () => {
          element.removeEventListener('keydown', handleKeyDown as any);
          element.removeEventListener('focus', handleFocus as any);
          element.removeEventListener('blur', handleBlur as any);
        };
      }
    }
  }, [focusable, disabled, handleKeyDown, handleFocus, handleBlur]);

  // Cleanup animations on unmount
  useEffect(() => {
    return () => {
      focusScale.value = 1;
      focusOpacity.value = 0;
      borderScale.value = 0;
    };
  }, []);

  // Combined styles
  const containerStyle = [
    styles.container,
    style,
    isFocused && focusedStyle,
    disabled && disabledStyle,
    !focusable && styles.notFocusable,
  ];

  const focusBorderStyle = focusIndicator ? [
    styles.focusBorder,
    {
      borderColor: focusIndicatorColor,
      borderWidth: focusIndicatorWidth,
      borderStyle: focusIndicatorStyle,
    },
  ] : [];

  return (
    <View
      ref={wrapperRef}
      style={containerStyle}
      accessible={true}
      accessibilityRole={accessibilityRole}
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      accessibilityState={{
        disabled,
        selected: isFocused,
      }}
      accessibilityLiveRegion={isFocused ? 'polite' : 'none'}
      focusable={focusable && !disabled}
      testID={testID || `focusable-${id}`}
      onClick={handlePress}
      tabIndex={focusable && !disabled ? 0 : -1}
    >
      {/* Focus indicator */}
      {focusIndicator && (
        <Animated.View
          style={[
            styles.focusIndicatorContainer,
            borderAnimatedStyle,
            focusBorderStyle,
          ]}
          pointerEvents="none"
        >
          <Animated.View
            style={[
              styles.focusIndicator,
              animatedStyle,
              {
                borderColor: focusIndicatorColor,
                borderWidth: focusIndicatorWidth,
                borderStyle: focusIndicatorStyle,
              },
            ]}
          />
        </Animated.View>
      )}

      {/* Content */}
      <View style={styles.content}>{children}</View>

      {/* Press effect */}
      {isPressed && <View style={styles.pressEffect} pointerEvents="none" />}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'relative',
    minWidth: 44,
    minHeight: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
  notFocusable: {
    opacity: 0.6,
  },
  focusIndicatorContainer: {
    position: 'absolute',
    top: -2,
    left: -2,
    right: -2,
    bottom: -2,
    borderRadius: 10,
    pointerEvents: 'none',
    overflow: 'hidden',
  },
  focusIndicator: {
    flex: 1,
    borderRadius: 10,
  },
  focusBorder: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: 8,
  },
  content: {
    zIndex: 1,
  },
  pressEffect: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.1)',
    borderRadius: 8,
  },
});

// ============================================================================
// HOOK FOR AUTOMATIC FOCUSABLE REGISTRATION
// ============================================================================

import { useContext, createContext } from 'react';

interface FocusableRegistryContext {
  registerFocusable: (id: string, element: any) => void;
  unregisterFocusable: (id: string) => void;
  updateFocusable: (id: string, updates: any) => void;
  isFocused: (id: string) => boolean;
  setFocus: (id: string) => void;
  clearFocus: () => void;
}

const FocusableRegistryContext = createContext<FocusableRegistryContext | undefined>(
  undefined
);

export const FocusableRegistryProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const focusableElementsRef = useRef<Map<string, any>>(new Map());
  const [focusedId, setFocusedId] = useState<string | null>(null);

  const registerFocusable = useCallback((id: string, element: any) => {
    focusableElementsRef.current.set(id, element);
  }, []);

  const unregisterFocusable = useCallback((id: string) => {
    focusableElementsRef.current.delete(id);
  }, []);

  const updateFocusable = useCallback((id: string, updates: any) => {
    const existing = focusableElementsRef.current.get(id);
    if (existing) {
      focusableElementsRef.current.set(id, { ...existing, ...updates });
    }
  }, []);

  const isFocused = useCallback((id: string) => {
    return focusedId === id;
  }, [focusedId]);

  const setFocus = useCallback((id: string) => {
    setFocusedId(id);
    const element = focusableElementsRef.current.get(id);
    if (element?.onFocus) {
      element.onFocus();
    }
  }, []);

  const clearFocus = useCallback(() => {
    if (focusedId) {
      const element = focusableElementsRef.current.get(focusedId);
      if (element?.onBlur) {
        element.onBlur();
      }
    }
    setFocusedId(null);
  }, [focusedId]);

  return (
    <FocusableRegistryContext.Provider
      value={{
        registerFocusable,
        unregisterFocusable,
        updateFocusable,
        isFocused,
        setFocus,
        clearFocus,
      }}
    >
      {children}
    </FocusableRegistryContext.Provider>
  );
};

export const useFocusableRegistry = () => {
  const context = useContext(FocusableRegistryContext);
  if (!context) {
    throw new Error('useFocusableRegistry must be used within FocusableRegistryProvider');
  }
  return context;
};