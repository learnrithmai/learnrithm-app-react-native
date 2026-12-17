/** Settings row: personalised ads on/off (stored on this device). */
import React from 'react';
import { StyleSheet, Switch, Text, View } from 'react-native';
import { Colors, Spacing } from '@/styles/theme';
import { setAdsConsent, useAdsConsent } from '@/lib/ads/adsConsent';

export default function PersonalisedAdsSetting() {
  const consent = useAdsConsent();
  return (
    <View style={styles.row} testID="personalised-ads-setting">
      <View style={styles.text}>
        <Text style={styles.title}>Personalised ads</Text>
        <Text style={styles.subtitle}>Share a scrambled (hashed) version of your email with our ad partners so ads can match your interests</Text>
      </View>
      <Switch value={consent === true} onValueChange={setAdsConsent} accessibilityLabel="Personalised ads" />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: Spacing.md, gap: Spacing.md },
  text: { flex: 1 },
  title: { fontSize: 16, color: Colors.text.primary },
  subtitle: { marginTop: 2, fontSize: 13, color: Colors.text.secondary },
});
