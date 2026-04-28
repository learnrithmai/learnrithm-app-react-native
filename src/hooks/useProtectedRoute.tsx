/**
 * Protected Route Hook
 *
 * Provides route protection functionality for screens that require authentication.
 * Automatically redirects unauthenticated users to the login screen.
 */

import { useEffect } from 'react';
import { useRouter } from 'expo-router';
import { useAuth } from '@/context/AuthContext';
import { View, ActivityIndicator, StyleSheet } from 'react-native';

/**
 * Hook to protect routes that require authentication
 * Usage: Call this at the top of any screen component that requires auth
 *
 * @param redirectPath - Optional path to redirect to (default: '/auth/SignInScreen')
 *
 * @example
 * ```tsx
 * export default function DashboardScreen() {
 *   useProtectedRoute(); // Protects this route
 *
 *   return (
 *     <View>
 *       <Text>Dashboard Content</Text>
 *     </View>
 *   );
 * }
 * ```
 */
export const useProtectedRoute = (redirectPath: string = '/auth/SignInScreen') => {
  const router = useRouter();
  const { isAuthenticated, isLoading } = useAuth();

  useEffect(() => {
    // If not loading and not authenticated, redirect to login
    if (!isLoading && !isAuthenticated) {
      router.replace(redirectPath);
    }
  }, [isAuthenticated, isLoading, router, redirectPath]);

  // Return loading state for UI feedback
  return { isLoading, isAuthenticated };
};

/**
 * Higher-order component version of useProtectedRoute
 * Wraps a component to require authentication
 *
 * @param Component - The component to protect
 * @param redirectPath - Optional path to redirect to (default: '/auth/SignInScreen')
 *
 * @example
 * ```tsx
 * const ProtectedDashboard = withProtectedRoute(DashboardScreen);
 * export default ProtectedDashboard;
 * ```
 */
export const withProtectedRoute = <P extends object>(
  Component: React.ComponentType<P>,
  redirectPath: string = '/auth/SignInScreen'
) => {
  const ProtectedComponent = (props: P) => {
    const { isLoading, isAuthenticated } = useProtectedRoute(redirectPath);

    // Show loading state while checking auth
    if (isLoading) {
      return (
        <View style={styles.container}>
          <ActivityIndicator size="large" color="#1a5f9f" />
        </View>
      );
    }

    // Only render component if authenticated
    if (isAuthenticated) {
      return <Component {...props} />;
    }

    // Will redirect automatically, return null while redirecting
    return null;
  };

  return ProtectedComponent;
};

/**
 * Simple loading screen component for protected routes
 */
const LoadingScreen = () => {
  return (
    <View style={styles.container}>
      <ActivityIndicator size="large" color="#1a5f9f" />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#ffffff',
  },
});

export default useProtectedRoute;