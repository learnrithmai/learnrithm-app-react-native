/** "Show me personalised ads" checkbox (signup Country step). */
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Spacing } from '@/styles/theme';
import { PERSONALISED_ADS_CHECKBOX_OPTIONAL } from '@/config/adsConsent';

export default function PersonalisedAdsCheckbox({
  checked,
  onChange,
  error,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  error?: string | null;
}) {
  return (
    <View style={styles.wrap} testID="personalised-ads-checkbox">
      <Pressable
        style={styles.row}
        onPress={() => onChange(!checked)}
        accessibilityRole="checkbox"
        accessibilityState={{ checked }}
        hitSlop={8}
      >
        <Ionicons name={checked ? 'checkbox' : 'square-outline'} size={22} color={checked ? Colors.primary : Colors.text.secondary} />
        <Text style={styles.label}>
          Show me personalised ads{PERSONALISED_ADS_CHECKBOX_OPTIONAL ? ' (optional)' : ''}. We share a scrambled (hashed)
          version of your email with our ad partners so ads can match your interests. You can change this anytime in
          Settings.
        </Text>
      </Pressable>
      {!!error && <Text style={styles.error}>{error}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginTop: Spacing.lg },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.sm },
  label: { flex: 1, fontSize: 14, lineHeight: 20, color: Colors.text.primary },
  error: { marginTop: Spacing.xs, marginLeft: 30, fontSize: 13, color: '#DC2626' },
});
