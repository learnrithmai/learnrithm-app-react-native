/**
 * KeyboardNavigationContext
 *
 * Global keyboard navigation context for the entire app.
 * Provides centralized keyboard navigation management across all screens.
 *
 * Features:
 * - Global keyboard shortcuts
 * - Focus management across screens
 * - Navigation history
 * - Keyboard shortcuts registration
 * - Focus trap management for modals
 * - Platform-specific optimizations
 */

import React, { createContext, useContext, useState, useCallback, useRef, useEffect } from 'react';
import { Platform } from 'react-native';
import {
  useKeyboardNavigation,
  useKeyboardShortcuts,
  type KeyboardNavigationConfig,
  type KeyboardShortcut,
  type FocusableElement,
} from '@/hooks/useKeyboardNavigation';

// ============================================================================
// TYPES
// ============================================================================

interface KeyboardNavigationState {
  isEnabled: boolean;
  isFocusTrapActive: boolean;
  currentScreen: string;
  focusHistory: string[];
  globalShortcuts: KeyboardShortcut[];
  screenShortcuts: Map<string, KeyboardShortcut[]>;
}

interface KeyboardNavigationContextValue {
  // State
  state: KeyboardNavigationState;

  // Navigation control
  enableKeyboardNavigation: () => void;
  disableKeyboardNavigation: () => void;
  toggleKeyboardNavigation: () => void;

  // Focus management
  setFocus: (elementId: string) => void;
  clearFocus: () => void;
  getCurrentFocus: () => string | null;

  // Shortcuts management
  registerGlobalShortcut: (shortcut: KeyboardShortcut) => void;
  unregisterGlobalShortcut: (key: string) => void;
  registerScreenShortcut: (screen: string, shortcut: KeyboardShortcut) => void;
  unregisterScreenShortcut: (screen: string, key: string) => void;
  getShortcutsForScreen: (screen: string) => KeyboardShortcut[];

  // Screen management
  setCurrentScreen: (screen: string) => void;
  pushToHistory: (screen: string) => void;
  popFromHistory: () => string | undefined;

  // Focus trap for modals
  activateFocusTrap: (elements: FocusableElement[]) => void;
  deactivateFocusTrap: () => void;

  // Configuration
  updateConfig: (config: Partial<KeyboardNavigationConfig>) => void;
}

const KeyboardNavigationContext = createContext<KeyboardNavigationContextValue | undefined>(
  undefined
);

// ============================================================================
// PROVIDER COMPONENT
// ============================================================================

interface KeyboardNavigationProviderProps {
  children: React.ReactNode;
  initialConfig?: KeyboardNavigationConfig;
  enabled?: boolean;
}

export const KeyboardNavigationProvider: React.FC<KeyboardNavigationProviderProps> = ({
  children,
  initialConfig = {},
  enabled = true,
}) => {
  const [state, setState] = useState<KeyboardNavigationState>({
    isEnabled: enabled,
    isFocusTrapActive: false,
    currentScreen: '',
    focusHistory: [],
    globalShortcuts: getDefaultGlobalShortcuts(),
    screenShortcuts: new Map(),
  });

  const configRef = useRef<KeyboardNavigationConfig>(initialConfig);
  const focusableElementsRef = useRef<FocusableElement[]>([]);
  const keyboardNavHook = useKeyboardNavigation(focusableElementsRef.current, configRef.current);

  // Update config
  const updateConfig = useCallback((config: Partial<KeyboardNavigationConfig>) => {
    configRef.current = { ...configRef.current, ...config };
  }, []);

  // ============================================================================
  // NAVIGATION CONTROL
  // ============================================================================

  const enableKeyboardNavigation = useCallback(() => {
    setState((prev) => ({ ...prev, isEnabled: true }));
  }, []);

  const disableKeyboardNavigation = useCallback(() => {
    setState((prev) => ({ ...prev, isEnabled: false }));
  }, []);

  const toggleKeyboardNavigation = useCallback(() => {
    setState((prev) => ({ ...prev, isEnabled: !prev.isEnabled }));
  }, []);

  // ============================================================================
  // FOCUS MANAGEMENT
  // ============================================================================

  const setFocus = useCallback((elementId: string) => {
    const element = focusableElementsRef.current.find((el) => el.id === elementId);
    if (element) {
      const index = focusableElementsRef.current.indexOf(element);
      keyboardNavHook.setFocus(index);
    }
  }, [keyboardNavHook]);

  const clearFocus = useCallback(() => {
    keyboardNavHook.clearFocus();
  }, [keyboardNavHook]);

  const getCurrentFocus = useCallback(() => {
    const currentIndex = keyboardNavHook.currentFocusIndex;
    if (currentIndex >= 0 && currentIndex < focusableElementsRef.current.length) {
      return focusableElementsRef.current[currentIndex]?.id || null;
    }
    return null;
  }, [keyboardNavHook]);

  // ============================================================================
  // SHORTCUTS MANAGEMENT
  // ============================================================================

  const registerGlobalShortcut = useCallback((shortcut: KeyboardShortcut) => {
    setState((prev) => ({
      ...prev,
      globalShortcuts: [...prev.globalShortcuts, shortcut],
    }));
  }, []);

  const unregisterGlobalShortcut = useCallback((key: string) => {
    setState((prev) => ({
      ...prev,
      globalShortcuts: prev.globalShortcuts.filter(
        (s) => s.key.toLowerCase() !== key.toLowerCase()
      ),
    }));
  }, []);

  const registerScreenShortcut = useCallback((screen: string, shortcut: KeyboardShortcut) => {
    setState((prev) => {
      const screenShortcuts = new Map(prev.screenShortcuts);
      const existing = screenShortcuts.get(screen) || [];
      screenShortcuts.set(screen, [...existing, shortcut]);
      return { ...prev, screenShortcuts };
    });
  }, []);

  const unregisterScreenShortcut = useCallback((screen: string, key: string) => {
    setState((prev) => {
      const screenShortcuts = new Map(prev.screenShortcuts);
      const existing = screenShortcuts.get(screen) || [];
      screenShortcuts.set(
        screen,
        existing.filter((s) => s.key.toLowerCase() !== key.toLowerCase())
      );
      return { ...prev, screenShortcuts };
    });
  }, []);

  const getShortcutsForScreen = useCallback((screen: string): KeyboardShortcut[] => {
    return [
      ...state.globalShortcuts,
      ...(state.screenShortcuts.get(screen) || []),
    ];
  }, [state.globalShortcuts, state.screenShortcuts]);

  // ============================================================================
  // SCREEN MANAGEMENT
  // ============================================================================

  const setCurrentScreen = useCallback((screen: string) => {
    setState((prev) => ({ ...prev, currentScreen: screen }));
  }, []);

  const pushToHistory = useCallback((screen: string) => {
    setState((prev) => ({
      ...prev,
      focusHistory: [...prev.focusHistory, screen],
    }));
  }, []);

  const popFromHistory = useCallback((): string | undefined => {
    setState((prev) => {
      const history = [...prev.focusHistory];
      const popped = history.pop();
      return { ...prev, focusHistory: history };
    });
    return state.focusHistory[state.focusHistory.length - 1];
  }, [state.focusHistory]);

  // ============================================================================
  // FOCUS TRAP FOR MODALS
  // ============================================================================

  const activateFocusTrap = useCallback((elements: FocusableElement[]) => {
    focusableElementsRef.current = elements;
    keyboardNavHook.activateFocusTrap();
    setState((prev) => ({ ...prev, isFocusTrapActive: true }));
  }, [keyboardNavHook]);

  const deactivateFocusTrap = useCallback(() => {
    keyboardNavHook.deactivateFocusTrap();
    focusableElementsRef.current = [];
    setState((prev) => ({ ...prev, isFocusTrapActive: false }));
  }, [keyboardNavHook]);

  // ============================================================================
  // CONTEXT VALUE
  // ============================================================================

  const contextValue: KeyboardNavigationContextValue = {
    state,
    enableKeyboardNavigation,
    disableKeyboardNavigation,
    toggleKeyboardNavigation,
    setFocus,
    clearFocus,
    getCurrentFocus,
    registerGlobalShortcut,
    unregisterGlobalShortcut,
    registerScreenShortcut,
    unregisterScreenShortcut,
    getShortcutsForScreen,
    setCurrentScreen,
    pushToHistory,
    popFromHistory,
    activateFocusTrap,
    deactivateFocusTrap,
    updateConfig,
  };

  return (
    <KeyboardNavigationContext.Provider value={contextValue}>
      {children}
    </KeyboardNavigationContext.Provider>
  );
};

// ============================================================================
// CUSTOM HOOK
// ============================================================================

export const useKeyboardNavigationContext = () => {
  const context = useContext(KeyboardNavigationContext);

  if (!context) {
    throw new Error(
      'useKeyboardNavigationContext must be used within a KeyboardNavigationProvider'
    );
  }

  return context;
};

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

/**
 * Get default global keyboard shortcuts
 */
function getDefaultGlobalShortcuts(): KeyboardShortcut[] {
  const shortcuts: KeyboardShortcut[] = [
    {
      key: 'h',
      ctrlKey: false,
      shiftKey: false,
      altKey: false,
      metaKey: false,
      description: 'Go to home screen',
      action: () => {
        // Navigate to home - would be implemented by router
        console.log('Navigate to home');
      },
      scope: 'global',
    },
  ];

  // Add platform-specific shortcuts
  if (Platform.OS === 'web') {
    shortcuts.push({
      key: '?',
      ctrlKey: false,
      shiftKey: false,
      altKey: false,
      metaKey: false,
      description: 'Show keyboard shortcuts help',
      action: () => {
        console.log('Show keyboard shortcuts');
      },
      scope: 'global',
    });
  }

  return shortcuts;
}

/**
 * Common screen-specific shortcuts
 */
export function getQuizShortcuts(): KeyboardShortcut[] {
  return [
    {
      key: '1',
      description: 'Select option 1',
      action: () => console.log('Select option 1'),
      scope: 'local',
    },
    {
      key: '2',
      description: 'Select option 2',
      action: () => console.log('Select option 2'),
      scope: 'local',
    },
    {
      key: '3',
      description: 'Select option 3',
      action: () => console.log('Select option 3'),
      scope: 'local',
    },
    {
      key: '4',
      description: 'Select option 4',
      action: () => console.log('Select option 4'),
      scope: 'local',
    },
    {
      key: 'n',
      ctrlKey: false,
      shiftKey: false,
      description: 'Next question',
      action: () => console.log('Next question'),
      scope: 'local',
    },
    {
      key: 'p',
      ctrlKey: false,
      shiftKey: false,
      description: 'Previous question',
      action: () => console.log('Previous question'),
      scope: 'local',
    },
    {
      key: 's',
      ctrlKey: false,
      shiftKey: false,
      description: 'Skip question',
      action: () => console.log('Skip question'),
      scope: 'local',
    },
    {
      key: 'Enter',
      ctrlKey: false,
      shiftKey: false,
      description: 'Submit answer',
      action: () => console.log('Submit answer'),
      scope: 'local',
    },
  ];
}

export function getDashboardShortcuts(): KeyboardShortcut[] {
  return [
    {
      key: 'c',
      ctrlKey: false,
      shiftKey: false,
      description: 'Create course',
      action: () => console.log('Create course'),
      scope: 'local',
    },
    {
      key: 'q',
      ctrlKey: false,
      shiftKey: false,
      description: 'Create quiz',
      action: () => console.log('Create quiz'),
      scope: 'local',
    },
    {
      key: 'a',
      ctrlKey: false,
      shiftKey: false,
      description: 'View assignments',
      action: () => console.log('View assignments'),
      scope: 'local',
    },
    {
      key: 's',
      ctrlKey: false,
      shiftKey: false,
      description: 'Open settings',
      action: () => console.log('Open settings'),
      scope: 'local',
    },
  ];
}

export function getSettingsShortcuts(): KeyboardShortcut[] {
  return [
    {
      key: 'p',
      ctrlKey: false,
      shiftKey: false,
      description: 'Profile settings',
      action: () => console.log('Profile settings'),
      scope: 'local',
    },
    {
      key: 'n',
      ctrlKey: false,
      shiftKey: false,
      description: 'Notification settings',
      action: () => console.log('Notification settings'),
      scope: 'local',
    },
    {
      key: 'l',
      ctrlKey: false,
      shiftKey: false,
      description: 'Language settings',
      action: () => console.log('Language settings'),
      scope: 'local',
    },
    {
      key: 't',
      ctrlKey: false,
      shiftKey: false,
      description: 'Theme settings',
      action: () => console.log('Theme settings'),
      scope: 'local',
    },
  ];
}