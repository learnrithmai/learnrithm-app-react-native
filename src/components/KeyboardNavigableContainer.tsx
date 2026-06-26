/**
 * KeyboardNavigableContainer Component
 *
 * A container component that provides keyboard navigation support for its children.
 * Features:
 * - Automatic focus management
 * - Keyboard event handling
 * - Focus indicators
 * - Arrow key navigation
 * - Tab navigation support
 * - Focus trapping for modals
 * - Keyboard shortcuts
 */

import React, { useRef, useEffect, useCallback, useState } from 'react';
import {
  View,
  StyleSheet,
  Platform,
  AccessibilityInfo,
} from 'react-native';
import {
  useKeyboardNavigation,
  useFocusManager,
  type FocusableElement,
  type KeyboardNavigationConfig,
} from '@/hooks/useKeyboardNavigation';

interface KeyboardNavigableContainerProps {
  children: React.ReactNode;
  config?: KeyboardNavigationConfig;
  onEscape?: () => void;
  onFocusChange?: (focusedIndex: number) => void;
  trapFocus?: boolean;
  focusOnMount?: boolean;
  style?: any;
  testID?: string;
}

export const KeyboardNavigableContainer: React.FC<KeyboardNavigableContainerProps> = ({
  children,
  config = {},
  onEscape,
  onFocusChange,
  trapFocus = false,
  focusOnMount = false,
  style,
  testID = 'keyboard-navigable-container',
}) => {
  const containerRef = useRef<View>(null);
  const [focusableElements, setFocusableElements] = useState<FocusableElement[]>([]);
  const [childCount, setChildCount] = useState(0);

  // Focus manager for child elements
  const focusManager = useFocusManager(childCount);

  // Keyboard navigation hook
  const keyboardNav = useKeyboardNavigation(focusableElements, {
    ...config,
    trapFocus,
    shortcuts: [
      ...(config.shortcuts || []),
      {
        key: 'Escape',
        description: 'Close or cancel',
        action: () => {
          if (onEscape) {
            onEscape();
          }
        },
        scope: 'local',
      },
    ],
  });

  // Register escape key handler
  useEffect(() => {
    if (onEscape && config.enableEscapeKey !== false) {
      const handleEscape = (event: KeyboardEvent) => {
        if (event.key === 'Escape') {
          onEscape();
        }
      };

      if (Platform.OS === 'web') {
        window.addEventListener('keydown', handleEscape);
        return () => window.removeEventListener('keydown', handleEscape);
      }
    }
  }, [onEscape, config.enableEscapeKey]);

  // Focus on mount
  useEffect(() => {
    if (focusOnMount && focusableElements.length > 0) {
      keyboardNav.focusFirst();
    }
  }, [focusOnMount, focusableElements.length]);

  // Notify focus changes
  useEffect(() => {
    if (onFocusChange) {
      onFocusChange(keyboardNav.currentFocusIndex);
    }
  }, [keyboardNav.currentFocusIndex, onFocusChange]);

  // Activate focus trap if enabled
  useEffect(() => {
    if (trapFocus && focusableElements.length > 0) {
      keyboardNav.activateFocusTrap();
    }

    return () => {
      if (trapFocus) {
        keyboardNav.deactivateFocusTrap();
      }
    };
  }, [trapFocus, focusableElements.length]);

  // Register child as focusable
  const registerFocusableChild = useCallback((id: string, props: Partial<FocusableElement> = {}) => {
    const newElement: FocusableElement = {
      id,
      focusable: true,
      disabled: false,
      ...props,
    };

    setFocusableElements((prev) => {
      const exists = prev.some((el) => el.id === id);
      if (exists) {
        return prev.map((el) => (el.id === id ? newElement : el));
      }
      return [...prev, newElement];
    });
  }, []);

  // Unregister child
  const unregisterFocusableChild = useCallback((id: string) => {
    setFocusableElements((prev) => prev.filter((el) => el.id !== id));
  }, []);

  // Update child element
  const updateFocusableChild = useCallback((id: string, updates: Partial<FocusableElement>) => {
    setFocusableElements((prev) =>
      prev.map((el) => (el.id === id ? { ...el, ...updates } : el))
    );
  }, []);

  // Count children for focus manager
  useEffect(() => {
    // This would be updated based on actual children count
    // For now, we'll use the focusable elements count
    setChildCount(Math.max(focusableElements.length, 1));
  }, [focusableElements.length]);

  // Provide keyboard navigation context to children
  const navigationContext = {
    ...keyboardNav,
    registerChild: registerFocusableChild,
    unregisterChild: unregisterFocusableChild,
    updateChild: updateFocusableChild,
    isContainerFocused: keyboardNav.currentFocusIndex >= 0,
  };

  return (
    <View
      ref={containerRef}
      style={[styles.container, style]}
      accessible={true}
      accessibilityRole="region"
      accessibilityLabel="Keyboard navigable container"
      accessibilityHint="Use arrow keys or tab to navigate between elements"
      focusable={true}
      testID={testID}
      // Pass navigation context to children via custom prop or context
      keyboardNavigationContext={navigationContext}
    >
      {children}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    // Default container styles
  },
});

// ============================================================================
// FOCUSABLE BUTTON COMPONENT
// ============================================================================

interface FocusableButtonProps {
  children: React.ReactNode;
  onPress: () => void;
  onFocus?: () => void;
  onBlur?: () => void;
  disabled?: boolean;
  style?: any;
  focusedStyle?: any;
  testID?: string;
  accessibilityLabel?: string;
  accessibilityHint?: string;
}

export const FocusableButton: React.FC<FocusableButtonProps> = ({
  children,
  onPress,
  onFocus,
  onBlur,
  disabled = false,
  style,
  focusedStyle,
  testID,
  accessibilityLabel,
  accessibilityHint,
}) => {
  const [isFocused, setIsFocused] = useState(false);
  const buttonRef = useRef<View>(null);

  const handleFocus = useCallback(() => {
    if (!disabled) {
      setIsFocused(true);
      if (onFocus) onFocus();

      // Set accessibility focus
      if (AccessibilityInfo.setAccessibilityFocus && buttonRef.current) {
        try {
          AccessibilityInfo.setAccessibilityFocus(buttonRef.current);
        } catch (error) {
          console.warn('Failed to set accessibility focus:', error);
        }
      }
    }
  }, [disabled, onFocus]);

  const handleBlur = useCallback(() => {
    setIsFocused(false);
    if (onBlur) onBlur();
  }, [onBlur]);

  const handlePress = useCallback(() => {
    if (!disabled) {
      onPress();
    }
  }, [disabled, onPress]);

  return (
    <View
      ref={buttonRef}
      style={[styles.button, style, isFocused && focusedStyle]}
      accessible={true}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel || 'Button'}
      accessibilityHint={accessibilityHint || 'Double tap to activate'}
      accessibilityState={{ disabled }}
      focusable={!disabled}
      onFocus={handleFocus}
      onBlur={handleBlur}
      testID={testID}
    >
      {children}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    // Container styles
  },
  button: {
    // Base button styles
    padding: 12,
    borderRadius: 8,
    minWidth: 44,
    minHeight: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
});