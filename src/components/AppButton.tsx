/**
 * AppButton — the app-wide primary action button, styled exactly like the
 * streak celebration popup's CONTINUE button:
 *
 *   - pill shape (radius 999)
 *   - solid brand-blue fill with a 4px darker "3D" bottom edge
 *   - press = sink 3px + edge flattens to 1px (the tactile Duolingo press)
 *   - Urbanist_700Bold uppercase letterspaced label
 *
 * Variants (same shape + press physics, different fills):
 *   - primary   : brand blue #0269E0 / edge #0254B3  (the default — the
 *                 streak popup button)
 *   - secondary : white fill, primary border + dark bottom edge (outline CTAs)
 *   - danger    : error red fill / darker red edge (destructive confirmations)
 *
 * Use this for full-width/prominent ACTION buttons (Sign In, Continue,
 * Generate, Submit, Next…). Not for tab bars, filter chips, icon-only
 * buttons, answer options, or social-auth buttons — those keep their own
 * treatment.
 */
import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  ActivityIndicator,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { Colors } from '@/styles/theme';
import { haptic } from '@/lib/haptics';

export type AppButtonVariant = 'primary' | 'secondary' | 'danger';

export interface AppButtonProps {
  /** Button label (rendered uppercase + letterspaced, streak-popup style). */
  title: string;
  onPress: () => void;
  variant?: AppButtonVariant;
  disabled?: boolean;
  /** Shows a spinner in place of the label and blocks presses. */
  loading?: boolean;
  /** Optional outer style (margins / width overrides). */
  style?: StyleProp<ViewStyle>;
  /** Flex-fill the button's tappable area (side-by-side action rows). */
  fill?: boolean;
  testID?: string;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  /** Light tap on press (default on). Pass false for a silent button. */
  haptics?: boolean;
}

const EDGE_HEIGHT = 4;
const EDGE_HEIGHT_PRESSED = 1;
const PRESS_SINK = 3;

export default function AppButton({
  title,
  onPress,
  variant = 'primary',
  disabled = false,
  loading = false,
  fill = false,
  style,
  testID,
  accessibilityLabel,
  accessibilityHint,
  haptics = true,
}: AppButtonProps) {
  const inert = disabled || loading;

  const handlePress = () => {
    if (inert) return;
    if (haptics) haptic.tap();
    onPress();
  };

  const fills: Record<AppButtonVariant, { fill: ViewStyle; edge: string; label: string }> = {
    primary: {
      fill: { backgroundColor: Colors.primary },
      edge: Colors.primaryDark,
      label: Colors.text.inverse,
    },
    secondary: {
      fill: {
        backgroundColor: Colors.background.secondary,
        borderWidth: 2,
        borderColor: Colors.primary,
      },
      edge: Colors.primaryDark,
      label: Colors.primary,
    },
    danger: {
      fill: { backgroundColor: Colors.error },
      edge: '#A71D2A',
      label: Colors.text.inverse,
    },
  };
  const v = fills[variant];
  const edgeColorStyle = { borderBottomColor: v.edge };

  return (
    <Pressable
      onPress={handlePress}
      disabled={inert}
      style={fill ? styles.fillContainer : undefined}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: inert, busy: loading }}
      testID={testID}
    >
      {({ pressed }) => (
        <View
          style={[
            styles.base,
            v.fill,
            edgeColorStyle,
            pressed && !inert && styles.pressed,
            inert && styles.inert,
            style,
          ]}
        >
          {loading ? (
            <ActivityIndicator color={v.label} />
          ) : (
            <Text style={[styles.label, { color: v.label }]} allowFontScaling={false}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.75}
            >
              {title}
            </Text>
          )}
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // Flexes the TAPPABLE area (the inner View's `flex:1` does nothing when
  // the Pressable itself isn't flexed — buttons rendered text-width only).
  fillContainer: {
    flex: 1,
  },
  base: {
    paddingVertical: 15,
    // Horizontal breathing room — without it the letterspaced uppercase
    // label sat flush against the pill edges ("text falling out").
    paddingHorizontal: 24,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    borderBottomWidth: EDGE_HEIGHT,
    borderBottomColor: Colors.primaryDark, // overridden per-variant below
  },
  // The press physics — sink into the space the bottom edge occupied.
  pressed: {
    transform: [{ translateY: PRESS_SINK }],
    borderBottomWidth: EDGE_HEIGHT_PRESSED,
  },
  inert: {
    opacity: 0.55,
  },
  label: {
    fontFamily: 'Urbanist_700Bold',
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
});
