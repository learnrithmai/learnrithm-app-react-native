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

import authService, { AuthUser, LoginRequest, RegisterRequest } from '@/lib/api/authService';

interface AuthContextType {
  // State
  user: AuthUser | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  authError: string | null;

  // Actions
  login: (credentials: LoginRequest) => Promise<void>;
  register: (userData: RegisterRequest) => Promise<void>;
  logout: () => Promise<void>;
  clearError: () => void;
  refreshUser: () => Promise<void>;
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

      // Navigate to dashboard on successful login
      router.replace('/dashboard');
    } catch (error: any) {
      const errorMessage = error.message || 'Login failed. Please try again.';
      setAuthError(errorMessage);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      // Don't throw error - let UI handle the error state
    } finally {
      setIsLoading(false);
    }
  }, []);

  const register = useCallback(async (userData: RegisterRequest) => {
    try {
      setIsLoading(true);
      setAuthError(null);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

      const response = await authService.register(userData);

      setUser(response.user);
      setIsAuthenticated(true);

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
  }, []);

  const logout = useCallback(async () => {
    try {
      setIsLoading(true);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

      await authService.logout();

      setUser(null);
      setIsAuthenticated(false);
      setAuthError(null);

      // Navigate to login screen
      router.replace('/auth/SignInScreen');
    } catch (error: any) {
      console.error('Logout error:', error);
      // Even if logout fails, clear local state
      setUser(null);
      setIsAuthenticated(false);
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

  const value: AuthContextType = {
    // State
    user,
    isAuthenticated,
    isLoading,
    authError,
    // Actions
    login,
    register,
    logout,
    clearError,
    refreshUser,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};