import React from 'react';
import { ActivityIndicator, View } from 'react-native';
import { Redirect } from 'expo-router';
import { useAuth } from '@/context/AuthContext';
import { Colors } from '@/styles/theme';

/**
 * App entry. The saved login is restored on start (AuthContext autoLogin);
 * once that's known, a signed-in student goes straight to the dashboard and
 * everyone else to Welcome. (Before, everyone landed on Welcome first.)
 */
export default function Root() {
  const { isAuthenticated, isInitialLoading } = useAuth();
  if (isInitialLoading) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.background.primary }}>
        <ActivityIndicator color={Colors.primary} />
      </View>
    );
  }
  return <Redirect href={isAuthenticated ? '/dashboard' : '/auth/WelcomeScreen'} />;
}
