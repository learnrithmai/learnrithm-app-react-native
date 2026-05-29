/**
 * Enhanced AuthContext
 *
 * Manages comprehensive authentication state across the app.
 * Integrates with real backend API via authService.
 * Handles token management, auto-login, and auth events.
 */

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import type { ReactNode } from 'react';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';

import authService, { AuthUser, LoginRequest, RegisterRequest } from '@/lib/api/authService';
import { identifyUser as identifyRevenueCatUser, logOutRevenueCat } from '@/services/revenuecat';
import { getUserUsage } from '@/lib/api/client';
import {
  setExternalUserId,
  removeExternalUserId,
  syncPlayerIdToBackend,
} from '@/services/oneSignal';
import { markSignupShown } from '@/services/notificationPermissionManager';
import { identifyUser as identifyFirebaseUser, resetUser as resetFirebaseUser } from '@/services/analytics';
import { identifyUser as identifySentryUser, updateSubscriptionContext, clearUser as clearSentryUser } from '../lib/sentry/userContext';
import { appsFlyerService } from '@/services/appsflyer';
import { attService } from '@/services/att';

interface AuthContextType {
  // State
  user: AuthUser | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  authError: string | null;
  isPro: boolean;
  usageStats: {
    coursesGenerated: number;
    quizQuestionsGenerated: number;
    isPro: boolean;
    remainingCourses: number;
    remainingQuizQuestions: number;
  } | null;

  // Actions
  login: (credentials: LoginRequest) => Promise<void>;
  register: (userData: RegisterRequest) => Promise<void>;
  logout: () => Promise<void>;
  oauthLogin: () => Promise<void>;
  clearError: () => void;
  refreshUser: () => Promise<void>;
  refreshSubscriptionStatus: () => Promise<void>;
  refreshUsageStats: () => Promise<void>;
  fetchUserFromBackend: () => Promise<void>;
  updateUser: (userData: Partial<AuthUser>) => Promise<void>;
  setUser: (user: AuthUser | null) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

interface Props {
  children: ReactNode;
}

export const AuthProvider: React.FC<Props> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isPro, setIsPro] = useState(false);
  const [usageStats, setUsageStats] = useState<{
    coursesGenerated: number;
    quizQuestionsGenerated: number;
    isPro: boolean;
    remainingCourses: number;
    remainingQuizQuestions: number;
  } | null>(null);

  const refreshUsageStats = useCallback(async () => {
    try {
      const stats = await getUserUsage();
      setUsageStats(stats);
      console.log('[Auth] Usage stats refreshed:', stats);
    } catch (error) {
      console.error('[Auth] Failed to refresh usage stats:', error);
    }
  }, []);

  // Initialize auth state on app start
  useEffect(() => {
    initializeAuth();
  }, []);

  const initializeAuth = async () => {
    try {
      setIsLoading(true);
      const { user: userData, needsReauth } = await authService.autoLogin();

      if (userData && !needsReauth) {
        setUser(userData);
        setIsAuthenticated(true);

        // Identify to RevenueCat using your DB user ID and user details
        try {
          await identifyRevenueCatUser(userData.id, {
            email: userData.email,
            name: userData.name,
          });
        } catch (err) {
          // Non-fatal — don't block auto-login if RevenueCat identification fails
          console.warn('[Auth] RevenueCat identification failed during auto-login:', err);
        }

        // Identify to Firebase Analytics
        try {
          await identifyFirebaseUser(userData.id, {
            email: userData.email,
            name: userData.name,
          });
        } catch (err) {
          // Non-fatal — don't block auto-login if Firebase identification fails
          console.warn('[Auth] Firebase Analytics identification failed during auto-login:', err);
        }

        // Refresh subscription status after successful auto-login
        console.log('[Auth] 🔄 Refreshing subscription status on app startup...');
        await refreshSubscriptionStatus();

        // Refresh usage stats
        await refreshUsageStats();
        console.log('[Auth] ✅ Subscription status refreshed. Final Pro status:', isPro);
      } else if (needsReauth) {
        // User needs to re-authenticate
        setUser(null);
        setIsAuthenticated(false);
      }
    } catch (error) {
      console.error('Auth initialization error:', error);
      setUser(null);
      setIsAuthenticated(false);
    } finally {
      setIsLoading(false);
    }
  };

  const handleLogoutDueToAuthError = () => {
    console.log('Auth error detected, logging out...');
    setUser(null);
    setIsAuthenticated(false);
    setAuthError('Your session has expired. Please log in again.');

    // Navigate to login screen
    try {
      router.replace('/auth/SignInScreen');
    } catch (navError) {
      console.error('Navigation error during logout:', navError);
    }
  };

  // Expose a function to handle auth errors from API client
  if (typeof global !== 'undefined') {
    (global as any).handleAuthError = handleLogoutDueToAuthError;
  }

  // Cleanup function when component unmounts
  useEffect(() => {
    return () => {
      // Clean up the global function reference
      if (typeof global !== 'undefined') {
        delete (global as any).handleAuthError;
      }
    };
  }, []);

  const login = useCallback(async (credentials: LoginRequest) => {
    try {
      setIsLoading(true);
      setAuthError(null);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

      const response = await authService.login(credentials);

      setUser(response.user);
      setIsAuthenticated(true);

      // Identify to RevenueCat using your DB user ID and user details
      try {
        await identifyRevenueCatUser(response.user.id, {
          email: response.user.email,
          name: response.user.name,
        });
      } catch (err) {
        // Non-fatal — don't block login if RevenueCat identification fails
        console.warn('[Auth] RevenueCat identification failed:', err);
      }

      // Identify to Firebase Analytics
      try {
        await identifyFirebaseUser(response.user.id, {
          email: response.user.email,
          name: response.user.name,
        });
      } catch (err) {
        // Non-fatal — don't block login if Firebase identification fails
        console.warn('[Auth] Firebase Analytics identification failed:', err);
      }

      // Identify to AppsFlyer for mobile attribution
      try {
        await appsFlyerService.setCustomerUserId(response.user.id);
        console.log('[Auth] AppsFlyer customer user ID set');
      } catch (err) {
        // Non-fatal — don't block login if AppsFlyer identification fails
        console.warn('[Auth] AppsFlyer identification failed:', err);
      }

      // Request ATT permission (soft ask, 2-second delay)
      // Non-blocking - won't affect login flow
      requestATTPermission().catch(err => {
        console.warn('[Auth] ATT request failed:', err);
      });

      // Log registration event to AppsFlyer (for new users)
      try {
        await appsFlyerService.logRegistration(response.user.id, 'email');
        console.log('[Auth] Registration event sent to AppsFlyer');
      } catch (err) {
        console.warn('[Auth] AppsFlyer registration event failed:', err);
      }

      // Identify to Sentry for error tracking and analytics
      try {
        identifySentryUser({
          id: response.user.id,
          email: response.user.email,
          name: response.user.name,
          subscriptionStatus: isPro ? 'pro' : 'free',
          subscriptionSource: response.user.subscriptionSource || 'none',
        });
      } catch (err) {
        // Non-fatal — don't block login if Sentry identification fails
        console.warn('[Auth] Sentry identification failed:', err);
      }

      // Set OneSignal External User ID for push notifications
      try {
        await setExternalUserId(response.user.id);
        console.log('[Auth] OneSignal External User ID set');
      } catch (err) {
        // Non-fatal — don't block login if OneSignal fails
        console.warn('[Auth] OneSignal identification failed:', err);
      }

      // Refresh subscription status after login
      await refreshSubscriptionStatus();

      // Refresh usage stats after login
      await refreshUsageStats();
    } catch (error: any) {
      const errorMessage = error.message || 'Login failed. Please try again.';
      setAuthError(errorMessage);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      // Don't throw error - let UI handle the error state
    } finally {
      setIsLoading(false);
    }
  }, [refreshSubscriptionStatus]);

  const register = useCallback(async (userData: RegisterRequest) => {
    try {
      setIsLoading(true);
      setAuthError(null);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

      const response = await authService.register(userData);

      setUser(response.user);
      setIsAuthenticated(true);

      // Identify to RevenueCat using your DB user ID and user details
      try {
        await identifyRevenueCatUser(response.user.id, {
          email: response.user.email,
          name: response.user.name,
        });
      } catch (err) {
        // Non-fatal — don't block registration if RevenueCat identification fails
        console.warn('[Auth] RevenueCat identification failed:', err);
      }

      // Identify to Firebase Analytics
      try {
        await identifyFirebaseUser(response.user.id, {
          email: response.user.email,
          name: response.user.name,
        });
      } catch (err) {
        // Non-fatal — don't block registration if Firebase identification fails
        console.warn('[Auth] Firebase Analytics identification failed:', err);
      }

      // Refresh subscription status after registration
      await refreshSubscriptionStatus();

      // Refresh usage stats after registration
      await refreshUsageStats();

      // Navigate to dashboard on successful registration
      router.replace('/dashboard');
    } catch (error: any) {
      const errorMessage = error.message || 'Registration failed. Please try again.';
      setAuthError(errorMessage);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      // Don't throw error - let UI handle the error state
    } finally {
      setIsLoading(false);
    }
  }, [refreshSubscriptionStatus]);

  /**
   * Request ATT permission with optimal timing
   * Non-blocking - won't affect login flow
   */
  const requestATTPermission = async (): Promise<void> => {
    try {
      // Wait 2 seconds after login before showing ATT prompt
      // This is a "soft ask" - user has just had a positive experience (login success)
      await new Promise(resolve => setTimeout(resolve, 2000));

      const status = await attService.requestPermission();

      if (status === 'authorized') {
        console.log('[Auth] ATT authorized - enhanced attribution available');
      } else {
        console.log('[Auth] ATT not authorized - using probabilistic attribution');
      }
    } catch (error) {
      console.error('[Auth] ATT permission request failed:', error);
    }
  };

  const logout = useCallback(async () => {
    try {
      setIsLoading(true);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

      // Log out from RevenueCat
      try {
        await logOutRevenueCat();
      } catch (err) {
        console.warn('[Auth] RevenueCat logout failed:', err);
      }

      // Reset Firebase Analytics user identification
      try {
        await resetFirebaseUser();
      } catch (err) {
        console.warn('[Auth] Firebase Analytics user reset failed:', err);
      }

      // Clear AppsFlyer customer user ID
      try {
        await appsFlyerService.unsetCustomerUserId();
        console.log('[Auth] AppsFlyer customer user ID unset');
      } catch (err) {
        console.warn('[Auth] AppsFlyer unset failed:', err);
      }

      // Clear Sentry user identification
      try {
        clearSentryUser();
      } catch (err) {
        console.warn('[Auth] Sentry user clearing failed:', err);
      }

      // Remove OneSignal External User ID
      try {
        await removeExternalUserId();
        console.log('[Auth] OneSignal External User ID removed');
      } catch (err) {
        console.warn('[Auth] OneSignal logout failed:', err);
      }

      await authService.logout();

      setUser(null);
      setIsAuthenticated(false);
      setIsPro(false);
      setAuthError(null);

      // Navigate to login screen
      router.replace('/auth/SignInScreen');
    } catch (error: any) {
      console.error('Logout error:', error);
      // Even if logout fails, clear local state
      setUser(null);
      setIsAuthenticated(false);
      setIsPro(false);
      router.replace('/auth/SignInScreen');
    } finally {
      setIsLoading(false);
    }
  }, []);

  const clearError = useCallback(() => {
    setAuthError(null);
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const userData = await authService.getUserData();
      if (userData) {
        setUser(userData);
        setIsAuthenticated(true);
      }
    } catch (error) {
      console.error('Error refreshing user data:', error);
    }
  }, []);

  const fetchUserFromBackend = useCallback(async () => {
    try {
      console.log('[Auth] 🔍 Starting fetchUserFromBackend...');
      const accessToken = await authService.getAccessToken();
      console.log('[Auth] 🔍 Access token:', accessToken ? `${accessToken.substring(0, 20)}...` : 'NULL');

      if (!accessToken) {
        console.warn('[Auth] No access token available for backend user fetch');
        return;
      }

      console.log('[Auth] 🔍 Requesting:', `${process.env.EXPO_PUBLIC_API_URL}/user/me`);

      const response = await fetch(`${process.env.EXPO_PUBLIC_API_URL}/user/me`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${accessToken}`,
        },
      });

      console.log('[Auth] 🔍 Response status:', response.status);

      if (response.ok) {
        const backendData = await response.json();
        console.log('[Auth] ✅ Fetched fresh user data from backend:', backendData);

        // Update user data in context and storage
        const updatedUser: any = {
          ...user,
          ...backendData, // Merge with fresh data from backend
        };

        setUser(updatedUser);
        // Set authenticated state when we successfully fetch user data
        setIsAuthenticated(true);
      } else {
        console.warn('[Auth] Backend user fetch failed:', response.status);
        const errorText = await response.text();
        console.warn('[Auth] Error response:', errorText);
      }
    } catch (error) {
      console.error('[Auth] Error fetching user from backend:', error);
    }
  }, [user]);

  const refreshSubscriptionStatus = useCallback(async () => {
    try {
      console.log('[Auth] 🔄 Starting subscription status refresh...');

      // Source of truth 1: RevenueCat SDK (instant, local)
      const { isPro: rcIsPro } = await authService.getSubscriptionStatus();
      console.log('[Auth] 📱 RevenueCat SDK status:', rcIsPro);

      // Source of truth 2: Your backend DB (checks ALL payment providers)
      // This call verifies subscription status across RevenueCat, Polar, and Paystack

      // Get the access token properly with await
      const accessToken = await authService.getAccessToken();

      if (!accessToken) {
        console.warn('[Auth] No access token available, using RevenueCat status only');
        setIsPro(rcIsPro);
        console.log('[Auth] ✅ Final Pro status (RevenueCat only):', rcIsPro);
        return;
      }

      // API_URL already includes /api/v2, so just add /subscriptions/verify
      console.log('[Auth] 🌐 Calling backend subscription verification...');
      const backendResponse = await fetch(`${process.env.EXPO_PUBLIC_API_URL}/subscriptions/verify`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${accessToken}`,
        },
      });

      if (backendResponse.ok) {
        const backendData = await backendResponse.json();
        const backendIsPro = backendData?.isPro ?? false;
        const subscriptionSource = backendData?.subscriptionSource || 'unknown';

        console.log('[Auth] ✅ Backend subscription status:', {
          isPro: backendIsPro,
          source: subscriptionSource,
          plan: backendData?.subscriptionPlan,
          allSources: backendData?.allSources,
        });

        // Use the backend's unified status (checks all payment providers)
        // Backend already considers RevenueCat + Polar + Paystack
        setIsPro(backendIsPro);
        console.log('[Auth] ✅ Final Pro status (Backend):', backendIsPro);

        // Update Sentry subscription context
        try {
          updateSubscriptionContext({
            isPro: backendIsPro,
            subscriptionSource: subscriptionSource,
            plan: backendData?.subscriptionPlan,
            remainingCourses: usageStats?.remainingCourses,
            remainingQuizQuestions: usageStats?.remainingQuizQuestions,
          });
        } catch (err) {
          console.warn('[Auth] Failed to update Sentry subscription context:', err);
        }
      } else if (backendResponse.status === 400) {
        console.warn('[Auth] Backend returned 400 error, falling back to RevenueCat status');
        // Fallback to RevenueCat status for 400 errors (often validation issues)
        setIsPro(rcIsPro);
        console.log('[Auth] ✅ Final Pro status (RevenueCat fallback from 400):', rcIsPro);
      } else {
        console.warn('[Auth] Backend subscription check failed (' + backendResponse.status + '), using RevenueCat status');
        // Fallback to RevenueCat status if backend call fails
        setIsPro(rcIsPro);
        console.log('[Auth] ✅ Final Pro status (RevenueCat fallback from error):', rcIsPro);
      }
    } catch (err) {
      console.warn('[Auth] Failed to refresh subscription status:', err);
      // Fallback to RevenueCat status on error
      try {
        const { isPro: rcIsPro } = await authService.getSubscriptionStatus();
        setIsPro(rcIsPro);
        console.log('[Auth] ✅ Final Pro status (RevenueCat fallback from error):', rcIsPro);
      } catch (rcErr) {
        console.error('[Auth] RevenueCat status check also failed:', rcErr);
        setIsPro(false);
        console.log('[Auth] ❌ Final Pro status (all checks failed): false');
      }
    }
  }, []);

  const oauthLogin = useCallback(async () => {
    try {
      setIsLoading(true);
      setAuthError(null);

      // Fetch user data from backend
      await fetchUserFromBackend();

      // Set authenticated state
      setIsAuthenticated(true);

      // Refresh subscription status after login
      await refreshSubscriptionStatus();

      // Refresh usage stats after login
      await refreshUsageStats();
    } catch (error: any) {
      console.error('OAuth login error:', error);
      setAuthError(error.message || 'Login failed');
      setIsAuthenticated(false);
      throw error;
    } finally {
      setIsLoading(false);
    }
  }, [fetchUserFromBackend, refreshSubscriptionStatus, refreshUsageStats]);

  const updateUser = useCallback(async (userData: Partial<AuthUser>) => {
    try {
      setIsLoading(true);
      setAuthError(null);

      // Need user ID for backend call
      if (!user?.id) {
        throw new Error('User ID not found. Please log in again.');
      }

      // Call backend to update user
      const updatedUser = await authService.updateUser({
        id: user.id,
        name: userData.name,
      });

      // Update local state with backend response
      setUser(updatedUser);
      console.log('[Auth] User updated successfully:', updatedUser);
    } catch (error: any) {
      console.error('[Auth] Update user error:', error);
      setAuthError(error.message || 'Failed to update profile');
      throw error;
    } finally {
      setIsLoading(false);
    }
  }, [user]);

  const value: AuthContextType = {
    // State
    user,
    isAuthenticated,
    isLoading,
    authError,
    isPro,
    usageStats,
    // Actions
    login,
    register,
    logout,
    oauthLogin,
    clearError,
    refreshUser,
    refreshSubscriptionStatus,
    refreshUsageStats,
    fetchUserFromBackend,
    updateUser,
    setUser,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};