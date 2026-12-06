/**
 * Mascot — Learnrithm's fox guide.
 *
 * Drawn as a stack of vector layers (tail, body, arms, head, ears) that each
 * move on their own, so one drawing covers every pose: no sprite sheets and
 * no animation files. Every layer shares the same 300x300 drawing space and
 * is scaled to `size`; a layer rotates around a joint given in that space
 * (shoulder, elbow, neck, tail root).
 *
 * `mood` picks the pose and its motion. Moods are meant to follow what the
 * learner just did (picked an answer, got one wrong, finished a step) —
 * the mascot reacts, it does not decorate.
 */
import React, { useEffect, useState } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Circle, Ellipse, Path } from 'react-native-svg';

export type MascotMood =
  | 'idle'
  | 'talk'
  | 'wave'
  | 'cheer'
  | 'think'
  | 'sad'
  | 'sleep'
  | 'dance';

const INK = '#0A0910';
const BLUE = '#0269E0';
const BLUE_DARK = '#0254B3';
const CREAM = '#FFF6E5';
const SCARF = '#198754';
const BLUSH = '#FF9BB0';
const GOLD = '#FFC107';

const VIEW = 300;
const SHOULDER_Y = 218;
const UPPER_ARM = 32;
const FOREARM = 28;

const SPRING = { damping: 14, stiffness: 170, mass: 0.9 };
const SOFT = { duration: 320, easing: Easing.out(Easing.cubic) };

type Face = 'open' | 'happy' | 'sad' | 'sleepy';

const FACE_FOR_MOOD: Record<MascotMood, Face> = {
  idle: 'open',
  talk: 'open',
  think: 'open',
  wave: 'happy',
  cheer: 'happy',
  dance: 'happy',
  sad: 'sad',
  sleep: 'sleepy',
};

/**
 * A rotation pivot in whole pixels. Sizes that do not divide evenly gave
 * long fractions ("98.45333333333333px") and on Android those layers did
 * not draw at all, so the fox lost its head at some sizes.
 */
function pivot(x: number, y: number): { transformOrigin: [number, number, number] } {
  return { transformOrigin: [Math.round(x), Math.round(y), 0] };
}

/** One full-size drawing layer. */
function Layer({ size, children }: { size: number; children: React.ReactNode }) {
  return (
    <Svg width={size} height={size} viewBox={`0 0 ${VIEW} ${VIEW}`}>
      {children}
    </Svg>
  );
}

function Eye({ x, face, blink }: { x: number; face: Face; blink: boolean }) {
  const y = 118;
  if (face === 'happy') {
    return (
      <Path
        d={`M${x - 14} ${y + 4} Q${x} ${y - 15} ${x + 14} ${y + 4}`}
        fill="none"
        stroke={INK}
        strokeWidth={6.5}
        strokeLinecap="round"
      />
    );
  }
  if (face === 'sleepy' || blink) {
    return (
      <Path
        d={`M${x - 14} ${y} Q${x} ${y + 12} ${x + 14} ${y}`}
        fill="none"
        stroke={INK}
        strokeWidth={6.5}
        strokeLinecap="round"
      />
    );
  }
  const drop = face === 'sad' ? 4 : 0;
  return (
    <>
      <Ellipse cx={x} cy={y} rx={16.5} ry={20} fill="#fff" />
      <Ellipse cx={x + 2} cy={y + 2 + drop} rx={10} ry={12} fill={INK} />
      <Circle cx={x + 5.5} cy={y - 3 + drop} r={3.8} fill="#fff" />
      {face === 'sad' && (
        <Path
          d={x < 150 ? `M${x - 17} ${y - 22} L${x + 13} ${y - 32}` : `M${x - 13} ${y - 32} L${x + 17} ${y - 22}`}
          stroke={INK}
          strokeWidth={5.5}
          strokeLinecap="round"
        />
      )}
    </>
  );
}

function Mouth({ face, open }: { face: Face; open: boolean }) {
  const x = 150;
  const y = 176;
  if (face === 'happy') {
    return (
      <>
        <Path d={`M${x - 14} ${y - 4} Q${x} ${y + 19} ${x + 14} ${y - 4} Z`} fill={INK} />
        <Path
          d={`M${x - 7} ${y + 6} Q${x} ${y + 2} ${x + 7} ${y + 6} Q${x} ${y + 13} ${x - 7} ${y + 6}Z`}
          fill="#FF7A8A"
        />
      </>
    );
  }
  if (face === 'sad') {
    return (
      <Path
        d={`M${x - 10} ${y + 5} Q${x} ${y - 6} ${x + 10} ${y + 5}`}
        fill="none"
        stroke={INK}
        strokeWidth={4.5}
        strokeLinecap="round"
      />
    );
  }
  if (face === 'sleepy' || open) {
    return <Ellipse cx={x} cy={y + 2} rx={5.5} ry={open ? 5 : 6.5} fill={INK} />;
  }
  return (
    <Path
      d={`M${x - 10} ${y} Q${x} ${y + 10} ${x + 10} ${y}`}
      fill="none"
      stroke={INK}
      strokeWidth={4.5}
      strokeLinecap="round"
    />
  );
}

/** A two-part arm: the whole arm turns at the shoulder, the forearm at the elbow. */
function Arm({
  size,
  side,
  shoulder,
  elbow,
}: {
  size: number;
  side: -1 | 1;
  shoulder: SharedValue<number>;
  elbow: SharedValue<number>;
}) {
  const k = size / VIEW;
  const sx = side === -1 ? 114 : 186;
  const ey = SHOULDER_Y + UPPER_ARM;
  // Positive angles lift the arm away from the body on either side.
  const upperStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${-side * shoulder.value}deg` }],
  }));
  const foreStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${-side * elbow.value}deg` }],
  }));
  const upper = `M${sx} ${SHOULDER_Y} L${sx} ${ey}`;
  const fore = `M${sx} ${ey} L${sx} ${ey + FOREARM}`;
  return (
    <Animated.View
      style={[styles.layer, pivot(sx * k, SHOULDER_Y * k), upperStyle]}
    >
      <Layer size={size}>
        <Path d={upper} stroke={BLUE_DARK} strokeWidth={23} strokeLinecap="round" />
        <Path d={upper} stroke={BLUE} strokeWidth={17} strokeLinecap="round" />
      </Layer>
      <Animated.View
        style={[styles.layer, pivot(sx * k, ey * k), foreStyle]}
      >
        <Layer size={size}>
          <Path d={fore} stroke={BLUE_DARK} strokeWidth={23} strokeLinecap="round" />
          <Path d={fore} stroke={BLUE} strokeWidth={17} strokeLinecap="round" />
          <Circle cx={sx} cy={ey + FOREARM + 2} r={13.5} fill={CREAM} />
        </Layer>
      </Animated.View>
    </Animated.View>
  );
}

function Sparkle({ x, y, r, color }: { x: number; y: number; r: number; color: string }) {
  const q = r * 0.2;
  return (
    <Path
      d={`M${x} ${y - r} Q${x + q} ${y - q} ${x + r} ${y} Q${x + q} ${y + q} ${x} ${y + r} Q${x - q} ${y + q} ${x - r} ${y} Q${x - q} ${y - q} ${x} ${y - r}Z`}
      fill={color}
    />
  );
}

export default function Mascot({
  mood = 'idle',
  size = 120,
  style,
}: {
  mood?: MascotMood;
  size?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const k = size / VIEW;
  const face = FACE_FOR_MOOD[mood];

  // Whole body
  const jump = useSharedValue(0);
  const shiftX = useSharedValue(0);
  const lean = useSharedValue(0);
  const squashX = useSharedValue(1);
  const squashY = useSharedValue(1);
  // Parts
  const tail = useSharedValue(0);
  const head = useSharedValue(0);
  const headY = useSharedValue(0);
  const ear = useSharedValue(0);
  const shoulderL = useSharedValue(16);
  const elbowL = useSharedValue(-22);
  const shoulderR = useSharedValue(16);
  const elbowR = useSharedValue(-22);
  const sparkle = useSharedValue(0);
  const zzz = useSharedValue(0);

  // Blinking and talking swap a drawing rather than tween one, so they are
  // plain state on a timer.
  const [blink, setBlink] = useState(false);
  const [mouthOpen, setMouthOpen] = useState(false);

  useEffect(() => {
    if (face !== 'open' && face !== 'sad') return;
    let closeTimer: ReturnType<typeof setTimeout>;
    const timer = setInterval(() => {
      setBlink(true);
      closeTimer = setTimeout(() => setBlink(false), 130);
    }, 2900);
    return () => {
      clearInterval(timer);
      clearTimeout(closeTimer);
      setBlink(false);
    };
  }, [face]);

  useEffect(() => {
    if (mood !== 'talk') return;
    const timer = setInterval(() => setMouthOpen((v) => !v), 170);
    const stop = setTimeout(() => {
      clearInterval(timer);
      setMouthOpen(false);
    }, 1600);
    return () => {
      clearInterval(timer);
      clearTimeout(stop);
      setMouthOpen(false);
    };
  }, [mood]);

  useEffect(() => {
    const all = [
      jump, shiftX, lean, squashX, squashY, tail, head, headY, ear,
      shoulderL, elbowL, shoulderR, elbowR, sparkle, zzz,
    ];
    all.forEach((v) => cancelAnimation(v));

    const loop = (v: SharedValue<number>, a: number, b: number, ms: number) => {
      v.value = withRepeat(
        withSequence(
          withTiming(a, { duration: ms, easing: Easing.inOut(Easing.sin) }),
          withTiming(b, { duration: ms, easing: Easing.inOut(Easing.sin) }),
        ),
        -1,
        false,
      );
    };
    const rest = (v: SharedValue<number>, to: number) => {
      v.value = withSpring(to, SPRING);
    };
    const armsDown = () => {
      rest(shoulderL, 16);
      rest(elbowL, -22);
      rest(shoulderR, 16);
      rest(elbowR, -22);
    };

    // Shared resets; each mood overrides what it needs.
    rest(jump, 0);
    rest(shiftX, 0);
    rest(lean, 0);
    rest(squashX, 1);
    rest(head, 0);
    rest(headY, 0);
    rest(ear, 0);
    sparkle.value = withTiming(0, { duration: 150 });
    zzz.value = 0;
    loop(squashY, 1.014, 1, 1100);
    loop(tail, 5, -5, 1200);

    switch (mood) {
      case 'idle':
      case 'talk':
        armsDown();
        if (mood === 'talk') loop(headY, -2, 1, 260);
        break;
      case 'wave':
        rest(shoulderL, 16);
        rest(elbowL, -22);
        rest(shoulderR, 118);
        loop(elbowR, 62, 20, 210);
        rest(head, -5);
        loop(tail, 10, -10, 320);
        break;
      case 'think':
        rest(shoulderL, 16);
        rest(elbowL, -22);
        rest(shoulderR, 42);
        rest(elbowR, 118);
        rest(head, 5);
        loop(tail, 3, -3, 1700);
        break;
      case 'cheer': {
        rest(shoulderL, 132);
        rest(elbowL, 30);
        rest(shoulderR, 132);
        rest(elbowR, 30);
        loop(tail, 14, -6, 240);
        cancelAnimation(squashY);
        const up = { duration: 260, easing: Easing.out(Easing.quad) };
        const down = { duration: 240, easing: Easing.in(Easing.quad) };
        // Crouch, jump, land, settle — twice, then stay happy.
        squashY.value = withRepeat(
          withSequence(
            withTiming(0.9, { duration: 130 }),
            withTiming(1.06, up),
            withTiming(1.02, down),
            withTiming(0.93, { duration: 90 }),
            withSpring(1, SPRING),
          ),
          2,
          false,
        );
        squashX.value = withRepeat(
          withSequence(
            withTiming(1.07, { duration: 130 }),
            withTiming(0.96, up),
            withTiming(0.99, down),
            withTiming(1.05, { duration: 90 }),
            withSpring(1, SPRING),
          ),
          2,
          false,
        );
        jump.value = withRepeat(
          withSequence(
            withTiming(0, { duration: 130 }),
            withTiming(-46, up),
            withTiming(0, down),
            withTiming(0, { duration: 420 }),
          ),
          2,
          false,
        );
        sparkle.value = withSequence(
          withDelay(130, withTiming(1, { duration: 220 })),
          withDelay(900, withTiming(0, { duration: 400 })),
        );
        break;
      }
      case 'dance':
        loop(lean, 5, -5, 400);
        loop(shiftX, 9, -9, 400);
        loop(head, -4, 4, 400);
        loop(shoulderL, 125, 45, 400);
        loop(elbowL, 45, 20, 400);
        loop(shoulderR, 45, 125, 400);
        loop(elbowR, 20, 45, 400);
        loop(tail, 16, -16, 200);
        loop(squashY, 0.965, 1.02, 200);
        break;
      case 'sad':
        armsDown();
        head.value = withTiming(6, SOFT);
        headY.value = withTiming(5, SOFT);
        ear.value = withTiming(20, SOFT);
        cancelAnimation(tail);
        tail.value = withTiming(-12, SOFT);
        shiftX.value = withSequence(
          withTiming(3, { duration: 60 }),
          withTiming(-3, { duration: 80 }),
          withTiming(2, { duration: 80 }),
          withTiming(0, { duration: 80 }),
        );
        break;
      case 'sleep':
        armsDown();
        loop(head, 11, 8, 1400);
        headY.value = withTiming(4, SOFT);
        ear.value = withTiming(10, SOFT);
        loop(squashY, 1.022, 1, 1400);
        cancelAnimation(tail);
        tail.value = withTiming(-6, SOFT);
        zzz.value = withRepeat(withTiming(1, { duration: 1900, easing: Easing.linear }), -1, false);
        break;
    }
    return () => all.forEach((v) => cancelAnimation(v));
    // Shared values are stable; the pose depends on mood alone.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mood]);

  const rootStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: shiftX.value * k },
      { translateY: jump.value * k },
      { rotate: `${lean.value}deg` },
      { scaleX: squashX.value },
      { scaleY: squashY.value },
    ] as const,
  }));
  const shadowStyle = useAnimatedStyle(() => ({
    opacity: 1 + jump.value / 90,
    transform: [{ scaleX: 1 + jump.value / 140 }],
  }));
  const tailStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${tail.value}deg` }] }));
  const headStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: headY.value * k }, { rotate: `${head.value}deg` }] as const,
  }));
  const earLStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${-ear.value}deg` }] }));
  const earRStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${ear.value}deg` }] }));
  const sparkleStyle = useAnimatedStyle(() => ({
    opacity: sparkle.value,
    transform: [{ scale: 0.6 + 0.4 * sparkle.value }],
  }));
  const zzzStyle = useAnimatedStyle(() => ({
    opacity: Math.sin(zzz.value * Math.PI),
    transform: [{ translateX: zzz.value * 26 * k }, { translateY: -zzz.value * 44 * k }] as const,
  }));

  const origin = (x: number, y: number) => pivot(x * k, y * k);

  return (
    <View
      style={[{ width: size, height: size }, style]}
      accessible
      accessibilityRole="image"
      accessibilityLabel="Learnrithm fox mascot"
    >
      <Animated.View style={[styles.layer, origin(150, 286), shadowStyle]}>
        <Layer size={size}>
          <Ellipse cx={150} cy={286} rx={82} ry={9} fill={INK} opacity={0.09} />
        </Layer>
      </Animated.View>

      <Animated.View style={[styles.layer, origin(150, 284), rootStyle]}>
        <Animated.View style={[styles.layer, origin(198, 236), tailStyle]}>
          <Layer size={size}>
            <Path
              d="M196 236 Q268 244 262 180 Q258 150 232 158 Q250 190 196 206 Z"
              fill={BLUE}
              stroke={BLUE}
              strokeWidth={10}
              strokeLinejoin="round"
            />
            <Path
              d="M262 182 Q260 152 234 158 Q246 170 244 186 Z"
              fill={CREAM}
              stroke={CREAM}
              strokeWidth={8}
              strokeLinejoin="round"
            />
          </Layer>
        </Animated.View>

        <View style={styles.layer}>
          <Layer size={size}>
            <Path
              d="M104 272 Q92 196 150 192 Q208 196 196 272 Z"
              fill={BLUE}
              stroke={BLUE}
              strokeWidth={10}
              strokeLinejoin="round"
            />
            <Ellipse cx={150} cy={246} rx={30} ry={32} fill={CREAM} />
            <Ellipse cx={120} cy={272} rx={24} ry={12} fill={BLUE_DARK} />
            <Ellipse cx={180} cy={272} rx={24} ry={12} fill={BLUE_DARK} />
            <Ellipse cx={120} cy={275} rx={12} ry={5} fill={CREAM} />
            <Ellipse cx={180} cy={275} rx={12} ry={5} fill={CREAM} />
            <Path
              d="M102 198 Q150 222 198 198 L200 214 Q150 240 100 214 Z"
              fill={SCARF}
              stroke={SCARF}
              strokeWidth={6}
              strokeLinejoin="round"
            />
            <Path
              d="M180 214 L192 250 L170 244 Z"
              fill={SCARF}
              stroke={SCARF}
              strokeWidth={6}
              strokeLinejoin="round"
            />
          </Layer>
        </View>

        <Animated.View style={[styles.layer, origin(150, 200), headStyle]}>
          <Animated.View style={[styles.layer, origin(104, 84), earLStyle]}>
            <Layer size={size}>
              <Path d="M70 96 L78 22 L138 64 Z" fill={BLUE} stroke={BLUE} strokeWidth={16} strokeLinejoin="round" />
              <Path d="M86 78 L88 44 L116 64 Z" fill={CREAM} stroke={CREAM} strokeWidth={6} strokeLinejoin="round" />
            </Layer>
          </Animated.View>
          <Animated.View style={[styles.layer, origin(196, 84), earRStyle]}>
            <Layer size={size}>
              <Path d="M230 96 L222 22 L162 64 Z" fill={BLUE} stroke={BLUE} strokeWidth={16} strokeLinejoin="round" />
              <Path d="M214 78 L212 44 L184 64 Z" fill={CREAM} stroke={CREAM} strokeWidth={6} strokeLinejoin="round" />
            </Layer>
          </Animated.View>
          <View style={styles.layer}>
            <Layer size={size}>
              <Path d="M150 52 Q250 52 252 128 Q250 196 150 204 Q50 196 48 128 Q50 52 150 52 Z" fill={BLUE} />
              <Path
                d="M48 132 Q70 150 104 140 Q128 132 150 150 Q172 132 196 140 Q230 150 252 132 Q248 196 150 204 Q52 196 48 132 Z"
                fill={CREAM}
              />
              <Eye x={112} face={face} blink={blink} />
              <Eye x={188} face={face} blink={blink} />
              <Path d="M138 150 Q150 144 162 150 Q158 162 150 164 Q142 162 138 150Z" fill={INK} />
              <Mouth face={face} open={mouthOpen} />
              <Ellipse cx={84} cy={156} rx={11} ry={7} fill={BLUSH} opacity={0.75} />
              <Ellipse cx={216} cy={156} rx={11} ry={7} fill={BLUSH} opacity={0.75} />
            </Layer>
          </View>
        </Animated.View>

        <Arm size={size} side={-1} shoulder={shoulderL} elbow={elbowL} />
        <Arm size={size} side={1} shoulder={shoulderR} elbow={elbowR} />
      </Animated.View>

      <Animated.View style={[styles.layer, origin(150, 110), sparkleStyle]} pointerEvents="none">
        <Layer size={size}>
          <Sparkle x={34} y={64} r={15} color={GOLD} />
          <Sparkle x={268} y={52} r={10} color={GOLD} />
          <Sparkle x={24} y={168} r={8} color={BLUE} />
          <Sparkle x={278} y={150} r={9} color={SCARF} />
        </Layer>
      </Animated.View>

      {mood === 'sleep' && (
        <Animated.View style={[styles.layer, zzzStyle]} pointerEvents="none">
          <Layer size={size}>
            <Path
              d="M236 62 L254 62 L236 84 L254 84"
              fill="none"
              stroke="#98979D"
              strokeWidth={5}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </Layer>
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  layer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
});
