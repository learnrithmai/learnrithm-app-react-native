/**
 * https://app.learnrithm.com/live/<code> (universal link) or
 * learnrithm://live/<code> opened in the installed app: the QR / link a live
 * quiz host shares. People without the app get the App Clip or the web page;
 * here the learner is taken straight into the app's own live quiz player.
 */
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import AppButton from '@/components/AppButton';
import { useAuth } from '@/context/AuthContext';
import { quizApi } from '@/lib/api/client';
import { cleanLiveCode } from '@/lib/growth/playLinks';
import { holdPendingRoute } from '@/services/deepLinkRouter';
import { Colors, Spacing } from '@/styles/theme';

export default function LiveLink() {
  const params = useLocalSearchParams<{ code?: string | string[] }>();
  const code = cleanLiveCode(params.code);
  const { isAuthenticated, isInitialLoading } = useAuth();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (isInitialLoading || !code) return;
    let cancelled = false;
    (async () => {
      if (!isAuthenticated) {
        // Sign-in first; the link is reopened once there is a session.
        await holdPendingRoute(`/live/${code}`);
        if (!cancelled) router.replace('/');
        return;
      }
      try {
        const { metadata } = await quizApi.joinSession(code);
        if (cancelled) return;
        router.replace(`/quiz/${code}?questionCount=${metadata.numberOfQuestions}&mode=group&live=true` as never);
      } catch {
        if (!cancelled) setFailed(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [code, isAuthenticated, isInitialLoading]);

  if (failed || !code) {
    return (
      <View style={styles.center}>
        <Text style={styles.title}>Quiz not found</Text>
        <Text style={styles.body}>This live quiz has ended or the code is wrong. Ask your host for a new link.</Text>
        <AppButton title="Join with a code" onPress={() => router.replace('/quiz/group' as never)} style={styles.button} />
      </View>
    );
  }
  return (
    <View style={styles.center}>
      <ActivityIndicator color={Colors.primary} />
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: Spacing.xl, backgroundColor: Colors.background.primary },
  title: { fontFamily: 'Syne_700Bold', fontSize: 22, color: Colors.text.primary, textAlign: 'center' },
  body: { fontFamily: 'Syne_400Regular', fontSize: 15, color: Colors.text.secondary, textAlign: 'center', marginTop: Spacing.sm },
  button: { marginTop: Spacing.lg, alignSelf: 'stretch' },
});
