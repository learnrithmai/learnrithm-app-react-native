/**
 * https://app.learnrithm.com/redeem/<code> opened in the installed app
 * (App Links / Universal Links) or learnrithm://redeem/<code>.
 *
 * Not a destination: keep the community code, redeem it straight away when
 * the learner is signed in (otherwise the root layout does it after sign-in),
 * and carry on to the normal start screen.
 */
import { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useAuth } from '@/context/AuthContext';
import { runAppClipHandoff, stashRedeemCode } from '@/lib/appClip/handoff';

export default function RedeemLink() {
  const { code } = useLocalSearchParams<{ code?: string | string[] }>();
  const { isAuthenticated, isInitialLoading } = useAuth();

  useEffect(() => {
    if (isInitialLoading) return;
    let cancelled = false;
    (async () => {
      await stashRedeemCode(Array.isArray(code) ? code[0] : code, 'link');
      if (cancelled) return;
      router.replace('/');
      if (isAuthenticated) void runAppClipHandoff(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [code, isAuthenticated, isInitialLoading]);

  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF' }}>
      <ActivityIndicator />
    </View>
  );
}
