/**
 * KeyboardShortcutsModal Component
 *
 * A modal that displays all available keyboard shortcuts.
 * Features:
 * - Searchable shortcuts list
 * - Category grouping
 * - Platform-specific key displays
 * - Visual key indicators
 * - Customizable styling
 * - Accessibility support
 */

import React, { useState, useCallback, useMemo } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  TextInput,
  Platform,
} from 'react-native';
import { useKeyboardNavigationContext, getQuizShortcuts, getDashboardShortcuts, getSettingsShortcuts } from '@/context/KeyboardNavigationContext';

interface KeyboardShortcutsModalProps {
  visible: boolean;
  onClose: () => void;
  screen?: string;
  customShortcuts?: Array<{
    key: string;
    description: string;
    category?: string;
  }>;
  style?: any;
}

interface ShortcutCategory {
  title: string;
  shortcuts: Array<{
    key: string;
    description: string;
  }>;
}

export const KeyboardShortcutsModal: React.FC<KeyboardShortcutsModalProps> = ({
  visible,
  onClose,
  screen = '',
  customShortcuts = [],
  style,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const { state } = useKeyboardNavigationContext();

  // Get screen-specific shortcuts
  const screenShortcuts = useMemo(() => {
    switch (screen.toLowerCase()) {
      case 'quiz':
        return getQuizShortcuts();
      case 'dashboard':
        return getDashboardShortcuts();
      case 'settings':
        return getSettingsShortcuts();
      default:
        return [];
    }
  }, [screen]);

  // Combine all shortcuts
  const allShortcuts = useMemo(() => {
    const shortcuts: ShortcutCategory[] = [
      {
        title: 'Global Shortcuts',
        shortcuts: state.globalShortcuts.map((s) => ({
          key: formatKeyDisplay(s.key, s.ctrlKey, s.shiftKey, s.altKey, s.metaKey),
          description: s.description,
        })),
      },
    ];

    if (screen && screenShortcuts.length > 0) {
      shortcuts.push({
        title: `${screen} Shortcuts`,
        shortcuts: screenShortcuts.map((s) => ({
          key: formatKeyDisplay(s.key, s.ctrlKey, s.shiftKey, s.altKey, s.metaKey),
          description: s.description,
        })),
      });
    }

    if (customShortcuts.length > 0) {
      shortcuts.push({
        title: 'Custom Shortcuts',
        shortcuts: customShortcuts.map((s) => ({
          key: formatKeyDisplay(s.key),
          description: s.description,
        })),
      });
    }

    return shortcuts;
  }, [state.globalShortcuts, screenShortcuts, customShortcuts, screen]);

  // Filter shortcuts based on search query
  const filteredShortcuts = useMemo(() => {
    if (!searchQuery.trim()) {
      return allShortcuts;
    }

    return allShortcuts
      .map((category) => ({
        ...category,
        shortcuts: category.shortcuts.filter(
          (shortcut) =>
            shortcut.key.toLowerCase().includes(searchQuery.toLowerCase()) ||
            shortcut.description.toLowerCase().includes(searchQuery.toLowerCase())
        ),
      }))
      .filter((category) => category.shortcuts.length > 0);
  }, [allShortcuts, searchQuery]);

  const handleClose = useCallback(() => {
    onClose();
    setSearchQuery('');
  }, [onClose]);

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true}
      onRequestClose={handleClose}
    >
      <View style={styles.modalOverlay}>
        <View style={[styles.modalContent, style]}>
          {/* Header */}
          <View style={styles.header}>
            <Text style={styles.title}>Keyboard Shortcuts</Text>
            <TouchableOpacity
              onPress={handleClose}
              style={styles.closeButton}
              accessible={true}
              accessibilityRole="button"
              accessibilityLabel="Close keyboard shortcuts"
              accessibilityHint="Press Escape or Enter to close"
            >
              <Text style={styles.closeButtonText}>✕</Text>
            </TouchableOpacity>
          </View>

          {/* Search bar */}
          <View style={styles.searchContainer}>
            <TextInput
              style={styles.searchInput}
              placeholder="Search shortcuts..."
              value={searchQuery}
              onChangeText={setSearchQuery}
              accessible={true}
              accessibilityLabel="Search keyboard shortcuts"
              accessibilityHint="Type to filter shortcuts"
            />
          </View>

          {/* Shortcuts list */}
          <ScrollView style={styles.shortcutsList} persistentScrollbar={true}>
            {filteredShortcuts.map((category, categoryIndex) => (
              <View key={categoryIndex} style={styles.category}>
                <Text style={styles.categoryTitle}>{category.title}</Text>
                {category.shortcuts.map((shortcut, shortcutIndex) => (
                  <View key={shortcutIndex} style={styles.shortcutItem}>
                    <View style={styles.keyContainer}>
                      <KeyDisplay keys={parseKeyString(shortcut.key)} />
                    </View>
                    <Text style={styles.shortcutDescription}>{shortcut.description}</Text>
                  </View>
                ))}
              </View>
            ))}

            {filteredShortcuts.length === 0 && (
              <View style={styles.noResults}>
                <Text style={styles.noResultsText}>No shortcuts found</Text>
              </View>
            )}
          </ScrollView>

          {/* Footer */}
          <View style={styles.footer}>
            <Text style={styles.footerText}>
              Press Escape or click outside to close
            </Text>
          </View>
        </View>
      </View>
    </Modal>
  );
};

// ============================================================================
// KEY DISPLAY COMPONENT
// ============================================================================

interface KeyDisplayProps {
  keys: string[];
  color?: string;
  backgroundColor?: string;
}

const KeyDisplay: React.FC<KeyDisplayProps> = ({
  keys,
  color = '#212121',
  backgroundColor = '#F5F5F5',
}) => {
  return (
    <View style={styles.keyDisplayContainer}>
      {keys.map((key, index) => (
        <View key={index} style={styles.keyWrapper}>
          <View
            style={[
              styles.key,
              {
                borderColor: color,
                backgroundColor,
              },
            ]}
          >
            <Text style={[styles.keyText, { color }]}>{key}</Text>
          </View>
          {index < keys.length - 1 && (
            <Text style={[styles.keySeparator, { color }]}>+</Text>
          )}
        </View>
      ))}
    </View>
  );
};

// ============================================================================
// UTILITY FUNCTIONS
// ============================================================================

function formatKeyDisplay(
  key: string,
  ctrlKey?: boolean,
  shiftKey?: boolean,
  altKey?: boolean,
  metaKey?: boolean
): string {
  const modifiers: string[] = [];

  if (Platform.OS === 'web') {
    if (metaKey) modifiers.push('Cmd');
    if (ctrlKey) modifiers.push('Ctrl');
    if (altKey) modifiers.push('Alt');
    if (shiftKey) modifiers.push('Shift');
  } else {
    // Mobile platforms
    if (ctrlKey) modifiers.push('Ctrl');
    if (shiftKey) modifiers.push('Shift');
    if (altKey) modifiers.push('Alt');
  }

  // Format key for display
  const displayKey = formatKeyName(key);
  modifiers.push(displayKey);

  return modifiers.join(' + ');
}

function formatKeyName(key: string): string {
  // Special key mappings
  const specialKeys: Record<string, string> = {
    ' ': 'Space',
    'arrowup': '↑',
    'arrowdown': '↓',
    'arrowleft': '←',
    'arrowright': '→',
    'escape': 'Esc',
    'enter': 'Enter',
    'tab': 'Tab',
    'backspace': 'Backspace',
    'delete': 'Delete',
    'home': 'Home',
    'end': 'End',
    'pageup': 'Page Up',
    'pagedown': 'Page Down',
  };

  const lowerKey = key.toLowerCase();
  return specialKeys[lowerKey] || key.toUpperCase();
}

function parseKeyString(keyString: string): string[] {
  return keyString.split(' + ').map((key) => key.trim());
}

// ============================================================================
// STYLES
// ============================================================================

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContent: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    width: '100%',
    maxWidth: 600,
    maxHeight: '80%',
    elevation: 5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#E0E0E0',
  },
  title: {
    fontSize: 20,
    fontWeight: '600',
    color: '#212121',
  },
  closeButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F5F5F5',
    justifyContent: 'center',
    alignItems: 'center',
  },
  closeButtonText: {
    fontSize: 18,
    color: '#757575',
  },
  searchContainer: {
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E0E0E0',
  },
  searchInput: {
    backgroundColor: '#F5F5F5',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    color: '#212121',
  },
  shortcutsList: {
    flex: 1,
    padding: 16,
  },
  category: {
    marginBottom: 24,
  },
  categoryTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#757575',
    marginBottom: 12,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  shortcutItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  keyContainer: {
    marginRight: 16,
  },
  keyDisplayContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  keyWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  key: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
    borderWidth: 1,
    minWidth: 32,
    justifyContent: 'center',
    alignItems: 'center',
  },
  keyText: {
    fontSize: 12,
    fontWeight: '600',
  },
  keySeparator: {
    marginHorizontal: 4,
    fontSize: 14,
  },
  shortcutDescription: {
    flex: 1,
    fontSize: 14,
    color: '#212121',
    lineHeight: 20,
  },
  noResults: {
    paddingVertical: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  noResultsText: {
    fontSize: 16,
    color: '#757575',
  },
  footer: {
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: '#E0E0E0',
    backgroundColor: '#F5F5F5',
    borderBottomLeftRadius: 12,
    borderBottomRightRadius: 12,
  },
  footerText: {
    fontSize: 12,
    color: '#757575',
    textAlign: 'center',
  },
});