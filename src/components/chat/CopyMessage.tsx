/**
 * Copy for chat messages: a "Copy" button under Kito's replies, and
 * long-press on any message (yours or Kito's) to copy it — the text is
 * rendered with markdown/math so native text selection isn't available.
 */
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/styles/theme';
import { showInAppNotice } from '@/services/inAppNotice';

export async function copyMessage(text: string): Promise<void> {
  try {
    await Clipboard.setStringAsync(text);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    showInAppNotice({ title: 'Copied', body: 'Message copied to clipboard', kind: 'chat_copy' });
  } catch {
    /* clipboard unavailable */
  }
}

export function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <Pressable
      testID="chat-copy-button"
      accessibilityRole="button"
      accessibilityLabel="Copy message"
      hitSlop={8}
      onPress={async () => {
        await copyMessage(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      }}
      style={styles.button}
    >
      <Ionicons name={copied ? 'checkmark' : 'copy-outline'} size={14} color={Colors.text.tertiary} />
      <Text style={styles.label}>{copied ? 'Copied' : 'Copy'}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 4, alignSelf: 'flex-start' },
  label: { fontSize: 12, color: Colors.text.tertiary, fontWeight: '500' },
});
