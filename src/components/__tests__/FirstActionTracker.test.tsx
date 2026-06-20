/**
 * FirstActionTracker Component Tests
 *
 * Tests the first action tracking functionality including:
 * - Basic tracking on mount
 * - Idempotent behavior (no duplicate marking)
 * - Authentication requirements
 * - Trigger condition logic
 * - Error handling
 */

import React from 'react';
import { render, waitFor } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { FirstActionTracker } from '../FirstActionTracker';

// Mock AsyncStorage
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
  clear: jest.fn(),
}));

// Mock notificationPermissionManager
jest.mock('../../services/notificationPermissionManager', () => ({
  markFirstActionCompleted: jest.fn(),
  loadPermissionData: jest.fn(),
}));

// Mock AuthContext
jest.mock('../../context/AuthContext', () => ({
  AuthProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  useAuth: jest.fn(),
}));

import { markFirstActionCompleted, loadPermissionData } from '../../services/notificationPermissionManager';
import { useAuth } from '../../context/AuthContext';

describe('FirstActionTracker', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  const mockUser = {
    id: 'user-123',
    email: 'test@example.com',
    name: 'Test User',
  };

  const mockAuthContext = {
    user: mockUser,
    isAuthenticated: true,
    isLoading: false,
    authError: null,
    isPro: false,
    usageStats: null,
    login: jest.fn(),
    register: jest.fn(),
    logout: jest.fn(),
    oauthLogin: jest.fn(),
    clearError: jest.fn(),
    refreshUser: jest.fn(),
    refreshSubscriptionStatus: jest.fn(),
    refreshUsageStats: jest.fn(),
    fetchUserFromBackend: jest.fn(),
    updateUser: jest.fn(),
    setUser: jest.fn(),
  };

  const renderWithAuth = (component: React.ReactElement, isAuthenticated = true) => {
    (useAuth as jest.Mock).mockReturnValue({
      ...mockAuthContext,
      user: isAuthenticated ? mockUser : null,
      isAuthenticated,
    });
    return render(component);
  };

  test('renders children without interference', () => {
    const { getByText } = renderWithAuth(
      <FirstActionTracker actionType="quiz">
        <div>Test Content</div>
      </FirstActionTracker>
    );

    expect(getByText('Test Content')).toBeTruthy();
  });

  test('calls markFirstActionCompleted when authenticated', async () => {
    (loadPermissionData as jest.Mock).mockResolvedValue({
      firstActionCompleted: false,
    });

    renderWithAuth(
      <FirstActionTracker actionType="quiz" actionId="quiz-123">
        <div>Test</div>
      </FirstActionTracker>
    );

    await waitFor(() => {
      expect(markFirstActionCompleted).toHaveBeenCalledWith('quiz', 'quiz-123');
    });
  });

  test('does not mark if already completed in storage', async () => {
    (loadPermissionData as jest.Mock).mockResolvedValue({
      firstActionCompleted: true,
      firstActionType: 'course',
      firstActionId: 'course-456',
    });

    renderWithAuth(
      <FirstActionTracker actionType="quiz" actionId="quiz-123">
        <div>Test</div>
      </FirstActionTracker>
    );

    await waitFor(() => {
      expect(markFirstActionCompleted).not.toHaveBeenCalled();
    });
  });

  test('respects triggerWhen condition', async () => {
    (loadPermissionData as jest.Mock).mockResolvedValue({
      firstActionCompleted: false,
    });

    renderWithAuth(
      <FirstActionTracker actionType="quiz" triggerWhen={false}>
        <div>Test</div>
      </FirstActionTracker>
    );

    await waitFor(() => {
      expect(markFirstActionCompleted).not.toHaveBeenCalled();
    }, { timeout: 3000 });
  });

  test('does not mark when not authenticated', async () => {
    renderWithAuth(
      <FirstActionTracker actionType="quiz">
        <div>Test</div>
      </FirstActionTracker>,
      false
    );

    await waitFor(() => {
      expect(markFirstActionCompleted).not.toHaveBeenCalled();
    }, { timeout: 3000 });
  });

  test('calls onSuccess callback when marking succeeds', async () => {
    const onSuccess = jest.fn();
    (loadPermissionData as jest.Mock).mockResolvedValue({
      firstActionCompleted: false,
    });

    renderWithAuth(
      <FirstActionTracker
        actionType="course"
        actionId="course-789"
        onSuccess={onSuccess}
      >
        <div>Test</div>
      </FirstActionTracker>
    );

    await waitFor(() => {
      expect(markFirstActionCompleted).toHaveBeenCalledWith('course', 'course-789');
      expect(onSuccess).toHaveBeenCalled();
    });
  });

  test('handles AsyncStorage errors gracefully', async () => {
    (loadPermissionData as jest.Mock).mockRejectedValue(new Error('Storage error'));

    const consoleSpy = jest.spyOn(console, 'error').mockImplementation();

    renderWithAuth(
      <FirstActionTracker actionType="quiz">
        <div>Test</div>
      </FirstActionTracker>
    );

    await waitFor(() => {
      expect(consoleSpy).toHaveBeenCalledWith(
        expect.stringContaining('[FirstActionTracker]'),
        expect.any(Error)
      );
    });

    consoleSpy.mockRestore();
  });
});
