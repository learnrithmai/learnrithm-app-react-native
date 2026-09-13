/**
 * FlameMark — the hero flame of the streak system, drawn as SVG (gold
 * outline + fox-orange→cardinal gradient fill + white teardrop core + soft
 * ground shadow) so it reads as a chunky cartoon flame instead of an emoji
 * glyph. Flickers organically via Reanimated (~2s loop, UI thread) and
 * respects Reduce Motion.
 *
 * Shared by the streak detail page (/streak) and the StreakCompletionAnimation
 * celebration overlay so both surfaces show the exact same animated fire.
 */
import { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import Svg, {
  Defs,
  LinearGradient as SvgGradient,
  Stop,
  Path,
  Ellipse,
} from 'react-native-svg';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  useReducedMotion,
  withRepeat,
  withSequence,
  withTiming,
  Easing,
} from 'react-native-reanimated';
import { Colors } from '@/styles/theme';
import { StreakColors } from '@/design/streakTokens';

const FLAME_PATH =
  'M60 6 C63 20 74 28 82 40 C90 52 94 62 94 76 C94 98 79 112 60 112 ' +
  'C41 112 26 98 26 76 C26 60 34 50 40 38 C43 46 47 50 50 44 ' +
  'C53 39 50 28 52 18 C55 12 58 10 60 6 Z';
const FLAME_CORE_PATH =
  'M60 60 C67 69 74 76 74 86 C74 96 68 102 60 102 C52 102 46 96 46 86 ' +
  'C46 76 53 69 60 60 Z';

export default function FlameMark({ size = 148 }: { size?: number }) {
  const reduceMotion = useReducedMotion();

  // Organic flicker (~2s loop) — a single 0..1 shared value walks an uneven
  // withSequence and is mapped to scale + opacity (GPU-friendly).
  const flicker = useSharedValue(0);
  useEffect(() => {
    if (reduceMotion) {
      flicker.value = 0.5;
      return;
    }
    const loopMs = 2000;
    flicker.value = withRepeat(
      withSequence(
        withTiming(0.35, { duration: loopMs * 0.2, easing: Easing.out(Easing.quad) }),
        withTiming(0.1, { duration: loopMs * 0.1 }),
        withTiming(0.85, { duration: loopMs * 0.22, easing: Easing.inOut(Easing.sin) }),
        withTiming(0.3, { duration: loopMs * 0.14 }),
        withTiming(1.0, { duration: loopMs * 0.2, easing: Easing.out(Easing.cubic) }),
        withTiming(0.2, { duration: loopMs * 0.14 })
      ),
      -1,
      false
    );
    return () => {
      flicker.value = 0.5;
    };
  }, [flicker, reduceMotion]);

  const flameAnimatedStyle = useAnimatedStyle(() => {
    const scale = 0.97 + flicker.value * 0.07;
    const opacity = 0.92 + flicker.value * 0.08;
    return { transform: [{ scale }], opacity };
  });

  return (
    <Animated.View style={[styles.wrap, flameAnimatedStyle]}>
      <Svg width={size} height={size * 1.08} viewBox="0 0 120 130">
        <Defs>
          <SvgGradient id="flameGrad" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={StreakColors.foxOrange} />
            <Stop offset="1" stopColor={StreakColors.cardinalRed} />
          </SvgGradient>
        </Defs>
        {/* Ground shadow — soft ellipse anchoring the flame. */}
        <Ellipse cx="60" cy="122" rx="32" ry="5" fill={Colors.black} opacity="0.08" />
        {/* Flame body — gold outline + vertical fox-orange → cardinal fill. */}
        <Path
          d={FLAME_PATH}
          fill="url(#flameGrad)"
          stroke={StreakColors.beeYellow}
          strokeWidth={5}
          strokeLinejoin="round"
        />
        {/* White teardrop core. */}
        <Path d={FLAME_CORE_PATH} fill="#FFFFFF" opacity="0.95" />
      </Svg>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
