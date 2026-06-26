/**
 * useKeyboardNavigation Hook
 *
 * Comprehensive keyboard navigation support for React Native apps.
 * Features:
 * - Arrow key navigation between focusable elements
 * - Tab/Shift+Tab for forward/backward navigation
 * - Enter/Space to activate focused elements
 * - Escape to cancel/close modals
 * - Home/End for first/last elements
 * - Focus management and trapping
 * - Focus indicators
 * - Keyboard shortcuts
 * - Platform-specific optimizations (web vs native)
 */

import { useEffect, useCallback, useRef, useState } from 'react';
import { Platform, Keyboard, AccessibilityInfo } from 'react-native';

// ============================================================================
// TYPES
// ============================================================================

export interface KeyboardNavigationConfig {
  enabled?: boolean;
  enableArrowKeys?: boolean;
  enableTabNavigation?: boolean;
  enableHomeEndKeys?: boolean;
  enableEscapeKey?: boolean;
  wrapNavigation?: boolean;
  trapFocus?: boolean;
  focusIndicator?: {
    enabled?: boolean;
    color?: string;
    width?: number;
    style?: 'solid' | 'dashed';
  };
  shortcuts?: KeyboardShortcut[];
}

export interface KeyboardShortcut {
  key: string;
  ctrlKey?: boolean;
  shiftKey?: boolean;
  altKey?: boolean;
  metaKey?: boolean;
  description: string;
  action: () => void;
  scope?: 'global' | 'local';
}

export interface FocusableElement {
  id: string;
  ref?: any;
  focusable?: boolean;
  disabled?: boolean;
  onFocus?: () => void;
  onBlur?: () => void;
  onPress?: () => void;
  index?: number;
}

export interface KeyboardNavigationState {
  currentFocusIndex: number;
  isFocusTrapActive: boolean;
  keyboardVisible: boolean;
}

export type KeyboardEventHandler = (event: KeyboardEvent) => void;

// ============================================================================
// DEFAULT CONFIGURATIONS
// ============================================================================

const DEFAULT_CONFIG: KeyboardNavigationConfig = {
  enabled: true,
  enableArrowKeys: true,
  enableTabNavigation: true,
  enableHomeEndKeys: true,
  enableEscapeKey: true,
  wrapNavigation: true,
  trapFocus: false,
  focusIndicator: {
    enabled: true,
    color: '#2196F3',
    width: 2,
    style: 'solid',
  },
  shortcuts: [
    {
      key: 'Escape',
      description: 'Close modal or cancel',
      action: () => {},
      scope: 'global',
    },
  ],
};

// ============================================================================
// MAIN HOOK
// ============================================================================

export const useKeyboardNavigation = (
  focusableElements: FocusableElement[],
  config: KeyboardNavigationConfig = {}
) => {
  const mergedConfig = { ...DEFAULT_CONFIG, ...config };

  const [state, setState] = useState<KeyboardNavigationState>({
    currentFocusIndex: -1,
    isFocusTrapActive: false,
    keyboardVisible: false,
  });

  const focusableElementsRef = useRef<FocusableElement[]>(focusableElements);
  const shortcutsRef = useRef<KeyboardShortcut[]>(mergedConfig.shortcuts || []);
  const cleanupFunctionsRef = useRef<(() => void)[]>([]);

  // Update refs when dependencies change
  useEffect(() => {
    focusableElementsRef.current = focusableElements;
  }, [focusableElements]);

  useEffect(() => {
    shortcutsRef.current = mergedConfig.shortcuts || [];
  }, [mergedConfig.shortcuts]);

  // ============================================================================
  // FOCUS MANAGEMENT
  // ============================================================================

  const setFocus = useCallback((index: number) => {
    const elements = focusableElementsRef.current;
    const validIndex = Math.max(0, Math.min(index, elements.length - 1));

    if (validIndex >= 0 && validIndex < elements.length) {
      const element = elements[validIndex];

      if (element.focusable && !element.disabled) {
        setState((prev) => ({ ...prev, currentFocusIndex: validIndex }));

        // Try to focus the element using various methods
        if (element.ref?.current) {
          // For React Native components
          if (typeof element.ref.current.focus === 'function') {
            element.ref.current.focus();
          } else if (Platform.OS === 'web' && typeof element.ref.current.setFocus === 'function') {
            // Web-specific focus
            element.ref.current.setFocus();
          }
        }

        // Accessibility focus
        if (AccessibilityInfo.setAccessibilityFocus) {
          try {
            AccessibilityInfo.setAccessibilityFocus(element.ref?.current);
          } catch (error) {
            console.warn('Failed to set accessibility focus:', error);
          }
        }

        // Call onFocus callback
        if (element.onFocus) {
          element.onFocus();
        }

        return true;
      }
    }

    return false;
  }, []);

  const moveFocus = useCallback((direction: 'next' | 'previous' | 'first' | 'last') => {
    const elements = focusableElementsRef.current;
    const currentIndex = state.currentFocusIndex;

    let nextIndex = currentIndex;

    switch (direction) {
      case 'next':
        nextIndex = currentIndex + 1;
        if (mergedConfig.wrapNavigation && nextIndex >= elements.length) {
          nextIndex = 0;
        }
        break;

      case 'previous':
        nextIndex = currentIndex - 1;
        if (mergedConfig.wrapNavigation && nextIndex < 0) {
          nextIndex = elements.length - 1;
        }
        break;

      case 'first':
        nextIndex = 0;
        break;

      case 'last':
        nextIndex = elements.length - 1;
        break;
    }

    // Find next valid focusable element
    let attempts = 0;
    const maxAttempts = elements.length;

    while (attempts < maxAttempts) {
      if (nextIndex >= 0 && nextIndex < elements.length) {
        const element = elements[nextIndex];

        if (element.focusable && !element.disabled) {
          return setFocus(nextIndex);
        }
      }

      // Move to next/previous element
      if (direction === 'next' || direction === 'first') {
        nextIndex++;
        if (mergedConfig.wrapNavigation && nextIndex >= elements.length) {
          nextIndex = 0;
        }
      } else {
        nextIndex--;
        if (mergedConfig.wrapNavigation && nextIndex < 0) {
          nextIndex = elements.length - 1;
        }
      }

      attempts++;
    }

    return false;
  }, [state.currentFocusIndex, mergedConfig.wrapNavigation, setFocus]);

  const activateCurrentFocus = useCallback(() => {
    const elements = focusableElementsRef.current;
    const currentIndex = state.currentFocusIndex;

    if (currentIndex >= 0 && currentIndex < elements.length) {
      const element = elements[currentIndex];

      if (element.onPress && !element.disabled) {
        element.onPress();
        return true;
      }
    }

    return false;
  }, [state.currentFocusIndex]);

  // ============================================================================
  // KEYBOARD EVENT HANDLERS
  // ============================================================================

  const handleKeyDown = useCallback(
    (event: KeyboardEvent) => {
      if (!mergedConfig.enabled) return;

      const { key, ctrlKey, shiftKey, altKey, metaKey } = event;

      // Check for keyboard shortcuts first
      const matchingShortcut = shortcutsRef.current.find(
        (shortcut) =>
          shortcut.key.toLowerCase() === key.toLowerCase() &&
          (shortcut.ctrlKey || false) === ctrlKey &&
          (shortcut.shiftKey || false) === shiftKey &&
          (shortcut.altKey || false) === altKey &&
          (shortcut.metaKey || false) === metaKey
      );

      if (matchingShortcut) {
        event.preventDefault();
        matchingShortcut.action();
        return;
      }

      // Navigation keys
      if (mergedConfig.enableArrowKeys) {
        switch (key) {
          case 'ArrowDown':
            event.preventDefault();
            moveFocus('next');
            return;

          case 'ArrowUp':
            event.preventDefault();
            moveFocus('previous');
            return;

          case 'ArrowRight':
            event.preventDefault();
            moveFocus('next');
            return;

          case 'ArrowLeft':
            event.preventDefault();
            moveFocus('previous');
            return;
        }
      }

      if (mergedConfig.enableTabNavigation) {
        if (key === 'Tab') {
          event.preventDefault();
          if (shiftKey) {
            moveFocus('previous');
          } else {
            moveFocus('next');
          }
          return;
        }
      }

      if (mergedConfig.enableHomeEndKeys) {
        if (key === 'Home') {
          event.preventDefault();
          moveFocus('first');
          return;
        }

        if (key === 'End') {
          event.preventDefault();
          moveFocus('last');
          return;
        }
      }

      if (mergedConfig.enableEscapeKey && key === 'Escape') {
        event.preventDefault();
        // Find and execute escape shortcut
        const escapeShortcut = shortcutsRef.current.find(
          (s) => s.key.toLowerCase() === 'escape'
        );
        if (escapeShortcut) {
          escapeShortcut.action();
        }
        return;
      }

      // Activation keys
      if (key === 'Enter' || key === ' ') {
        event.preventDefault();
        activateCurrentFocus();
        return;
      }
    },
    [
      mergedConfig.enabled,
      mergedConfig.enableArrowKeys,
      mergedConfig.enableTabNavigation,
      mergedConfig.enableHomeEndKeys,
      mergedConfig.enableEscapeKey,
      moveFocus,
      activateCurrentFocus,
    ]
  );

  // ============================================================================
  // KEYBOARD VISIBILITY TRACKING
  // ============================================================================

  useEffect(() => {
    if (Platform.OS === 'web') {
      // Web platform keyboard tracking
      const handleKeyboardShow = () => {
        setState((prev) => ({ ...prev, keyboardVisible: true }));
      };

      const handleKeyboardHide = () => {
        setState((prev) => ({ ...prev, keyboardVisible: false }));
      };

      window.addEventListener('keydown', handleKeyboardShow);
      window.addEventListener('keyup', handleKeyboardHide);

      return () => {
        window.removeEventListener('keydown', handleKeyboardShow);
        window.removeEventListener('keyup', handleKeyboardHide);
      };
    } else {
      // Native platform keyboard tracking
      const keyboardDidShowListener = Keyboard.addListener('keyboardDidShow', () => {
        setState((prev) => ({ ...prev, keyboardVisible: true }));
      });

      const keyboardDidHideListener = Keyboard.addListener('keyboardDidHide', () => {
        setState((prev) => ({ ...prev, keyboardVisible: false }));
      });

      return () => {
        keyboardDidShowListener.remove();
        keyboardDidHideListener.remove();
      };
    }
  }, []);

  // ============================================================================
  // FOCUS TRAP MANAGEMENT
  // ============================================================================

  const activateFocusTrap = useCallback(() => {
    setState((prev) => ({ ...prev, isFocusTrapActive: true }));
    // Focus first element when trap is activated
    setFocus(0);
  }, [setFocus]);

  const deactivateFocusTrap = useCallback(() => {
    setState((prev) => ({ ...prev, isFocusTrapActive: false }));
  }, []);

  // ============================================================================
  // KEYBOARD EVENT LISTENERS
  // ============================================================================

  useEffect(() => {
    if (Platform.OS === 'web' && mergedConfig.enabled) {
      // Add keyboard event listener for web
      window.addEventListener('keydown', handleKeyDown);

      const cleanup = () => {
        window.removeEventListener('keydown', handleKeyDown);
      };

      cleanupFunctionsRef.current.push(cleanup);
    }

    return () => {
      // Cleanup all event listeners
      cleanupFunctionsRef.current.forEach((cleanup) => cleanup());
      cleanupFunctionsRef.current = [];
    };
  }, [mergedConfig.enabled, handleKeyDown]);

  // ============================================================================
  // UTILITY METHODS
  // ============================================================================

  const registerShortcut = useCallback((shortcut: KeyboardShortcut) => {
    shortcutsRef.current = [...shortcutsRef.current, shortcut];
  }, []);

  const unregisterShortcut = useCallback((key: string) => {
    shortcutsRef.current = shortcutsRef.current.filter(
      (s) => s.key.toLowerCase() !== key.toLowerCase()
    );
  }, []);

  const focusFirst = useCallback(() => {
    setFocus(0);
  }, [setFocus]);

  const focusLast = useCallback(() => {
    setFocus(focusableElementsRef.current.length - 1);
  }, [setFocus]);

  const clearFocus = useCallback(() => {
    setState((prev) => ({ ...prev, currentFocusIndex: -1 }));
  }, []);

  // ============================================================================
  // EXPORTED API
  // ============================================================================

  return {
    // State
    currentFocusIndex: state.currentFocusIndex,
    isFocusTrapActive: state.isFocusTrapActive,
    keyboardVisible: state.keyboardVisible,
    focusableElements: focusableElementsRef.current,

    // Focus management
    setFocus,
    moveFocus,
    activateCurrentFocus,
    clearFocus,
    focusFirst,
    focusLast,

    // Focus trap
    activateFocusTrap,
    deactivateFocusTrap,

    // Shortcuts
    registerShortcut,
    unregisterShortcut,

    // Configuration
    config: mergedConfig,

    // Utilities
    isElementFocused: (id: string) => {
      const element = focusableElementsRef.current[state.currentFocusIndex];
      return element?.id === id;
    },
  };
};

// ============================================================================
// HELPER HOOKS
// ============================================================================

/**
 * Hook for managing keyboard shortcuts
 */
export const useKeyboardShortcuts = (shortcuts: KeyboardShortcut[]) => {
  const [localShortcuts, setLocalShortcuts] = useState<KeyboardShortcut[]>(shortcuts);

  useEffect(() => {
    setLocalShortcuts(shortcuts);
  }, [shortcuts]);

  const handleKeyDown = useCallback(
    (event: KeyboardEvent) => {
      const { key, ctrlKey, shiftKey, altKey, metaKey } = event;

      const matchingShortcut = localShortcuts.find(
        (shortcut) =>
          shortcut.key.toLowerCase() === key.toLowerCase() &&
          (shortcut.ctrlKey || false) === ctrlKey &&
          (shortcut.shiftKey || false) === shiftKey &&
          (shortcut.altKey || false) === altKey &&
          (shortcut.metaKey || false) === metaKey
      );

      if (matchingShortcut) {
        event.preventDefault();
        matchingShortcut.action();
      }
    },
    [localShortcuts]
  );

  useEffect(() => {
    if (Platform.OS === 'web') {
      window.addEventListener('keydown', handleKeyDown);
      return () => window.removeEventListener('keydown', handleKeyDown);
    }
  }, [handleKeyDown]);

  return {
    shortcuts: localShortcuts,
    addShortcut: (shortcut: KeyboardShortcut) => {
      setLocalShortcuts((prev) => [...prev, shortcut]);
    },
    removeShortcut: (key: string) => {
      setLocalShortcuts((prev) =>
        prev.filter((s) => s.key.toLowerCase() !== key.toLowerCase())
      );
    },
  };
};

/**
 * Hook for focus management in containers
 */
export const useFocusManager = (elementCount: number) => {
  const [focusedIndex, setFocusedIndex] = useState(0);

  const focusNext = useCallback(() => {
    setFocusedIndex((prev) => (prev + 1) % elementCount);
  }, [elementCount]);

  const focusPrevious = useCallback(() => {
    setFocusedIndex((prev) => (prev - 1 + elementCount) % elementCount);
  }, [elementCount]);

  const focusFirst = useCallback(() => {
    setFocusedIndex(0);
  }, []);

  const focusLast = useCallback(() => {
    setFocusedIndex(elementCount - 1);
  }, [elementCount]);

  const focusIndex = useCallback((index: number) => {
    setFocusedIndex(Math.max(0, Math.min(index, elementCount - 1)));
  }, [elementCount]);

  return {
    focusedIndex,
    focusNext,
    focusPrevious,
    focusFirst,
    focusLast,
    focusIndex,
    setFocusedIndex,
  };
};

// ============================================================================
// UTILITY FUNCTIONS
// ============================================================================

/**
 * Check if keyboard navigation is supported on current platform
 */
export function isKeyboardNavigationSupported(): boolean {
  return Platform.OS === 'web' || Platform.OS === 'macos' || Platform.OS === 'windows';
}

/**
 * Get platform-specific keyboard hints
 */
export function getKeyboardHints(): string[] {
  if (Platform.OS === 'web') {
    return [
      'Use Tab to navigate between elements',
      'Use Shift+Tab to navigate backwards',
      'Press Enter or Space to activate buttons',
      'Press Escape to cancel or close modals',
      'Use arrow keys for directional navigation',
    ];
  }

  return [
    'Use Tab to navigate between elements',
    'Press Enter to activate buttons',
  ];
}

/**
 * Create a focusable element reference
 */
export function createFocusableElement(
  id: string,
  onFocus?: () => void,
  onBlur?: () => void,
  onPress?: () => void
): FocusableElement {
  return {
    id,
    focusable: true,
    disabled: false,
    onFocus,
    onBlur,
    onPress,
  };
}