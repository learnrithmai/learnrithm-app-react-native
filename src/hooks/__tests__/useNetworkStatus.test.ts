/**
 * Network Status Hook Tests
 */

import { renderHook, act, waitFor } from '@testing-library/react-native';
import { useNetworkStatus } from '../useNetworkStatus';
import NetInfo from '@react-native-community/netinfo';

// Mock NetInfo
jest.mock('@react-native-community/netinfo', () => ({
  fetch: jest.fn(),
  addEventListener: jest.fn(),
  removeEventListener: jest.fn(),
}));

describe('useNetworkStatus', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('should initialize with default values', () => {
    (NetInfo.fetch as jest.Mock).mockResolvedValue({
      isConnected: true,
      type: 'wifi',
      details: {
        isConnectionExpensive: false,
        cellularGeneration: null,
      },
    });

    const { result } = renderHook(() => useNetworkStatus());

    expect(result.current.isOnline).toBe(true);
    expect(result.current.isConnected).toBe(true);
    expect(result.current.connectionType).toBe('wifi');
  });

  it('should detect offline status', async () => {
    (NetInfo.fetch as jest.Mock).mockResolvedValue({
      isConnected: false,
      type: 'none',
      details: null,
    });

    const { result } = renderHook(() => useNetworkStatus(0));

    await waitFor(() => {
      expect(result.current.isOnline).toBe(false);
      expect(result.current.quality).toBe('offline');
    });
  });

  it('should detect cellular connection', async () => {
    (NetInfo.fetch as jest.Mock).mockResolvedValue({
      isConnected: true,
      type: 'cellular',
      details: {
        isConnectionExpensive: true,
        cellularGeneration: '4g',
      },
    });

    const { result } = renderHook(() => useNetworkStatus(0));

    await waitFor(() => {
      expect(result.current.connectionType).toBe('cellular');
      expect(result.current.isConnectionExpensive).toBe(true);
      expect(result.current.quality).toBe('good');
    });
  });

  it('should calculate network quality correctly', async () => {
    (NetInfo.fetch as jest.Mock).mockResolvedValue({
      isConnected: true,
      type: 'wifi',
      details: {
        isConnectionExpensive: false,
        cellularGeneration: null,
      },
    });

    const { result } = renderHook(() => useNetworkStatus(0));

    await waitFor(() => {
      expect(result.current.quality).toBe('excellent');
    });
  });

  it('should provide quality metrics', async () => {
    (NetInfo.fetch as jest.Mock).mockResolvedValue({
      isConnected: true,
      type: 'wifi',
      details: {
        isConnectionExpensive: false,
        cellularGeneration: null,
      },
    });

    const { result } = renderHook(() => useNetworkStatus(0));

    await waitFor(() => {
      const metrics = result.current.getQualityMetrics();
      expect(metrics.quality).toBe('excellent');
      expect(metrics.estimatedLatency).toBe(20);
      expect(metrics.estimatedBandwidth).toBe(50);
      expect(metrics.reliability).toBe(0.99);
    });
  });

  it('should handle refresh function', async () => {
    const { result } = renderHook(() => useNetworkStatus(0));

    (NetInfo.fetch as jest.Mock).mockResolvedValue({
      isConnected: true,
      type: 'cellular',
      details: {
        isConnectionExpensive: true,
        cellularGeneration: '5g',
      },
    });

    await act(async () => {
      await result.current.refresh();
    });

    expect(result.current.connectionType).toBe('cellular');
    expect(result.current.quality).toBe('excellent');
  });

  it('should detect poor cellular connection', async () => {
    (NetInfo.fetch as jest.Mock).mockResolvedValue({
      isConnected: true,
      type: 'cellular',
      details: {
        isConnectionExpensive: true,
        cellularGeneration: '2g',
      },
    });

    const { result } = renderHook(() => useNetworkStatus(0));

    await waitFor(() => {
      expect(result.current.quality).toBe('poor');
    });
  });
});