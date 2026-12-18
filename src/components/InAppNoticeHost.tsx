import React, { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { haptic } from '@/lib/haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Colors } from '@/styles/theme';
import { InAppNotice, subscribeInAppNotices } from '@/services/inAppNotice';

const VISIBLE_MS = 4500;

/**
 * Renders in-app notices (see services/inAppNotice) as a banner at the top of
 * the screen. Mounted once in the root layout.
 */
export default function InAppNoticeHost() {
  const insets = useSafeAreaInsets();
  const [notice, setNotice] = useState<InAppNotice | null>(null);
  const anim = useRef(new Animated.Value(0)).current;
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const hide = () => {
    if (hideTimer.current) clearTimeout(hideTimer.current);
    hideTimer.current = null;
    Animated.timing(anim, { toValue: 0, duration: 200, useNativeDriver: true }).start(() =>
      setNotice(null)
    );
  };

  useEffect(() => {
    const unsubscribe = subscribeInAppNotices((next) => {
      setNotice(next);
      haptic.select(); // the banner arriving — a soft tick, never a buzz
      anim.setValue(0);
      Animated.timing(anim, { toValue: 1, duration: 220, useNativeDriver: true }).start();
      if (hideTimer.current) clearTimeout(hideTimer.current);
      hideTimer.current = setTimeout(hide, VISIBLE_MS);
    });
    return () => {
      unsubscribe();
      if (hideTimer.current) clearTimeout(hideTimer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!notice) return null;

  const onPress = () => {
    haptic.tap();
    const route = notice.route;
    hide();
    if (route) {
      try {
        router.push(route as any);
      } catch (error) {
        console.warn('[InAppNoticeHost] navigation failed:', error);
      }
    }
  };

  return (
    <View pointerEvents="box-none" style={[styles.wrap, { top: insets.top + 8 }]}>
      <Animated.View
        style={{
          opacity: anim,
          transform: [{ translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [-20, 0] }) }],
        }}
      >
        <Pressable onPress={onPress} style={styles.card} accessibilityRole="alert">
          <Text style={styles.title} numberOfLines={2}>
            {notice.title}
          </Text>
          {notice.body ? (
            <Text style={styles.body} numberOfLines={3}>
              {notice.body}
            </Text>
          ) : null}
        </Pressable>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: 16,
    right: 16,
    zIndex: 1000,
    elevation: 1000,
  },
  card: {
    backgroundColor: Colors.background.secondary,
    borderRadius: 14,
    borderLeftWidth: 4,
    borderLeftColor: Colors.primary,
    paddingVertical: 12,
    paddingHorizontal: 14,
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  title: {
    color: Colors.text.primary,
    fontSize: 15,
    fontWeight: '700',
  },
  body: {
    color: Colors.text.primary,
    opacity: 0.75,
    fontSize: 13,
    marginTop: 3,
  },
});
