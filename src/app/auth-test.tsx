/**
 * Authentication Test Component
 *
 * This component can be used to test the authentication system.
 * Add it to your app temporarily to verify all auth functionality.
 *
 * Usage:
 * 1. Import this component in any screen
 * 2. Render it to see auth status and test buttons
 * 3. Remove it after testing is complete
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Alert,
  TextInput,
} from 'react-native';
import { useAuth } from '@/context/AuthContext';
import { useProtectedRoute } from '@/hooks/useProtectedRoute';
import authService from '@/lib/api/authService';
import {
  getAuthStatus,
  isValidEmail,
  validatePasswordStrength,
  getUserDisplayName,
  getUserInitials,
} from '@/lib/utils/authUtils';

export default function AuthTestComponent() {
  const { user, isAuthenticated, isLoading, authError, login, register, logout, clearError } = useAuth();

  const [testEmail, setTestEmail] = useState('test@example.com');
  const [testPassword, setTestPassword] = useState('Test123456');
  const [testName, setTestName] = useState('Test User');
  const [authStatus, setAuthStatus] = useState<any>(null);

  useEffect(() => {
    loadAuthStatus();
  }, [isAuthenticated]);

  const loadAuthStatus = async () => {
    const status = await getAuthStatus();
    setAuthStatus(status);
  };

  const handleTestLogin = async () => {
    try {
      clearError();
      await login({
        email: testEmail,
        password: testPassword,
        method: 'normal',
      });
      Alert.alert('Success', 'Login test passed!');
    } catch (error: any) {
      Alert.alert('Login Failed', error.message || 'Unknown error');
    }
  };

  const handleTestRegister = async () => {
    try {
      clearError();
      await register({
        name: testName,
        email: testEmail,
        password: testPassword,
        country: 'United States', // Use country name, not code
        privacyPolicy: true,
      });
      Alert.alert('Success', 'Registration test passed!');
    } catch (error: any) {
      Alert.alert('Registration Failed', error.message || 'Unknown error');
    }
  };

  const handleTestLogout = async () => {
    try {
      await logout();
      Alert.alert('Success', 'Logout test passed!');
      loadAuthStatus();
    } catch (error: any) {
      Alert.alert('Logout Failed', error.message || 'Unknown error');
    }
  };

  const handleTestPasswordReset = async () => {
    try {
      await authService.forgotPassword(testEmail);
      Alert.alert('Success', 'Password reset email sent!');
    } catch (error: any) {
      Alert.alert('Password Reset Failed', error.message || 'Unknown error');
    }
  };

  const handleTestTokenRefresh = async () => {
    try {
      const result = await authService.refreshTokens();
      if (result) {
        Alert.alert('Success', 'Token refresh test passed!');
      } else {
        Alert.alert('Failed', 'Token refresh failed - no tokens returned');
      }
      loadAuthStatus();
    } catch (error: any) {
      Alert.alert('Token Refresh Failed', error.message || 'Unknown error');
    }
  };

  const handleTestEmailValidation = () => {
    const isValid = isValidEmail(testEmail);
    Alert.alert('Email Validation', isValid ? 'Valid email' : 'Invalid email');
  };

  const handleTestPasswordValidation = () => {
    const result = validatePasswordStrength(testPassword);
    Alert.alert(
      'Password Validation',
      result.isValid
        ? 'Strong password'
        : `Weak password:\n${result.errors.join('\n')}`
    );
  };

  const handleTestUserDisplay = () => {
    if (user) {
      const displayName = getUserDisplayName(user);
      const initials = getUserInitials(user);
      Alert.alert('User Display', `Name: ${displayName}\nInitials: ${initials}`);
    } else {
      Alert.alert('User Display', 'No user logged in');
    }
  };

  return (
    <ScrollView style={styles.container}>
      <Text style={styles.title}>Authentication Test Panel</Text>

      {/* Auth Status Section */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Authentication Status</Text>
        <Text style={styles.statusText}>
          Is Authenticated: {isAuthenticated ? '✅ Yes' : '❌ No'}
        </Text>
        <Text style={styles.statusText}>
          Is Loading: {isLoading ? '⏳ Yes' : '✅ No'}
        </Text>
        {authError && (
          <Text style={styles.errorText}>Auth Error: {authError}</Text>
        )}
        {user && (
          <View style={styles.userInfo}>
            <Text style={styles.userInfoText}>User ID: {user.id}</Text>
            <Text style={styles.userInfoText}>Name: {user.name}</Text>
            <Text style={styles.userInfoText}>Email: {user.email}</Text>
            <Text style={styles.userInfoText}>Method: {user.method}</Text>
          </View>
        )}
        {authStatus && (
          <View style={styles.tokenInfo}>
            <Text style={styles.tokenInfoText}>Has Access Token: {authStatus.hasAccessToken ? '✅' : '❌'}</Text>
            <Text style={styles.tokenInfoText}>Has Refresh Token: {authStatus.hasRefreshToken ? '✅' : '❌'}</Text>
            <Text style={styles.tokenInfoText}>Has User Data: {authStatus.hasUserData ? '✅' : '❌'}</Text>
            <Text style={styles.tokenInfoText}>Token Expired: {authStatus.isTokenExpired ? '❌ Yes' : '✅ No'}</Text>
            <Text style={styles.tokenInfoText}>Time Until Expiry: {authStatus.timeUntilExpiry || 'N/A'}</Text>
          </View>
        )}
      </View>

      {/* Test Inputs Section */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Test Credentials</Text>
        <TextInput
          style={styles.input}
          value={testEmail}
          onChangeText={setTestEmail}
          placeholder="Test Email"
          autoCapitalize="none"
          keyboardType="email-address"
        />
        <TextInput
          style={styles.input}
          value={testPassword}
          onChangeText={setTestPassword}
          placeholder="Test Password"
          secureTextEntry
        />
        <TextInput
          style={styles.input}
          value={testName}
          onChangeText={setTestName}
          placeholder="Test Name"
        />
      </View>

      {/* Auth Operations Section */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Authentication Operations</Text>
        <TouchableOpacity style={styles.button} onPress={handleTestLogin}>
          <Text style={styles.buttonText}>Test Login</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.button} onPress={handleTestRegister}>
          <Text style={styles.buttonText}>Test Register</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.button} onPress={handleTestLogout}>
          <Text style={styles.buttonText}>Test Logout</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.button} onPress={handleTestPasswordReset}>
          <Text style={styles.buttonText}>Test Password Reset</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.button} onPress={handleTestTokenRefresh}>
          <Text style={styles.buttonText}>Test Token Refresh</Text>
        </TouchableOpacity>
      </View>

      {/* Validation Tests Section */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Validation Tests</Text>
        <TouchableOpacity style={styles.button} onPress={handleTestEmailValidation}>
          <Text style={styles.buttonText}>Test Email Validation</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.button} onPress={handleTestPasswordValidation}>
          <Text style={styles.buttonText}>Test Password Validation</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.button} onPress={handleTestUserDisplay}>
          <Text style={styles.buttonText}>Test User Display Functions</Text>
        </TouchableOpacity>
      </View>

      {/* Refresh Status */}
      <TouchableOpacity style={styles.refreshButton} onPress={loadAuthStatus}>
        <Text style={styles.refreshButtonText}>Refresh Status</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
    padding: 16,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 20,
    textAlign: 'center',
    color: '#333',
  },
  section: {
    backgroundColor: '#fff',
    borderRadius: 8,
    padding: 16,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 12,
    color: '#333',
  },
  statusText: {
    fontSize: 14,
    marginBottom: 8,
    color: '#666',
  },
  errorText: {
    fontSize: 14,
    color: '#ef4444',
    marginTop: 8,
    padding: 8,
    backgroundColor: '#fef2f2',
    borderRadius: 4,
  },
  userInfo: {
    marginTop: 12,
    padding: 12,
    backgroundColor: '#f0f9ff',
    borderRadius: 4,
  },
  userInfoText: {
    fontSize: 14,
    color: '#0369a1',
    marginBottom: 4,
  },
  tokenInfo: {
    marginTop: 12,
    padding: 12,
    backgroundColor: '#f0fdf4',
    borderRadius: 4,
  },
  tokenInfoText: {
    fontSize: 14,
    color: '#15803d',
    marginBottom: 4,
  },
  input: {
    backgroundColor: '#f9fafb',
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 8,
    padding: 12,
    marginBottom: 12,
    fontSize: 16,
  },
  button: {
    backgroundColor: '#3b82f6',
    borderRadius: 8,
    padding: 14,
    marginBottom: 8,
    alignItems: 'center',
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  refreshButton: {
    backgroundColor: '#10b981',
    borderRadius: 8,
    padding: 14,
    alignItems: 'center',
    marginBottom: 20,
  },
  refreshButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});