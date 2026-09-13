/**
 * ZohoChatBubble — the draggable replacement for Mobilisten's native chat
 * launcher.
 *
 * The native floating bubble's position is fixed (bottom-right) and was
 * blocking UI, so the SDK runs in "custom launcher" mode
 * (Launcher.setVisibilityModeToCustomLauncher — see zohoSalesIQ service) and
 * this component is the launcher instead:
 *
 *   - DRAG anywhere on screen; snaps to the nearest left/right edge on
 *     release and remembers the spot across launches (AsyncStorage, stored
 *     as side + vertical ratio so it survives rotation/resizes).
 *   - TAP (release without meaningful movement) opens the Mobilisten chat
 *     window (the native overlay renders above all RN views).
 *   - Renders nothing on web or when the native SDK is unavailable.
 *
 * Why plain View responder props + React state (not Reanimated shared values
 * or PanResponder.create): the repo's lint (react-hooks/refs + purity, see
 * the usePressableScale note in streak.tsx) only permits animated-value
 * mutation inside useEffect and treats `.current` reads/impure calls in
 * render-created objects as errors. Event-handler props driving setState is
 * the one blessed path, and dragging a single small leaf view through state
 * is cheap.
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { initZohoSalesIQ, openZohoSalesIQChat } from '@/services/zohoSalesIQ';
import { Colors, Shadows } from '@/styles/theme';

// The launcher pill: blue icon disc + straight text label, side by side.
const BUBBLE = 44;
// Fallback width until onLayout measures the real pill (used for clamping).
const PILL_W_FALLBACK = 216;
const EDGE = 12;
const POS_KEY = 'zoho_chat_bubble_pos';
// Whether the user collapsed the label to icon-only ("✕") — persisted so
// the choice survives restarts. Tapping the icon still opens the chat in
// either state.
const COLLAPSED_KEY = 'zoho_chat_bubble_collapsed';
const TAP_MAX_DIST = 10;
const TAP_MAX_MS = 350;
const LABEL = 'Chat with customer support';

interface StoredPos {
  left: boolean;
  yRatio: number; // 0..1 within the draggable band
}

export default function ZohoChatBubble() {
  const insets = useSafeAreaInsets();
  const { width: winW, height: winH } = useWindowDimensions();

  const [ready, setReady] = useState(false);

  // Measured pill width (fallback until onLayout fires) — bounds clamp
  // against the real width so the label never clips off-screen.
  const [pillW, setPillW] = useState(PILL_W_FALLBACK);

  // Draggable band: below any top chrome, above the home indicator.
  const bounds = {
    minX: EDGE,
    maxX: winW - pillW - EDGE,
    minY: insets.top + 56,
    maxY: winH - BUBBLE - insets.bottom - EDGE,
    winW,
  };

  const [spot, setSpot] = useState(() => ({
    x: bounds.maxX,
    y: bounds.minY + (bounds.maxY - bounds.minY) * 0.55,
  }));

  // Drag-start snapshot: the bubble's spot + the touch's page coordinates at
  // grant (raw responder events carry only the event — no gestureState — so
  // deltas are computed from pageX/pageY). Refs are only touched inside
  // event handlers (the lint forbids render-scope access).
  const origin = useRef({ bx: 0, by: 0, px: 0, py: 0, t: 0 });

  // If the window shrinks (rotation, split-screen), stale spots are clamped
  // at render time below — no effect needed (lint: no setState in effects).
  const displaySpot = {
    x: Math.min(Math.max(spot.x, bounds.minX), bounds.maxX),
    y: Math.min(Math.max(spot.y, bounds.minY), bounds.maxY),
  };

  // Label collapsed (icon-only)? Defaults to expanded; restored alongside
  // the position below.
  const [expanded, setExpanded] = useState(true);

  // Gate on SDK availability + restore the saved spot.
  useEffect(() => {
    let cancelled = false;
    initZohoSalesIQ().then((mod) => {
      if (cancelled || !mod) return; // web / old dev build → stay hidden
      setReady(true);
      AsyncStorage.getItem(COLLAPSED_KEY)
        .then((v) => {
          if (!cancelled) setExpanded(v !== '1');
        })
        .catch(() => undefined);
      AsyncStorage.getItem(POS_KEY)
        .then((raw) => {
          if (!raw || cancelled) return;
          const saved = JSON.parse(raw) as StoredPos;
          const ratio = Math.min(Math.max(saved.yRatio ?? 0.5, 0), 1);
          setSpot({
            x: saved.left ? bounds.minX : bounds.maxX,
            y: bounds.minY + ratio * (bounds.maxY - bounds.minY),
          });
        })
        .catch(() => {
          /* unparseable → keep default position */
        });
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleGrant = (e: { nativeEvent: { pageX: number; pageY: number } }) => {
    origin.current = {
      bx: spot.x,
      by: spot.y,
      px: e.nativeEvent.pageX,
      py: e.nativeEvent.pageY,
      t: Date.now(),
    };
  };

  const handleMove = (e: { nativeEvent: { pageX: number; pageY: number } }) => {
    const { pageX, pageY } = e.nativeEvent;
    setSpot({
      x: Math.min(Math.max(origin.current.bx + (pageX - origin.current.px), bounds.minX), bounds.maxX),
      y: Math.min(Math.max(origin.current.by + (pageY - origin.current.py), bounds.minY), bounds.maxY),
    });
  };

  const handleRelease = (e: { nativeEvent: { pageX: number; pageY: number } }) => {
    const { pageX, pageY } = e.nativeEvent;
    const moved =
      Math.abs(pageX - origin.current.px) > TAP_MAX_DIST ||
      Math.abs(pageY - origin.current.py) > TAP_MAX_DIST;
    if (!moved && Date.now() - origin.current.t < TAP_MAX_MS) {
      openZohoSalesIQChat(); // tap → chat
      return;
    }
    // Snap to the nearest horizontal edge + remember the spot.
    const toLeft = spot.x + pillW / 2 < bounds.winW / 2;
    const snappedX = toLeft ? bounds.minX : bounds.maxX;
    const band = Math.max(1, bounds.maxY - bounds.minY);
    const ratio = Math.min(Math.max((spot.y - bounds.minY) / band, 0), 1);
    setSpot((s) => ({ ...s, x: snappedX }));
    AsyncStorage.setItem(POS_KEY, JSON.stringify({ left: toLeft, yRatio: ratio } satisfies StoredPos)).catch(
      () => undefined
    );
  };

  // Measure the real pill width once laid out so bounds clamp exactly.
  const handleLayout = useCallback((e: { nativeEvent: { layout: { width: number } } }) => {
    const w = e.nativeEvent.layout.width;
    if (w > 0) setPillW(w);
  }, []);

  // ✕ — collapse the label to icon-only (persisted).
  const handleCollapse = useCallback(() => {
    setExpanded(false);
    AsyncStorage.setItem(COLLAPSED_KEY, '1').catch(() => undefined);
  }, []);

  if (!ready) return null;

  return (
    <AnimatedBubble
      spot={displaySpot}
      expanded={expanded}
      onCollapse={handleCollapse}
      onGrant={handleGrant}
      onMove={handleMove}
      onRelease={handleRelease}
      onLayout={handleLayout}
    />
  );
}

/**
 * Extracted so the pill only re-renders when the spot moves — the drag
 * re-renders one small leaf, not the app tree (the launcher is mounted above
 * every screen in _layout).
 */
const AnimatedBubble = React.memo(function AnimatedBubble({
  spot,
  expanded,
  onCollapse,
  onGrant,
  onMove,
  onRelease,
  onLayout,
}: {
  spot: { x: number; y: number };
  expanded: boolean;
  onCollapse: () => void;
  onGrant: (e: { nativeEvent: { pageX: number; pageY: number } }) => void;
  onMove: (e: { nativeEvent: { pageX: number; pageY: number } }) => void;
  onRelease: (e: { nativeEvent: { pageX: number; pageY: number } }) => void;
  onLayout: (e: { nativeEvent: { layout: { width: number } } }) => void;
}) {
  return (
    <View
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderGrant={onGrant}
      onResponderMove={onMove}
      onResponderRelease={onRelease}
      onLayout={onLayout}
      style={[
        styles.pill,
        !expanded && styles.pillCollapsed,
        { transform: [{ translateX: spot.x }, { translateY: spot.y }] },
      ]}
      accessibilityRole="button"
      accessibilityLabel="Chat with customer support"
      accessibilityHint="Tap to chat. Drag to move."
    >
      <View style={styles.bubble}>
        <Ionicons name="chatbubbles" size={20} color={Colors.text.inverse} />
      </View>
      {expanded ? (
        <>
          <Text style={styles.label} allowFontScaling={false}>
            {LABEL}
          </Text>
          {/* Nested Touchable wins the responder negotiation, so tapping ✕
              collapses the label without dragging or opening the chat. */}
          <TouchableOpacity
            onPress={onCollapse}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel="Hide chat label"
            accessibilityHint="Shows only the chat icon."
          >
            <Ionicons name="close" size={16} color={Colors.text.tertiary} />
          </TouchableOpacity>
        </>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  // The launcher pill — white rounded container holding the blue icon disc
  // and the straight text label side by side. Also the hit area/draggable.
  pill: {
    position: 'absolute',
    top: 0,
    left: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 6,
    paddingRight: 14,
    paddingLeft: 6,
    borderRadius: 999,
    backgroundColor: Colors.background.secondary,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.ui.border,
    ...Shadows.medium,
    elevation: 4,
  },
  // Icon-only state after ✕ — symmetric padding around the disc.
  pillCollapsed: {
    paddingRight: 6,
  },
  bubble: {
    width: BUBBLE,
    height: BUBBLE,
    borderRadius: BUBBLE / 2,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontFamily: 'Syne_500Medium',
    fontSize: 13,
    color: Colors.text.primary,
    letterSpacing: 0.2,
  },
});
