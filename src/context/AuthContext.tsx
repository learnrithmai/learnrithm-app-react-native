/**
 * Enhanced AuthContext
 *
 * Manages comprehensive authentication state across the app.
 * Integrates with real backend API via authService.
 * Handles token management, auto-login, and auth events.
 */

import React, { createContext, useContext, useState, useEffect, useCallback, useMemo, useRef } from 'react';
import type { ReactNode } from 'react';
import { haptic } from '@/lib/haptics';
import { router } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';

import authService, { AuthUser, LoginRequest, RegisterRequest } from '@/lib/api/authService';
import { identifyUser as identifyRevenueCatUser, logOutRevenueCat } from '@/services/revenuecat';
import { notePassFromUser, resolvePro } from '@/lib/xp/proPassState';
import { getUserUsage } from '@/lib/api/client';
import { markSignupShown, clearFirstActionCompletion } from '@/services/notificationPermissionManager';
import { identifyUser as identifyFirebaseUser, resetUser as resetFirebaseUser } from '@/services/analytics';
import { identifyUser as identifySentryUser, updateSubscriptionContext, clearUser as clearSentryUser } from '../lib/sentry/userContext';
import { appsFlyerService } from '@/services/appsflyer';
import { setFacebookUserId, clearFacebookUserId } from '@/services/facebook';

interface AuthContextType {
  // State
  user: AuthUser | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  isInitialLoading: boolean;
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
  fetchUserFromBackend: () => Promise<AuthUser | null>;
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
  // True only during the FIRST auth check (initializeAuth). login/register/oauth
  // reuse `isLoading` for their own spinners, so the root gate must use this to
  // avoid unmounting the app (white screen) during those operations.
  const [isInitialLoading, setIsInitialLoading] = useState(true);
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
    } catch (error) {
      console.error('[Auth] Failed to refresh usage stats:', error);
    }
  }, []);

  const refreshSubscriptionStatus = useCallback(async () => {
    try {
      // Source of truth 1: RevenueCat SDK (instant, local)
      const { isPro: rcIsPro } = await authService.getSubscriptionStatus();
      // A coin-shop Pro pass lives only on the server (RevenueCat says "not
      // entitled"): note it from the stored /user/me so resolvePro keeps Pro on.
      try {
        notePassFromUser(await authService.getUserData());
      } catch {
        /* no stored user */
      }

      // Source of truth 2: Your backend DB (checks ALL payment providers)
      // This call verifies subscription status across RevenueCat, Polar, and Paystack

      // Get the access token properly with await
      const accessToken = await authService.getAccessToken();

      if (!accessToken) {
        console.warn('[Auth] No access token available, using RevenueCat status only');
        setIsPro(resolvePro(rcIsPro));
        return;
      }

      // API_URL already includes /api/v2, so just add /subscriptions/verify
      // Timeout the request so a hung connection (server holds the socket open
      // without responding) can never block startup. try/catch only catches
      // rejections, not a fetch that never settles.
      const verifyController = new AbortController();
      const verifyTimeout = setTimeout(() => verifyController.abort(), 10000);
      let backendResponse: Response;
      try {
        backendResponse = await fetch(`${process.env.EXPO_PUBLIC_API_URL}/subscriptions/verify`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${accessToken}`,
          },
          signal: verifyController.signal,
        });
      } finally {
        clearTimeout(verifyTimeout);
      }

      if (backendResponse.ok) {
        const backendData = await backendResponse.json();
        const backendIsPro = backendData?.isPro ?? false;
        const subscriptionSource = backendData?.subscriptionSource || 'unknown';

        // Use the backend's unified status (checks all payment providers)
        // Backend already considers RevenueCat + Polar + Paystack
        setIsPro(resolvePro(backendIsPro));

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
        setIsPro(resolvePro(rcIsPro));
      } else {
        console.warn('[Auth] Backend subscription check failed (' + backendResponse.status + '), using RevenueCat status');
        // Fallback to RevenueCat status if backend call fails
        setIsPro(resolvePro(rcIsPro));
      }
    } catch (err) {
      console.warn('[Auth] Failed to refresh subscription status:', err);
      // Fallback to RevenueCat status on error
      try {
        const { isPro: rcIsPro } = await authService.getSubscriptionStatus();
        setIsPro(resolvePro(rcIsPro));
      } catch (rcErr) {
        console.error('[Auth] RevenueCat status check also failed:', rcErr);
        setIsPro(resolvePro(false));
      }
    }
  }, [usageStats]);

  // Initialize auth state on app start
  useEffect(() => {
    console.log('[AuthContext] Initializing auth...');
    initializeAuth();
  }, []);

  const initializeAuth = async () => {
    try {
      console.log('[AuthContext] Starting auth initialization...');
      setIsLoading(true);
      const { user: userData, needsReauth } = await authService.autoLogin();
      console.log('[AuthContext] Auto login result:', { userData: !!userData, needsReauth });

      if (userData && !needsReauth) {
        setUser(userData);
        setIsAuthenticated(true);

        // IMPORTANT: clear the initial-loading gate as soon as we KNOW the auth
        // state (right after autoLogin), BEFORE the secondary refreshes.
        // Subscription / usage / analytics refreshes are non-critical and must
        // NOT gate rendering — if one hangs (e.g. a backend endpoint that holds
        // the connection open), awaiting it here leaves `isInitialLoading` true
        // forever and the app shows a permanent blank/splash screen.
        setIsLoading(false);
        setIsInitialLoading(false);

        // Fire post-login refreshes in the background (best-effort, never block).
        Promise.allSettled([
          identifyRevenueCatUser(userData.id, { email: userData.email, name: userData.name }),
          identifyFirebaseUser(userData.id, { email: userData.email, name: userData.name }),
          refreshSubscriptionStatus(),
          refreshUsageStats(),
        ]).then((results) => {
          const names = ['RevenueCat', 'Firebase', 'subscription', 'usage'];
          results.forEach((r, i) => {
            if (r.status === 'rejected') {
              console.warn(`[Auth] Non-fatal startup refresh failed (${names[i]}):`, r.reason);
            }
          });
        });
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
      // Initial auth check complete — the root UI no longer needs to gate on
      // isLoading (which login/register/oauth reuse).
      setIsInitialLoading(false);
    }
  };

  // BUG-007: serialize forced logouts. Several parallel API calls can hit a
  // definitive 401 in the same tick; without this debounce each one would
  // stack another state reset + navigation on top of the first.
  const lastForcedLogoutAtRef = useRef(0);

  const handleLogoutDueToAuthError = () => {
    const now = Date.now();
    if (now - lastForcedLogoutAtRef.current < 2500) {
      console.warn(
        '[Auth] Forced logout already in progress — ignoring duplicate trigger'
      );
      return;
    }
    lastForcedLogoutAtRef.current = now;

    setUser(null);
    setIsAuthenticated(false);
    setAuthError('Your session has expired. Please log in again.');
    try {
      require('@/lib/widgets').clearQotdWidget().catch(() => {});
    } catch {
      /* widgets unavailable */
    }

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

  // Signed in (login, sign-up, OAuth or restored session): give the iOS
  // question-of-the-day widget its own scoped token. No-op without the
  // widget build; removed again in logout().
  const signedInUserId = isAuthenticated ? user?.id : undefined;
  useEffect(() => {
    if (!signedInUserId) return;
    try {
      require('@/lib/widgets').syncWidgetToken().catch(() => {});
    } catch {
      /* widgets unavailable */
    }
  }, [signedInUserId]);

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
      haptic.tap();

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
      } catch (err) {
        // Non-fatal — don't block login if AppsFlyer identification fails
        console.warn('[Auth] AppsFlyer identification failed:', err);
      }

      // Link user to Meta identity graph (same raw id the backend hashes as
      // extern_id in Meta CAPI) — install/session attribution linkage only.
      try {
        await setFacebookUserId(response.user.id);
      } catch (err) {
        console.warn('[Auth] Facebook user ID linkage failed:', err);
      }

      // Log registration event to AppsFlyer (for new users)
      try {
        await appsFlyerService.logRegistration(response.user.id, 'email');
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
          subscriptionSource: 'none',
        });
      } catch (err) {
        // Non-fatal — don't block login if Sentry identification fails
        console.warn('[Auth] Sentry identification failed:', err);
      }


      // Refresh subscription status after login
      await refreshSubscriptionStatus();

      // Refresh usage stats after login
      await refreshUsageStats();

      // Navigate to dashboard on successful login
      router.replace('/dashboard');
    } catch (error: any) {
      const errorMessage = error.message || 'Login failed. Please try again.';
      setAuthError(errorMessage);
      haptic.error();
      // Don't throw error - let UI handle the error state
    } finally {
      setIsLoading(false);
    }
  }, [refreshSubscriptionStatus, refreshUsageStats, isPro]);

  const register = useCallback(async (userData: RegisterRequest) => {
    try {
      setIsLoading(true);
      setAuthError(null);
      haptic.tap();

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

      // NOTE: Navigation is handled by the calling component to maintain onboarding flow
      // This allows different signup paths to navigate appropriately (onboarding vs dashboard)
    } catch (error: any) {
      const errorMessage = error.message || 'Registration failed. Please try again.';
      setAuthError(errorMessage);
      haptic.error();
      // Don't throw error - let UI handle the error state
    } finally {
      setIsLoading(false);
    }
  }, [refreshSubscriptionStatus, refreshUsageStats]);

  const logout = useCallback(async () => {
    try {
      setIsLoading(true);
      haptic.tap();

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
      } catch (err) {
        console.warn('[Auth] AppsFlyer unset failed:', err);
      }

      // Unlink user from Meta identity graph
      try {
        await clearFacebookUserId();
      } catch (err) {
        console.warn('[Auth] Facebook user ID clear failed:', err);
      }

      // Clear Sentry user identification
      try {
        clearSentryUser();
      } catch (err) {
        console.warn('[Auth] Sentry user clearing failed:', err);
      }

      await authService.logout();

      // Home-screen widgets / Live Activities must not keep showing this
      // user's streak or course after sign-out.
      try {
        const { clearWidgetData, endAllLiveActivities, clearQotdWidget } = require('@/lib/widgets');
        // Removes the widget's question-of-the-day token from the App Group.
        await clearQotdWidget();
        await clearWidgetData();
        await endAllLiveActivities(null);
      } catch (err) {
        console.warn('[Auth] Failed to clear widget data:', err);
      }

      // Clear notification permission first action data
      try {
        await clearFirstActionCompletion();
      } catch (err) {
        console.warn('[Auth] Failed to clear first action completion:', err);
      }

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

  const fetchUserFromBackend = useCallback(async (): Promise<AuthUser | null> => {
    try {
      const accessToken = await authService.getAccessToken();

      if (!accessToken) {
        console.warn('[Auth] No access token available for backend user fetch');
        return null;
      }

      const response = await fetch(`${process.env.EXPO_PUBLIC_API_URL}/user/me`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${accessToken}`,
        },
      });

      if (response.ok) {
        const backendData = await response.json();
        notePassFromUser(backendData);

        // Use backend data directly instead of merging with potentially null user state
        // This ensures complete user data is set during OAuth login
        const updatedUser: any = {
          ...(user || {}), // Only merge if user exists, otherwise start fresh
          ...backendData, // Always use fresh data from backend
        };

        setUser(updatedUser);

        // Store in AsyncStorage for persistence
        await AsyncStorage.setItem('auth_user_data', JSON.stringify(updatedUser));

        // Set authenticated state when we successfully fetch user data
        setIsAuthenticated(true);
        return updatedUser as AuthUser;
      } else {
        console.warn('[Auth] Backend user fetch failed:', response.status);
        const errorText = await response.text();
        console.warn('[Auth] Error response:', errorText);
        return null;
      }
    } catch (error) {
      console.error('[Auth] Error fetching user from backend:', error);
      return null;
    }
  }, [user]);

  const oauthLogin = useCallback(async () => {
    try {
      setIsLoading(true);
      setAuthError(null);

      // Fetch user data from backend
      const oauthUser = await fetchUserFromBackend();

      // Identify to RevenueCat — email/password login and register do this,
      // but OAuth sign-in (Google AND Apple both route here) previously
      // SKIPPED it, leaving the RC SDK anonymous. Purchases then landed on an
      // unattributable $RCAnonymousID with no email, the webhook could never
      // match a user, and the account stayed free forever despite a paid
      // subscription (Ted's $34.99 yearly sat invisible for 2 months).
      if (oauthUser?.id) {
        try {
          await identifyRevenueCatUser(oauthUser.id, {
            email: oauthUser.email,
            name: oauthUser.name,
          });
        } catch (err) {
          // Non-fatal — never block sign-in on RevenueCat
          console.warn('[Auth] RevenueCat identification failed (OAuth):', err);
        }
      }

      // Set authenticated state
      setIsAuthenticated(true);

      // Refresh subscription status after login
      await refreshSubscriptionStatus();

      // Refresh usage stats after login
      await refreshUsageStats();

      // Small delay to ensure state propagation before navigation
      await new Promise(resolve => setTimeout(resolve, 100));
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
      // BUG-015: birthDate was silently dropped here, so the Profile
      // screen's DOB save posted {id} with no fields -> backend answered
      // 400 "No data to update" and the date never persisted.
      const updatedUser = await authService.updateUser({
        id: user.id,
        name: userData.name,
        birthDate: userData.birthDate,
      });

      // Update local state with backend response
      setUser(updatedUser);
    } catch (error: any) {
      console.error('[Auth] Update user error:', error);
      setAuthError(error.message || 'Failed to update profile');
      throw error;
    } finally {
      setIsLoading(false);
    }
  }, [user?.id]);

  // Memoize context value to prevent unnecessary re-renders
  const value = useMemo<AuthContextType>(() => ({
    // State
    user,
    isAuthenticated,
    isLoading,
    isInitialLoading,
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
  }), [
    user,
    isAuthenticated,
    isLoading,
    isInitialLoading,
    authError,
    isPro,
    usageStats,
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
  ]);

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};