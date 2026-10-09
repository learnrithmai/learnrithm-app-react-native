/**
 * HolaAdSlot — shared, non-intrusive ad slot (Hola/TPC banner via ChatAdBanner).
 *
 * One stable module-level messages ref (ChatAdBanner memoizes its WebView on
 * the array identity — a fresh array per render would remount it constantly).
 * Content is irrelevant while FORCE_FILL_ADS is on; it exists for the day that
 * flag flips back to conversation-aware fills.
 *
 * Renders nothing when the Remote Config switches are off (`feature_ads`
 * master, `feature_ads_android` on Android — ChatAdBanner returns null), so
 * callers never need to gate it themselves.
 * Place at the BOTTOM of a screen / scroll content, never mid-content.
 */
import { View, StyleSheet } from 'react-native';
import ChatAdBanner, { type TpcMessage } from '@/components/ChatAdBanner';
import { Spacing } from '@/styles/theme';

const AD_MESSAGES: TpcMessage[] = [{ role: 'user', content: 'Learnrithm study app' }];

export default function HolaAdSlot() {
  return (
    <View style={styles.slot}>
      <ChatAdBanner messages={AD_MESSAGES} />
    </View>
  );
}

const styles = StyleSheet.create({
  slot: {
    paddingHorizontal: Spacing.lg,
    marginTop: Spacing.md,
    marginBottom: Spacing.sm,
  },
});
