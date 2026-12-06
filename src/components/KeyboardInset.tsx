/**
 * KeyboardInset — reserves the on-screen keyboard's height at the bottom of a
 * screen on Android.
 *
 * The app draws edge to edge, so Android no longer shrinks the window when the
 * keyboard opens: a button pinned to the bottom of the screen (Sign In,
 * Continue) ended up hidden behind the keyboard. Render this as the last child
 * of a full-height column and everything above it moves up with the
 * keyboard. iOS screens keep their existing behaviour (renders nothing there).
 */
import React, { useEffect, useState } from 'react';
import { Keyboard, Platform, View } from 'react-native';

/** Height of the open keyboard on Android, 0 when closed (always 0 on iOS). */
export function useAndroidKeyboardHeight(): number {
  const [height, setHeight] = useState(0);

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const show = Keyboard.addListener('keyboardDidShow', (e) =>
      setHeight(e.endCoordinates?.height ?? 0),
    );
    const hide = Keyboard.addListener('keyboardDidHide', () => setHeight(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  return height;
}

export default function KeyboardInset() {
  const height = useAndroidKeyboardHeight();
  if (height === 0) return null;
  return <View style={{ height }} />;
}
