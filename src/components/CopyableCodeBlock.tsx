import React, { useState, useRef } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Alert } from 'react-native';
import { Colors, Spacing, BorderRadius } from '@/styles/theme';

const COPY_FEEDBACK_DURATION = 2000;

interface CopyableCodeBlockProps {
  content: string;
  language: string;
}

export const CopyableCodeBlock: React.FC<CopyableCodeBlockProps> = ({
  content,
  language
}) => {
  const [copied, setCopied] = useState(false);
  const isMounted = useRef(true);
  const timeoutRef = useRef<NodeJS.Timeout>();

  const handleCopy = async () => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      // Try to use clipboard if available
      let Clipboard;
      try {
        Clipboard = require('@react-native-clipboard/clipboard').default;
      } catch {
        try {
          Clipboard = require('expo-clipboard').default;
        } catch {
          Clipboard = null;
        }
      }

      if (Clipboard) {
        await Clipboard.setString(content);
      }

      if (!isMounted.current) return;

      setCopied(true);

      timeoutRef.current = setTimeout(() => {
        if (isMounted.current) {
          setCopied(false);
        }
      }, COPY_FEEDBACK_DURATION);
    } catch (error) {
      console.error('Failed to copy code:', error);
      Alert.alert('Copy Failed', 'Could not copy code to clipboard. Please try again.');
    }
  };

  React.useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, []);

  return (
    <TouchableOpacity
      style={styles.codeContainer}
      onPress={handleCopy}
      activeOpacity={0.8}
      accessibilityLabel={`Code block in ${language}. Tap to copy.`}
    >
      <View style={styles.codeHeader}>
        <Text style={styles.codeLanguage}>{language}</Text>
        <View style={styles.copyButton}>
          <Ionicons
            name={copied ? 'checkmark' : 'copy-outline'}
            size={16}
            color={Colors.text.secondary}
          />
          <Text style={styles.copyText}>
            {copied ? 'Copied!' : 'Copy'}
          </Text>
        </View>
      </View>
      <Text style={styles.codeContent}>{content}</Text>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  codeContainer: {
    backgroundColor: Colors.background.dark,
    borderRadius: BorderRadius.md,
    marginVertical: Spacing.md,
    overflow: 'hidden',
  },
  codeHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: Spacing.sm,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
  },
  codeLanguage: {
    color: Colors.text.secondary,
    fontSize: 12,
    fontFamily: 'monospace',
  },
  copyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  copyText: {
    color: Colors.text.secondary,
    fontSize: 12,
  },
  codeContent: {
    color: Colors.text.inverse,
    fontFamily: 'monospace',
    fontSize: 14,
    padding: Spacing.md,
    lineHeight: 20,
  },
});