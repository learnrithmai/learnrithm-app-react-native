import React from 'react';
import { Redirect } from 'expo-router';
import { useAuth } from '@/context/AuthContext';
import { ActivityIndicator, View, StyleSheet } from 'react-native';
import { Colors } from '@/styles/theme';

export default function Root() {
  try {
    const { isAuthenticated, isLoading } = useAuth();

    // Show loading while checking auth status
    if (isLoading) {
      return (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      );
    }

    // Decision logic for navigation routing
    if (!isAuthenticated) {
      // User is not authenticated - show auth flow (WelcomeScreen with "Get Started" button)
      return <Redirect href="/auth/WelcomeScreen" />;
    }

    // User is authenticated - show dashboard
    return <Redirect href="/dashboard" />;
  } catch (error) {
    // If useAuth fails (context not available), show loading
    console.log('Auth context not ready, loading...');
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </View>
    );
  }

  // Decision logic for navigation routing
  if (!isAuthenticated) {
    // User is not authenticated - show auth flow (WelcomeScreen with "Get Started" button)
    return <Redirect href="/auth/WelcomeScreen" />;
  }

  // User is authenticated - show dashboard
  return <Redirect href="/dashboard" />;
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.background.primary,
  },
});