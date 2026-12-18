/**
 * Haptic Feedback Hook Tests
 *
 * Comprehensive tests for the haptic feedback system
 */

import { renderHook, act, waitFor } from '@testing-library/react-native';
import { useHapticFeedback } from '@/hooks/useHapticFeedback';
import * as Haptics from 'expo-haptics';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { __resetHapticsForTests } from '@/lib/haptics';

// Mock expo-haptics
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(),
  notificationAsync: jest.fn(),
  ImpactFeedbackStyle: {
    Light: 'light',
    Medium: 'medium',
    Heavy: 'heavy',
  },
  NotificationFeedbackType: {
    Success: 'success',
    Warning: 'warning',
    Error: 'error',
  },
}));

// Mock AsyncStorage
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(),
  setItem: jest.fn(),
}));

describe('useHapticFeedback', () => {
  beforeEach(() => {
    // The app-wide haptics gate caches the user's on/off choice; start each
    // test from the default (on) so one test's "disabled" can't leak.
    __resetHapticsForTests();
    jest.clearAllMocks();
    ( AsyncStorage.getItem as jest.Mock).mockResolvedValue(null);
  });

  describe('initialization', () => {
    it('should initialize with default settings', async () => {
      const { result } = renderHook(() => useHapticFeedback());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.settings).toEqual({
        enabled: true,
        intensity: 'medium',
        reduceMotion: false,
      });
    });

    it('should load saved settings from AsyncStorage', async () => {
      const savedSettings = JSON.stringify({
        enabled: false,
        intensity: 'light',
        reduceMotion: true,
      });

      ( AsyncStorage.getItem as jest.Mock).mockResolvedValue(savedSettings);

      const { result } = renderHook(() => useHapticFeedback());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.settings).toEqual({
        enabled: false,
        intensity: 'light',
        reduceMotion: true,
      });
    });
  });

  describe('triggerImpact', () => {
    it('should trigger light impact', async () => {
      const { result } = renderHook(() => useHapticFeedback());

      await act(async () => {
        await result.current.triggerImpact('light');
      });

      expect(Haptics.impactAsync).toHaveBeenCalledWith(Haptics.ImpactFeedbackStyle.Light);
    });

    it('should trigger medium impact', async () => {
      const { result } = renderHook(() => useHapticFeedback());

      await act(async () => {
        await result.current.triggerImpact('medium');
      });

      expect(Haptics.impactAsync).toHaveBeenCalledWith(Haptics.ImpactFeedbackStyle.Medium);
    });

    it('should trigger heavy impact', async () => {
      const { result } = renderHook(() => useHapticFeedback());

      await act(async () => {
        await result.current.triggerImpact('heavy');
      });

      expect(Haptics.impactAsync).toHaveBeenCalledWith(Haptics.ImpactFeedbackStyle.Heavy);
    });

    it('should not trigger impact when disabled', async () => {
      const { result } = renderHook(() => useHapticFeedback());

      await act(async () => {
        await result.current.setEnabled(false);
      });

      await act(async () => {
        await result.current.triggerImpact('light');
      });

      expect(Haptics.impactAsync).not.toHaveBeenCalled();
    });

    it('should not trigger impact when reduce motion is enabled', async () => {
      const { result } = renderHook(() => useHapticFeedback());

      await act(async () => {
        await result.current.setReduceMotion(true);
      });

      await act(async () => {
        await result.current.triggerImpact('light');
      });

      expect(Haptics.impactAsync).not.toHaveBeenCalled();
    });
  });

  describe('triggerNotification', () => {
    it('should trigger success notification', async () => {
      const { result } = renderHook(() => useHapticFeedback());

      await act(async () => {
        await result.current.triggerNotification('success');
      });

      expect(Haptics.notificationAsync).toHaveBeenCalledWith(
        Haptics.NotificationFeedbackType.Success
      );
    });

    it('should trigger warning notification', async () => {
      const { result } = renderHook(() => useHapticFeedback());

      await act(async () => {
        await result.current.triggerNotification('warning');
      });

      expect(Haptics.notificationAsync).toHaveBeenCalledWith(
        Haptics.NotificationFeedbackType.Warning
      );
    });

    it('should trigger error notification', async () => {
      const { result } = renderHook(() => useHapticFeedback());

      await act(async () => {
        await result.current.triggerNotification('error');
      });

      expect(Haptics.notificationAsync).toHaveBeenCalledWith(
        Haptics.NotificationFeedbackType.Error
      );
    });
  });

  describe('triggerPattern', () => {
    it('should trigger single pattern', async () => {
      const { result } = renderHook(() => useHapticFeedback());

      await act(async () => {
        await result.current.triggerPattern('single');
      });

      expect(Haptics.impactAsync).toHaveBeenCalledTimes(1);
    });

    it('should trigger double pattern', async () => {
      const { result } = renderHook(() => useHapticFeedback());

      await act(async () => {
        await result.current.triggerPattern('double');
      });

      expect(Haptics.impactAsync).toHaveBeenCalledTimes(2);
    });

    it('should trigger triple pattern', async () => {
      const { result } = renderHook(() => useHapticFeedback());

      await act(async () => {
        await result.current.triggerPattern('triple');
      });

      expect(Haptics.impactAsync).toHaveBeenCalledTimes(3);
    });

    it('should trigger custom pattern', async () => {
      const { result } = renderHook(() => useHapticFeedback());

      await act(async () => {
        await result.current.triggerPattern('custom', [50, 100, 150]);
      });

      expect(Haptics.impactAsync).toHaveBeenCalledTimes(4); // Initial + 3 custom
    });
  });

  describe('preset interactions', () => {
    it('should trigger button press', async () => {
      const { result } = renderHook(() => useHapticFeedback());

      await act(async () => {
        await result.current.triggerButtonPress();
      });

      expect(Haptics.impactAsync).toHaveBeenCalledWith(Haptics.ImpactFeedbackStyle.Light);
    });

    it('should trigger card press', async () => {
      const { result } = renderHook(() => useHapticFeedback());

      await act(async () => {
        await result.current.triggerCardPress();
      });

      expect(Haptics.impactAsync).toHaveBeenCalledWith(Haptics.ImpactFeedbackStyle.Medium);
    });

    it('should trigger toggle', async () => {
      const { result } = renderHook(() => useHapticFeedback());

      await act(async () => {
        await result.current.triggerToggle();
      });

      expect(Haptics.impactAsync).toHaveBeenCalledWith(Haptics.ImpactFeedbackStyle.Light);
    });

    it('should trigger success', async () => {
      const { result } = renderHook(() => useHapticFeedback());

      await act(async () => {
        await result.current.triggerSuccess();
      });

      expect(Haptics.notificationAsync).toHaveBeenCalledWith(
        Haptics.NotificationFeedbackType.Success
      );
    });

    it('should trigger warning', async () => {
      const { result } = renderHook(() => useHapticFeedback());

      await act(async () => {
        await result.current.triggerWarning();
      });

      expect(Haptics.notificationAsync).toHaveBeenCalledWith(
        Haptics.NotificationFeedbackType.Warning
      );
    });

    it('should trigger error', async () => {
      const { result } = renderHook(() => useHapticFeedback());

      await act(async () => {
        await result.current.triggerError();
      });

      expect(Haptics.notificationAsync).toHaveBeenCalledWith(
        Haptics.NotificationFeedbackType.Error
      );
    });

    it('should trigger achievement', async () => {
      const { result } = renderHook(() => useHapticFeedback());

      await act(async () => {
        await result.current.triggerAchievement();
      });

      expect(Haptics.impactAsync).toHaveBeenCalledWith(Haptics.ImpactFeedbackStyle.Heavy);
      expect(Haptics.notificationAsync).toHaveBeenCalledWith(
        Haptics.NotificationFeedbackType.Success
      );
    });

    it('should trigger tab change', async () => {
      const { result } = renderHook(() => useHapticFeedback());

      await act(async () => {
        await result.current.triggerTabChange();
      });

      expect(Haptics.impactAsync).toHaveBeenCalledWith(Haptics.ImpactFeedbackStyle.Light);
    });

    it('should trigger scroll boundary', async () => {
      const { result } = renderHook(() => useHapticFeedback());

      await act(async () => {
        await result.current.triggerScrollBoundary();
      });

      expect(Haptics.impactAsync).toHaveBeenCalledWith(Haptics.ImpactFeedbackStyle.Light);
    });

    it('should trigger long press', async () => {
      const { result } = renderHook(() => useHapticFeedback());

      await act(async () => {
        await result.current.triggerLongPress();
      });

      expect(Haptics.impactAsync).toHaveBeenCalledWith(Haptics.ImpactFeedbackStyle.Medium);
      expect(Haptics.notificationAsync).toHaveBeenCalledWith(
        Haptics.NotificationFeedbackType.Warning
      );
    });

    it('should trigger refresh', async () => {
      const { result } = renderHook(() => useHapticFeedback());

      await act(async () => {
        await result.current.triggerRefresh();
      });

      expect(Haptics.impactAsync).toHaveBeenCalledWith(Haptics.ImpactFeedbackStyle.Medium);
    });

    it('should trigger delete', async () => {
      const { result } = renderHook(() => useHapticFeedback());

      await act(async () => {
        await result.current.triggerDelete();
      });

      expect(Haptics.impactAsync).toHaveBeenCalledWith(Haptics.ImpactFeedbackStyle.Heavy);
    });
  });

  describe('settings management', () => {
    it('should update enabled setting', async () => {
      const { result } = renderHook(() => useHapticFeedback());

      await act(async () => {
        await result.current.setEnabled(false);
      });

      expect(result.current.settings.enabled).toBe(false);
      expect(AsyncStorage.setItem).toHaveBeenCalled();
    });

    it('should update intensity setting', async () => {
      const { result } = renderHook(() => useHapticFeedback());

      await act(async () => {
        await result.current.setIntensity('heavy');
      });

      expect(result.current.settings.intensity).toBe('heavy');
      expect(AsyncStorage.setItem).toHaveBeenCalled();
    });

    it('should update reduce motion setting', async () => {
      const { result } = renderHook(() => useHapticFeedback());

      await act(async () => {
        await result.current.setReduceMotion(true);
      });

      expect(result.current.settings.reduceMotion).toBe(true);
      expect(AsyncStorage.setItem).toHaveBeenCalled();
    });

    it('should reset settings to defaults', async () => {
      const { result } = renderHook(() => useHapticFeedback());

      await act(async () => {
        await result.current.setEnabled(false);
        await result.current.setIntensity('light');
        await result.current.setReduceMotion(true);
      });

      await act(async () => {
        await result.current.resetSettings();
      });

      expect(result.current.settings).toEqual({
        enabled: true,
        intensity: 'medium',
        reduceMotion: false,
      });
    });

    it('should update multiple settings at once', async () => {
      const { result } = renderHook(() => useHapticFeedback());

      await act(async () => {
        await result.current.updateSettings({
          enabled: false,
          intensity: 'light',
        });
      });

      expect(result.current.settings.enabled).toBe(false);
      expect(result.current.settings.intensity).toBe('light');
    });
  });

  describe('error handling', () => {
    it('should handle haptic errors gracefully', async () => {
      (Haptics.impactAsync as jest.Mock).mockRejectedValue(new Error('Haptic error'));

      const { result } = renderHook(() => useHapticFeedback());

      await act(async () => {
        await result.current.triggerImpact('light');
      });

      // Should not throw error
      expect(result.current.settings).toBeDefined();
    });

    it('should handle storage errors gracefully', async () => {
      (AsyncStorage.setItem as jest.Mock).mockRejectedValue(new Error('Storage error'));

      const { result } = renderHook(() => useHapticFeedback());

      await act(async () => {
        await result.current.setEnabled(false);
      });

      // Should update local state even if storage fails
      expect(result.current.settings.enabled).toBe(false);
    });
  });
});